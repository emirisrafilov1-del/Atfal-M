import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Crown,
  ExternalLink,
  Flame,
  GraduationCap,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { INITIAL_SCHEDULE_5M, SCHOOL_DAYS } from '../data/schoolData';
import { StaffRoleType } from '../services/chatFirebase';
import {
  getCachedSheetValuesSync,
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
  preloadSheetsInBatches,
} from '../services/gradebookCache';
import { SheetTabInfo } from '../services/googleSheets';
import { filterClass5MSubjects } from '../utils/gradebookParser';
import {
  buildStudentSubjectRecords,
  computeClassLeaderboard,
  computeStudentAchievements,
  StudentAchievement,
  SubjectSummaryRecord,
  summarizeStudentRecords,
} from '../utils/studentAnalytics';

export interface ProfileCardData {
  kind: 'student' | StaffRoleType;
  displayName: string;
  fullName?: string;
  initials: string;
  avatarBgClass?: string;
  className: string;
  roleTitle: string;
  subject?: string;
  description?: string;
  hasToken?: boolean;
  /** Optional DM button handler (shown only when current user can message this person) */
  onMessageClick?: () => void;
  messageButtonLabel?: string;
  /** Optional jump to gradebook/subject handler */
  onOpenJournal?: (subjectHint?: string) => void;
}

interface UserProfileCardModalProps {
  profile: ProfileCardData | null;
  onClose: () => void;
  shouldAnimate?: boolean;
}

interface StudentAcademicStats {
  rank: number | null;
  totalStudents: number;
  overallAvg: number | null;
  fives: number;
  fours: number;
  threes: number;
  twos: number;
  hwDone: number;
  hwMissed: number;
  hwPct: number | null;
  absences: number;
  bestSubject: SubjectSummaryRecord | null;
  weakSubject: SubjectSummaryRecord | null;
  records: SubjectSummaryRecord[];
  achievements: StudentAchievement[];
}

interface StaffInsightStats {
  weeklyLessons: number;
  teachingDays: string[];
  classAvgForSubject: number | null;
  topStudentName: string | null;
  topStudentAvg: number | null;
  studentsGraded: number;
}

const ROLE_THEMES: Record<
  ProfileCardData['kind'],
  {
    headerGrad: string;
    borderCls: string;
    badgeCls: string;
    ringCls: string;
    avatarFallback: string;
    Icon: typeof GraduationCap;
    tagline: string;
    chips: string[];
  }
