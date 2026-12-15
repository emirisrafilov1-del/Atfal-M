import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';

interface PosterHeroHeaderProps {
  title: string;
  badgeText: string;
  subtitle?: string;
  frameColorHex: string;
  animationIntensity?: AnimationIntensity;
  compact?: boolean;
}

export const PosterHeroHeader: React.FC<PosterHeroHeaderProps> = ({
  title,
  badgeText,
  subtitle,
  frameColorHex,
  animationIntensity = 'playful',
  compact = false,
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = animationIntensity !== 'off' && !prefersReduced;
  const isPlayful = animationIntensity === 'playful' && !prefersReduced;

  return (
    <motion.section
      initial={shouldAnimate ? { opacity: 0, y: 10, scale: 0.98 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`${compact ? 'pt-1.5 sm:pt-2 pb-1' : 'pt-2 sm:pt-3 pb-1.5 sm:pb-2'} w-full min-w-0 flex flex-col items-center`}
    >
      <div className="relative w-full max-w-2xl min-w-0 flex flex-col items-center">
        {/* Open Book & Olive Leaves perched on top */}
        <motion.div
          animate={isPlayful ? { y: [0, -3, 0] } : undefined}
          transition={
            isPlayful
              ? { duration: 4.5, repeat: Infinity, ease: 'easeInOut' }
              : undefined
          }
          className={`relative z-10 ${compact ? '-mb-3.5 sm:-mb-4' : '-mb-4 sm:-mb-5'} flex items-end justify-center gap-1 sm:gap-1.5`}
        >
          <svg
            className={`${compact ? 'w-7 h-5 sm:w-9 sm:h-6' : 'w-8 h-6 sm:w-11 sm:h-8'} text-[#2E7D32] dark:text-emerald-400 shrink-0 -mr-1 mb-1`}
            viewBox="0 0 48 34"
            fill="none"
          >
            <path
              d="M44 28 C28 24, 16 16, 6 4"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M30 22 C18 22, 16 14, 24 12 C30 11, 33 17, 30 22 Z"
              fill="#4CAF50"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M21 15 C11 14, 10 7, 17 6 C22 5, 24 11, 21 15 Z"
              fill="#66BB6A"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M36 26 C31 31, 22 30, 22 24 C23 20, 31 21, 36 26 Z"
              fill="#388E3C"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
          </svg>

          <svg
            className={`${compact ? 'w-16 h-10 sm:w-20 sm:h-13' : 'w-18 h-12 sm:w-24 sm:h-16'} drop-shadow-xs shrink-0`}
            viewBox="0 0 110 72"
            fill="none"
          >
            <path
              d="M8 20 C24 10, 44 12, 55 24 L55 62 C42 52, 22 50, 8 58 Z"
              fill="#FFFFFF"
              stroke="#0E2954"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M102 20 C86 10, 66 12, 55 24 L55 62 C68 52, 88 50, 102 58 Z"
              fill="#E0F2FE"
              stroke="#0E2954"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M12 58 L55 64 L98 58"
              stroke="#1D4ED8"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="18" y1="28" x2="43" y2="27" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="18" y1="38" x2="43" y2="37" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="18" y1="48" x2="39" y2="47" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="67" y1="27" x2="92" y2="28" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="67" y1="37" x2="92" y2="38" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="71" y1="47" x2="92" y2="48" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          <svg
            className={`${compact ? 'w-7 h-5 sm:w-9 sm:h-6' : 'w-8 h-6 sm:w-11 sm:h-8'} text-[#2E7D32] dark:text-emerald-400 shrink-0 -ml-1 mb-1 scale-x-[-1]`}
            viewBox="0 0 48 34"
            fill="none"
          >
            <path
              d="M44 28 C28 24, 16 16, 6 4"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M30 22 C18 22, 16 14, 24 12 C30 11, 33 17, 30 22 Z"
              fill="#4CAF50"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M21 15 C11 14, 10 7, 17 6 C22 5, 24 11, 21 15 Z"
              fill="#66BB6A"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M36 26 C31 31, 22 30, 22 24 C23 20, 31 21, 36 26 Z"
              fill="#388E3C"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
          </svg>
        </motion.div>

        {/* Wide Sky-Blue Oval Title Banner */}
        <div
          className="w-full p-1 sm:p-1.5 rounded-[1.85rem] sm:rounded-[999px] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 shadow-sm transition-colors duration-300"
          style={{ backgroundColor: frameColorHex }}
        >
          <div
            className={`bg-gradient-to-b from-[#BCE8FC] via-[#E5F6FE] to-[#BCE8FC] dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-[3px] border-[#0E2954] dark:border-slate-700 rounded-[1.55rem] sm:rounded-[999px] px-4 sm:px-10 md:px-12 ${
              compact ? 'pt-4 pb-5 sm:pt-5 sm:pb-6' : 'pt-5 pb-6 sm:pt-6 sm:pb-8'
            } text-center`}
          >
            <h1
              className={`font-display font-black ${
                compact
                  ? 'text-xl sm:text-3xl md:text-4xl'
                  : 'text-[1.45rem] min-[390px]:text-[1.75rem] sm:text-4xl md:text-5xl'
              } leading-tight tracking-tight text-[#0E2954] dark:text-white [text-wrap:balance] break-words`}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-[11px] sm:text-sm font-semibold text-[#1D4ED8] dark:text-sky-300">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Overlapping Golden Dashed Capsule with Olive Sprigs */}
        <div className="-mt-5 relative z-10 flex items-center justify-center gap-2">
          <svg
            className="w-7 h-7 sm:w-8 sm:h-8 text-[#2E7D32] dark:text-emerald-400 shrink-0"
            viewBox="0 0 32 32"
            fill="none"
          >
            <path
              d="M28 24 C18 22, 11 16, 6 6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M18 19 C10 18, 8 12, 14 11 C18 11, 20 15, 18 19 Z"
              fill="#4CAF50"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M12 13 C6 11, 5 6, 11 5 C14 5, 15 9, 12 13 Z"
              fill="#66BB6A"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
          </svg>

          <motion.div
            whileHover={shouldAnimate ? { scale: 1.06, rotate: -1 } : undefined}
            whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="inline-flex items-center justify-center border-[3px] border-[#0E2954] dark:border-amber-300 rounded-full p-1 shadow-sm"
            style={{ backgroundColor: frameColorHex }}
          >
            <span
              className={`border-2 border-dashed border-[#D97706]/70 rounded-full ${
                compact ? 'px-5 py-0.5 text-base sm:text-lg' : 'px-6 py-0.5 text-xl sm:text-2xl'
              } font-display font-black text-[#0E2954] whitespace-nowrap`}
            >
              {badgeText}
            </span>
          </motion.div>

          <svg
            className="w-7 h-7 sm:w-8 sm:h-8 text-[#2E7D32] dark:text-emerald-400 shrink-0 scale-x-[-1]"
            viewBox="0 0 32 32"
            fill="none"
          >
            <path
              d="M28 24 C18 22, 11 16, 6 6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M18 19 C10 18, 8 12, 14 11 C18 11, 20 15, 18 19 Z"
              fill="#4CAF50"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
            <path
              d="M12 13 C6 11, 5 6, 11 5 C14 5, 15 9, 12 13 Z"
              fill="#66BB6A"
              stroke="#0E2954"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      </div>
    </motion.section>
  );
};

interface PosterFrameProps {
  children: React.ReactNode;
  frameColorHex: string;
  borderStyle?: BorderStyle;
  className?: string;
  innerClassName?: string;
}

export const PosterFrame: React.FC<PosterFrameProps> = ({
  children,
  frameColorHex,
  borderStyle = 'poster',
  className = '',
  innerClassName = '',
}) => {
  if (borderStyle === 'classic') {
    return (
      <div
        className={`w-full min-w-0 bg-white dark:bg-slate-900 border-[2.5px] border-[#112A56] dark:border-slate-700 rounded-3xl shadow-xs ${className} ${innerClassName}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`w-full min-w-0 p-1 sm:p-2 rounded-[1.5rem] sm:rounded-[2rem] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 shadow-sm transition-colors duration-300 ${className}`}
      style={{ backgroundColor: frameColorHex }}
    >
      <div
        className={`min-w-0 bg-white dark:bg-slate-900 border-[2.5px] sm:border-[3px] border-[#1D4ED8] dark:border-slate-700 rounded-[1.2rem] sm:rounded-[1.55rem] overflow-hidden ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
