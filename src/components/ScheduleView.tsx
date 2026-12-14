import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  ListChecks,
  NotebookPen,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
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
import { PosterFrame, PosterHeroHeader } from './PosterHeader';

interface ScheduleViewProps {
  schedule: ScheduleGrid;
  settings: AppSettings;
  frameColorHex: string;
  homework: HomeworkItem[];
  onOpenGradebookForSubject: (subjectName: string) => void;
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
  const [newHabitText, setNewHabitText] = useState('');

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
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      // Ignore clipboard failure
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
        title="Расписание уроков"
        badgeText={settings.className}
        frameColorHex={frameColorHex}
        animationIntensity={effectiveIntensity}
      />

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
            innerClassName="px-5 py-4 space-y-3.5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-b from-[#BCE8FC] to-[#E5F6FE] dark:from-slate-800 dark:to-slate-800 border-2 border-[#1D4ED8] dark:border-slate-600 flex items-center justify-center shrink-0">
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
                <div className="min-w-0">
                  <div className="text-xs text-[#475569] dark:text-slate-400 flex flex-wrap items-center gap-2">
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
                  <div className="text-sm sm:text-base font-extrabold text-[#0E2954] dark:text-white truncate">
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
                  const joinUrl =
                    (targetSubj && settings.subjectLinks[targetSubj]) ||
                    settings.defaultMeetingUrl;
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
              const subjectEntries = Object.entries(settings.subjectLinks || {}).filter(
                ([, url]) => Boolean(url && url.trim())
              );
              const customEntries = (settings.customLinks || []).filter((l) =>
                Boolean(l.url && l.url.trim())
              );
              const hasAny =
                Boolean(settings.defaultMeetingUrl?.trim()) ||
                subjectEntries.length > 0 ||
                customEntries.length > 0;
              if (!hasAny) return null;

              return (
                <div className="pt-3 border-t border-[#DCE8F5] dark:border-slate-800 flex items-center gap-2 overflow-x-auto pb-0.5">
                  <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0">
                    Мои ссылки:
                  </span>
                  {settings.defaultMeetingUrl?.trim() && (
                    <a
                      href={settings.defaultMeetingUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE135] border-2 border-[#0E2954]/40 text-xs font-extrabold text-[#0E2954] hover:brightness-95 whitespace-nowrap shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Общий урок 5М
                    </a>
                  )}
                  {subjectEntries.map(([subjName, url]) => {
                    const st = getSubjectStyle(subjName, settings.subjectColors);
                    return (
                      <a
                        key={`link-${subjName}`}
                        href={url.trim()}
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
                      href={lnk.url}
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
                    Уроки сегодня:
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
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b-[2.5px] border-[#1D4ED8] dark:border-slate-700">
                  <th className="w-36 sm:w-40 py-2.5 px-2.5 bg-gradient-to-b from-[#BCE8FC] to-[#E3F5FE] dark:from-slate-800 dark:to-slate-900 border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700 text-center">
                    <span className="inline-block w-full py-1 px-3 rounded-full bg-[#FFE135] border-2 border-[#D97706]/35 font-display font-extrabold text-lg text-[#0E2954]">
                      Время
                    </span>
                  </th>
                  {visibleDays.map((day, idx) => {
                    const isToday = day.key === todayKey;
                    return (
                      <th
                        key={day.key}
                        className={`py-3 px-3 text-center ${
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
                          <span className="font-display font-black text-xl text-[#0E2954] dark:text-white">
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
                        className={`py-3 px-2.5 border-r-[2.5px] border-[#1D4ED8] dark:border-slate-700 text-center align-middle ${
                          isCurrentTime
                            ? 'bg-[#FEF3C7] dark:bg-amber-950/40'
                            : 'bg-white dark:bg-slate-900'
                        }`}
                      >
                        <span className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-slate-200 whitespace-nowrap">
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

            <form onSubmit={handleAddChecklistItem} className="flex gap-2">
              <input
                type="text"
                value={newHabitText}
                onChange={(e) => setNewHabitText(e.target.value)}
                placeholder="Добавить свой пункт подготовки (например: положить линейку)..."
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
              />
              <motion.button
                type="submit"
                whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                disabled={!newHabitText.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-45 cursor-pointer whitespace-nowrap"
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

            <div className="flex-1 max-w-lg bg-[#FFFDF2] dark:bg-slate-900 border-[3px] border-[#38761D] dark:border-emerald-600 rounded-[2rem] p-1 shadow-sm">
              <div className="border-2 border-[#D9A736] rounded-[1.7rem] px-5 sm:px-9 py-3.5 text-center relative">
                <div className="flex items-center justify-center gap-3">
                  <span aria-hidden="true" className="text-[#38761D] dark:text-emerald-400 text-lg leading-none">
                    ✦
                  </span>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-2xl sm:text-3xl font-bold text-[#0E2954] dark:text-white leading-relaxed"
                    style={{
                      fontFamily: '"Amiri", "Traditional Arabic", "Geeza Pro", serif',
                    }}
                  >
                    {settings.duaArabic}
                  </p>
                  <span aria-hidden="true" className="text-[#38761D] dark:text-emerald-400 text-lg leading-none">
                    ✦
                  </span>
                </div>
                <p className="mt-0.5 font-display font-bold text-sm sm:text-base text-[#0E2954] dark:text-slate-200">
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
      <AnimatePresence>
        {focusedLesson && (
          <motion.div
            initial={shouldAnimate ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={shouldAnimate ? { opacity: 0 } : undefined}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#112A56]/35 backdrop-blur-xs"
          >
            <motion.div
              initial={shouldAnimate ? { opacity: 0, scale: 0.94, y: 12 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, scale: 0.96, y: 8 } : undefined}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-full max-w-md p-1.5 rounded-[2rem] border-[2.5px] border-[#1D4ED8] shadow-xl"
              style={{ backgroundColor: frameColorHex }}
            >
              <div className="bg-white dark:bg-slate-900 border-[3px] border-[#0E2954] dark:border-slate-700 rounded-[1.6rem] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#475569] dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {focusedLesson.dayLabel} ·{' '}
                      <span className="font-mono-tabular">{focusedLesson.slotLabel}</span>
                    </p>
                    <h3 className="mt-1 font-display font-black text-2xl text-[#0E2954] dark:text-white">
                      {focusedLesson.subject}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedLesson(null)}
                    className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Закрыть"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
                    Ссылка на онлайн-урок (Zoom / Google Meet / Телемост)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={lessonLinkDraft}
                      onChange={(e) => setLessonLinkDraft(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="flex-1 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSubjectLink(focusedLesson.subject, lessonLinkDraft.trim())
                      }
                      className="px-3 py-2 text-xs font-bold bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      Сохранить
                    </button>
                  </div>
                  {lessonLinkDraft.trim() && (
                    <a
                      href={lessonLinkDraft.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Подключиться к уроку
                    </a>
                  )}
                </div>

                <div className="mt-3 p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Быстро записать ДЗ по предмету «{focusedLesson.subject}»
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={quickHwText}
                      onChange={(e) => setQuickHwText(e.target.value)}
                      placeholder="Например: стр. 24, задание 3"
                      className="flex-1 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      disabled={!quickHwText.trim()}
                      onClick={() => {
                        onQuickAddHomework(focusedLesson.subject, quickHwText.trim());
                        setQuickHwText('');
                        setFocusedLesson(null);
                      }}
                      className="px-3 py-2 text-xs font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      В ДЗ
                    </button>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-end gap-3">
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
    </div>
  );
};
