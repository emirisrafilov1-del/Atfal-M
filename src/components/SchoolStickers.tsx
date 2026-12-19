import React from 'react';

export type StickerCategory = 'bubble' | 'greeting' | 'study' | 'praise' | 'subject';

export interface SchoolStickerDef {
  id: string;
  label: string;
  category: StickerCategory;
  style: 'bubble' | 'circle';
  /** Ring / accent color for circle badges, or text stroke color for bubbles */
  accent: string;
  /** Main caption color inside circle badges */
  textColor: string;
  /** Optional Arabic phrase rendered prominently above the Russian translation */
  arabic?: string;
  /** Optional font size override for longer Russian text */
  fontSize?: number;
}

/**
 * Official ATFAL School sticker library matching both logo packs:
 * 1) Speech-bubble "ATFAL school" logo stickers (blue glossy bubble + teal-outlined white text)
 * 2) Round "SCHOOL ATFAL" badge stickers (white circle + colored ring + orange/green logo crown)
 */
export const SCHOOL_STICKERS: SchoolStickerDef[] = [
  // === PACK 1: Speech-bubble "ATFAL school" logo stickers ===
  {
    id: 'atfal_start',
    label: 'Начинаем урок,\nбиизниллях',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 10.6,
  },
  {
    id: 'atfal_end',
    label: 'Урок\nзакончился',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 12,
  },
  {
    id: 'atfal_salam',
    label: 'Ассаляму алейкум\nуа рахматуЛлахи\nуа баракятух',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 9,
  },
  {
    id: 'atfal_waalaykum',
    label: 'Уа алейкумуссалям\nуа рахматуЛлахи\nуа баракятух',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 8.7,
  },
  {
    id: 'atfal_hw',
    label: 'Домашнее\nзадание',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 12.2,
  },
  {
    id: 'atfal_umnichka',
    label: 'Умничка!',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 14.8,
  },
  {
    id: 'atfal_barak',
    label: 'БаракаЛлаху\nфикум!',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 11.4,
  },
  {
    id: 'atfal_wafikum',
    label: 'Уа фикум!',
    category: 'bubble',
    style: 'bubble',
    accent: '#0F6B7A',
    textColor: '#FFFFFF',
    fontSize: 14.2,
  },

  // === PACK 2: Round "SCHOOL ATFAL" badge stickers — Greetings & Duas ===
  {
    id: 'wa_alaykum_ar',
    arabic: 'وَعَلَيْكُمُ السَّلَامُ\nوَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    label: 'Уа ‘алейкумуссалям\nуа рахматуЛлахи\nуа баракятух!',
    category: 'greeting',
    style: 'circle',
    accent: '#D97706',
    textColor: '#92400E',
    fontSize: 6.4,
  },
  {
    id: 'salam_ar',
    arabic: 'السَّلَامُ عَلَيْكُمْ\nوَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    label: 'Ассаляму ‘алейкум\nуа рахматуЛлахи\nуа баракятух!',
    category: 'greeting',
    style: 'circle',
    accent: '#D97706',
    textColor: '#92400E',
    fontSize: 6.4,
  },
  {
    id: 'jazakallah_ar',
    arabic: 'جزاك اللهُ خيرًا',
    label: 'ДжазакаЛлаху\nхайран!',
    category: 'greeting',
    style: 'circle',
    accent: '#EA580C',
    textColor: '#7C2D12',
    fontSize: 7.4,
  },
  {
    id: 'wa_iyyaki_ar',
    arabic: 'وإيّاك',
    label: 'Уа ийяки!',
    category: 'greeting',
    style: 'circle',
    accent: '#FB923C',
    textColor: '#9A3412',
    fontSize: 8.5,
  },
  {
    id: 'barak_fiki_ar',
    arabic: 'بارك الله فيك',
    label: 'БаракаЛлаху фики',
    category: 'greeting',
    style: 'circle',
    accent: '#D97706',
    textColor: '#78350F',
    fontSize: 7.6,
  },
  {
    id: 'wafiki_ar',
    arabic: 'وفيك بارك الله',
    label: 'Уа фики баракаЛлах',
    category: 'greeting',
    style: 'circle',
    accent: '#F59E0B',
    textColor: '#78350F',
    fontSize: 7.2,
  },
  {
    id: 'alhamdulillah_ar',
    arabic: 'الْحَمْدُ لِلَّه',
    label: 'АльхамдулиЛлях',
    category: 'greeting',
    style: 'circle',
    accent: '#65A30D',
    textColor: '#365314',
    fontSize: 7.6,
  },

  // === Lessons & School Life ===
  {
    id: 'work_end',
    label: 'Рабочий день\nзакончен',
    category: 'study',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#16A34A',
    fontSize: 10.6,
  },
  {
    id: 'friday_kahf',
    label: 'Сегодня пятница.\nЧитайте суру\n«Аль-Кахф»',
    category: 'greeting',
    style: 'circle',
    accent: '#4ADE80',
    textColor: '#15803D',
    fontSize: 8.6,
  },
  {
    id: 'thursday_fast',
    label: 'Сегодня четверг.\nСунна — держать\nПОСТ',
    category: 'greeting',
    style: 'circle',
    accent: '#F97316',
    textColor: '#EA580C',
    fontSize: 8.7,
  },
  {
    id: 'monday_fast',
    label: 'Сегодня\nпонедельник.\nСунна — держать\nПОСТ',
    category: 'greeting',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#EA580C',
    fontSize: 8.2,
  },
  {
    id: 'where_all',
    label: 'Где все?',
    category: 'study',
    style: 'circle',
    accent: '#84CC16',
    textColor: '#15803D',
    fontSize: 14.5,
  },
  {
    id: 'join_lesson',
    label: 'Заходим\nна урок!',
    category: 'study',
    style: 'circle',
    accent: '#65A30D',
    textColor: '#16A34A',
    fontSize: 13.5,
  },
  {
    id: 'lesson_end_c',
    label: 'Урок\nзакончился',
    category: 'study',
    style: 'circle',
    accent: '#4ADE80',
    textColor: '#15803D',
    fontSize: 12.2,
  },
  {
    id: 'hw_on_time',
    label: 'Сдаем ДЗ\nвовремя!',
    category: 'study',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#16A34A',
    fontSize: 12.2,
  },
  {
    id: 'no_lesson',
    label: 'Урока\nне будет',
    category: 'study',
    style: 'circle',
    accent: '#10B981',
    textColor: '#15803D',
    fontSize: 13.2,
  },
  {
    id: 'holidays',
    label: 'Каникулы!',
    category: 'study',
    style: 'circle',
    accent: '#14B8A6',
    textColor: '#0F766E',
    fontSize: 13.4,
  },
  {
    id: 'break_c',
    label: 'Перемена',
    category: 'study',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#15803D',
    fontSize: 13.8,
  },
  {
    id: 'new_topic',
    label: 'Новая\nтема',
    category: 'study',
    style: 'circle',
    accent: '#EF4444',
    textColor: '#DC2626',
    fontSize: 15,
  },
  {
    id: 'control_work',
    label: 'Контрольная\nработа',
    category: 'study',
    style: 'circle',
    accent: '#9333EA',
    textColor: '#7E22CE',
    fontSize: 10.6,
  },
  {
    id: 'hw_deadline_over',
    label: 'Срок сдачи\nдомашнего\nзадания\nокончен!',
    category: 'study',
    style: 'circle',
    accent: '#EF4444',
    textColor: '#DC2626',
    fontSize: 9.2,
  },
  {
    id: 'write_hw',
    label: 'ДЗ записываем\nв дневник\nНА УРОКЕ',
    category: 'study',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#15803D',
    fontSize: 9.4,
  },
  {
    id: 'no_spam',
    label: 'Не засоряем\nЧАТ',
    category: 'study',
    style: 'circle',
    accent: '#10B981',
    textColor: '#059669',
    fontSize: 11.4,
  },
  {
    id: 'dont_be_late',
    label: 'Не\nопаздывайте!',
    category: 'study',
    style: 'circle',
    accent: '#EC4899',
    textColor: '#DB2777',
    fontSize: 11.4,
  },
  {
    id: 'fri_sat_off',
    label: 'Пт–Сб\nвыходные',
    category: 'study',
    style: 'circle',
    accent: '#65A30D',
    textColor: '#4D7C0F',
    fontSize: 12.6,
  },

  // === Praise & Motivation ===
  {
    id: 'molodcy',
    label: 'Молодцы!',
    category: 'praise',
    style: 'circle',
    accent: '#16A34A',
    textColor: '#15803D',
    fontSize: 14,
  },
  {
    id: 'umnichki',
    label: 'Умнички!',
    category: 'praise',
    style: 'circle',
    accent: '#22C55E',
    textColor: '#15803D',
    fontSize: 14,
  },
  {
    id: 'umnichka_c',
    label: 'Умничка!',
    category: 'praise',
    style: 'circle',
    accent: '#4ADE80',
    textColor: '#15803D',
    fontSize: 14,
  },
  {
    id: 'staraysya',
    label: 'Старайся!',
    category: 'praise',
    style: 'circle',
    accent: '#F59E0B',
    textColor: '#D97706',
    fontSize: 13.8,
  },
  {
    id: 'staraytes',
    label: 'Старайтесь!',
    category: 'praise',
    style: 'circle',
    accent: '#F59E0B',
    textColor: '#EA580C',
    fontSize: 12.6,
  },
  {
    id: 'write_better',
    label: 'Пишите\nлучше!',
    category: 'praise',
    style: 'circle',
    accent: '#FACC15',
    textColor: '#CA8A04',
    fontSize: 13.2,
  },
  {
    id: 'read_well',
    label: 'Все читали\nхорошо!\nМолодцы!',
    category: 'praise',
    style: 'circle',
    accent: '#F59E0B',
    textColor: '#D97706',
    fontSize: 10.6,
  },
  {
    id: 'love_you_too',
    label: 'Я вас\nтоже\nлюблю!',
    category: 'praise',
    style: 'circle',
    accent: '#F59E0B',
    textColor: '#059669',
    fontSize: 12.2,
  },

  // === Subjects ("Сейчас …") ===
  {
    id: 'now_math',
    label: 'Сейчас\nматематика',
    category: 'subject',
    style: 'circle',
    accent: '#EF4444',
    textColor: '#DC2626',
    fontSize: 11.4,
  },
  {
    id: 'now_history',
    label: 'Сейчас\nистория',
    category: 'subject',
    style: 'circle',
    accent: '#A855F7',
    textColor: '#7E22CE',
    fontSize: 12.4,
  },
  {
    id: 'now_geo',
    label: 'Сейчас\nгеография',
    category: 'subject',
    style: 'circle',
    accent: '#F43F5E',
    textColor: '#E11D48',
    fontSize: 11.6,
  },
  {
    id: 'now_bio',
    label: 'Сейчас\nбиология',
    category: 'subject',
    style: 'circle',
    accent: '#F43F5E',
    textColor: '#E11D48',
    fontSize: 12,
  },
  {
    id: 'now_physics',
    label: 'Сейчас\nфизика',
    category: 'subject',
    style: 'circle',
    accent: '#EC4899',
    textColor: '#DB2777',
    fontSize: 12.6,
  },
  {
    id: 'now_chem',
    label: 'Сейчас\nхимия',
    category: 'subject',
    style: 'circle',
    accent: '#F472B6',
    textColor: '#DB2777',
    fontSize: 12.6,
  },
  {
    id: 'now_algebra',
    label: 'Сейчас\nалгебра',
    category: 'subject',
    style: 'circle',
    accent: '#EC4899',
    textColor: '#DB2777',
    fontSize: 12.2,
  },
  {
    id: 'now_geom',
    label: 'Сейчас\nгеометрия',
    category: 'subject',
    style: 'circle',
    accent: '#EC4899',
    textColor: '#DB2777',
    fontSize: 11.4,
  },
  {
    id: 'now_lit',
    label: 'Сейчас\nлитература',
    category: 'subject',
    style: 'circle',
    accent: '#E11D48',
    textColor: '#BE123C',
    fontSize: 11.2,
  },
  {
    id: 'now_russian',
    label: 'Сейчас\nрусский\nязык',
    category: 'subject',
    style: 'circle',
    accent: '#F43F5E',
    textColor: '#BE123C',
    fontSize: 11.4,
  },
  {
    id: 'now_english',
    label: 'Сейчас\nанглийский\nязык',
    category: 'subject',
    style: 'circle',
    accent: '#F43F5E',
    textColor: '#BE123C',
    fontSize: 10.6,
  },
  {
    id: 'now_reading',
    label: 'Сейчас\nчтение',
    category: 'subject',
    style: 'circle',
    accent: '#EC4899',
    textColor: '#BE123C',
    fontSize: 12.6,
  },
  {
    id: 'now_world',
    label: 'Сейчас\nокружающий\nмир',
    category: 'subject',
    style: 'circle',
    accent: '#E11D48',
    textColor: '#BE123C',
    fontSize: 10.2,
  },
];