> = {
  student: {
    headerGrad: 'from-[#0EA5E9] via-[#3B82F6] to-[#1D4ED8]',
    borderCls: 'border-[#1D4ED8]/50 dark:border-sky-400/50',
    badgeCls:
      'bg-[#E0F2FE] dark:bg-sky-950/70 text-[#0369A1] dark:text-sky-200 border-[#7DD3FC] dark:border-sky-700',
    ringCls: 'ring-[#FFE135]',
    avatarFallback: 'bg-sky-500 text-white',
    Icon: GraduationCap,
    tagline: 'Ученик класса',
    chips: ['Онлайн-школа', 'Дневник и ДЗ', 'Общий чат'],
  },
  ustaz_m: {
    headerGrad: 'from-[#0E2954] via-[#1D4ED8] to-[#2563EB]',
    borderCls: 'border-[#0E2954] dark:border-sky-400/60',
    badgeCls:
      'bg-[#DBEAFE] dark:bg-blue-950/70 text-[#1E3A8A] dark:text-sky-200 border-[#93C5FD] dark:border-blue-700',
    ringCls: 'ring-[#FFD43B]',
    avatarFallback: 'bg-[#1D4ED8] text-white',
    Icon: BookOpen,
    tagline: 'Преподаватель · Устаз',
    chips: ['Уроки и разбор', 'Личные вопросы', 'Проверка ДЗ'],
  },
  ustaz_f: {
    headerGrad: 'from-[#0F766E] via-[#0D9488] to-[#0284C7]',
    borderCls: 'border-[#0F766E]/80 dark:border-teal-400/60',
    badgeCls:
      'bg-[#CCFBF1] dark:bg-teal-950/70 text-[#115E59] dark:text-teal-200 border-[#5EEAD4] dark:border-teal-700',
    ringCls: 'ring-[#FFE135]',
    avatarFallback: 'bg-teal-600 text-white',
    Icon: BookOpen,
    tagline: 'Преподаватель · Устаза',
    chips: ['Уроки и разбор', 'Личные вопросы', 'Проверка ДЗ'],
  },
  classLead: {
    headerGrad: 'from-[#B45309] via-[#D97706] to-[#F59E0B]',
    borderCls: 'border-[#D97706] dark:border-amber-400/70',
    badgeCls:
      'bg-[#FEF3C7] dark:bg-amber-950/70 text-[#92400E] dark:text-amber-200 border-[#FCD34D] dark:border-amber-600',
    ringCls: 'ring-white',
    avatarFallback: 'bg-amber-500 text-[#0E2954]',
    Icon: Crown,
    tagline: 'Классная руководительница',
    chips: ['Куратор класса', 'Расписание и связь', 'Объявления'],
  },
  moderator: {
    headerGrad: 'from-[#4338CA] via-[#6366F1] to-[#10B981]',
    borderCls: 'border-[#4F46E5] dark:border-indigo-400/60',
    badgeCls:
      'bg-[#EEF2FF] dark:bg-indigo-950/70 text-[#3730A3] dark:text-indigo-200 border-[#A5B4FC] dark:border-indigo-700',
    ringCls: 'ring-[#6EE7B7]',
    avatarFallback: 'bg-indigo-600 text-white',
    Icon: ShieldCheck,
    tagline: 'Модератор чата и платформы',
    chips: ['Порядок в чате', 'Тех. помощь', 'Поддержка'],
  },
};

function getScoreTier(avg: number | null): {
  label: string;
  colorCls: string;
  bgCls: string;
} {
  if (avg === null) {
    return {
      label: 'Нет оценок',
      colorCls: 'text-slate-600 dark:text-slate-300',
      bgCls: 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
    };
  }
  if (avg >= 4.5) {
    return {
      label: 'Отличник',
      colorCls: 'text-emerald-700 dark:text-emerald-300',
      bgCls: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700',
    };
  }
  if (avg >= 3.8) {
    return {
      label: 'Хорошист',
      colorCls: 'text-sky-700 dark:text-sky-300',
      bgCls: 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700',
    };
  }
  if (avg >= 3.0) {
    return {
      label: 'Старается',
      colorCls: 'text-amber-700 dark:text-amber-300',
      bgCls: 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700',
    };
  }
  return {
    label: 'Нужна помощь',
    colorCls: 'text-rose-700 dark:text-rose-300',
    bgCls: 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700',
  };
}

function getGradeBarColor(avg: number | null): string {
  if (avg === null) return 'bg-slate-300 dark:bg-slate-600';
  if (avg >= 4.5) return 'bg-emerald-500';
  if (avg >= 3.8) return 'bg-sky-500';
  if (avg >= 3.0) return 'bg-amber-500';
  return 'bg-rose-500';
}

