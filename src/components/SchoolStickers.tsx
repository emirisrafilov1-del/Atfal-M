import React from 'react';

export interface SchoolStickerDef {
  id: string;
  label: string;
  category: 'greeting' | 'study' | 'praise' | 'school';
  bgGrad: [string, string];
  border: string;
  textColor: string;
  subText?: string;
}

export const SCHOOL_STICKERS: SchoolStickerDef[] = [
  {
    id: 'salam',
    label: 'Ассаляму\nалейкум!',
    category: 'greeting',
    bgGrad: ['#10B981', '#059669'],
    border: '#065F46',
    textColor: '#FFFFFF',
    subText: '5М',
  },
  {
    id: 'mashaallah',
    label: 'МашаАллах!',
    category: 'praise',
    bgGrad: ['#FFE135', '#F59E0B'],
    border: '#92400E',
    textColor: '#0E2954',
    subText: '✨',
  },
  {
    id: 'jazakallah',
    label: 'Джазакаллаху\nхайран!',
    category: 'greeting',
    bgGrad: ['#14B8A6', '#0284C7'],
    border: '#0F766E',
    textColor: '#FFFFFF',
    subText: '❤',
  },
  {
    id: 'barakallah',
    label: 'Баракаллаху\nфик!',
    category: 'praise',
    bgGrad: ['#8B5CF6', '#6366F1'],
    border: '#4338CA',
    textColor: '#FFFFFF',
    subText: '✦',
  },
  {
    id: 'five',
    label: 'Пятёрка!',
    category: 'praise',
    bgGrad: ['#FFD43B', '#FB923C'],
    border: '#0E2954',
    textColor: '#0E2954',
    subText: '5',
  },
  {
    id: 'well_done',
    label: 'Молодец!',
    category: 'praise',
    bgGrad: ['#38BDF8', '#1D4ED8'],
    border: '#0E2954',
    textColor: '#FFFFFF',
    subText: '★',
  },
  {
    id: 'hw_done',
    label: 'ДЗ сделано!',
    category: 'study',
    bgGrad: ['#22C55E', '#15803D'],
    border: '#14532D',
    textColor: '#FFFFFF',
    subText: '✓',
  },
  {
    id: 'study',
    label: 'Учу уроки',
    category: 'study',
    bgGrad: ['#60A5FA', '#2563EB'],
    border: '#1E3A8A',
    textColor: '#FFFFFF',
    subText: '5М',
  },
  {
    id: 'got_it',
    label: 'Понял!',
    category: 'school',
    bgGrad: ['#0EA5E9', '#0369A1'],
    border: '#0C4A6E',
    textColor: '#FFFFFF',
    subText: 'ОК',
  },
  {
    id: 'question',
    label: 'Есть вопрос',
    category: 'school',
    bgGrad: ['#FB7185', '#E11D48'],
    border: '#881337',
    textColor: '#FFFFFF',
    subText: '?',
  },
  {
    id: 'lesson_soon',
    label: 'Скоро урок!',
    category: 'school',
    bgGrad: ['#FBBF24', '#EA580C'],
    border: '#7C2D12',
    textColor: '#FFFFFF',
    subText: '!',
  },
  {
    id: 'break_time',
    label: 'Перемена!',
    category: 'school',
    bgGrad: ['#F9A8D4', '#EC4899'],
    border: '#9D174D',
    textColor: '#FFFFFF',
    subText: '☕',
  },
  {
    id: 'thanks',
    label: 'Спасибо!',
    category: 'greeting',
    bgGrad: ['#F43F5E', '#FB7185'],
    border: '#9F1239',
    textColor: '#FFFFFF',
    subText: '♡',
  },
  {
    id: 'good_luck',
    label: 'Удачи!',
    category: 'praise',
    bgGrad: ['#4F46E5', '#7C3AED'],
    border: '#312E81',
    textColor: '#FFFFFF',
    subText: '5М',
  },
];

export const SCHOOL_STICKER_MAP = new Map<string, SchoolStickerDef>(
  SCHOOL_STICKERS.map((s) => [s.id, s])
);

export function encodeStickerMessage(stickerId: string): string {
  return `[[STICKER:${stickerId}]]`;
}

export function parseStickerIdFromText(text: string): string | null {
  const m = text.trim().match(/^\[\[STICKER:([a-z0-9_]+)\]\]$/i);
  if (!m) return null;
  const id = m[1].toLowerCase();
  return SCHOOL_STICKER_MAP.has(id) ? id : null;
}

