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
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = animationIntensity !== 'off' && !prefersReduced;

  return (
    <motion.section
      initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="w-full min-w-0 pt-0.5 pb-1"
    >
      <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#FFFDF5]/95 dark:bg-slate-900/90 border-2 border-[#0E2954]/15 dark:border-slate-700 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <span
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 border-[#0E2954]/80 dark:border-amber-300/70 flex items-center justify-center shrink-0 shadow-2xs"
            style={{ backgroundColor: frameColorHex }}
            aria-hidden="true"
          >
            <svg className="w-5 h-5" viewBox="0 0 110 72" fill="none">
              <path
                d="M10 20 C26 10, 44 12, 55 24 L55 62 C42 52, 24 50, 10 58 Z"
                fill="#FFFFFF"
                stroke="#0E2954"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M100 20 C84 10, 66 12, 55 24 L55 62 C68 52, 86 50, 100 58 Z"
                fill="#E0F2FE"
                stroke="#0E2954"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M14 58 L55 64 L96 58"
                stroke="#1D4ED8"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="min-w-0">
            <h1 className="font-display font-black text-base sm:text-xl leading-tight tracking-tight text-[#0E2954] dark:text-white truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-300 truncate leading-tight">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <span
          className="px-2.5 sm:px-3 py-1 rounded-full border-2 border-[#0E2954]/80 dark:border-amber-300/70 font-display font-black text-[11px] sm:text-xs text-[#0E2954] whitespace-nowrap shrink-0 shadow-2xs"
          style={{ backgroundColor: frameColorHex }}
        >
          {badgeText}
        </span>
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
