import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AnimationIntensity, ThemeConfig } from '../data/schoolData';

interface SchoolBackdropProps {
  theme: ThemeConfig;
  showDecorations: boolean;
  enableAnimations: boolean;
  animationIntensity?: AnimationIntensity;
}

export const SchoolBackdrop: React.FC<SchoolBackdropProps> = ({
  theme,
  showDecorations,
  enableAnimations,
  animationIntensity = 'playful',
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !enableAnimations || prefersReduced ? 'off' : animationIntensity;
  const animateFloat = effectiveIntensity !== 'off';
  const isPlayful = effectiveIntensity === 'playful';
  const strokeMain = theme.isDark ? '#93C5FD' : '#0E2954';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 print:hidden"
    >
      {/* Base theme canvas */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{ backgroundColor: theme.canvasBg }}
      />

      {/* Diagonal sky-blue sweep matching the poster */}
      <div
        className="absolute -top-20 -right-24 w-[72vw] h-[85vh] opacity-90 transition-all duration-300"
        style={{ background: theme.washGradient }}
      />

      {/* Warm golden-cream organic blobs on left & bottom-left */}
      <div
        className="absolute top-[18%] -left-24 w-[420px] h-[420px] rounded-full opacity-75"
        style={{ background: theme.glowColor }}
      />
      <div
        className="absolute -bottom-28 left-[10%] w-[520px] h-[380px] rounded-full opacity-55"
        style={{ background: theme.glowColor }}
      />

      {showDecorations && (
        <>
          {/* Top-left Paper Airplane with curly dashed trail & Pencil with motion lines */}
          <motion.svg
            className="hidden lg:block absolute top-20 left-3 xl:left-6 w-28 xl:w-32 h-40 opacity-90"
            viewBox="0 0 135 165"
            fill="none"
            animate={
              animateFloat
                ? isPlayful
                  ? { y: [0, -9, 0], rotate: [0, 2.5, 0] }
                  : { y: [0, -5, 0] }
                : undefined
            }
            transition={
              animateFloat
                ? { duration: isPlayful ? 4.4 : 6, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            {/* Curly dashed flight path */}
            <path
              d="M6 102 C 22 96, 36 104, 30 88 C 24 72, 12 82, 22 92 C 34 102, 56 68, 70 46"
              stroke={strokeMain}
              strokeWidth="2.5"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            {/* Paper plane */}
            <path
              d="M114 16 L54 44 L76 54 L114 16 Z"
              fill="#FFFFFF"
              stroke={strokeMain}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M114 16 L76 54 L82 74 L114 16 Z"
              fill="#BAE6FD"
              stroke={strokeMain}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Motion splash lines around pencil */}
            <line x1="64" y1="90" x2="78" y2="82" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
            <line x1="72" y1="106" x2="88" y2="104" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
            <line x1="22" y1="142" x2="36" y2="148" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
            {/* Tilted Yellow Pencil with Red Eraser */}
            <g transform="translate(26, 94) rotate(-32)">
              <rect
                x="0"
                y="14"
                width="20"
                height="44"
                rx="2"
                fill="#FBBF24"
                stroke={strokeMain}
                strokeWidth="2.5"
              />
              <line x1="7" y1="14" x2="7" y2="58" stroke="#D97706" strokeWidth="1.5" />
              <line x1="13" y1="14" x2="13" y2="58" stroke="#D97706" strokeWidth="1.5" />
              <rect
                x="0"
                y="9"
                width="20"
                height="5"
                fill="#E2E8F0"
                stroke={strokeMain}
                strokeWidth="2"
              />
              <rect
                x="0"
                y="0"
                width="20"
                height="10"
                rx="4"
                fill="#EF4444"
                stroke={strokeMain}
                strokeWidth="2.5"
              />
              <polygon
                points="0,58 20,58 10,76"
                fill="#FDE68A"
                stroke={strokeMain}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <polygon points="7,70 13,70 10,76" fill={strokeMain} />
            </g>
          </motion.svg>

          {/* Top-right Gold Outlined Star & Tilted Open Book */}
          <motion.svg
            className="hidden lg:block absolute top-20 right-3 xl:right-7 w-28 xl:w-32 h-44 opacity-90"
            viewBox="0 0 130 180"
            fill="none"
            animate={
              animateFloat
                ? isPlayful
                  ? { y: [0, 8, 0], rotate: [0, -2, 0] }
                  : { y: [0, 5, 0] }
                : undefined
            }
            transition={
              animateFloat
                ? { duration: isPlayful ? 4.8 : 6.4, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            {/* Star + motion accents */}
            <path
              d="M84 12 L90 27 L106 29 L94 39 L97 55 L84 47 L71 55 L74 39 L62 29 L78 27 Z"
              fill="#FFFDF5"
              stroke="#FBBF24"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <line x1="88" y1="74" x2="104" y2="62" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="100" y1="86" x2="112" y2="82" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
            <line x1="40" y1="84" x2="54" y2="92" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
            {/* Tilted Open Book */}
            <g transform="translate(16, 98) rotate(-14)">
              <path
                d="M6 16 C22 9, 40 11, 48 20 L48 60 C38 53, 22 51, 6 58 Z"
                fill="#FFFFFF"
                stroke={strokeMain}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M90 16 C74 9, 56 11, 48 20 L48 60 C58 53, 74 51, 90 58 Z"
                fill="#E0F2FE"
                stroke={strokeMain}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <line x1="16" y1="28" x2="38" y2="27" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="16" y1="38" x2="38" y2="37" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="16" y1="48" x2="34" y2="47" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="58" y1="27" x2="80" y2="28" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="58" y1="37" x2="80" y2="38" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="58" y1="47" x2="76" y2="48" stroke={strokeMain} strokeWidth="2.2" strokeLinecap="round" />
            </g>
          </motion.svg>

          {/* Left-middle Decorative Star + Leaf flourish on extra wide screens */}
          <motion.svg
            className="hidden xl:block absolute top-[48%] left-5 w-16 h-20 opacity-80"
            viewBox="0 0 64 80"
            fill="none"
            animate={
              isPlayful ? { scale: [1, 1.07, 1], rotate: [0, 4, 0] } : undefined
            }
            transition={
              isPlayful
                ? { duration: 5.2, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            <path
              d="M32 6 L36 18 L48 20 L38 28 L41 40 L32 33 L23 40 L26 28 L16 20 L28 18 Z"
              fill="#FEF08A"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="58" r="5" fill="#4CAF50" stroke={strokeMain} strokeWidth="1.8" />
            <circle cx="48" cy="64" r="4" fill="#38BDF8" stroke={strokeMain} strokeWidth="1.8" />
          </motion.svg>

          {/* Right-middle Mosque Silhouette with Twin Minarets & Crescent Moon */}
          <motion.svg
            className="hidden xl:block absolute top-[43%] right-4 w-28 h-40 opacity-85"
            viewBox="0 0 124 164"
            fill="none"
            animate={isPlayful ? { y: [0, -4, 0] } : undefined}
            transition={
              isPlayful
                ? { duration: 6.5, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            {/* Crescent */}
            <path
              d="M62 12 C52 16, 51 28, 60 32 C51 31, 44 21, 50 12 C54 7, 59 7, 62 12 Z"
              fill={theme.isDark ? '#FBBF24' : '#0E2954'}
            />
            {/* Spire & central dome */}
            <line x1="62" y1="36" x2="62" y2="52" stroke={strokeMain} strokeWidth="3" strokeLinecap="round" />
            <path
              d="M34 86 C34 52, 90 52, 90 86 L90 134 L34 134 Z"
              fill={strokeMain}
            />
            {/* Left minaret */}
            <rect x="16" y="70" width="9" height="64" fill={strokeMain} rx="2" />
            <polygon points="14,70 20.5,50 27,70" fill={strokeMain} />
            <rect x="14" y="84" width="13" height="4" fill={strokeMain} rx="1" />
            {/* Right minaret */}
            <rect x="99" y="70" width="9" height="64" fill={strokeMain} rx="2" />
            <polygon points="97,70 103.5,50 110,70" fill={strokeMain} />
            <rect x="97" y="84" width="13" height="4" fill={strokeMain} rx="1" />
            {/* Side domes */}
            <path d="M25 102 C25 90, 38 90, 38 102 L38 134 L25 134 Z" fill={strokeMain} />
            <path d="M86 102 C86 90, 99 90, 99 102 L99 134 L86 134 Z" fill={strokeMain} />
            {/* Archway */}
            <path
              d="M53 134 L53 106 C53 96, 71 96, 71 106 L71 134 Z"
              fill={theme.isDark ? '#0B1528' : '#E3F4FD'}
            />
          </motion.svg>

          {/* Bottom-left Stack of 3 Books with Yellow Rays */}
          <motion.svg
            className="hidden lg:block absolute bottom-6 left-4 xl:left-6 w-36 h-28 opacity-95"
            viewBox="0 0 154 120"
            fill="none"
            animate={isPlayful ? { y: [0, -4, 0] } : undefined}
            transition={
              isPlayful
                ? { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            {/* Motion rays */}
            <line x1="128" y1="36" x2="144" y2="26" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <line x1="132" y1="54" x2="149" y2="52" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <line x1="128" y1="72" x2="144" y2="79" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <g transform="translate(6, 12)">
              {/* Bottom orange-gold book */}
              <rect x="8" y="64" width="110" height="23" rx="4" fill="#FBBF24" stroke={strokeMain} strokeWidth="2.8" />
              <rect x="16" y="69" width="94" height="10" rx="2" fill="#FFFBEB" />
              {/* Middle green book */}
              <rect x="14" y="41" width="102" height="23" rx="4" fill="#22C55E" stroke={strokeMain} strokeWidth="2.8" />
              <rect x="22" y="46" width="86" height="10" rx="2" fill="#DCFCE7" />
              {/* Top blue book */}
              <rect x="4" y="18" width="112" height="23" rx="4" fill="#0EA5E9" stroke={strokeMain} strokeWidth="2.8" />
              <rect x="14" y="23" width="92" height="10" rx="2" fill="#E0F2FE" />
            </g>
          </motion.svg>

          {/* Bottom-right Blue Backpack with Orange Rays */}
          <motion.svg
            className="hidden lg:block absolute bottom-6 right-4 xl:right-6 w-32 h-32 opacity-95"
            viewBox="0 0 135 130"
            fill="none"
            animate={isPlayful ? { y: [0, 4, 0], rotate: [0, -1.5, 0] } : undefined}
            transition={
              isPlayful
                ? { duration: 5.8, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
          >
            {/* Motion rays */}
            <line x1="10" y1="58" x2="24" y2="66" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <line x1="6" y1="80" x2="22" y2="82" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <line x1="12" y1="102" x2="26" y2="96" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            {/* Top handle */}
            <path
              d="M54 28 C54 15, 86 15, 86 28"
              stroke={strokeMain}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Main backpack body */}
            <rect
              x="34"
              y="28"
              width="72"
              height="84"
              rx="24"
              fill="#0EA5E9"
              stroke={strokeMain}
              strokeWidth="3"
            />
            {/* Front pocket */}
            <rect
              x="44"
              y="62"
              width="52"
              height="38"
              rx="12"
              fill="#38BDF8"
              stroke={strokeMain}
              strokeWidth="2.5"
            />
            {/* Yellow badge/flap */}
            <rect
              x="54"
              y="42"
              width="32"
              height="11"
              rx="4"
              fill="#FBBF24"
              stroke={strokeMain}
              strokeWidth="2.2"
            />
            {/* Side pocket */}
            <path
              d="M106 72 C115 74, 116 94, 106 98"
              fill="#0284C7"
              stroke={strokeMain}
              strokeWidth="2.5"
            />
          </motion.svg>
        </>
      )}
    </div>
  );
};