// Backward-compatible aliases so any older messages already stored in Firestore still render cleanly
const LEGACY_STICKER_ALIASES: Record<string, string> = {
  salam: 'atfal_salam',
  mashaallah: 'atfal_umnichka',
  jazakallah: 'jazakallah_ar',
  barakallah: 'atfal_barak',
  five: 'molodcy',
  well_done: 'atfal_umnichka',
  hw_done: 'hw_on_time',
  study: 'atfal_start',
  got_it: 'atfal_wafikum',
  question: 'where_all',
  lesson_soon: 'join_lesson',
  break_time: 'break_c',
  thanks: 'jazakallah_ar',
  good_luck: 'staraysya',
};

export const SCHOOL_STICKER_MAP = new Map<string, SchoolStickerDef>(
  SCHOOL_STICKERS.map((s) => [s.id, s])
);

for (const [oldId, newId] of Object.entries(LEGACY_STICKER_ALIASES)) {
  const target = SCHOOL_STICKER_MAP.get(newId);
  if (target) SCHOOL_STICKER_MAP.set(oldId, target);
}

export function encodeStickerMessage(stickerId: string): string {
  return `[[STICKER:${stickerId}]]`;
}

export function parseStickerIdFromText(text: string): string | null {
  const m = text.trim().match(/^\[\[STICKER:([a-z0-9_]+)\]\]$/i);
  if (!m) return null;
  const id = m[1].toLowerCase();
  return SCHOOL_STICKER_MAP.has(id) ? id : null;
}

