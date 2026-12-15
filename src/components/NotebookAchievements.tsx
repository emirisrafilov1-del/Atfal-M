import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Award, CheckCircle2, Flame, ShieldCheck, Stamp } from 'lucide-react';
import { StudentAchievement } from '../utils/studentAnalytics';

interface NotebookAchievementsProps {
  achievements: StudentAchievement[];
  compact?: boolean;
  enableAnimations?: boolean;
}

const ACHIEVEMENT_STYLES: Record<
  StudentAchievement['id'],
  {
    Icon: typeof Award;
    earnedRing: string;
    earnedStampBg: string;
    earnedStampText: string;
    inkBorder: string;
  }
> = {
  'no-debts': {
    Icon: CheckCircle2,
    earnedRing: 'border-[#15803D] dark:border-emerald-500',
    earnedStampBg: 'bg-[#DCFCE7] dark:bg-emerald-950/70',
    earnedStampText: 'text-[#15803D] dark:text-emerald-300',
    inkBorder: 'border-[#15803D]/60 dark:border-emerald-500/60',
  },
  'five-streak': {
    Icon: Flame,
    earnedRing: 'border-[#B45309] dark:border-amber-500',
    earnedStampBg: 'bg-[#FEF3C7] dark:bg-amber-950/70',
    earnedStampText: 'text-[#B45309] dark:text-amber-300',
    inkBorder: 'border-[#B45309]/60 dark:border-amber-500/60',
  },
  stability: {
    Icon: ShieldCheck,
    earnedRing: 'border-[#1D4ED8] dark:border-sky-500',
    earnedStampBg: 'bg-[#E0F2FE] dark:bg-sky-950/70',
    earnedStampText: 'text-[#1D4ED8] dark:text-sky-300',
    inkBorder: 'border-[#1D4ED8]/60 dark:border-sky-500/60',
  },
};

export const NotebookAchievements: React.FC<NotebookAchievementsProps> = ({
  achievements,
  compact = false,
  enableAnimations = true,
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = enableAnimations && !prefersReduced;
  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <div className="notebook-grid-paper relative rounded-3xl border-2 border-[#1D4ED8]/45 dark:border-slate-700 overflow-hidden shadow-xs">
      {/* Red vertical school notebook margin line */}
      <div
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-7 sm:left-9 w-[2px] bg-[#EF4444]/40 dark:bg-red-500/30 pointer-events-none"
      />

      <div
        className={`relative z-10 pl-10 sm:pl-13 pr-4 sm:pr-5 ${
          compact ? 'py-3.5 space-y-2.5' : 'py-4 sm:py-5 space-y-3.5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#FFE135] border border-[#0E2954] text-[#0E2954] shadow-2xs">
              <Stamp className="w-4 h-4" />
            </span>
            <div>
              <h3
                className={`font-display font-black text-[#0E2954] dark:text-white leading-tight ${
                  compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                }`}
              >
                Достижения ученика
              </h3>
              {!compact && (
                <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400">
                  Школьные печати за старание, пятёрки и дисциплину ДЗ
                </p>
              )}
            </div>
          </div>

          <span className="font-mono-tabular text-xs font-extrabold px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/90 border border-[#1D4ED8]/30 dark:border-slate-600 text-[#0E2954] dark:text-amber-300">
            Получено: {earnedCount} / {achievements.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {achievements.map((ach, idx) => {
            const st = ACHIEVEMENT_STYLES[ach.id];
            const Icon = st.Icon;

            return (
              <motion.div
                key={ach.id}
                initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: shouldAnimate ? idx * 0.05 : 0,
                }}
                whileHover={
                  shouldAnimate && ach.earned
                    ? { y: -2, rotate: -0.7 }
                    : undefined
                }
                className={`relative rounded-2xl border-2 p-3 transition-colors ${
                  ach.earned
                    ? `bg-white/95 dark:bg-slate-900/90 ${st.earnedRing} shadow-2xs`
                    : 'bg-white/65 dark:bg-slate-900/55 border-dashed border-[#CBD5E1] dark:border-slate-700 opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                        ach.earned
                          ? `${st.earnedStampBg} ${st.inkBorder} ${st.earnedStampText}`
                          : 'bg-[#F1F5F9] dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700 text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`font-display font-extrabold text-sm leading-tight truncate ${
                          ach.earned
                            ? 'text-[#0E2954] dark:text-white'
                            : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        {ach.title}
                      </div>
                    </div>
                  </div>

                  {/* Ink Stamp Badge */}
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular font-black uppercase tracking-wide shrink-0 ${
                      ach.earned
                        ? `${st.earnedStampBg} ${st.inkBorder} ${st.earnedStampText} -rotate-2`
                        : 'bg-[#F1F5F9] dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700 text-[#94A3B8]'
                    }`}
                  >
                    {ach.earned ? 'ПОЛУЧЕНО' : 'ЦЕЛЬ'}
                  </span>
                </div>

                {!compact && (
                  <p className="mt-2 text-xs text-[#475569] dark:text-slate-400 leading-snug">
                    {ach.description}
                  </p>
                )}

                <div
                  className={`mt-2 pt-1.5 border-t border-dashed border-[#CBD5E1] dark:border-slate-700 text-[11px] font-semibold ${
                    ach.earned
                      ? st.earnedStampText
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {ach.progressLabel}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
