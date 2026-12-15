import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Award,
  Crown,
  EyeOff,
  Medal,
  RefreshCw,
  Search,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { SheetTabInfo } from '../services/googleSheets';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import {
  ClassLeaderboardRow,
  computeClassLeaderboard,
  maskStudentName,
} from '../utils/studentAnalytics';
import { PosterFrame } from './PosterHeader';

export type LeaderboardSortKey = 'combined' | 'avg' | 'fives' | 'hw';

interface ClassLeaderboardViewProps {
  subjectSheets: SheetTabInfo[];
  sheetCacheMap: Record<string, string[][]>;
  myStudentName: string;
  onSelectMyName?: (name: string) => void;
  isLoading: boolean;
  progress: { loaded: number; total: number };
  onRefresh: () => void;
  hideSurnames: boolean;
  onToggleHideSurnames: () => void;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
  frameColorHex?: string;
  compactEmbedded?: boolean;
}

const SORT_OPTIONS: Array<{ id: LeaderboardSortKey; label: string }> = [
  { id: 'combined', label: 'Общий топ' },
  { id: 'avg', label: 'По среднему баллу' },
  { id: 'fives', label: 'По пятёркам' },
  { id: 'hw', label: 'По дисциплине ДЗ' },
];

export const ClassLeaderboardView: React.FC<ClassLeaderboardViewProps> = ({
  subjectSheets,
  sheetCacheMap,
  myStudentName,
  onSelectMyName,
  isLoading,
  progress,
  onRefresh,
  hideSurnames,
  onToggleHideSurnames,
  enableAnimations = true,
  animationIntensity = 'playful',
  borderStyle = 'poster',
  frameColorHex = '#FFE135',
  compactEmbedded = false,
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate =
    enableAnimations && animationIntensity !== 'off' && !prefersReduced;

  const [sortKey, setSortKey] = useState<LeaderboardSortKey>('combined');
  const [searchQuery, setSearchQuery] = useState('');

  const rankedRows = useMemo<ClassLeaderboardRow[]>(() => {
    if (subjectSheets.length === 0) return [];
    const base = computeClassLeaderboard(subjectSheets, sheetCacheMap);
    return [...base].sort((a, b) => {
      if (sortKey === 'avg') {
        const diff = (b.avgGrade ?? 0) - (a.avgGrade ?? 0);
        if (diff !== 0) return diff;
        return b.fivesCount - a.fivesCount;
      }
      if (sortKey === 'fives') {
        if (b.fivesCount !== a.fivesCount) return b.fivesCount - a.fivesCount;
        return (b.avgGrade ?? 0) - (a.avgGrade ?? 0);
      }
      if (sortKey === 'hw') {
        const pctDiff = (b.hwCompletionPct ?? -1) - (a.hwCompletionPct ?? -1);
        if (pctDiff !== 0) return pctDiff;
        if (b.hwDone !== a.hwDone) return b.hwDone - a.hwDone;
        return (b.avgGrade ?? 0) - (a.avgGrade ?? 0);
      }
      if (b.disciplineScore !== a.disciplineScore) {
        return b.disciplineScore - a.disciplineScore;
      }
      return (b.avgGrade ?? 0) - (a.avgGrade ?? 0);
    });
  }, [subjectSheets, sheetCacheMap, sortKey]);

  const myRankInfo = useMemo(() => {
    if (!myStudentName) return null;
    const idx = rankedRows.findIndex(
      (r) => r.name.toLowerCase() === myStudentName.toLowerCase()
    );
    if (idx === -1) return null;
    return {
      rank: idx + 1,
      total: rankedRows.length,
      row: rankedRows[idx],
    };
  }, [rankedRows, myStudentName]);

  const topThree = useMemo(() => rankedRows.slice(0, 3), [rankedRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rankedRows
      .map((row, idx) => ({ row, rankIndex: idx }))
      .filter(({ row, rankIndex }) => {
        if (!q) return true;
        if (hideSurnames) {
          const isMe =
            Boolean(myStudentName) &&
            row.name.toLowerCase() === myStudentName.toLowerCase();
          const masked = maskStudentName(row.name, rankIndex, isMe);
          return masked.toLowerCase().includes(q) || `#${rankIndex + 1}` === q;
        }
        return row.name.toLowerCase().includes(q);
      });
  }, [rankedRows, searchQuery, hideSurnames, myStudentName]);

  const content = (
    <div className="space-y-5">
      {/* Header & Primary Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border-2 border-[#0E2954]/20 dark:border-amber-500/30 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-[#B45309] dark:text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-black text-xl sm:text-2xl text-[#0E2954] dark:text-white leading-tight">
              Таблица лидеров — Топ класса 5М
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
              Общий рейтинг по среднему баллу, пятёркам и дисциплине домашних заданий по 7 предметам
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={hideSurnames}
            onClick={onToggleHideSurnames}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              hideSurnames
                ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1] dark:text-sky-300'
                : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Скрыть фамилии</span>
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                hideSurnames
                  ? 'bg-[#0891D1] justify-end'
                  : 'bg-[#CBD5E1] dark:bg-slate-700 justify-start'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
            </span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F4FC] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Обновить
          </button>
        </div>
      </div>

      {/* Loading Progress Bar */}
      {isLoading && (
        <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0E2954] dark:text-slate-200">
            <span>Считаем рейтинг класса по всем 7 предметам...</span>
            <span className="font-mono-tabular">
              {progress.loaded} / {progress.total}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#E2E8F0] dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-[#0891D1] transition-all duration-300"
              style={{
                width: `${
                  progress.total > 0
                    ? Math.round((progress.loaded / progress.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Sort & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortKey(opt.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortKey === opt.id
                  ? 'bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white shadow-2xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0E2954] dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Найти ученика в топе..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0E2954] cursor-pointer"
              aria-label="Сбросить поиск"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Personal Rank Summary Strip */}
      {myRankInfo && (
        <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FCD34D] dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center font-mono-tabular font-black text-base text-[#0E2954] shrink-0">
              #{myRankInfo.rank}
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#0E2954] dark:text-white flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                <span>{myRankInfo.row.name}</span>
              </div>
              <div className="text-xs text-[#475569] dark:text-slate-300 font-mono-tabular">
                Место {myRankInfo.rank} из {myRankInfo.total} · Ср. балл{' '}
                {myRankInfo.row.avgGrade !== null
                  ? myRankInfo.row.avgGrade.toFixed(2)
                  : '—'}{' '}
                · ДЗ{' '}
                {myRankInfo.row.hwCompletionPct !== null
                  ? `${myRankInfo.row.hwCompletionPct}%`
                  : '—'}
              </div>
            </div>
          </div>
          <div className="text-xs font-bold text-[#92400E] dark:text-amber-300">
            {myRankInfo.rank <= 3
              ? 'Вы в тройке лидеров класса 5М!'
              : `До Топ-3 осталось ${myRankInfo.rank - 3} ${
                  myRankInfo.rank - 3 === 1 ? 'позиция' : 'позиции'
                }`}
          </div>
        </div>
      )}

      {/* Podium Top 3 */}
      {topThree.length > 0 && !searchQuery.trim() && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-end pt-1">
          {[1, 0, 2].map((podiumIdx) => {
            const stu = topThree[podiumIdx];
            if (!stu) return null;

            const isFirst = podiumIdx === 0;
            const isSecond = podiumIdx === 1;
            const isMe =
              Boolean(myStudentName) &&
              stu.name.toLowerCase() === myStudentName.toLowerCase();
            const displayName = hideSurnames
              ? maskStudentName(stu.name, podiumIdx, isMe)
              : isMe
              ? `${stu.name} (Вы)`
              : stu.name;

            const PodiumIcon = isFirst ? Crown : Medal;
            const cardOrderClass = isFirst
              ? 'order-1 md:order-2 md:pb-6'
              : isSecond
              ? 'order-2 md:order-1'
              : 'order-3';

            const surfaceClass = isFirst
              ? 'bg-gradient-to-b from-[#FFF7CC] to-[#FFFDF5] dark:from-amber-950/55 dark:to-slate-900 border-2 border-[#EAB308] dark:border-amber-500/70'
              : isSecond
              ? 'bg-gradient-to-b from-[#F1F5F9] to-white dark:from-slate-800 dark:to-slate-900 border-2 border-[#94A3B8] dark:border-slate-600'
              : 'bg-gradient-to-b from-[#FFEDD5] to-white dark:from-orange-950/35 dark:to-slate-900 border-2 border-[#EA580C]/55 dark:border-orange-700/60';

            const placeLabel = isFirst
              ? '1 место'
              : isSecond
              ? '2 место'
              : '3 место';

            return (
              <motion.div
                key={`podium-${stu.name}`}
                initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: shouldAnimate ? podiumIdx * 0.06 : 0,
                }}
                whileHover={shouldAnimate ? { y: -3 } : undefined}
                className={`${cardOrderClass} ${surfaceClass} rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 ${
                  isMe ? 'ring-2 ring-[#1D4ED8] dark:ring-sky-400' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#475569] dark:text-slate-300">
                      <PodiumIcon
                        className={`w-4 h-4 shrink-0 ${
                          isFirst
                            ? 'text-[#D97706]'
                            : isSecond
                            ? 'text-[#64748B] dark:text-slate-300'
                            : 'text-[#C2410C] dark:text-orange-400'
                        }`}
                      />
                      <span>{placeLabel}</span>
                    </div>
                    <h3 className="mt-1 font-display font-black text-base sm:text-lg text-[#0E2954] dark:text-white leading-snug truncate">
                      {displayName}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular font-black text-2xl text-[#0E2954] dark:text-white leading-none">
                      {stu.avgGrade !== null ? stu.avgGrade.toFixed(2) : '—'}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                      ср. балл
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#0E2954]/10 dark:border-slate-700/80 flex items-center justify-between text-xs font-mono-tabular text-[#334E7B] dark:text-slate-300">
                  <span>
                    «5»: <strong>{stu.fivesCount}</strong> / «4»:{' '}
                    <strong>{stu.foursCount}</strong>
                  </span>
                  <span>
                    ДЗ:{' '}
                    <strong>
                      {stu.hwCompletionPct !== null
                        ? `${stu.hwCompletionPct}%`
                        : '—'}
                    </strong>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Full Ranked Table */}
      {rankedRows.length === 0 && !isLoading ? (
        <div className="p-8 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 text-center space-y-2">
          <Award className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="font-display font-bold text-base text-[#0E2954] dark:text-white">
            Таблица лидеров пока пуста
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Нажмите «Обновить», чтобы загрузить оценки из всех 7 предметов класса 5М.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead>
              <tr className="border-b border-[#DCE8F5] dark:border-slate-800 bg-[#F1F5F9]/80 dark:bg-slate-800/70 text-[11px] font-bold text-[#475569] dark:text-slate-400">
                <th className="py-3 px-3 w-12 text-center">Место</th>
                <th className="py-3 px-3">Ученик</th>
                <th className="py-3 px-3 text-center">Средний балл</th>
                <th className="py-3 px-3 text-center">Пятёрки / Четвёрки</th>
                <th className="py-3 px-3">Выполнение ДЗ</th>
                <th className="py-3 px-3 text-right">Балл топа</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ row, rankIndex }) => {
                const isMe =
                  Boolean(myStudentName) &&
                  row.name.toLowerCase() === myStudentName.toLowerCase();
                const displayName = hideSurnames
                  ? maskStudentName(row.name, rankIndex, isMe)
                  : isMe
                  ? `${row.name} (Вы)`
                  : row.name;

                return (
                  <tr
                    key={row.name}
                    onClick={() => onSelectMyName?.(row.name)}
                    title={
                      onSelectMyName
                        ? 'Нажмите, чтобы выбрать этого ученика как «Мои оценки»'
                        : undefined
                    }
                    className={`border-b last:border-b-0 border-[#EEF2F7] dark:border-slate-800 text-xs sm:text-sm transition-colors ${
                      onSelectMyName ? 'cursor-pointer' : ''
                    } ${
                      isMe
                        ? 'bg-[#FFF9DB] dark:bg-amber-950/35 font-bold'
                        : 'hover:bg-[#F8FBFE] dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-3 px-3 text-center font-mono-tabular font-black text-[#0E2954] dark:text-white">
                      {rankIndex === 0
                        ? '🥇 1'
                        : rankIndex === 1
                        ? '🥈 2'
                        : rankIndex === 2
                        ? '🥉 3'
                        : rankIndex + 1}
                    </td>
                    <td className="py-3 px-3 text-[#0E2954] dark:text-white">
                      {displayName}
                    </td>
                    <td className="py-3 px-3 text-center font-mono-tabular">
                      <span
                        className={`font-extrabold ${
                          row.avgGrade === null
                            ? 'text-[#94A3B8]'
                            : row.avgGrade >= 4.5
                            ? 'text-[#166534] dark:text-emerald-400'
                            : row.avgGrade >= 3.5
                            ? 'text-[#075985] dark:text-sky-400'
                            : 'text-[#92400E] dark:text-amber-400'
                        }`}
                      >
                        {row.avgGrade !== null ? row.avgGrade.toFixed(2) : '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono-tabular text-[#334E7B] dark:text-slate-300">
                      {row.fivesCount} / {row.foursCount}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-24 h-2 rounded-full bg-[#E2E8F0] dark:bg-slate-700 overflow-hidden shrink-0">
                          <div
                            className={`h-full ${
                              (row.hwCompletionPct ?? 0) >= 85
                                ? 'bg-[#2BB656]'
                                : (row.hwCompletionPct ?? 0) >= 60
                                ? 'bg-[#F59E0B]'
                                : 'bg-[#EF4444]'
                            }`}
                            style={{
                              width: `${row.hwCompletionPct ?? 0}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono-tabular text-xs text-[#334E7B] dark:text-slate-300 whitespace-nowrap">
                          {row.hwCompletionPct !== null
                            ? `${row.hwCompletionPct}%`
                            : '—'}{' '}
                          ({row.hwDone}
                          {row.hwMissed > 0 ? ` / ${row.hwMissed} Х` : ''})
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-black text-[#1D4ED8] dark:text-sky-300">
                      {row.disciplineScore.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  if (compactEmbedded) {
    return content;
  }

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <PosterFrame
        frameColorHex={frameColorHex}
        borderStyle={borderStyle}
        innerClassName="p-5 sm:p-6"
      >
        {content}
      </PosterFrame>
    </motion.div>
  );
};