function computeScheduleForSubject(subjectRaw?: string): {
  weeklyLessons: number;
  teachingDays: string[];
} {
  if (!subjectRaw) return { weeklyLessons: 0, teachingDays: [] };
  const tokens = subjectRaw
    .split(/[,/·]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return { weeklyLessons: 0, teachingDays: [] };

  let weeklyLessons = 0;
  const daysSet = new Set<string>();
  for (const row of Object.values(INITIAL_SCHEDULE_5M)) {
    for (const day of SCHOOL_DAYS) {
      const cell = (row[day.key] || '').trim().toLowerCase();
      if (!cell) continue;
      if (tokens.some((tok) => cell.includes(tok) || tok.includes(cell))) {
        weeklyLessons++;
        daysSet.add(day.shortLabel);
      }
    }
  }
  return { weeklyLessons, teachingDays: Array.from(daysSet) };
}

function findMatchedLeaderboardRank(
  leaderboard: ReturnType<typeof computeClassLeaderboard>,
  studentName: string
): number | null {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9]+/gi, ' ')
      .trim();
  const target = norm(studentName);
  const targetParts = target.split(/\s+/).filter(Boolean);

  for (let i = 0; i < leaderboard.length; i++) {
    const rowNorm = norm(leaderboard[i].name);
    if (
      rowNorm === target ||
      (targetParts.length >= 2 &&
        targetParts.every((p) => rowNorm.includes(p))) ||
      (targetParts.length === 1 && rowNorm.includes(targetParts[0]))
    ) {
      return i + 1;
    }
  }
  return null;
}

