import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Calculator,
  CheckCircle2,
  FileImage,
  GraduationCap,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { SheetTabInfo } from '../services/googleSheets';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import { PosterFrame } from './PosterHeader';
import { NotebookAchievements } from './NotebookAchievements';
import { ReportCardModal } from './ReportCardModal';
import {
  calculateTargetAdvice,
  extractNumericGrades,
  extractStudentSubjectSummary,
  filterClass5MSubjects,
  getGradeChipStyle,
  parseSheetLayout,
  SheetSectionExtracted,
} from '../utils/gradebookParser';
import {
  computeStudentAchievements,
  SubjectSummaryRecord,
} from '../utils/studentAnalytics';

interface GradebookDiaryViewProps {
  sheets: SheetTabInfo[];
  studentNames: Array<{ rowIdx: number; name: string }>;
  myStudentName: string;
  onSelectMyName: (name: string) => void;
  getCachedOrFetchSheet: (sheet: SheetTabInfo) => Promise<string[][]>;
  cachedSheetCount: number;
  sheetCacheMap: Record<string, string[][]>;
  onOpenSubjectSheet: (sheet: SheetTabInfo, quarterLabel?: string) => void;
  onOpenFinalGrades: () => void;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
  frameColorHex?: string;
}

const QUARTER_TABS = ['1 четверть', '2 четверть', '3 четверть', '4 четверть'] as const;
type DiaryFilter = 'all' | 'graded' | 'boost';