/**
 * Shared mini "SCHOOL / ATFAL" orange-and-green logo crown used at the top of round badges.
 */
const SchoolAtfalCrown: React.FC = () => (
  <g transform="translate(60, 17)">
    {/* Tiny drop-shadow backdrop */}
    <text
      x="0"
      y="3.5"
      textAnchor="middle"
      fontSize="14.6"
      fontWeight="900"
      fontFamily="'Nunito', system-ui, sans-serif"
      fill="#7C2D12"
      stroke="#7C2D12"
      strokeWidth="3.2"
      strokeLinejoin="round"
      style={{ paintOrder: 'stroke' }}
    >
      SCHOOL
    </text>
    {/* Warm glossy orange SCHOOL */}
    <text
      x="0"
      y="2.5"
      textAnchor="middle"
      fontSize="14.6"
      fontWeight="900"
      fontFamily="'Nunito', system-ui, sans-serif"
      fill="#FB923C"
      stroke="#9A3412"
      strokeWidth="2.4"
      strokeLinejoin="round"
      style={{ paintOrder: 'stroke' }}
    >
      SCHOOL
    </text>
    {/* Bright green ATFAL subtitle perched right underneath */}
    <text
      x="0"
      y="10.5"
      textAnchor="middle"
      fontSize="7.4"
      fontWeight="900"
      letterSpacing="1.2"
      fontFamily="'Nunito', system-ui, sans-serif"
      fill="#22C55E"
      stroke="#14532D"
      strokeWidth="1.6"
      strokeLinejoin="round"
      style={{ paintOrder: 'stroke' }}
    >
      ATFAL
    </text>
  </g>
);

