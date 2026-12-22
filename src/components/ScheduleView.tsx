import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  EyeOff,
  FileImage,
  HelpCircle,
  ListChecks,
  Medal,
  NotebookPen,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import {
  AnimationIntensity,
  AppSettings,
  DailyHabitItem,
  DayKey,
  getDaysForPreset,
  getSubjectStats,
  getSubjectStyle,
  HomeworkItem,
  ScheduleGrid,
} from '../data/schoolData';
import { SheetTabInfo } from '../services/googleSheets';
import {
  clearSpreadsheetCache,
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
  loadSavedStudentName,
  MY_NAME_SYNC_EVENT,
  preloadSheetsInBatches,
  saveStudentName,
} from '../services/gradebookCache';
import { sanitizeHttpUrl } from '../utils/urlSafety';
import { filterClass5MSubjects, parseSheetLayout } from '../utils/gradebookParser';
import {
  buildStudentSubjectRecords,
  computeAttentionSubjects,
  computeClassLeaderboard,
  maskStudentName,
} from '../utils/studentAnalytics';
import { AppHelpModal } from './AppHelpModal';
import { CompactNotificationButton } from './NotificationCenterUI';
import { InstallGuideModal } from './PWAInstallBanner';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import { copyTextSafely } from '../utils/clipboard';
import { ReportCardModal } from './ReportCardModal';

interface ScheduleViewProps {
  schedule: ScheduleGrid;
  settings: AppSettings;
  frameColorHex: string;
  homework: HomeworkItem[];
  onOpenGradebookForSubject: (subjectName: string) => void;
  onOpenLeaderboard?: () => void;
  onQuickAddHomework: (subjectName: string, title: string) => void;
  onOpenHomeworkTab: () => void;
  onUpdateSubjectLink: (subjectName: string, url: string) => void;
  onUpdateChecklist: (items: DailyHabitItem[]) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  schedule,
  settings,
  frameColorHex,
  homework,
  onOpenGradebookForSubject,
  onOpenLeaderboard,
  onQuickAddHomework,
  onOpenHomeworkTab,
  onUpdateSubjectLink,
  onUpdateChecklist,
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !settings.enableAnimations || prefersReduced
      ? 'off'
      : settings.animationIntensity || 'playful';
  const shouldAnimate = effectiveIntensity !== 'off';
  const isPlayful = effectiveIntensity === 'playful';

  const [selectedDayFilter, setSelectedDayFilter] = useState<DayKey | 'all'>('all');
  const [highlightedSubject, setHighlightedSubject] = useState<string | null>(null);
  const [focusedLesson, setFocusedLesson] = useState<{
    slotLabel: string;
    dayLabel: string;
    subject: string;
  } | null>(null);
  const [quickHwText, setQuickHwText] = useState('');
  const [lessonLinkDraft, setLessonLinkDraft] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [linkSavedNotice, setLinkSavedNotice] = useState(false);
  const [newHabitText, setNewHabitText] = useState('');

  // State for «Внимание на предметы» & quick iPad Report Card
  const [myStudentName, setMyStudentName] = useState<string>(() =>
    loadSavedStudentName()
  );
  const [subjectSheets, setSubjectSheets] = useState<SheetTabInfo[]>([]);
  const [rowsBySheetId, setRowsBySheetId] = useState<Record<string, string[][]>>({});
  const [isLoadingAttention, setIsLoadingAttention] = useState(false);
  const [attentionError, setAttentionError] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [hideLeaderboardSurnames, setHideLeaderboardSurnames] = useState(false);
  const [homeLeaderboardSubject, setHomeLeaderboardSubject] = useState<string>('all');

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const schoolDays = useMemo(
    () => getDaysForPreset(settings.weekPreset),
    [settings.weekPreset]
  );

  const currentJsDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const currentSeconds = now.getSeconds();

  const todayKey = useMemo<DayKey | null>(() => {
    const match = schoolDays.find((d) => d.jsDayIndex === currentJsDay);
    return match ? match.key : null;
  }, [schoolDays, currentJsDay]);

  const activeSlot = useMemo(() => {
    return (
      settings.timeSlots.find(
        (s) => currentMinutes >= s.startMinutes && currentMinutes < s.endMinutes
      ) || null
    );
  }, [settings.timeSlots, currentMinutes]);

  const nextSlot = useMemo(() => {
    if (!todayKey) return null;
    return (
      settings.timeSlots.find((s) => {
        if (s.startMinutes <= currentMinutes) return false;
        const subj = schedule[s.id]?.[todayKey]?.trim();
        return Boolean(subj);
      }) || null
    );
  }, [settings.timeSlots, currentMinutes, todayKey, schedule]);

  const stats = useMemo(
    () =>
      getSubjectStats(
        schedule,
        settings.timeSlots,
        schoolDays,
        settings.subjectColors
      ),
    [schedule, settings.timeSlots, schoolDays, settings.subjectColors]
  );

  const visibleDays = useMemo(() => {
    if (selectedDayFilter === 'all') return schoolDays;
    const filtered = schoolDays.filter((d) => d.key === selectedDayFilter);
    return filtered.length > 0 ? filtered : schoolDays;
  }, [schoolDays, selectedDayFilter]);