export const UserProfileCardModal: React.FC<UserProfileCardModalProps> = ({
  profile,
  onClose,
  shouldAnimate = true,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'subjects'>('overview');
  const [loadingStats, setLoadingStats] = useState(false);
  const [studentStats, setStudentStats] = useState<StudentAcademicStats | null>(
    null
  );
  const [staffStats, setStaffStats] = useState<StaffInsightStats | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setActiveTab('overview');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profile, onClose]);

  useEffect(() => {
    if (!profile) {
      setStudentStats(null);
      setStaffStats(null);
      setStatsError(false);
      return;
    }

    let cancelled = false;
    const isStudent = profile.kind === 'student';
    const schedInfo = !isStudent
      ? computeScheduleForSubject(profile.subject)
      : { weeklyLessons: 0, teachingDays: [] };

    if (!isStudent) {
      setStaffStats({
        weeklyLessons: schedInfo.weeklyLessons,
        teachingDays: schedInfo.teachingDays,
        classAvgForSubject: null,
        topStudentName: null,
        topStudentAvg: null,
        studentsGraded: 0,
      });
    }

    if (!isStudent && !profile.subject) {
      setLoadingStats(false);
      return;
    }

    const loadGradebookStats = async () => {
      setLoadingStats(true);
      setStatsError(false);
      try {
        const cfg = loadSavedSheetConfig();
        const meta = await getOrFetchSpreadsheetMeta(cfg.spreadsheetId, {
          useOAuth: Boolean(profile.hasToken),
          forceRefresh: false,
        });
        if (cancelled) return;
        const sheets: SheetTabInfo[] = filterClass5MSubjects(meta.sheets);
        if (sheets.length === 0) {
          setLoadingStats(false);
          return;
        }

        const cachedMap: Record<string, string[][]> = {};
        const missing: SheetTabInfo[] = [];
        for (const s of sheets) {
          const cached = getCachedSheetValuesSync(cfg.spreadsheetId, s.sheetId);
          if (cached) {
            cachedMap[String(s.sheetId)] = cached;
          } else {
            missing.push(s);
          }
        }

        const allRows =
          missing.length > 0
            ? {
                ...cachedMap,
                ...(await preloadSheetsInBatches(cfg.spreadsheetId, missing, {
                  useOAuth: Boolean(profile.hasToken),
                  forceRefresh: false,
                  batchSize: 4,
                })),
              }
            : cachedMap;

        if (cancelled) return;

        if (isStudent) {
          const targetName = profile.fullName || profile.displayName;
          const records = buildStudentSubjectRecords(sheets, allRows, targetName);
          const summary = summarizeStudentRecords(records);
          const achievements = computeStudentAchievements(records);
          const leaderboard = computeClassLeaderboard(sheets, allRows);
          const rank = findMatchedLeaderboardRank(leaderboard, targetName);

          const graded = records
            .filter((r) => r.average !== null)
            .sort((a, b) => (b.average ?? 0) - (a.average ?? 0));

          setStudentStats({
            rank,
            totalStudents: leaderboard.length,
            overallAvg: summary.overallAvg,
            fives: summary.counts['5'],
            fours: summary.counts['4'],
            threes: summary.counts['3'],
            twos: summary.counts['2'],
            hwDone: summary.counts.hwDone,
            hwMissed: summary.counts.hwMissed,
            hwPct: summary.hwPct,
            absences: summary.counts.absent,
            bestSubject: graded[0] || null,
            weakSubject:
              graded.length > 1 ? graded[graded.length - 1] : null,
            records,
            achievements,
          });
        } else if (profile.subject) {
          const tokens = profile.subject
            .split(/[,/·]+/)
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
          const matchingSheets = sheets.filter((sh) => {
            const lt = sh.title.toLowerCase();
            return tokens.some((tok) => lt.includes(tok) || tok.includes(lt));
          });
          if (matchingSheets.length > 0) {
            const subjBoard = computeClassLeaderboard(matchingSheets, allRows);
            const avgs = subjBoard
              .map((r) => r.avgGrade)
              .filter((v): v is number => v !== null);
            const classAvgForSubject =
              avgs.length > 0
                ? avgs.reduce((a, b) => a + b, 0) / avgs.length
                : null;
            const top = subjBoard.find((r) => r.avgGrade !== null) || null;
            setStaffStats({
              weeklyLessons: schedInfo.weeklyLessons,
              teachingDays: schedInfo.teachingDays,
              classAvgForSubject,
              topStudentName: top ? top.name : null,
              topStudentAvg: top ? top.avgGrade : null,
              studentsGraded: avgs.length,
            });
          }
        }
      } catch {
        if (!cancelled) setStatsError(true);
      } finally {
        if (!cancelled) setLoadingStats(false);
      }
    };

    loadGradebookStats();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const theme = profile ? ROLE_THEMES[profile.kind] : ROLE_THEMES.student;
  const RoleIcon = theme.Icon;
  const scoreTier = useMemo(
    () => getScoreTier(studentStats?.overallAvg ?? null),
    [studentStats?.overallAvg]
  );

  const earnedAchievements = useMemo(
    () => (studentStats?.achievements || []).filter((a) => a.earned),
    [studentStats?.achievements]
  );

  const firstSubjectHint = profile?.subject
    ? profile.subject.split(/[,/·]+/)[0]?.trim()
    : undefined;

  return (
    <AnimatePresence>
      {profile && (
        <motion.div
          key="profile-card-backdrop"
          initial={shouldAnimate ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={shouldAnimate ? { opacity: 0 } : undefined}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] bg-[#0B1528]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            key="profile-card-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Карточка: ${profile.displayName}`}
            initial={
              shouldAnimate ? { opacity: 0, scale: 0.9, y: 20 } : false
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              shouldAnimate ? { opacity: 0, scale: 0.92, y: 14 } : undefined
            }
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-[390px] max-h-[88dvh] flex flex-col rounded-3xl overflow-hidden bg-[#FFFDF5] dark:bg-slate-900 border-2 shadow-2xl ${theme.borderCls}`}
          >
            {/* Accent Banner Header */}
            <div
              className={`relative h-24 bg-gradient-to-br ${theme.headerGrad} px-4 pt-3 flex items-start justify-between shrink-0`}
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-white text-[10.5px] font-black tracking-wide">
                  <RoleIcon className="w-3.5 h-3.5" />
                  {profile.className}
                </span>
                {profile.kind === 'student' && studentStats?.rank && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFE135] text-[#0E2954] text-[10.5px] font-black shadow-xs">
                    <Trophy className="w-3 h-3" />#{studentStats.rank} из{' '}
                    {studentStats.totalStudents}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть карточку"
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
              <Sparkles
                aria-hidden="true"
                className="w-14 h-14 text-white/15 absolute right-10 -bottom-2 pointer-events-none"
              />
            </div>

            {/* Scrollable Card Body */}
            <div className="px-4 sm:px-5 pb-4 -mt-9 relative overflow-y-auto flex-1 min-h-0">
              <div className="flex items-end justify-between gap-2.5">
                <div
                  className={`w-[72px] h-[72px] rounded-2xl border-4 border-[#FFFDF5] dark:border-slate-900 ring-2 ${theme.ringCls} shadow-lg flex items-center justify-center text-2xl font-display font-black shrink-0 ${
                    profile.avatarBgClass || theme.avatarFallback
                  }`}
                >
                  {profile.initials}
                </div>
                <div className="mb-1 flex flex-col items-end gap-1 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${theme.badgeCls}`}
                  >
                    <RoleIcon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{profile.roleTitle}</span>
                  </span>
                  {profile.kind === 'student' && studentStats && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${scoreTier.bgCls} ${scoreTier.colorCls}`}
                    >
                      <Star className="w-2.5 h-2.5 fill-current" />
                      {scoreTier.label}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-2.5">
                <h3 className="font-display font-black text-lg sm:text-xl text-[#0E2954] dark:text-white leading-tight break-words">
                  {profile.displayName}
                </h3>
                {profile.fullName && profile.fullName !== profile.displayName && (
                  <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {profile.fullName}
                  </p>
                )}
                <p className="mt-1 text-xs font-semibold text-[#475569] dark:text-slate-300 leading-snug">
                  {profile.description || theme.tagline}
                </p>
              </div>

              {/* STUDENT RICH ACADEMIC VIEW */}
              {profile.kind === 'student' && (
                <div className="mt-3 space-y-3">
                  {/* Switch Tabs */}
                  {studentStats && studentStats.records.length > 0 && (
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E5F6FE]/70 dark:bg-slate-800 border border-[#CBD8E6]/70 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setActiveTab('overview')}
                        className={`py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                          activeTab === 'overview'
                            ? 'bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white shadow-2xs'
                            : 'text-[#475569] dark:text-slate-400'
                        }`}
                      >
                        Успеваемость
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('subjects')}
                        className={`py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                          activeTab === 'subjects'
                            ? 'bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white shadow-2xs'
                            : 'text-[#475569] dark:text-slate-400'
                        }`}
                      >
                        Предметы ({studentStats.records.length})
                      </button>
                    </div>
                  )}

                  {loadingStats && !studentStats && (
                    <div className="py-6 flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#475569] dark:text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] dark:text-sky-400" />
                      <span>Загружаем оценки и рейтинг...</span>
                    </div>
                  )}

                  {!loadingStats && statsError && !studentStats && (
                    <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-xs font-semibold text-[#475569] dark:text-slate-300 text-center">
                      Оценки из журнала сейчас недоступны — откройте вкладку «Журнал».
                    </div>
                  )}

                  {studentStats && activeTab === 'overview' && (
                    <>
                      {/* 4-Metric KPI Grid */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-[#1D4ED8] dark:text-sky-400" />
                            Средний балл
                          </div>
                          <div className="mt-0.5 text-xl font-display font-black font-mono-tabular text-[#0E2954] dark:text-white">
                            {studentStats.overallAvg !== null
                              ? studentStats.overallAvg.toFixed(2)
                              : '—'}
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${getGradeBarColor(
                                studentStats.overallAvg
                              )}`}
                              style={{
                                width: `${
                                  studentStats.overallAvg !== null
                                    ? Math.min(
                                        100,
                                        Math.round(
                                          (studentStats.overallAvg / 5) * 100
                                        )
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            Домашние (ДЗ)
                          </div>
                          <div className="mt-0.5 text-xl font-display font-black font-mono-tabular text-emerald-700 dark:text-emerald-300">
                            {studentStats.hwPct !== null
                              ? `${studentStats.hwPct}%`
                              : '—'}
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{
                                width: `${studentStats.hwPct ?? 0}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              Пятёрки
                            </div>
                            <div className="text-lg font-display font-black font-mono-tabular text-[#D97706] dark:text-amber-300">
                              {studentStats.fives}
                            </div>
                          </div>
                          <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/60 text-[#D97706] dark:text-amber-300 font-black text-sm flex items-center justify-center">
                            5
                          </span>
                        </div>

                        <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              Оценок всего
                            </div>
                            <div className="text-lg font-display font-black font-mono-tabular text-[#0E2954] dark:text-white">
                              {studentStats.fives +
                                studentStats.fours +
                                studentStats.threes +
                                studentStats.twos}
                            </div>
                          </div>
                          <span className="px-1.5 py-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-700 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                            н: {studentStats.absences}
                          </span>
                        </div>
                      </div>

                      {/* Grade Distribution Mini Pills */}
                      <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 text-[11px] font-bold font-mono-tabular">
                        <span className="text-emerald-700 dark:text-emerald-300">
                          «5»: {studentStats.fives}
                        </span>
                        <span className="text-sky-700 dark:text-sky-300">
                          «4»: {studentStats.fours}
                        </span>
                        <span className="text-amber-700 dark:text-amber-300">
                          «3»: {studentStats.threes}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          «2»: {studentStats.twos}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          ДЗ: {studentStats.hwDone}/{studentStats.hwDone + studentStats.hwMissed}
                        </span>
                      </div>

                      {/* Best Subject Spotlight */}
                      {studentStats.bestSubject && (
                        <div className="p-2.5 rounded-2xl bg-[#FFF8D6] dark:bg-amber-950/35 border border-[#FCD34D] dark:border-amber-700/70 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Flame className="w-4 h-4 text-[#D97706] dark:text-amber-300 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-[#92400E] dark:text-amber-300">
                                Сильный предмет
                              </div>
                              <div className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                                {studentStats.bestSubject.subject}
                              </div>
                            </div>
                          </div>
                          <span className="text-sm font-display font-black font-mono-tabular text-[#B45309] dark:text-amber-300 shrink-0">
                            {studentStats.bestSubject.average?.toFixed(2)}
                          </span>
                        </div>
                      )}

                      {/* Earned Achievement Badges */}
                      {earnedAchievements.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Award className="w-3.5 h-3.5 text-[#D97706]" />
                            <span>Достижения ({earnedAchievements.length})</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {earnedAchievements.map((ach) => (
                              <span
                                key={ach.id}
                                title={ach.description}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[10.5px] font-extrabold bg-white dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-white shadow-2xs"
                              >
                                <Star
                                  className="w-3 h-3 shrink-0"
                                  style={{
                                    color: ach.accentHex,
                                    fill: ach.accentHex,
                                  }}
                                />
                                {ach.title}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {studentStats && activeTab === 'subjects' && (
                    <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-0.5">
                      {studentStats.records.map((rec) => {
                        const pct =
                          rec.average !== null
                            ? Math.min(100, Math.round((rec.average / 5) * 100))
                            : 0;
                        return (
                          <div
                            key={rec.subject}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-800/85 border border-[#DCE8F5] dark:border-slate-700 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                                {rec.subject}
                              </span>
                              <span className="text-xs font-mono-tabular font-black text-[#1D4ED8] dark:text-sky-300 shrink-0">
                                {rec.average !== null
                                  ? rec.average.toFixed(2)
                                  : '—'}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${getGradeBarColor(
                                  rec.average
                                )}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              <span>
                                «5»: {rec.counts['5']} · «4»: {rec.counts['4']} · «3»: {rec.counts['3']}
                              </span>
                              <span>
                                ДЗ: {rec.counts.hwDone}/
                                {rec.counts.hwDone + rec.counts.hwMissed}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!loadingStats &&
                    !statsError &&
                    studentStats &&
                    studentStats.records.length === 0 && (
                      <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-xs font-semibold text-[#475569] dark:text-slate-300 text-center">
                        Оценки для этого ученика пока не найдены в журнале.
                      </div>
                    )}
                </div>
              )}

              {/* STAFF RICH PROFILE DETAILS */}
              {profile.kind !== 'student' && (
                <div className="mt-3 space-y-2.5">
                  {profile.subject && (
                    <div className="p-2.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700 flex items-center gap-2.5">
                      <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Предмет
                        </div>
                        <div className="text-xs font-extrabold text-[#0E2954] dark:text-white break-words">
                          {profile.subject}
                        </div>
                      </div>
                    </div>
                  )}

                  {staffStats &&
                    (staffStats.weeklyLessons > 0 ||
                      staffStats.classAvgForSubject !== null) && (
                      <div className="grid grid-cols-2 gap-2">
                        {staffStats.weeklyLessons > 0 && (
                          <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700">
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <CalendarDays className="w-3 h-3 text-[#1D4ED8] dark:text-sky-400" />
                              Уроков в неделю
                            </div>
                            <div className="mt-0.5 text-lg font-display font-black font-mono-tabular text-[#0E2954] dark:text-white">
                              {staffStats.weeklyLessons}
                            </div>
                            {staffStats.teachingDays.length > 0 && (
                              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                                {staffStats.teachingDays.join(', ')}
                              </div>
                            )}
                          </div>
                        )}
                        {staffStats.classAvgForSubject !== null && (
                          <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#DCE8F5] dark:border-slate-700">
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <TrendingUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              Средний по классу
                            </div>
                            <div className="mt-0.5 text-lg font-display font-black font-mono-tabular text-emerald-700 dark:text-emerald-300">
                              {staffStats.classAvgForSubject.toFixed(2)}
                            </div>
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              {staffStats.studentsGraded} уч. с оценкой
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {staffStats?.topStudentName && (
                    <div className="p-2.5 rounded-2xl bg-[#FFF8D6] dark:bg-amber-950/35 border border-[#FCD34D] dark:border-amber-700/70 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Trophy className="w-4 h-4 text-[#D97706] dark:text-amber-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#92400E] dark:text-amber-300">
                            Лидер по предмету
                          </div>
                          <div className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                            {staffStats.topStudentName}
                          </div>
                        </div>
                      </div>
                      {staffStats.topStudentAvg !== null && (
                        <span className="text-xs font-mono-tabular font-black text-[#B45309] dark:text-amber-300 shrink-0">
                          {staffStats.topStudentAvg.toFixed(2)}
                        </span>
                      )}
                    </div>
                  )}

                  {loadingStats && profile.subject && !staffStats?.classAvgForSubject && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                      <span>Загружаем статистику предмета...</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {theme.chips.map((chip) => (
                      <span
                        key={chip}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 text-[10.5px] font-bold text-[#334E7B] dark:text-slate-300"
                      >
                        <UserCheck className="w-3 h-3 text-[#2BB656]" />
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Action Footer */}
            <div className="px-4 sm:px-5 py-3 border-t border-[#DCE8F5] dark:border-slate-800 bg-[#FFFDF5] dark:bg-slate-900 flex items-center gap-2 shrink-0">
              {profile.onMessageClick && (
                <button
                  type="button"
                  onClick={() => {
                    profile.onMessageClick?.();
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#FFE135] hover:brightness-95 border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold cursor-pointer transition-all"
                >
                  <MessageSquare className="w-4 h-4" />
                  {profile.messageButtonLabel || 'Написать'}
                </button>
              )}
              {profile.onOpenJournal && (
                <button
                  type="button"
                  onClick={() => {
                    profile.onOpenJournal?.(firstSubjectHint);
                    onClose();
                  }}
                  className={`${
                    profile.onMessageClick ? 'px-3' : 'flex-1'
                  } inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/60 border border-[#1D4ED8]/35 dark:border-sky-700 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:bg-[#D5EFFC] cursor-pointer`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Журнал
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`${
                  profile.onMessageClick || profile.onOpenJournal
                    ? 'px-3.5'
                    : 'w-full'
                } py-2.5 rounded-xl bg-white dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 text-xs font-bold text-[#0E2954] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-700 cursor-pointer`}
              >
                Закрыть
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