export const GradebookDiaryView: React.FC<GradebookDiaryViewProps> = ({
  sheets,
  studentNames,
  myStudentName,
  onSelectMyName,
  getCachedOrFetchSheet,
  sheetCacheMap,
  onOpenSubjectSheet,
  onOpenFinalGrades,
  enableAnimations = true,
  animationIntensity = 'playful',
  borderStyle = 'poster',
  frameColorHex = '#FFD43B',
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !enableAnimations || prefersReduced ? 'off' : animationIntensity;
  const shouldAnimate = effectiveIntensity !== 'off';
  const isPlayful = effectiveIntensity === 'playful';

  const subjectSheets = useMemo(
    () => filterClass5MSubjects(sheets),
    [sheets]
  );

  const finalSheet = useMemo(
    () => sheets.find((s) => /итогов/i.test(s.title)) || null,
    [sheets]
  );

  const [isLoadingAll, setIsLoadingAll] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [loadErrors, setLoadErrors] = useState(0);
  const [selectedQuarter, setSelectedQuarter] = useState<string>('1 четверть');
  const [diaryFilter, setDiaryFilter] = useState<DiaryFilter>('all');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [showDatesOnChips, setShowDatesOnChips] = useState(true);
  const [studentPickerQuery, setStudentPickerQuery] = useState('');
  const [simSubjectTitle, setSimSubjectTitle] = useState<string | null>(null);
  const [simAddedGrades, setSimAddedGrades] = useState<number[]>([]);
  const [showReportModal, setShowReportModal] = useState(false);

  // Batch load missing subject sheets when diary is opened and student is selected
  useEffect(() => {
    if (!myStudentName || subjectSheets.length === 0) return;

    let cancelled = false;
    const loadMissing = async () => {
      const missing = subjectSheets.filter(
        (s) => !sheetCacheMap[String(s.sheetId)]
      );
      setLoadedCount(subjectSheets.length - missing.length);
      if (missing.length === 0) return;

      setIsLoadingAll(true);
      setLoadErrors(0);

      let completed = subjectSheets.length - missing.length;
      let errCount = 0;
      const batchSize = 4;

      for (let i = 0; i < missing.length; i += batchSize) {
        if (cancelled) break;
        const batch = missing.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (sheet) => {
            try {
              await getCachedOrFetchSheet(sheet);
            } catch {
              errCount++;
            } finally {
              completed++;
              if (!cancelled) {
                setLoadedCount(completed);
                setLoadErrors(errCount);
              }
            }
          })
        );
      }

      if (!cancelled) {
        setIsLoadingAll(false);
      }
    };

    loadMissing();
    return () => {
      cancelled = true;
    };
  }, [myStudentName, subjectSheets, sheetCacheMap, getCachedOrFetchSheet]);

  // Determine which quarters are open across all loaded subject sheets
  const quarterAvailability = useMemo(() => {
    const openMap: Record<string, boolean> = {
      '1 четверть': false,
      '2 четверть': false,
      '3 четверть': false,
      '4 четверть': false,
    };
    for (const s of subjectSheets) {
      const rows = sheetCacheMap[String(s.sheetId)];
      if (!rows) continue;
      const layout = parseSheetLayout(rows);
      if (layout.isSubjectQuarterSheet) {
        for (const sec of layout.sections) {
          if (sec.hasGrades && sec.label in openMap) {
            openMap[sec.label] = true;
          }
        }
      }
    }
    return openMap;
  }, [subjectSheets, sheetCacheMap]);

  // Auto-select the latest open quarter once sheets finish loading
  useEffect(() => {
    const latestOpen = [...QUARTER_TABS]
      .reverse()
      .find((q) => quarterAvailability[q]);
    if (latestOpen) {
      setSelectedQuarter((prev) =>
        quarterAvailability[prev] ? prev : latestOpen
      );
    }
  }, [quarterAvailability]);

  // Extract student summary per subject for selectedQuarter
  const subjectCards = useMemo(() => {
    if (!myStudentName) return [];
    const results: Array<{
      sheet: SheetTabInfo;
      isLoaded: boolean;
      summary: SheetSectionExtracted | null;
    }> = [];

    for (const sheet of subjectSheets) {
      const rows = sheetCacheMap[String(sheet.sheetId)];
      if (!rows) {
        results.push({ sheet, isLoaded: false, summary: null });
        continue;
      }
      const summary = extractStudentSubjectSummary(
        rows,
        myStudentName,
        selectedQuarter
      );
      results.push({ sheet, isLoaded: true, summary });
    }
    return results;
  }, [myStudentName, subjectSheets, sheetCacheMap, selectedQuarter]);

  // Overall totals across all loaded subjects for selectedQuarter
  const overallTotals = useMemo(() => {
    let sumAvg = 0;
    let avgSubjects = 0;
    const counts = { '5': 0, '4': 0, '3': 0, '2': 0, hwDone: 0, hwMissed: 0, absent: 0 };
    let totalGrades = 0;

    for (const item of subjectCards) {
      if (!item.summary) continue;
      counts['5'] += item.summary.counts['5'];
      counts['4'] += item.summary.counts['4'];
      counts['3'] += item.summary.counts['3'];
      counts['2'] += item.summary.counts['2'];
      counts.hwDone += item.summary.counts.hwDone;
      counts.hwMissed += item.summary.counts.hwMissed;
      counts.absent += item.summary.counts.absent;
      totalGrades +=
        item.summary.counts['5'] +
        item.summary.counts['4'] +
        item.summary.counts['3'] +
        item.summary.counts['2'];
      if (item.summary.average !== null) {
        sumAvg += item.summary.average;
        avgSubjects++;
      }
    }

    return {
      overallAvg: avgSubjects > 0 ? sumAvg / avgSubjects : null,
      gradedSubjectCount: avgSubjects,
      totalGrades,
      counts,
    };
  }, [subjectCards]);

  const studentRecords = useMemo<SubjectSummaryRecord[]>(() => {
    return subjectCards
      .filter((item) => item.summary !== null)
      .map((item) => ({
        subject: item.sheet.title,
        sheetId: item.sheet.sheetId,
        quarterLabel: item.summary!.sectionLabel,
        average: item.summary!.average,
        counts: item.summary!.counts,
        entries: item.summary!.entries,
        teacherLine: item.summary!.teacherLine,
      }));
  }, [subjectCards]);

  const achievements = useMemo(
    () => computeStudentAchievements(studentRecords),
    [studentRecords]
  );

  const filteredCards = useMemo(() => {
    let list = subjectCards;
    if (subjectSearch.trim()) {
      const q = subjectSearch.trim().toLowerCase();
      list = list.filter((item) => item.sheet.title.toLowerCase().includes(q));
    }
    if (diaryFilter === 'graded') {
      list = list.filter(
        (item) => item.summary && item.summary.entries.length > 0
      );
    } else if (diaryFilter === 'boost') {
      list = list.filter(
        (item) =>
          item.summary &&
          item.summary.average !== null &&
          item.summary.average < 4.5
      );
    }
    return list;
  }, [subjectCards, subjectSearch, diaryFilter]);

  const filteredStudentNames = useMemo(() => {
    if (!studentPickerQuery.trim()) return studentNames;
    const q = studentPickerQuery.trim().toLowerCase();
    return studentNames.filter((s) => s.name.toLowerCase().includes(q));
  }, [studentNames, studentPickerQuery]);

  if (!myStudentName) {
    return (
      <motion.div
        initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={borderStyle}
          innerClassName="p-6 sm:p-8 space-y-5"
        >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border border-[#112A56]/20 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6 text-[#112A56] dark:text-amber-300" />
          </div>
          <div>
            <h2 className="font-display font-black text-xl sm:text-2xl text-[#112A56] dark:text-white">
              Выберите себя в списке класса 5М
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475569] dark:text-slate-400">
              После выбора приложение автоматически соберёт все ваши оценки, домашние задания и средний балл по каждому предмету на одной странице.
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={studentPickerQuery}
            onChange={(e) => setStudentPickerQuery(e.target.value)}
            placeholder="Введите имя или фамилию..."
            className="w-full pl-9 pr-9 py-2.5 text-sm bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#112A56] dark:text-white focus:outline-none focus:border-[#112A56]"
          />
          {studentPickerQuery && (
            <button
              type="button"
              onClick={() => setStudentPickerQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#112A56] cursor-pointer"
              aria-label="Очистить поиск"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredStudentNames.map((stu) => (
            <motion.button
              key={stu.rowIdx}
              type="button"
              whileHover={shouldAnimate ? { y: -2, scale: 1.02 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
              onClick={() => onSelectMyName(stu.name)}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border-2 border-[#DCE8F5] dark:border-slate-700 hover:border-[#1D4ED8] hover:bg-[#E5F4FC]/60 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
            >
              <span className="font-semibold text-sm text-[#112A56] dark:text-white truncate">
                {stu.name}
              </span>
              <ArrowRight className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            </motion.button>
          ))}
        </div>
        </PosterFrame>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Personal Diary Summary Card */}
      <motion.div
        initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
      >
        <PosterFrame
          frameColorHex={frameColorHex}
          borderStyle={borderStyle}
          innerClassName="p-5 sm:p-6 space-y-5"
        >
        {/* Student Identity + Quarter Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border border-[#112A56]/20 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-[#112A56] dark:text-amber-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-black text-xl sm:text-2xl text-[#112A56] dark:text-white">
                  {myStudentName}
                </h2>
                <button
                  type="button"
                  onClick={() => onSelectMyName('')}
                  className="text-xs font-semibold text-[#0891D1] hover:underline cursor-pointer"
                >
                  сменить ученика
                </button>
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Сводка по всем предметам за выбранную четверть · Класс 5М
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUARTER_TABS.map((qLabel) => {
              const isOpen = quarterAvailability[qLabel];
              const isActive = selectedQuarter === qLabel;
              if (!isOpen && !isLoadingAll) {
                return (
                  <button
                    key={qLabel}
                    type="button"
                    disabled
                    title="Четверть ещё не открыта"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl capitalize bg-[#F1F5F9]/80 dark:bg-slate-800/40 text-[#94A3B8] dark:text-slate-500 border border-dashed border-[#CBD5E1] dark:border-slate-700 cursor-not-allowed opacity-75 whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3 h-3" />
                    <span>{qLabel}</span>
                  </button>
                );
              }
              return (
                <button
                  key={qLabel}
                  type="button"
                  onClick={() => setSelectedQuarter(qLabel)}
                  className={`relative px-3.5 py-1.5 text-xs font-bold rounded-xl capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-white dark:text-[#112A56]'
                      : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#334E7B] dark:text-slate-200 hover:bg-[#E2E8F0]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldAnimate ? 'diary-quarter-pill' : undefined}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#112A56] dark:bg-[#FFD43B]"
                    />
                  )}
                  <span className="relative z-10">{qLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Loading Progress Bar while fetching subjects in background */}
        {isLoadingAll && (
          <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#112A56] dark:text-slate-200">
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0891D1]" />
                Загружаем все предметы...
              </span>
              <span className="font-mono-tabular">
                {loadedCount} из {subjectSheets.length}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E2E8F0] dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-[#0891D1] transition-all duration-300"
                style={{
                  width: `${
                    subjectSheets.length > 0
                      ? Math.round((loadedCount / subjectSheets.length) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {loadErrors > 0 && (
          <p className="text-xs text-[#B45309] dark:text-amber-300">
            Не удалось загрузить листов: {loadErrors}. Попробуйте нажать «Обновить».
          </p>
        )}

        {/* Overall Quarter KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
            <div className="text-xs font-semibold text-[#475569] dark:text-slate-400">
              Общий средний балл
            </div>
            <div className="mt-1 font-mono-tabular font-black text-2xl sm:text-3xl text-[#112A56] dark:text-white">
              {overallTotals.overallAvg !== null
                ? overallTotals.overallAvg.toFixed(2)
                : '—'}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
            <div className="text-xs font-semibold text-[#475569] dark:text-slate-400">
              Предметов с оценками
            </div>
            <div className="mt-1 font-mono-tabular font-bold text-2xl text-[#112A56] dark:text-white">
              {overallTotals.gradedSubjectCount}
              <span className="text-sm font-semibold text-[#64748B]">
                {' '}
                / {subjectSheets.length}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
            <div className="text-xs font-semibold text-[#475569] dark:text-slate-400">
              Оценки (5 / 4 / 3 / 2)
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-tabular text-xs font-bold">
              <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#166534]">
                5: {overallTotals.counts['5']}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] text-[#075985]">
                4: {overallTotals.counts['4']}
              </span>
              {overallTotals.counts['3'] > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E]">
                  3: {overallTotals.counts['3']}
                </span>
              )}
              {overallTotals.counts['2'] > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#FEE2E2] text-[#991B1B]">
                  2: {overallTotals.counts['2']}
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
            <div className="text-xs font-semibold text-[#475569] dark:text-slate-400">
              ДЗ и пропуски
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-tabular text-xs font-bold">
              <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857]">
                ДЗ ✅ {overallTotals.counts.hwDone}
              </span>
              {overallTotals.counts.hwMissed > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#B91C1C]">
                  ДЗ ❌ {overallTotals.counts.hwMissed}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-[#F3E8FF] text-[#6B21A8]">
                Н {overallTotals.counts.absent}
              </span>
            </div>
          </div>
        </div>

        {/* Diary Filters Toolbar */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="relative min-w-0 sm:min-w-[200px] flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder="Найти предмет..."
                className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#112A56] dark:text-white focus:outline-none focus:border-[#112A56]"
              />
              {subjectSearch && (
                <button
                  type="button"
                  onClick={() => setSubjectSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#64748B] cursor-pointer"
                  aria-label="Сбросить поиск"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl max-w-full">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'graded', label: 'С оценками' },
                  { id: 'boost', label: 'Подтянуть (< 4.5)' },
                ] as { id: DiaryFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDiaryFilter(f.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    diaryFilter === f.id
                      ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDatesOnChips((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showDatesOnChips
                  ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1]'
                  : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-300'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Показывать даты
            </button>

            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              disabled={studentRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] hover:brightness-95 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileImage className="w-3.5 h-3.5" />
              Карточка-отчёт (iPad)
            </button>

            {finalSheet && (
              <button
                type="button"
                onClick={onOpenFinalGrades}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#112A56] text-white dark:bg-sky-600 hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Итоговые за четверть
              </button>
            )}
          </div>
        </div>
        </PosterFrame>
      </motion.div>

      {/* School-Notebook Styled Student Achievements */}
      {studentRecords.length > 0 && (
        <NotebookAchievements
          achievements={achievements}
          enableAnimations={enableAnimations}
        />
      )}

      {/* Per-Subject Cards Grid */}
      {filteredCards.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-[#D4E3F0] dark:border-slate-800 rounded-3xl p-10 text-center">
          <BookOpen className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
          <p className="font-display font-bold text-base text-[#112A56] dark:text-white">
            Подходящих предметов не найдено
          </p>
          <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
            Попробуйте сбросить фильтр или выбрать другую четверть.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCards.map(({ sheet, isLoaded, summary }, idx) => {
            const numericEntries = summary
              ? summary.entries.filter((e) => e.kind === 'grade')
              : [];
            const isSimOpen = simSubjectTitle === sheet.title;
            const currentNums = summary
              ? extractNumericGrades(summary.entries.map((e) => e.value))
              : [];
            const combinedNums = [...currentNums, ...simAddedGrades];
            const simulatedAvg =
              combinedNums.length > 0
                ? combinedNums.reduce((a, b) => a + b, 0) / combinedNums.length
                : null;
            const advice = summary
              ? isSimOpen && simAddedGrades.length > 0
                ? calculateTargetAdvice(combinedNums.map(String))
                : summary.advice
              : null;

            return (
              <motion.div
                key={sheet.sheetId}
                initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                whileHover={
                  shouldAnimate
                    ? isPlayful
                      ? { y: -3, scale: 1.01 }
                      : { y: -1 }
                    : undefined
                }
                transition={{
                  duration: 0.2,
                  delay: shouldAnimate ? Math.min(0.28, idx * 0.025) : 0,
                }}
                className="bg-white dark:bg-slate-900 border-[2.5px] border-[#1D4ED8]/45 dark:border-slate-700 hover:border-[#1D4ED8] dark:hover:border-slate-500 rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors shadow-2xs"
              >
                <div className="space-y-3">
                  {/* Card Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display font-extrabold text-base sm:text-lg text-[#112A56] dark:text-white truncate">
                        {sheet.title}
                      </h3>
                      {summary?.teacherLine && (
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                          {summary.teacherLine}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono-tabular font-black text-2xl leading-none ${
                          summary?.average === null || summary?.average === undefined
                            ? 'text-[#94A3B8]'
                            : summary.average >= 4.5
                            ? 'text-[#166534] dark:text-emerald-400'
                            : summary.average >= 3.5
                            ? 'text-[#075985] dark:text-sky-400'
                            : summary.average >= 2.5
                            ? 'text-[#92400E] dark:text-amber-400'
                            : 'text-[#991B1B] dark:text-red-400'
                        }`}
                      >
                        {!isLoaded
                          ? '...'
                          : summary?.average !== null &&
                            summary?.average !== undefined
                          ? summary.average.toFixed(2)
                          : '—'}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                        ср. балл
                      </div>
                    </div>
                  </div>

                  {/* Target Advice + Counts */}
                  {isLoaded && summary && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      {advice && (
                        <span
                          className={`font-semibold ${
                            advice.status === 'excellent'
                              ? 'text-[#166534] dark:text-emerald-400'
                              : advice.status === 'to-five'
                              ? 'text-[#0891D1] dark:text-sky-400'
                              : advice.status === 'to-four'
                              ? 'text-[#B45309] dark:text-amber-400'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {advice.message}
                        </span>
                      )}
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px] text-[#475569] dark:text-slate-400">
                        {summary.counts.hwDone > 0 && (
                          <span className="text-[#047857] dark:text-emerald-400 font-bold">
                            ДЗ ✅ {summary.counts.hwDone}
                          </span>
                        )}
                        {summary.counts.hwMissed > 0 && (
                          <span className="text-[#B91C1C] dark:text-red-400 font-bold">
                            ДЗ ❌ {summary.counts.hwMissed}
                          </span>
                        )}
                        {summary.counts.absent > 0 && (
                          <span className="text-[#6B21A8] dark:text-purple-400 font-bold">
                            Н {summary.counts.absent}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Grades List (with optional dates right below each chip) */}
                  {!isLoaded ? (
                    <div className="h-10 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 animate-pulse" />
                  ) : numericEntries.length === 0 ? (
                    <div className="py-2.5 px-3 rounded-xl bg-[#F8FBFE] dark:bg-slate-800/50 text-xs text-[#64748B] dark:text-slate-400">
                      {summary && summary.entries.length > 0
                        ? `За ${selectedQuarter} есть только отметки ДЗ/посещаемости (${summary.entries.length})`
                        : `Оценок за ${selectedQuarter} пока нет`}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-start gap-1.5">
                      {numericEntries.map((entry, eIdx) => (
                        <div
                          key={`${entry.colIdx}-${eIdx}`}
                          className="inline-flex flex-col items-center"
                          title={entry.label}
                        >
                          <span
                            className={`min-w-[30px] text-center px-2 py-0.5 rounded-lg text-xs sm:text-sm font-mono-tabular ${getGradeChipStyle(
                              entry.value
                            )}`}
                          >
                            {entry.value}
                          </span>
                          {showDatesOnChips &&
                            (entry.dateLabel || entry.subLabel) && (
                              <span className="mt-0.5 text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 max-w-[54px] truncate">
                                {entry.dateLabel || entry.subLabel}
                              </span>
                            )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Optional Inline Grade Simulator ("Что если получу...") */}
                  <AnimatePresence>
                    {isSimOpen && (
                      <motion.div
                        initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                        className="overflow-hidden"
                      >
                        <div className="p-3 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800 border border-[#FFD43B] space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#112A56] dark:text-white">
                              Калькулятор «Что если получу...»
                            </span>
                            <span className="font-mono-tabular font-bold text-[#0891D1]">
                              {simulatedAvg !== null
                                ? `Станет: ${simulatedAvg.toFixed(2)}`
                                : '—'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[5, 4, 3, 2].map((g) => (
                              <button
                                key={g}
                                type="button"
                                onClick={() =>
                                  setSimAddedGrades((prev) => [...prev, g])
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular cursor-pointer ${getGradeChipStyle(
                                  String(g)
                                )}`}
                              >
                                +{g}
                              </button>
                            ))}
                            {simAddedGrades.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSimAddedGrades([])}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Сбросить ({simAddedGrades.join(', ')})
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSimOpen) {
                        setSimSubjectTitle(null);
                        setSimAddedGrades([]);
                      } else {
                        setSimSubjectTitle(sheet.title);
                        setSimAddedGrades([]);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      isSimOpen
                        ? 'bg-[#FFF4C2] text-[#112A56]'
                        : 'text-[#475569] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                    }`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    Что если получу...
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenSubjectSheet(sheet, selectedQuarter)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#0891D1] hover:bg-[#E5F4FC] dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    Весь журнал
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <ReportCardModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        studentName={myStudentName}
        quarterLabel={selectedQuarter}
        records={studentRecords}
        frameColorHex={frameColorHex}
        enableAnimations={enableAnimations}
      />
    </div>
  );
};