/**
 * Authentic sky-blue glossy "ATFAL school" speech bubble logo matching the first screenshot.
 */
const AtfalSpeechBubbleSticker: React.FC<{
  def: SchoolStickerDef;
  size: 'picker' | 'chat';
}> = ({ def, size }) => {
  const lines = def.label.split('\n');
  const fs = def.fontSize ?? 11;
  const lineHeight = fs * 1.16;
  const gradId = `atfal-bub-${def.id}-${size}`;
  const startY = lines.length === 1 ? 94 : lines.length === 2 ? 89 : 84;

  return (
    <svg
      viewBox="0 0 128 118"
      className={
        size === 'picker'
          ? 'w-full h-full drop-shadow-xs select-none'
          : 'w-36 h-34 sm:w-44 sm:h-40 drop-shadow-md select-none'
      }
      role="img"
      aria-label={def.label.replace(/\n/g, ' ')}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9EDAF7" />
          <stop offset="35%" stopColor="#EBF8FF" />
          <stop offset="72%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#B8E4FA" />
        </linearGradient>
      </defs>

      {/* Main glossy sky-blue speech bubble */}
      <path
        d="M28 12 H100 Q114 12 114 26 V52 Q114 66 100 66 H78 L66 76 L67 66 H28 Q14 66 14 52 V26 Q14 12 28 12 Z"
        fill={`url(#${gradId})`}
        stroke="#4B6B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Offset double-outline playful wireframe accent */}
      <path
        d="M24 18 H98 Q110 18 110 30 V50 Q110 62 98 62 H24 Q12 62 12 50 V30 Q12 18 24 18 Z"
        fill="none"
        stroke="#64748B"
        strokeWidth="1.2"
        opacity="0.55"
      />
      {/* Glossy top sheen highlight */}
      <path
        d="M28 16 H99 Q109 16 109 25 V27 Q76 33 19 27 V25 Q19 16 28 16 Z"
        fill="#FFFFFF"
        opacity="0.65"
      />

      {/* Tiny green pencil forming "A" */}
      <g transform="translate(27, 25)">
        {/* Notebook paper under pencil */}
        <polygon points="-2,23 15,23 18,28 -5,28" fill="#FEF08A" stroke="#475569" strokeWidth="1" />
        {/* Pencil body */}
        <path
          d="M6 0 L13 21 H9.5 L6 9 L2.5 21 H-1 Z"
          fill="#65A30D"
          stroke="#1E293B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="2" y="13" width="8" height="3" fill="#FEF08A" />
      </g>

      {/* Bold green-outlined "TFAL" */}
      <text
        x="43"
        y="46"
        fontSize="20.5"
        fontWeight="900"
        fontFamily="'Nunito', system-ui, sans-serif"
        fill="#84CC16"
        stroke="#1E293B"
        strokeWidth="2.1"
        strokeLinejoin="round"
        style={{ paintOrder: 'stroke' }}
        letterSpacing="-0.5"
      >
        TFAL
      </text>

      {/* Small "school" text + tiny yellow pencil tip icon */}
      <text
        x="55"
        y="57"
        fontSize="10.2"
        fontWeight="700"
        fontFamily="'Nunito', system-ui, sans-serif"
        fill="#475569"
      >
        school
      </text>
      <g transform="translate(90, 50)">
        <polygon points="0,3.5 5,0.5 5,6.5" fill="#334155" />
        <rect x="5" y="0.5" width="7" height="6" rx="1.5" fill="#FACC15" stroke="#475569" strokeWidth="0.9" />
      </g>

      {/* Handwritten-style white caption with crisp teal logo outline */}
      {lines.map((line, i) => (
        <text
          key={i}
          x="64"
          y={startY + i * lineHeight}
          textAnchor="middle"
          fontSize={fs}
          fontWeight="900"
          fontFamily="'Nunito', system-ui, sans-serif"
          fill={def.textColor}
          stroke={def.accent}
          strokeWidth="3.4"
          strokeLinejoin="round"
          style={{ paintOrder: 'stroke' }}
        >
          {line}
        </text>
      ))}
    </svg>
  );
};