  const activeHwCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of homework) {
      if (!item.completed) {
        map[item.subject] = (map[item.subject] || 0) + 1;
      }
    }
    return map;
  }, [homework]);

  useEffect(() => {
    const onNameSync = (e: Event) => {
      const detailName = (e as CustomEvent<{ name?: string }>).detail?.name;
      setMyStudentName(detailName ?? loadSavedStudentName());
    };
    const onStorageSync = () => {
      setMyStudentName(loadSavedStudentName());
    };
    window.addEventListener(MY_NAME_SYNC_EVENT, onNameSync);
    window.addEventListener('storage', onStorageSync);
    return () => {
      window.removeEventListener(MY_NAME_SYNC_EVENT, onNameSync);
      window.removeEventListener('storage', onStorageSync);
    };
  }, []);

  const loadAttentionData = useCallback(async (forceRefresh = false) => {
    const sheetConfig = loadSavedSheetConfig();
    if (!sheetConfig.spreadsheetId) return;
    setIsLoadingAttention(true);
    setAttentionError(null);
    try {
      if (forceRefresh) {
        clearSpreadsheetCache(sheetConfig.spreadsheetId);
      }
      const meta = await getOrFetchSpreadsheetMeta(sheetConfig.spreadsheetId, {
        forceRefresh,
      });
      const validSheets = filterClass5MSubjects(meta.sheets);
      setSubjectSheets(validSheets);

      if (validSheets.length === 0) {
        setIsLoadingAttention(false);
        return;
      }

      const allMap = await preloadSheetsInBatches(
        sheetConfig.spreadsheetId,
        validSheets,
        { forceRefresh, batchSize: 4 }
      );
      setRowsBySheetId(allMap);
    } catch {
      setAttentionError(
        'Не удалось загрузить оценки из журнала. Проверьте интернет и нажмите «Обновить».'
      );
    } finally {
      setIsLoadingAttention(false);
    }
  }, []);

  useEffect(() => {
    loadAttentionData(false);
  }, [loadAttentionData, myStudentName]);

  const studentNamesForPicker = useMemo(() => {
    for (const s of subjectSheets) {
      const rows = rowsBySheetId[String(s.sheetId)];
      if (!rows || rows.length === 0) continue;
      const layout = parseSheetLayout(rows);
      const sec =
        [...layout.sections].reverse().find((x) => x.hasGrades) ||
        layout.sections[0];
      if (!sec) continue;
      const headerRow = rows[sec.headerRowIdx] || [];
      let nameCol = headerRow.findIndex((h) =>
        /фио|ученик|имя|фамилия|student|name/i.test(h || '')
      );
      if (nameCol === -1) nameCol = headerRow[0]?.trim() === '№' ? 1 : 0;
      const names: string[] = [];
      const maxR = Math.min(sec.endRowIdx, rows.length - 1);
      for (let r = sec.startRowIdx; r <= maxR; r++) {
        const nm = (rows[r]?.[nameCol] || '').trim();
        if (nm && !/^(итого|средний|всего)/i.test(nm)) {
          names.push(nm);
        }
      }
      if (names.length > 0) return names;
    }
    return [];
  }, [subjectSheets, rowsBySheetId]);

  const studentRecords = useMemo(() => {
    if (!myStudentName || subjectSheets.length === 0) return [];
    return buildStudentSubjectRecords(
      subjectSheets,
      rowsBySheetId,
      myStudentName
    );
  }, [myStudentName, subjectSheets, rowsBySheetId]);

  const attentionSubjects = useMemo(
    () => computeAttentionSubjects(studentRecords),
    [studentRecords]
  );

  const attentionQuarterLabel = useMemo(() => {
    const found = studentRecords.find((r) => r.quarterLabel);
    return found?.quarterLabel || 'Текущая четверть';
  }, [studentRecords]);

  const activeLeaderboardSheets = useMemo(() => {
    if (homeLeaderboardSubject === 'all') return subjectSheets;
    const match = subjectSheets.filter((s) => s.title === homeLeaderboardSubject);
    return match.length > 0 ? match : subjectSheets;
  }, [subjectSheets, homeLeaderboardSubject]);

  const classLeaderboard = useMemo(() => {
    if (activeLeaderboardSheets.length === 0) return [];
    return computeClassLeaderboard(activeLeaderboardSheets, rowsBySheetId);
  }, [activeLeaderboardSheets, rowsBySheetId]);

  const myLeaderboardRank = useMemo(() => {
    if (!myStudentName || classLeaderboard.length === 0) return null;
    const idx = classLeaderboard.findIndex(
      (r) => r.name.toLowerCase() === myStudentName.toLowerCase()
    );
    if (idx === -1) return null;
    return {
      rank: idx + 1,
      total: classLeaderboard.length,
      row: classLeaderboard[idx],
    };
  }, [classLeaderboard, myStudentName]);

  const handleSelectAttentionStudent = (name: string) => {
    setMyStudentName(name);
    saveStudentName(name);
  };

  const handleCellClick = (
    _slotId: string,
    slotLabel: string,
    _day: DayKey,
    dayFullLabel: string,
    currentValue: string
  ) => {
    if (currentValue.trim()) {
      const subj = currentValue.trim();
      setQuickHwText('');
      setLinkSavedNotice(false);
      setLessonLinkDraft(
        settings.subjectLinks[subj] || settings.defaultMeetingUrl || ''
      );
      setFocusedLesson({
        slotLabel,
        dayLabel: dayFullLabel,
        subject: subj,
      });
    }
  };

  const handleCopySchedule = async () => {
    const lines: string[] = [
      `Расписание уроков — ${settings.className} (${settings.schoolName})`,
      '',
    ];
    for (const day of visibleDays) {
      const lessons = settings.timeSlots
        .map((slot) => {
          const subj = (schedule[slot.id]?.[day.key] || '').trim();
          return subj ? `  ${slot.label} — ${subj}` : null;
        })
        .filter(Boolean);
      if (lessons.length > 0) {
        lines.push(`${day.fullLabel}:`);
        lines.push(...(lessons as string[]));
      }
    }
    const ok = await copyTextSafely(lines.join('\n'));
    if (ok) {
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    }
  };

  const currentLessonSubject =
    todayKey && activeSlot ? schedule[activeSlot.id]?.[todayKey]?.trim() : '';

  const remainingTotalSec = activeSlot
    ? Math.max(
        0,
        activeSlot.endMinutes * 60 - (currentMinutes * 60 + currentSeconds)
      )
    : 0;
  const remainingCountdown = `${String(
    Math.floor(remainingTotalSec / 60)
  ).padStart(2, '0')}:${String(remainingTotalSec % 60).padStart(2, '0')}`;

  const liveProgressPct = activeSlot
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((currentMinutes * 60 +
              currentSeconds -
              activeSlot.startMinutes * 60) /
              Math.max(
                1,
                (activeSlot.endMinutes - activeSlot.startMinutes) * 60
              )) *
              100
          )
        )
      )
    : 0;

  const shapeClass =
    settings.cardShape === 'pill'
      ? 'rounded-full'
      : settings.cardShape === 'rounded'
      ? 'rounded-2xl'
      : 'rounded-lg';

  const cellPadClass =
    settings.tableDensity === 'compact'
      ? 'p-1.5'
      : settings.tableDensity === 'spacious'
      ? 'p-3 sm:p-3.5'
      : 'p-2 sm:p-2.5';

  const lessonTextClass =
    settings.fontScale === 'large'
      ? 'text-base sm:text-lg py-2.5 px-3.5'
      : 'text-sm sm:text-base py-2 px-3';

  const checklist = settings.checklistItems || [];
  const checklistDoneCount = checklist.filter((c) => c.done).length;
  const checklistPct =
    checklist.length > 0
      ? Math.round((checklistDoneCount / checklist.length) * 100)
      : 0;

  const handleToggleChecklistItem = (id: string) => {
    onUpdateChecklist(
      checklist.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      )
    );
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newHabitText.trim();
    if (!label) return;
    onUpdateChecklist([
      ...checklist,
      { id: `hab-${Date.now()}`, label, done: false },
    ]);
    setNewHabitText('');
  };

  const handleDeleteChecklistItem = (id: string) => {
    onUpdateChecklist(checklist.filter((item) => item.id !== id));
  };

  const handleResetChecklist = () => {
    onUpdateChecklist(checklist.map((item) => ({ ...item, done: false })));
  };

  return (
    <div className="space-y-7">
      {/* Hero Poster Banner */}
      <PosterHeroHeader
        title="Расписание"
        badgeText={settings.className}
        frameColorHex={frameColorHex}
        animationIntensity={effectiveIntensity}
      />

      {/* Big Eye-Catching Main-Screen Install CTA Card */}
      <motion.section
        initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.02 }}
        className="no-print"
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={settings.borderStyle}
          innerClassName="p-3.5 sm:px-5 sm:py-4 bg-gradient-to-r from-[#FFFDF5] via-[#FFF9DB] to-[#E5F6FE] dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/50"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center shrink-0 shadow-xs">
                <Smartphone className="w-5 h-5 sm:w-6 sm:h-6 text-[#0E2954]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-black text-base sm:text-lg text-[#0E2954] dark:text-white leading-tight">
                  Скачать «5М Школа» как приложение
                </h2>
                <p className="text-xs sm:text-sm text-[#334E7B] dark:text-slate-300 mt-0.5 leading-snug">
                  Понятная пошаговая инструкция для <strong>iPhone / iPad</strong>,{' '}
                  <strong>Android</strong> и <strong>компьютера</strong>.
                </p>
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.03, y: -1 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={() => setShowInstallModal(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-black bg-[#FFE135] border-[2.5px] border-[#0E2954] text-[#0E2954] rounded-2xl hover:brightness-95 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>Как установить</span>
            </motion.button>
          </div>
        </PosterFrame>
      </motion.section>

      {/* Live Online Lesson Status Bar + Today Lessons Shelf */}
      {settings.showLiveClock && (
        <motion.section
          initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04 }}
        >
          <PosterFrame
            frameColorHex={frameColorHex}
            borderStyle={settings.borderStyle}
            innerClassName="px-3.5 py-3.5 sm:px-5 sm:py-4 space-y-3.5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-b from-[#BCE8FC] to-[#E5F6FE] dark:from-slate-800 dark:to-slate-800 border-2 border-[#1D4ED8] dark:border-slate-600 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-[#0E2954] dark:text-sky-300" />
                  {currentLessonSubject && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      {shouldAnimate && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#2BB656] opacity-75" />
                      )}
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-[#2BB656] border border-white dark:border-slate-900" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#475569] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono-tabular font-bold text-[#0E2954] dark:text-white">
                      {now.toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold">
                      {todayKey
                        ? schoolDays.find((d) => d.key === todayKey)?.fullLabel
                        : 'Выходной день'}
                    </span>
                    {settings.studentQuote && (
                      <>
                        <span aria-hidden="true" className="hidden sm:inline">
                          ·
                        </span>
                        <span className="hidden sm:inline text-[#0369A1] dark:text-sky-300 font-medium truncate max-w-[260px]">
                          {settings.studentQuote}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-[#0E2954] dark:text-white break-words">
                    {!todayKey
                      ? 'Сегодня онлайн-уроков нет — время отдыха и подготовки'
                      : currentLessonSubject
                      ? `Сейчас идёт онлайн-урок: ${currentLessonSubject} (${remainingCountdown})`
                      : nextSlot
                      ? `Следующий онлайн-урок: ${schedule[nextSlot.id]?.[todayKey]} в ${
                          nextSlot.label.split(/[–-]/)[0]
                        }`
                      : 'Онлайн-уроки на сегодня завершены'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {(() => {
                  const targetSubj =
                    currentLessonSubject ||
                    (nextSlot && todayKey ? schedule[nextSlot.id]?.[todayKey]?.trim() : '');
                  const joinUrl = sanitizeHttpUrl(
                    (targetSubj && settings.subjectLinks[targetSubj]) ||
                      settings.defaultMeetingUrl
                  );
                  if (!joinUrl) return null;
                  return (
                    <motion.a
                      whileHover={shouldAnimate ? { scale: 1.04, y: -1 } : undefined}
                      whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                      href={joinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#2BB656] text-white rounded-full border-2 border-[#0E2954]/20 hover:bg-[#239C48] transition-colors whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Войти на урок
                    </motion.a>
                  );
                })()}

                {currentLessonSubject && activeSlot ? (
                  <div className="w-full md:w-44 shrink-0">
                    <div className="flex justify-between text-[11px] font-mono-tabular text-[#475569] dark:text-slate-400 mb-1">
                      <span>Прогресс урока</span>
                      <span>{liveProgressPct}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-[#E2E8F0] dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ width: `${liveProgressPct}%` }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="h-full bg-[#2BB656]"
                      />
                    </div>
                  </div>
                ) : (
                  <motion.button
                    type="button"
                    whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                    onClick={onOpenHomeworkTab}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#E5F6FE] dark:bg-slate-800 border-2 border-[#1D4ED8]/40 dark:border-slate-700 text-[#0E2954] dark:text-white rounded-full hover:bg-[#BCE8FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <NotebookPen className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
                    Дневник ДЗ ({homework.filter((h) => !h.completed).length})
                  </motion.button>
                )}
              </div>
            </div>

            {/* Saved Quick Links & Bookmarks (defaultMeetingUrl, subjectLinks, customLinks) */}
            {(() => {
              const safeDefaultMeetingUrl = sanitizeHttpUrl(
                settings.defaultMeetingUrl
              );
              const subjectEntries = Object.entries(settings.subjectLinks || {})
                .map(([subjName, url]) => [subjName, sanitizeHttpUrl(url)] as const)
                .filter(([, safeUrl]) => Boolean(safeUrl));
              const customEntries = (settings.customLinks || [])
                .map((l) => ({ ...l, safeUrl: sanitizeHttpUrl(l.url) }))
                .filter((l) => Boolean(l.safeUrl));
              const hasAny =
                Boolean(safeDefaultMeetingUrl) ||
                subjectEntries.length > 0 ||
                customEntries.length > 0;
              if (!hasAny) return null;

              return (
                <div className="pt-3 border-t border-[#DCE8F5] dark:border-slate-800 flex items-center gap-2 overflow-x-auto pb-0.5">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0">
                    Мои ссылки:
                  </span>
                  {safeDefaultMeetingUrl && (
                    <a
                      href={safeDefaultMeetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE135] border-2 border-[#0E2954]/40 text-xs font-extrabold text-[#0E2954] hover:brightness-95 whitespace-nowrap shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Общий урок 5М
                    </a>
                  )}
                  {subjectEntries.map(([subjName, safeUrl]) => {
                    const st = getSubjectStyle(subjName, settings.subjectColors);
                    return (
                      <a
                        key={`link-${subjName}`}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-b-2 text-xs font-bold whitespace-nowrap shrink-0 ${st.bg} ${st.text} ${st.border}`}
                      >
                        <Video className="w-3 h-3" />
                        {subjName}
                      </a>
                    );
                  })}
                  {customEntries.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5F6FE] dark:bg-slate-800 border border-[#1D4ED8]/40 dark:border-slate-700 text-xs font-bold text-[#0E2954] dark:text-sky-300 hover:bg-[#BCE8FC] whitespace-nowrap shrink-0"
                    >
                      {lnk.title}
                    </a>
                  ))}
                </div>
              );
            })()}

            {/* Today's Lessons Strip */}
            {todayKey && (() => {
              const todayInfo = schoolDays.find((d) => d.key === todayKey);
              const todaysLessons = settings.timeSlots
                .map((slot) => ({
                  slot,
                  subject: (schedule[slot.id]?.[todayKey] || '').trim(),
                }))
                .filter((x) => Boolean(x.subject));
              if (todaysLessons.length === 0 || !todayInfo) return null;

              return (
                <div className="pt-3 border-t border-[#DCE8F5] dark:border-slate-800 flex items-center gap-2 overflow-x-auto pb-0.5">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0">
                    Уроки сегодня (нажми):
                  </span>
                  {todaysLessons.map(({ slot, subject }, idx) => {
                    const st = getSubjectStyle(subject, settings.subjectColors);
                    const isNow = slot.id === activeSlot?.id;
                    return (
                      <motion.button
                        key={slot.id}
                        type="button"
                        whileHover={shouldAnimate ? { y: -2, scale: 1.03 } : undefined}
                        whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                        onClick={() =>
                          handleCellClick(
                            slot.id,
                            slot.label,
                            todayKey,
                            todayInfo.fullLabel,
                            subject
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          isNow
                            ? 'bg-[#DCFCE7] dark:bg-emerald-950/60 border-[#2BB656] text-[#166534] dark:text-emerald-300'
                            : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 hover:border-[#1D4ED8]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.accentHex }}
                        />
                        <span className="font-mono-tabular text-[10px] opacity-75">
                          {idx + 1}. {slot.label.split(/[–-]/)[0]}
                        </span>
                        <span>{subject}</span>
                      </motion.button>
                    );
                  })}
                </div>
              );
            })()}
          </PosterFrame>
        </motion.section>
      )}

      {/* Toolbar: clean metadata + interactive controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 px-1">
        <div className="flex flex-wrap items-center gap-2 text-sm text-[#334E7B] dark:text-slate-300">
          <span className="font-bold text-[#0E2954] dark:text-white">
            Онлайн-школа {settings.schoolName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {stats.totalLessons} уроков в неделю
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {schoolDays[0]?.shortLabel}–{schoolDays[schoolDays.length - 1]?.shortLabel}
          </span>
          {highlightedSubject && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setHighlightedSubject(null)}
                className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 underline cursor-pointer"
              >
                Сбросить подсветку ({highlightedSubject})
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Day selector segmented control */}
          <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border-2 border-[#1D4ED8]/40 dark:border-slate-700 rounded-2xl overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSelectedDayFilter('all')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDayFilter === 'all'
                  ? 'bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/20'
                  : 'text-[#334E7B] dark:text-slate-300 hover:bg-[#E5F6FE] dark:hover:bg-slate-800'
              }`}
            >
              Вся неделя
            </button>
            {schoolDays.map((day) => {
              const isToday = day.key === todayKey;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDayFilter(day.key)}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedDayFilter === day.key
                      ? 'bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/20'
                      : isToday
                      ? 'bg-[#E5F6FE] dark:bg-sky-900/40 text-[#1D4ED8] dark:text-sky-300 hover:bg-[#BCE8FC]'
                      : 'text-[#334E7B] dark:text-slate-300 hover:bg-[#E5F6FE] dark:hover:bg-slate-800'
                  }`}
                >
                  {day.shortLabel}
                </button>
              );
            })}
          </div>

          <motion.button
            type="button"
            whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
            whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
            onClick={() => setShowInstallModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-[#0E2954] bg-[#FFE135] border-2 border-[#0E2954] rounded-2xl hover:brightness-95 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            Как установить
          </motion.button>

          <motion.button
            type="button"
            whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
            whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
            onClick={() => setShowHelpModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#E5F6FE] dark:bg-sky-950/60 border-2 border-[#1D4ED8]/40 dark:border-sky-700 rounded-2xl hover:bg-[#D5EFFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            Подсказки
          </motion.button>

          <CompactNotificationButton />

          <motion.button
            type="button"
            whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
            whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
            onClick={handleCopySchedule}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0E2954] dark:text-slate-200 bg-white dark:bg-slate-900 border-2 border-[#1D4ED8]/40 dark:border-slate-700 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Скопировать расписание текстом"
          >
            {copiedNotice ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#2BB656]" />
                Скопировано!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
                Копировать
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
            whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0E2954] dark:text-slate-200 bg-white dark:bg-slate-900 border-2 border-[#1D4ED8]/40 dark:border-slate-700 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Распечатать расписание"
          >
            <Printer className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
            Печать
          </motion.button>
        </div>
      </div>

      {/* Helpful hint for beginners */}
      <p className="no-print text-xs text-[#475569] dark:text-slate-400 px-1 -mt-3">
        Подсказка: нажмите на любой предмет в таблице — откроются ссылка на видеоурок, быстрая запись ДЗ и ваши оценки.
      </p>

      {/* Main Timetable Grid (Double gold + royal-blue poster border) */}
      <motion.div
        initial={shouldAnimate ? { opacity: 0, y: 12 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={settings.borderStyle}
        >
          {visibleDays.length > 2 && (
            <div className="md:hidden no-print px-3 py-1.5 text-[11px] font-semibold text-[#475569] dark:text-slate-400 bg-[#F8FBFE] dark:bg-slate-800/60 border-b border-[#DCE8F5] dark:border-slate-700">
              Листайте таблицу влево/вправо или выберите один день выше
            </div>
          )}
          <div className="overflow-x-auto">
            <table
              className={`w-full border-collapse ${
                visibleDays.length > 2 ? 'min-w-[540px] sm:min-w-[680px]' : ''
              }`}
            >
              <thead>
                <tr className="border-b-[2.5px] border-[#1D4ED8] dark:border-slate-700">
                  <th className="w-24 sm:w-36 md:w-40 py-2 sm:py-2.5 px-1.5 sm:px-2.5 bg-gradient-to-b from-[#BCE8FC] to-[#E3F5FE] dark:from-slate-800 dark:to-slate-900 border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700 text-center">
                    <span className="inline-block w-full py-1 px-2 sm:px-3 rounded-full bg-[#FFE135] border-2 border-[#D97706]/35 font-display font-extrabold text-sm sm:text-lg text-[#0E2954]">
                      Время
                    </span>
                  </th>
                  {visibleDays.map((day, idx) => {
                    const isToday = day.key === todayKey;
                    return (
                      <th
                        key={day.key}
                        className={`py-2.5 sm:py-3 px-2 sm:px-3 text-center ${
                          idx < visibleDays.length - 1
                            ? 'border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700'
                            : ''
                        } ${
                          isToday
                            ? 'bg-gradient-to-b from-[#93DBFC] to-[#D4F1FE] dark:from-sky-900/70 dark:to-sky-950/60'
                            : 'bg-gradient-to-b from-[#BCE8FC] to-[#E6F7FE] dark:from-slate-800 dark:to-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-display font-black text-base sm:text-xl text-[#0E2954] dark:text-white">
                            {day.shortLabel}
                          </span>
                          {isToday && (
                            <span className="text-[11px] font-bold text-[#0369A1] dark:text-sky-300">
                              · сегодня
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {settings.timeSlots.map((slot, rowIdx) => {
                  const isCurrentTime = slot.id === activeSlot?.id;
                  return (
                    <tr
                      key={slot.id}
                      className={
                        rowIdx < settings.timeSlots.length - 1
                          ? 'border-b-[2.5px] border-[#1D4ED8] dark:border-slate-700'
                          : ''
                      }
                    >
                      <td
                        className={`py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700 text-center align-middle ${
                          isCurrentTime
                            ? 'bg-[#FEF3C7] dark:bg-amber-950/40'
                            : 'bg-white dark:bg-slate-900'
                        }`}
                      >
                        <span className="font-display font-extrabold text-xs sm:text-base text-[#0E2954] dark:text-slate-200 whitespace-nowrap">
                          {slot.label}
                        </span>
                      </td>

                      {visibleDays.map((day, colIdx) => {
                        const subject = schedule[slot.id]?.[day.key] || '';
                        const hasSubject = subject.trim().length > 0;
                        const style = hasSubject
                          ? getSubjectStyle(subject, settings.subjectColors)
                          : null;
                        const isTodayCell = day.key === todayKey;
                        const isLiveNow = isTodayCell && isCurrentTime && hasSubject;
                        const isDimmed =
                          highlightedSubject !== null &&
                          hasSubject &&
                          subject.trim() !== highlightedSubject;

                        return (
                          <td
                            key={day.key}
                            className={`${cellPadClass} text-center align-middle transition-colors ${
                              colIdx < visibleDays.length - 1
                                ? 'border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700'
                                : ''
                            } ${
                              isLiveNow
                                ? 'bg-[#E0F2FE] dark:bg-sky-900/40'
                                : isTodayCell
                                ? 'bg-[#F5FAFE] dark:bg-slate-800/50'
                                : 'bg-white dark:bg-slate-900'
                            }`}
                          >
                            {hasSubject && style ? (
                              <motion.button
                                type="button"
                                initial={
                                  shouldAnimate
                                    ? { opacity: 0, scale: isPlayful ? 0.9 : 0.96 }
                                    : false
                                }
                                animate={{
                                  opacity: isDimmed ? 0.35 : 1,
                                  scale: 1,
                                }}
                                transition={{
                                  duration: isPlayful ? 0.28 : 0.18,
                                  delay: shouldAnimate
                                    ? Math.min(0.28, (rowIdx * 5 + colIdx) * 0.015)
                                    : 0,
                                }}
                                whileHover={
                                  shouldAnimate
                                    ? isPlayful
                                      ? { y: -3, scale: 1.04, rotate: -0.6 }
                                      : { y: -2, scale: 1.02 }
                                    : undefined
                                }
                                whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                                onClick={() =>
                                  handleCellClick(
                                    slot.id,
                                    slot.label,
                                    day.key,
                                    day.fullLabel,
                                    subject
                                  )
                                }
                                className={`w-full ${lessonTextClass} ${shapeClass} border-b-2 font-display font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap truncate ${style.bg} ${style.text} ${style.border} ${style.hoverBg} ${
                                  isLiveNow ? 'ring-2 ring-[#0E2954] dark:ring-white' : ''
                                }`}
                                title={`${subject} · ${day.fullLabel}, ${slot.label}`}
                              >
                                {subject}
                              </motion.button>
                            ) : (
                              <span className="inline-block w-full py-2 px-3 font-display font-black text-xl text-[#0E2954] dark:text-slate-500">
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PosterFrame>
      </motion.div>

      {/* Widget: «Внимание на предметы» (thresholds 3.50-3.65, 4.50-4.65 & uncompleted HW «Х») */}
      <motion.section
        initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.06 }}
        className="no-print"
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={settings.borderStyle}
          innerClassName="p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-2xl border-2 flex items-center justify-center shrink-0 ${
                  attentionSubjects.length > 0
                    ? 'bg-[#FEF3C7] dark:bg-amber-950/60 border-[#D97706]/50 text-[#B45309] dark:text-amber-300'
                    : 'bg-[#ECFDF5] dark:bg-emerald-950/60 border-[#2BB656]/50 text-[#15803D] dark:text-emerald-300'
                }`}
              >
                {attentionSubjects.length > 0 ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                  <span>Внимание на предметы</span>
                  {myStudentName && !isLoadingAttention && (
                    <span
                      className={`font-mono-tabular text-xs px-2.5 py-0.5 rounded-full border ${
                        attentionSubjects.length > 0
                          ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'
                          : 'bg-[#DCFCE7] text-[#166534] border-[#2BB656]'
                      }`}
                    >
                      {attentionSubjects.length > 0
                        ? `Найдено: ${attentionSubjects.length}`
                        : 'Всё в норме'}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  Подсказка: если средний балл рядом с границей снижения (3.50–3.65 или 4.50–4.65) или есть невыполненные ДЗ («Х»), предмет появится здесь.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {studentNamesForPicker.length > 0 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 w-full sm:w-auto max-w-full min-w-0">
                  <UserCheck className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                  <select
                    value={myStudentName}
                    onChange={(e) => handleSelectAttentionStudent(e.target.value)}
                    aria-label="Выберите ученика для виджета внимания"
                    className="w-full sm:w-auto min-w-0 max-w-full sm:max-w-[190px] text-xs font-semibold text-[#0E2954] dark:text-white bg-transparent focus:outline-none cursor-pointer"
                  >
                    <option value="">Выберите ученика...</option>
                    {studentNamesForPicker.map((nm) => (
                      <option key={nm} value={nm}>
                        {nm}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {myStudentName && studentRecords.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  Карточка-отчёт (iPad)
                </button>
              )}

              <button
                type="button"
                onClick={() => loadAttentionData(true)}
                disabled={isLoadingAttention}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0E2954] dark:text-slate-200 bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#E5F6FE] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingAttention ? 'animate-spin' : ''}`}
                />
                Обновить
              </button>
            </div>
          </div>

          {attentionError ? (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B]">
              {attentionError}
            </div>
          ) : !myStudentName ? (
            <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#334E7B] dark:text-slate-300">
                <strong>Выберите своё имя один раз</strong> в выпадающем списке сверху — приложение запомнит вас во всех разделах (и в Расписании, и в Журнале, и в Топе класса).
              </div>
              {studentNamesForPicker.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenGradebookForSubject('')}
                  className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Или открыть журнал
                </button>
              )}
            </div>
          ) : isLoadingAttention && studentRecords.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-20 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
              <div className="h-20 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
            </div>
          ) : attentionSubjects.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-[#6EE7B7] dark:border-emerald-700/60 flex items-center gap-3 text-xs sm:text-sm text-[#047857] dark:text-emerald-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                Отлично, {myStudentName}! По всем предметам 5М балл далеко от границ снижения (3.50–3.65 / 4.50–4.65), и нет долгов по ДЗ («Х»).
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {attentionSubjects.map((item) => {
                const style = getSubjectStyle(item.subject, settings.subjectColors);
                return (
                  <div
                    key={item.subject}
                    className={`p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-2.5 ${
                      item.severity === 'high'
                        ? 'bg-[#FEF2F2]/80 dark:bg-red-950/25 border-[#FCA5A5] dark:border-red-700/60'
                        : 'bg-[#FFFBEB] dark:bg-amber-950/25 border-[#FCD34D] dark:border-amber-700/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: style.accentHex }}
                        />
                        <span className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-white truncate">
                          {item.subject}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 font-mono-tabular text-xs font-bold">
                        {item.average !== null && (
                          <span
                            className={`px-2 py-0.5 rounded-lg border ${
                              item.nearFourThreshold
                                ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'
                                : item.nearFiveThreshold
                                ? 'bg-[#E0F2FE] text-[#075985] border-[#0284C7]'
                                : 'bg-white dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 border-[#CBD8E6] dark:border-slate-700'
                            }`}
                          >
                            {item.average.toFixed(2)}
                          </span>
                        )}
                        {item.hwMissed > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]">
                            ДЗ «Х»: {item.hwMissed}
                          </span>
                        )}
                      </div>
                    </div>

                    <ul className="space-y-1 text-xs text-[#334E7B] dark:text-slate-300">
                      {item.reasons.map((reason) => (
                        <li key={reason} className="flex items-start gap-1.5">
                          <span aria-hidden="true">•</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onOpenGradebookForSubject(item.subject)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[#1D4ED8] dark:text-sky-300 hover:bg-[#E5F6FE] cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Открыть в журнале
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </PosterFrame>
      </motion.section>

      {/* Widget: «Таблица лидеров — Топ класса 5М» */}
      <motion.section
        initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.07 }}
        className="no-print"
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={settings.borderStyle}
          innerClassName="p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border-2 border-[#0E2954]/20 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#B45309] dark:text-amber-300" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                  <span>
                    {homeLeaderboardSubject === 'all'
                      ? 'Таблица лидеров — Топ класса 5М'
                      : `Топ класса 5М: ${homeLeaderboardSubject}`}
                  </span>
                  {classLeaderboard.length > 0 && (
                    <span className="text-xs font-mono-tabular font-semibold text-[#475569] dark:text-slate-400">
                      · {classLeaderboard.length} уч.
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  {homeLeaderboardSubject === 'all'
                    ? 'Лучшие ученики по среднему баллу и выполнению домашних заданий за четверть'
                    : `Рейтинг учеников именно по уроку «${homeLeaderboardSubject}»`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                role="switch"
                aria-checked={hideLeaderboardSurnames}
                onClick={() => setHideLeaderboardSurnames((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  hideLeaderboardSurnames
                    ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1]'
                    : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Скрыть фамилии</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenLeaderboard
                    ? onOpenLeaderboard()
                    : onOpenGradebookForSubject('')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <span>Весь топ класса</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {subjectSheets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setHomeLeaderboardSubject('all')}
                className={`px-3 py-1 rounded-full border text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  homeLeaderboardSubject === 'all'
                    ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                    : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300 hover:bg-[#E5F6FE]'
                }`}
              >
                Все уроки
              </button>
              {subjectSheets.map((s) => {
                const isSelected = homeLeaderboardSubject === s.title;
                const st = getSubjectStyle(s.title, settings.subjectColors);
                return (
                  <button
                    key={`home-lb-subj-${s.sheetId}`}
                    type="button"
                    onClick={() =>
                      setHomeLeaderboardSubject((prev) =>
                        prev === s.title ? 'all' : s.title
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                        : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300 hover:bg-[#E5F6FE]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: st.accentHex }}
                    />
                    <span>{s.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isLoadingAttention && classLeaderboard.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="h-24 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
              <div className="h-24 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
              <div className="h-24 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
            </div>
          ) : classLeaderboard.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 text-xs text-[#64748B]">
              Загрузите оценки, нажав «Обновить», чтобы увидеть Топ-3 класса 5М.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
                {classLeaderboard.slice(0, 3).map((leader, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  const isMe =
                    Boolean(myStudentName) &&
                    leader.name.toLowerCase() === myStudentName.toLowerCase();
                  const displayName = hideLeaderboardSurnames
                    ? maskStudentName(leader.name, idx, isMe)
                    : isMe
                    ? `${leader.name} (Вы)`
                    : leader.name;
                  const Icon = isFirst ? Crown : Medal;

                  return (
                    <div
                      key={`top-home-${leader.name}`}
                      className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-2.5 ${
                        isFirst
                          ? 'bg-gradient-to-b from-[#FFF7CC] to-[#FFFDF5] dark:from-amber-950/50 dark:to-slate-900 border-[#EAB308] dark:border-amber-500/70'
                          : isSecond
                          ? 'bg-[#F8FAFC] dark:bg-slate-800/80 border-[#94A3B8] dark:border-slate-600'
                          : 'bg-[#FFF7ED] dark:bg-orange-950/30 border-[#FB923C]/65 dark:border-orange-700/60'
                      } ${isMe ? 'ring-2 ring-[#1D4ED8]' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#475569] dark:text-slate-300">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isFirst
                                  ? 'text-[#D97706]'
                                  : isSecond
                                  ? 'text-[#64748B] dark:text-slate-300'
                                  : 'text-[#C2410C] dark:text-orange-400'
                              }`}
                            />
                            <span>{idx + 1} место</span>
                          </div>
                          <div className="mt-1 font-display font-black text-base text-[#0E2954] dark:text-white truncate">
                            {displayName}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-tabular font-black text-xl text-[#0E2954] dark:text-white leading-none">
                            {leader.avgGrade !== null
                              ? leader.avgGrade.toFixed(2)
                              : '—'}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                            ср. балл
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#0E2954]/10 dark:border-slate-700 flex items-center justify-between text-xs font-mono-tabular text-[#334E7B] dark:text-slate-300">
                        <span>«5»: {leader.fivesCount}</span>
                        <span>
                          ДЗ:{' '}
                          {leader.hwCompletionPct !== null
                            ? `${leader.hwCompletionPct}%`
                            : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {myLeaderboardRank && (
                <div className="px-4 py-2.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0E2954] dark:text-white">
                    Ваше место в топе: #{myLeaderboardRank.rank} из{' '}
                    {myLeaderboardRank.total} ({myLeaderboardRank.row.name})
                  </span>
                  <span className="font-mono-tabular text-[#475569] dark:text-slate-300">
                    Ср. балл:{' '}
                    <strong>
                      {myLeaderboardRank.row.avgGrade !== null
                        ? myLeaderboardRank.row.avgGrade.toFixed(2)
                        : '—'}
                    </strong>{' '}
                    · ДЗ:{' '}
                    <strong>
                      {myLeaderboardRank.row.hwCompletionPct !== null
                        ? `${myLeaderboardRank.row.hwCompletionPct}%`
                        : '—'}
                    </strong>
                  </span>
                </div>
              )}
              <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400">
                Подсказка: нажмите на любой предмет выше, чтобы увидеть лучших по этому уроку. В рейтинге учитываются средний балл и сданные ДЗ.
              </p>
            </>
          )}
        </PosterFrame>
      </motion.section>

      {/* Daily Student Readiness Checklist ("Готовность к урокам 5М") */}
      {settings.showReadinessChecklist && (
        <motion.section
          initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          className="no-print"
        >
          <PosterFrame
            frameColorHex={frameColorHex}
            borderStyle={settings.borderStyle}
            innerClassName="p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border-2 border-[#0E2954]/20 flex items-center justify-center shrink-0">
                  <ListChecks className="w-5 h-5 text-[#0E2954] dark:text-amber-300" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white flex items-center gap-2">
                    <span>Чек-лист готовности к урокам</span>
                    <span className="font-mono-tabular text-xs px-2.5 py-0.5 rounded-full bg-[#E5F6FE] dark:bg-sky-950 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/30">
                      {checklistDoneCount}/{checklist.length}
                    </span>
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Отмечайте пункты каждый учебный день — ничего не забудете к звонку.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {checklistDoneCount === checklist.length && checklist.length > 0 && (
                  <motion.span
                    initial={shouldAnimate ? { scale: 0.8, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#2BB656] text-xs font-bold whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Полностью готов!
                  </motion.span>
                )}
                {checklistDoneCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetChecklist}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#E5F6FE] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Новый день
                  </button>
                )}
              </div>
            </div>

            {checklist.length > 0 && (
              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] dark:bg-slate-800 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${checklistPct}%` }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="h-full bg-[#2BB656]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {checklist.map((item) => (
                <motion.div
                  key={item.id}
                  layout={shouldAnimate}
                  whileHover={shouldAnimate ? { y: -1 } : undefined}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border-2 transition-colors ${
                    item.done
                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/30 border-[#2BB656]/50'
                      : 'bg-[#F8FBFE] dark:bg-slate-800/70 border-[#DCE8F5] dark:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleChecklistItem(item.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                        item.done
                          ? 'bg-[#2BB656] border-[#2BB656] text-white'
                          : 'border-[#94A3B8] bg-white dark:bg-slate-900'
                      }`}
                    >
                      {item.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span
                      className={`text-xs sm:text-sm font-medium truncate ${
                        item.done
                          ? 'line-through text-[#64748B] dark:text-slate-400'
                          : 'text-[#0E2954] dark:text-slate-100'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteChecklistItem(item.id)}
                    className="p-1 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer shrink-0"
                    aria-label="Удалить пункт"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              ))}
            </div>

            <form
              onSubmit={handleAddChecklistItem}
              className="flex flex-col min-[380px]:flex-row gap-2"
            >
              <input
                type="text"
                value={newHabitText}
                onChange={(e) => setNewHabitText(e.target.value)}
                placeholder="Добавить свой пункт подготовки (например: положить линейку)..."
                className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
              />
              <motion.button
                type="submit"
                whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                disabled={!newHabitText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить
              </motion.button>
            </form>
          </PosterFrame>
        </motion.section>
      )}

      {/* Subject overview strip with spotlight & journal jump */}
      <section className="no-print">
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={settings.borderStyle}
          innerClassName="p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <h2 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white">
              Предметы недели и нагрузка
            </h2>
            <span className="text-xs text-[#475569] dark:text-slate-400">
              Нажмите на карточку для подсветки в расписании или откройте журнал
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {stats.subjects.map((item, idx) => {
              const hwCount = activeHwCountBySubject[item.name] || 0;
              const isHighlighted = highlightedSubject === item.name;
              return (
                <motion.div
                  key={item.name}
                  initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: shouldAnimate ? idx * 0.025 : 0 }}
                  whileHover={
                    shouldAnimate
                      ? isPlayful
                        ? { y: -4, scale: 1.03 }
                        : { y: -2 }
                      : undefined
                  }
                  className={`p-3.5 rounded-2xl border-2 transition-colors ${
                    isHighlighted
                      ? 'bg-[#E5F6FE] dark:bg-sky-950/60 border-[#1D4ED8] shadow-xs'
                      : 'bg-[#FFFDF8] dark:bg-slate-800/70 border-[#DCE8F5] dark:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setHighlightedSubject((prev) =>
                        prev === item.name ? null : item.name
                      )
                    }
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[#0E2954]/20 shrink-0"
                        style={{ backgroundColor: item.style.accentHex }}
                      />
                      <span className="font-mono-tabular text-xs font-semibold text-[#475569] dark:text-slate-400">
                        {item.count}{' '}
                        {item.count === 1 ? 'урок' : item.count < 5 ? 'урока' : 'уроков'}
                      </span>
                    </div>
                    <div className="font-display font-bold text-sm text-[#0E2954] dark:text-white truncate">
                      {item.name}
                    </div>
                  </button>

                  <div className="mt-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between text-[11px]">
                    <span className="text-[#64748B] dark:text-slate-400">
                      {hwCount > 0 ? `ДЗ: ${hwCount}` : 'Без ДЗ'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenGradebookForSubject(item.name)}
                      className="font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      Оценки
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </PosterFrame>
      </section>

      {/* Bottom Dua Plaque & Atfal School Logo */}
      <section className="pt-2 pb-4 flex flex-col items-center gap-4">
        {settings.showDuaBanner && (
          <motion.div
            whileHover={isPlayful ? { scale: 1.02 } : undefined}
            className="flex items-center justify-center gap-2 w-full max-w-2xl"
          >
            <svg
              className="hidden sm:block w-11 h-11 text-[#2E7D32] dark:text-emerald-400 shrink-0"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M36 32 C22 28, 13 18, 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M26 26 C15 26, 13 18, 21 16 C27 15, 30 21, 26 26 Z" fill="#4CAF50" stroke="#0E2954" strokeWidth="1.4" />
              <path d="M17 17 C8 16, 7 9, 14 8 C19 7, 21 13, 17 17 Z" fill="#66BB6A" stroke="#0E2954" strokeWidth="1.4" />
              <path d="M31 31 C26 36, 17 35, 18 28 C19 24, 27 26, 31 31 Z" fill="#388E3C" stroke="#0E2954" strokeWidth="1.4" />
            </svg>

            <div className="flex-1 min-w-0 max-w-lg bg-[#FFFDF2] dark:bg-slate-900 border-[3px] border-[#38761D] dark:border-emerald-600 rounded-[2rem] p-1 shadow-sm">
              <div className="border-2 border-[#D9A736] rounded-[1.7rem] px-3.5 sm:px-9 py-3.5 text-center relative">
                <div className="flex items-center justify-center gap-2 sm:gap-3">
                  <span aria-hidden="true" className="text-[#38761D] dark:text-emerald-400 text-base sm:text-lg leading-none shrink-0">
                    ✦
                  </span>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-xl sm:text-3xl font-bold text-[#0E2954] dark:text-white leading-relaxed break-words"
                    style={{
                      fontFamily: '"Amiri", "Traditional Arabic", "Geeza Pro", serif',
                    }}
                  >
                    {settings.duaArabic}
                  </p>
                  <span aria-hidden="true" className="text-[#38761D] dark:text-emerald-400 text-base sm:text-lg leading-none shrink-0">
                    ✦
                  </span>
                </div>
                <p className="mt-0.5 font-display font-bold text-xs sm:text-base text-[#0E2954] dark:text-slate-200">
                  {settings.duaTranslation}
                </p>
              </div>
            </div>

            <svg
              className="hidden sm:block w-11 h-11 text-[#2E7D32] dark:text-emerald-400 shrink-0 scale-x-[-1]"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M36 32 C22 28, 13 18, 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M26 26 C15 26, 13 18, 21 16 C27 15, 30 21, 26 26 Z" fill="#4CAF50" stroke="#0E2954" strokeWidth="1.4" />
              <path d="M17 17 C8 16, 7 9, 14 8 C19 7, 21 13, 17 17 Z" fill="#66BB6A" stroke="#0E2954" strokeWidth="1.4" />
              <path d="M31 31 C26 36, 17 35, 18 28 C19 24, 27 26, 31 31 Z" fill="#388E3C" stroke="#0E2954" strokeWidth="1.4" />
            </svg>
          </motion.div>
        )}

        <div className="flex flex-col items-center gap-1.5">
          {!logoError ? (
            <motion.img
              whileHover={shouldAnimate ? { scale: 1.06, rotate: 2 } : undefined}
              src="/assets/aistudio/IMG_5127_eced00f4.jpeg"
              alt={`Логотип ${settings.schoolName}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-24 h-24 rounded-full object-cover border-2 border-[#E6D667] bg-white shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 rounded-full border-2 border-[#E6D667] bg-white flex flex-col items-center justify-center">
              <span className="font-display font-black text-base text-[#559A38]">
                ATFAL
              </span>
              <span className="text-xs text-[#112A56]">school</span>
            </div>
          )}
          <span className="text-xs font-medium text-[#475569] dark:text-slate-400">
            Онлайн-школа {settings.schoolName} · {settings.className}
          </span>
        </div>
      </section>

      {/* Lesson Details + Quick Online Link + Homework Modal */}
      {(() => {
        const lessonModal = (
          <AnimatePresence>
            {focusedLesson && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                exit={shouldAnimate ? { opacity: 0 } : undefined}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs"
              >
                <motion.div
                  initial={shouldAnimate ? { opacity: 0, scale: 0.94, y: 12 } : false}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={shouldAnimate ? { opacity: 0, scale: 0.96, y: 8 } : undefined}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] flex flex-col p-1 sm:p-1.5 rounded-[1.6rem] sm:rounded-[2rem] border-[2.5px] border-[#1D4ED8] shadow-xl"
                  style={{ backgroundColor: frameColorHex }}
                >
                  <div className="min-h-0 bg-white dark:bg-slate-900 border-[2.5px] sm:border-[3px] border-[#0E2954] dark:border-slate-700 rounded-[1.3rem] sm:rounded-[1.6rem] p-4 sm:p-6 overflow-y-auto">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#475569] dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      {focusedLesson.dayLabel} ·{' '}
                      <span className="font-mono-tabular">{focusedLesson.slotLabel}</span>
                    </p>
                    <h3 className="mt-1 font-display font-black text-xl sm:text-2xl text-[#0E2954] dark:text-white break-words">
                      {focusedLesson.subject}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedLesson(null)}
                    className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    aria-label="Закрыть"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200">
                      1. Ссылка на видеоурок (Zoom / Meet)
                    </label>
                    {linkSavedNotice && (
                      <span className="text-[11px] font-bold text-[#166534] dark:text-emerald-400 shrink-0">
                        Сохранено ✓
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col min-[360px]:flex-row gap-2">
                    <input
                      type="url"
                      value={lessonLinkDraft}
                      onChange={(e) => setLessonLinkDraft(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="flex-1 min-w-0 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSubjectLink(
                          focusedLesson.subject,
                          lessonLinkDraft.trim()
                        );
                        setLinkSavedNotice(true);
                      }}
                      className="px-3 py-2 text-xs font-bold bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Сохранить
                    </button>
                  </div>
                  {(() => {
                    const safeDraftUrl = sanitizeHttpUrl(lessonLinkDraft);
                    if (!safeDraftUrl) return null;
                    return (
                      <a
                        href={safeDraftUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] transition-colors"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Подключиться к уроку
                      </a>
                    );
                  })()}
                </div>

                <div className="mt-3 p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700">
                  <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1.5">
                    2. Быстро записать ДЗ по предмету «{focusedLesson.subject}»
                  </label>
                  <div className="flex flex-col min-[360px]:flex-row gap-2">
                    <input
                      type="text"
                      value={quickHwText}
                      onChange={(e) => setQuickHwText(e.target.value)}
                      placeholder="Например: стр. 24, задание 3"
                      className="flex-1 min-w-0 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      disabled={!quickHwText.trim()}
                      onClick={() => {
                        onQuickAddHomework(focusedLesson.subject, quickHwText.trim());
                        setQuickHwText('');
                        setFocusedLesson(null);
                      }}
                      className="px-3 py-2 text-xs font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      В ДЗ
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFocusedLesson(null)}
                    className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Закрыть
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const subj = focusedLesson.subject;
                      setFocusedLesson(null);
                      onOpenGradebookForSubject(subj);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    Оценки в журнале
                  </button>
                </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        );
        return typeof document !== 'undefined'
          ? createPortal(lessonModal, document.body)
          : lessonModal;
      })()}

      <ReportCardModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        studentName={myStudentName}
        quarterLabel={attentionQuarterLabel}
        records={studentRecords}
        frameColorHex={frameColorHex}
        enableAnimations={settings.enableAnimations}
      />

      <InstallGuideModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />

      <AppHelpModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        initialSection="schedule"
        onOpenInstallGuide={() => setShowInstallModal(true)}
        onNavigateTab={(tab) => {
          if (tab === 'homework') onOpenHomeworkTab();
          else if (tab === 'gradebook') onOpenGradebookForSubject('');
          else if (tab === 'leaderboard') onOpenLeaderboard?.();
        }}
      />
    </div>
  );
};