function renderStickerEmblem(id: string) {
  switch (id) {
    case 'salam':
      return (
        <g>
          <path
            d="M66 28a18 18 0 1 0 14 28.5A14 14 0 1 1 66 28Z"
            fill="#FEF08A"
            stroke="#065F46"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="30" r="3.2" fill="#FEF08A" />
          <circle cx="44" cy="35" r="2.2" fill="#A7F3D0" />
          <circle cx="94" cy="48" r="2" fill="#FFFFFF" />
        </g>
      );
    case 'mashaallah':
      return (
        <g>
          <path
            d="M60 16l6.2 13.4 14.8 1.9-10.9 10.2 2.8 14.6L60 49l-12.9 7.1 2.8-14.6L39 31.3l14.8-1.9L60 16Z"
            fill="#FFFFFF"
            stroke="#92400E"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="28" r="3" fill="#FFFBEB" />
          <circle cx="88" cy="26" r="3.5" fill="#FFFBEB" />
          <circle cx="84" cy="52" r="2.2" fill="#FEF08A" />
        </g>
      );
    case 'jazakallah':
      return (
        <g>
          <path
            d="M60 56c-14-9-22-17.5-22-26a11.5 11.5 0 0 1 20.5-7.2L60 24.5l1.5-1.7A11.5 11.5 0 0 1 82 30c0 8.5-8 17-22 26Z"
            fill="#FEF08A"
            stroke="#0F766E"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="24" r="2.8" fill="#CCFBF1" />
          <circle cx="90" cy="28" r="2.5" fill="#FFFFFF" />
        </g>
      );
    case 'barakallah':
      return (
        <g>
          <polygon
            points="60,18 68,31 83,31 74,43 79,57 60,49 41,57 46,43 37,31 52,31"
            fill="#FDE68A"
            stroke="#4338CA"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="33" cy="28" r="2.6" fill="#E0E7FF" />
          <circle cx="88" cy="26" r="3" fill="#FDE68A" />
        </g>
      );
    case 'five':
      return (
        <g>
          <path
            d="M40 30l6-12 14 9 14-9 6 12-4 10H44l-4-10Z"
            fill="#FFFBEB"
            stroke="#0E2954"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle
            cx="60"
            cy="47"
            r="16"
            fill="#FFFFFF"
            stroke="#0E2954"
            strokeWidth="3.2"
          />
          <text
            x="60"
            y="55"
            textAnchor="middle"
            fontSize="24"
            fontWeight="900"
            fill="#DC2626"
            fontFamily="system-ui, sans-serif"
          >
            5
          </text>
        </g>
      );
    case 'well_done':
      return (
        <g>
          <path
            d="M44 22h32v14c0 9.5-7 16-16 16s-16-6.5-16-16V22Z"
            fill="#FFE135"
            stroke="#0E2954"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M44 26h-7c0 9 3.5 13 8 13M76 26h7c0 9-3.5 13-8 13"
            fill="none"
            stroke="#FFE135"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect x="55" y="51" width="10" height="7" rx="2" fill="#FFE135" stroke="#0E2954" strokeWidth="2.5" />
          <rect x="46" y="57" width="28" height="6" rx="3" fill="#FFFDF5" stroke="#0E2954" strokeWidth="2.5" />
        </g>
      );
    case 'hw_done':
      return (
        <g>
          <rect
            x="38"
            y="18"
            width="44"
            height="42"
            rx="8"
            fill="#FFFFFF"
            stroke="#14532D"
            strokeWidth="3"
          />
          <path d="M46 28h28M46 36h18" stroke="#BBF7D0" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="71" cy="48" r="13" fill="#FFE135" stroke="#14532D" strokeWidth="3" />
          <path
            d="M65 48l4.2 4.2 8-8.4"
            fill="none"
            stroke="#14532D"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'study':
      return (
        <g>
          <path
            d="M28 28c11-6 23-4 32 4v26c-9-7-21-8-32-3V28Z"
            fill="#FFFFFF"
            stroke="#1E3A8A"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M92 28c-11-6-23-4-32 4v26c9-7 21-8 32-3V28Z"
            fill="#E0F2FE"
            stroke="#1E3A8A"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="21" r="6" fill="#FFE135" stroke="#1E3A8A" strokeWidth="2.4" />
        </g>
      );
    case 'got_it':
      return (
        <g>
          <circle cx="60" cy="39" r="21" fill="#FFE135" stroke="#0C4A6E" strokeWidth="3" />
          <path
            d="M50 39.5l6.8 6.8L72 31.5"
            fill="none"
            stroke="#0C4A6E"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'question':
      return (
        <g>
          <path
            d="M34 22h52a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H54l-14 9v-9h-6a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10Z"
            fill="#FFFFFF"
            stroke="#881337"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <text
            x="60"
            y="49"
            textAnchor="middle"
            fontSize="28"
            fontWeight="900"
            fill="#E11D48"
            fontFamily="system-ui, sans-serif"
          >
            ?
          </text>
        </g>
      );
    case 'lesson_soon':
      return (
        <g>
          <path
            d="M60 18a4 4 0 0 1 4 4v2c9 2 15 10 15 20v9l5 5H36l5-5v-9c0-10 6-18 15-20v-2a4 4 0 0 1 4-4Z"
            fill="#FFFFFF"
            stroke="#7C2D12"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="60" r="4.5" fill="#FEF08A" stroke="#7C2D12" strokeWidth="2.5" />
          <path d="M29 29c2-4 5-7 9-9M91 29c-2-4-5-7-9-9" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case 'break_time':
      return (
        <g>
          <path
            d="M40 31h32v14c0 9-7 15-16 15s-16-6-16-15V31Z"
            fill="#FFFFFF"
            stroke="#9D174D"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M72 35h6a6 6 0 0 1 0 12h-6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M48 25c0-4 3-5 3-8M56 25c0-4 3-5 3-8M64 25c0-4 3-5 3-8"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      );
    case 'thanks':
      return (
        <g>
          <path
            d="M60 58C42 46 34 36.5 34 28a13 13 0 0 1 24-7l2 3 2-3a13 13 0 0 1 24 7c0 8.5-8 18-26 30Z"
            fill="#FFFFFF"
            stroke="#9F1239"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="27" r="3.5" fill="#FFE4E6" />
          <circle cx="88" cy="22" r="3" fill="#FEF08A" />
        </g>
      );
    default:
      return (
        <g>
          <path
            d="M60 17c10 9 14 21 14 31H46c0-10 4-22 14-31Z"
            fill="#FFFFFF"
            stroke="#312E81"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="34" r="5" fill="#38BDF8" stroke="#312E81" strokeWidth="2.2" />
          <path d="M46 41l-8 11 8-2M74 41l8 11-8-2" fill="#FFE135" stroke="#312E81" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M54 48l6 13 6-13" fill="#FB923C" />
        </g>
      );
  }
}

interface SchoolStickerSvgProps {
  stickerId: string;
  size?: 'picker' | 'chat';
}

export const SchoolStickerSvg: React.FC<SchoolStickerSvgProps> = ({
  stickerId,
  size = 'chat',
}) => {
  const def = SCHOOL_STICKER_MAP.get(stickerId);
  if (!def) return null;
  const gradId = `stk-grad-${def.id}-${size}`;
  const lines = def.label.split('\n');
  const isTwoLines = lines.length > 1;

  return (
    <svg
      viewBox="0 0 120 120"
      className={
        size === 'picker'
          ? 'w-full h-full drop-shadow-xs select-none'
          : 'w-32 h-32 sm:w-36 sm:h-36 drop-shadow-md select-none'
      }
      role="img"
      aria-label={def.label.replace('\n', ' ')}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={def.bgGrad[0]} />
          <stop offset="100%" stopColor={def.bgGrad[1]} />
        </linearGradient>
      </defs>
      {/* Sticker outer white die-cut edge */}
      <rect
        x="6"
        y="6"
        width="108"
        height="108"
        rx="28"
        fill="#FFFFFF"
        stroke="rgba(14,41,84,0.14)"
        strokeWidth="2"
      />
      {/* Main glossy badge */}
      <rect
        x="11"
        y="11"
        width="98"
        height="98"
        rx="23"
        fill={`url(#${gradId})`}
        stroke={def.border}
        strokeWidth="3.2"
      />
      {/* Subtle top sheen */}
      <path
        d="M20 34c0-10 8-17 18-17h44c10 0 18 7 18 17v4C82 47 38 47 20 38v-4Z"
        fill="#FFFFFF"
        opacity="0.18"
      />
      {/* Corner school sparkles */}
      <circle cx="24" cy="24" r="2.4" fill="#FFFFFF" opacity="0.7" />
      <circle cx="96" cy="23" r="2" fill="#FFFFFF" opacity="0.6" />

      {/* Emblem */}
      {renderStickerEmblem(def.id)}

      {/* Label pill at bottom */}
      <rect
        x="16"
        y={isTwoLines ? '67' : '73'}
        width="88"
        height={isTwoLines ? '34' : '27'}
        rx="11"
        fill="rgba(255,255,255,0.22)"
      />
      {isTwoLines ? (
        <>
          <text
            x="60"
            y="81"
            textAnchor="middle"
            fontSize="11.2"
            fontWeight="900"
            fill={def.textColor}
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {lines[0]}
          </text>
          <text
            x="60"
            y="95"
            textAnchor="middle"
            fontSize="11.6"
            fontWeight="900"
            fill={def.textColor}
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {lines[1]}
          </text>
        </>
      ) : (
        <text
          x="60"
          y="91"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="900"
          fill={def.textColor}
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {lines[0]}
        </text>
      )}
    </svg>
  );
};