/**
 * Authentic round "SCHOOL ATFAL" badge sticker matching the second screenshot.
 */
const SchoolAtfalCircleSticker: React.FC<{
  def: SchoolStickerDef;
  size: 'picker' | 'chat';
}> = ({ def, size }) => {
  const gradId = `atfal-circ-${def.id}-${size}`;
  const ruLines = def.label.split('\n');
  const arLines = def.arabic ? def.arabic.split('\n') : [];
  const hasArabic = arLines.length > 0;
  const fs = def.fontSize ?? 12;
  const ruLineHeight = fs * 1.16;

  // Vertical centering inside circle body (below crown at y ~ 29)
  const ruStartY = hasArabic
    ? arLines.length === 1
      ? 78
      : 77
    : ruLines.length === 1
      ? 69
      : ruLines.length === 2
        ? 61
        : ruLines.length === 3
          ? 54
          : 49;

  return (
    <svg
      viewBox="0 0 120 120"
      className={
        size === 'picker'
          ? 'w-full h-full drop-shadow-xs select-none'
          : 'w-32 h-32 sm:w-36 sm:h-36 drop-shadow-md select-none'
      }
      role="img"
      aria-label={def.label.replace(/\n/g, ' ')}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="82%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.45" />
        </radialGradient>
      </defs>

      {/* Crisp white round sticker with thin colored accent border */}
      <circle
        cx="60"
        cy="63"
        r="50"
        fill={`url(#${gradId})`}
        stroke={def.accent}
        strokeWidth="3.2"
      />
      <circle
        cx="60"
        cy="63"
        r="46.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        opacity="0.9"
      />

      {/* Orange/green SCHOOL ATFAL crown perched on top */}
      <SchoolAtfalCrown />

      {/* Optional Arabic calligraphy centered prominently */}
      {hasArabic && (
        <g>
          {arLines.map((line, i) => (
            <text
              key={`ar-${i}`}
              x="60"
              y={(arLines.length === 1 ? 61 : 49 + i * 13)}
              textAnchor="middle"
              fontSize={arLines.length === 1 ? (line.length > 10 ? 13 : 19) : 10.6}
              fontWeight="700"
              fill="#334155"
              fontFamily="'Amiri', 'Noto Naskh Arabic', system-ui, serif"
              direction="rtl"
            >
              {line}
            </text>
          ))}
        </g>
      )}

      {/* Main Russian text */}
      {ruLines.map((line, i) => (
        <text
          key={`ru-${i}`}
          x="60"
          y={ruStartY + i * ruLineHeight}
          textAnchor="middle"
          fontSize={fs}
          fontWeight="800"
          fontFamily="'Nunito', system-ui, sans-serif"
          fill={def.textColor}
        >
          {line}
        </text>
      ))}
    </svg>
  );
};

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
  if (def.style === 'bubble') {
    return <AtfalSpeechBubbleSticker def={def} size={size} />;
  }
  return <SchoolAtfalCircleSticker def={def} size={size} />;
};
