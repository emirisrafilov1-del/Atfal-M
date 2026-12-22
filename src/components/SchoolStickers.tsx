import React, { useId } from 'react';

export type StickerCategory =
  | 'bubble'
  | 'greeting'
  | 'study'
  | 'praise'
  | 'subject'
  | 'flowers';

export interface SchoolStickerDef {
  id: string;
  label: string;
  category: StickerCategory;
  style: 'bubble' | 'circle';
  /** Colored outer ring for circle stickers */
  rim?: string;
  /** Primary inner text color */
  textColor?: string;
  /** Optional Arabic script line for Islamic greetings & duas */
  arabicLines?: string[];
  /** Multi-line Russian text rendered cleanly inside the sticker */
  lines: string[];
  /** Text sizing hint inside the SVG viewBox */
  fontSize?: number;
  arabicSize?: number;
  /** Optional crisp circular bouquet photo */
  bouquetSrc?: string;
}

/**
 * Complete ultra-crisp HD vector ATFAL School sticker packs:
 * 1) 8 glossy sky-blue "ATFAL school" speech-bubble logo stickers
 * 2) 56 round "SCHOOL ATFAL" badge stickers (53 vector + 3 clean bouquet medallions)
 * Infinite-resolution SVG rendering — razor-sharp on all Retina/4K phones and tablets.
 */
export const SCHOOL_STICKERS: SchoolStickerDef[] = [
  // === PACK 1: Speech-bubble "ATFAL school" logo stickers (8) ===
  {
    id: 'atfal_start',
    label: 'Начинаем урок, биизниллях',
    category: 'bubble',
    style: 'bubble',
    lines: ['Начинаем урок,', 'биизниллях'],
    fontSize: 20,
  },
  {
    id: 'atfal_end',
    label: 'Урок закончился',
    category: 'bubble',
    style: 'bubble',
    lines: ['Урок', 'закончился'],
    fontSize: 23,
  },
  {
    id: 'atfal_salam',
    label: 'Ассаляму алейкум уа рахматуЛлахи уа баракятух',
    category: 'bubble',
    style: 'bubble',
    lines: ['Ассаляму алейкум', 'уа рахматуЛлахи', 'уа баракятух'],
    fontSize: 16.5,
  },
  {
    id: 'atfal_waalaykum',
    label: 'Уа алейкумуссалям уа рахматуЛлахи уа баракятух',
    category: 'bubble',
    style: 'bubble',
    lines: ['Уа алейкумуссалям', 'уа рахматуЛлахи', 'уа баракятух'],
    fontSize: 15.5,
  },
  {
    id: 'atfal_hw',
    label: 'Домашнее задание',
    category: 'bubble',
    style: 'bubble',
    lines: ['Домашнее', 'задание'],
    fontSize: 24,
  },
  {
    id: 'atfal_umnichka',
    label: 'Умничка!',
    category: 'bubble',
    style: 'bubble',
    lines: ['Умничка!'],
    fontSize: 32,
  },
  {
    id: 'atfal_barak',
    label: 'БаракаЛлаху фикум!',
    category: 'bubble',
    style: 'bubble',
    lines: ['БаракаЛлаху', 'фикум!'],
    fontSize: 22,
  },
  {
    id: 'atfal_wafikum',
    label: 'Уа фикум!',
    category: 'bubble',
    style: 'bubble',
    lines: ['Уа фикум!'],
    fontSize: 30,
  },

  // === PACK 2: Round "SCHOOL ATFAL" badge stickers — Greetings & Duas (10) ===
  {
    id: 'wa_alaykum_ar',
    label: 'Уа алейкумуссалям уа рахматуЛлахи уа баракятух!',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['وَعَلَيْكُمُ السَّلَامُ', 'وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ'],
    arabicSize: 20,
    lines: ['Уа алейкумуссалям', 'уа рахматуЛлахи', 'уа баракятух!'],
    fontSize: 11.5,
  },
  {
    id: 'salam_ar',
    label: 'Ассаляму алейкум уа рахматуЛлахи уа баракятух!',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['السَّلَامُ عَلَيْكُمْ', 'وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ'],
    arabicSize: 20,
    lines: ['Ассаляму алейкум', 'уа рахматуЛлахи', 'уа баракятух!'],
    fontSize: 11.5,
  },
  {
    id: 'jazakallah_ar',
    label: 'ДжазакаЛлаху хайран!',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['جزاك اللَّهُ خيرًا'],
    arabicSize: 27,
    lines: ['ДжазакаЛлаху', 'хайран!'],
    fontSize: 13.5,
  },
  {
    id: 'wa_iyyaki_ar',
    label: 'Уа ийяки!',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['وإِيَّاك'],
    arabicSize: 44,
    lines: ['Уа ийяки!'],
    fontSize: 15,
  },
  {
    id: 'barak_fiki_ar',
    label: 'БаракаЛлаху фики',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['بارك الله فيك'],
    arabicSize: 26,
    lines: ['БаракаЛлаху фики'],
    fontSize: 12.5,
  },
  {
    id: 'wafiki_ar',
    label: 'Уа фики баракаЛлах',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['وفيك بارك الله'],
    arabicSize: 25,
    lines: ['Уа фики баракаЛлах'],
    fontSize: 12.5,
  },
  {
    id: 'alhamdulillah_ar',
    label: 'АльхамдулиЛлях',
    category: 'greeting',
    style: 'circle',
    rim: '#D9944A',
    textColor: '#D97706',
    arabicLines: ['الْحَمْدُ لله'],
    arabicSize: 32,
    lines: ['АльхамдулиЛлях'],
    fontSize: 13.5,
  },
  {
    id: 'friday_kahf',
    label: 'Сегодня пятница. Читайте суру «Аль-Кахф»',
    category: 'greeting',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#E06D1F',
    lines: ['Сегодня пятница.', 'Читайте суру', '«Аль-Кахф»'],
    fontSize: 16.5,
  },
  {
    id: 'thursday_fast',
    label: 'Сегодня четверг. Сунна — держать ПОСТ',
    category: 'greeting',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#E06D1F',
    lines: ['Сегодня четверг.', 'Сунна — держать', 'ПОСТ'],
    fontSize: 16,
  },
  {
    id: 'monday_fast',
    label: 'Сегодня понедельник. Сунна — держать ПОСТ',
    category: 'greeting',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#E06D1F',
    lines: ['Сегодня', 'понедельник.', 'Сунна — держать', 'ПОСТ'],
    fontSize: 14.5,
  },

  // === Lessons & School Announcements (20) ===
  {
    id: 'work_end',
    label: 'Рабочий день закончен',
    category: 'study',
    style: 'circle',
    rim: '#E2A748',
    textColor: '#D98218',
    lines: ['Рабочий день', 'закончен'],
    fontSize: 19,
  },
  {
    id: 'reply_dm',
    label: 'Мы ответим Вам в личку, ин шаа Аллах',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#E06D1F',
    lines: ['Мы ответим', 'Вам в личку,', 'ин шаа Аллах'],
    fontSize: 17,
  },
  {
    id: 'enroll_closed',
    label: 'Набор закрыт',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#E06D1F',
    lines: ['Набор', 'закрыт'],
    fontSize: 25,
  },
  {
    id: 'enroll_new',
    label: 'Новый набор',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#E06D1F',
    lines: ['Новый', 'набор'],
    fontSize: 25,
  },
  {
    id: 'enroll_extra',
    label: 'Донабор',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#E06D1F',
    lines: ['Донабор'],
    fontSize: 27,
  },
  {
    id: 'hw_circle',
    label: 'Домашнее задание',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Домашнее', 'задание'],
    fontSize: 23,
  },
  {
    id: 'where_all',
    label: 'Где все?',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Где все?'],
    fontSize: 27,
  },
  {
    id: 'join_lesson',
    label: 'Заходим на урок!',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Заходим', 'на урок!'],
    fontSize: 23,
  },
  {
    id: 'lesson_end_c',
    label: 'Урок закончился',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Урок', 'закончился'],
    fontSize: 22,
  },
  {
    id: 'hw_on_time',
    label: 'Сдаем ДЗ вовремя!',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Сдаем ДЗ', 'вовремя!'],
    fontSize: 22,
  },
  {
    id: 'no_lesson',
    label: 'Урока не будет',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#24B082',
    lines: ['Урока', 'не будет'],
    fontSize: 24,
  },
  {
    id: 'holidays',
    label: 'Каникулы!',
    category: 'study',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#E12D58',
    lines: ['Каникулы!'],
    fontSize: 24,
  },
  {
    id: 'fri_sat_off',
    label: 'Пт–Сб выходные',
    category: 'study',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Пт–Сб', 'выходные'],
    fontSize: 22,
  },
  {
    id: 'no_spam',
    label: 'Не засоряем ЧАТ',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#209E74',
    lines: ['Не засоряем', 'ЧАТ'],
    fontSize: 19,
  },
  {
    id: 'write_hw',
    label: 'ДЗ записываем в дневник НА УРОКЕ',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#209E74',
    lines: ['ДЗ записываем', 'в дневник', 'НА УРОКЕ'],
    fontSize: 16.5,
  },
  {
    id: 'payment_receipt',
    label: 'После оплаты чек скидываем в группу',
    category: 'study',
    style: 'circle',
    rim: '#76B78D',
    textColor: '#209E74',
    lines: ['После оплаты', 'чек скидываем', 'в группу'],
    fontSize: 16.5,
  },
  {
    id: 'break_c',
    label: 'Перемена',
    category: 'study',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#20B082',
    lines: ['Перемена'],
    fontSize: 25,
  },
  {
    id: 'new_topic',
    label: 'Новая тема',
    category: 'study',
    style: 'circle',
    rim: '#E0485A',
    textColor: '#E11D48',
    lines: ['Новая', 'тема'],
    fontSize: 26,
  },
  {
    id: 'hw_deadline_over',
    label: 'Срок сдачи домашнего задания окончен!',
    category: 'study',
    style: 'circle',
    rim: '#E0485A',
    textColor: '#E11D48',
    lines: ['Срок сдачи', 'домашнего', 'задания', 'окончен!'],
    fontSize: 17.5,
  },
  {
    id: 'control_work',
    label: 'Контрольная работа',
    category: 'study',
    style: 'circle',
    rim: '#C87886',
    textColor: '#9E2A47',
    lines: ['Контрольная', 'работа'],
    fontSize: 19,
  },

  // === Praise & Motivation (9) ===
  {
    id: 'molodcy',
    label: 'Молодцы!',
    category: 'praise',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#20B082',
    lines: ['Молодцы!'],
    fontSize: 25,
  },
  {
    id: 'umnichki',
    label: 'Умнички!',
    category: 'praise',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#20B082',
    lines: ['Умнички!'],
    fontSize: 25,
  },
  {
    id: 'umnichka_c',
    label: 'Умничка!',
    category: 'praise',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#20B082',
    lines: ['Умничка!'],
    fontSize: 25,
  },
  {
    id: 'love_you_too',
    label: 'Я вас тоже люблю!',
    category: 'praise',
    style: 'circle',
    rim: '#7EB38F',
    textColor: '#1E9E75',
    lines: ['Я вас', 'тоже', 'люблю!'],
    fontSize: 22,
  },
  {
    id: 'staraysya',
    label: 'Старайся!',
    category: 'praise',
    style: 'circle',
    rim: '#D98E4A',
    textColor: '#D95D24',
    lines: ['Старайся!'],
    fontSize: 24,
  },
  {
    id: 'staraytes',
    label: 'Старайтесь!',
    category: 'praise',
    style: 'circle',
    rim: '#D98E4A',
    textColor: '#D95D24',
    lines: ['Старайтесь!'],
    fontSize: 22,
  },
  {
    id: 'write_better',
    label: 'Пишите лучше!',
    category: 'praise',
    style: 'circle',
    rim: '#D98E4A',
    textColor: '#D95D24',
    lines: ['Пишите', 'лучше!'],
    fontSize: 23,
  },
  {
    id: 'dont_be_late',
    label: 'Не опаздывайте!',
    category: 'praise',
    style: 'circle',
    rim: '#D98E4A',
    textColor: '#D95D24',
    lines: ['Не', 'опаздывайте!'],
    fontSize: 20,
  },
  {
    id: 'read_well',
    label: 'Все читали хорошо! Молодцы!',
    category: 'praise',
    style: 'circle',
    rim: '#D98E4A',
    textColor: '#D95D24',
    lines: ['Все читали', 'хорошо!', 'Молодцы!'],
    fontSize: 19,
  },

  // === Subjects ("Сейчас …") (14) ===
  {
    id: 'now_math',
    label: 'Сейчас математика',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'математика'],
    fontSize: 20,
  },
  {
    id: 'now_history',
    label: 'Сейчас история',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'история'],
    fontSize: 22,
  },
  {
    id: 'now_geo',
    label: 'Сейчас география',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'география'],
    fontSize: 21,
  },
  {
    id: 'now_bio',
    label: 'Сейчас биология',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'биология'],
    fontSize: 22,
  },
  {
    id: 'now_physics',
    label: 'Сейчас физика',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'физика'],
    fontSize: 23,
  },
  {
    id: 'now_chem',
    label: 'Сейчас химия',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'химия'],
    fontSize: 24,
  },
  {
    id: 'now_algebra',
    label: 'Сейчас алгебра',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'алгебра'],
    fontSize: 23,
  },
  {
    id: 'now_geom',
    label: 'Сейчас геометрия',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'геометрия'],
    fontSize: 21,
  },
  {
    id: 'now_lit',
    label: 'Сейчас литература',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'литература'],
    fontSize: 20,
  },
  {
    id: 'now_russian',
    label: 'Сейчас русский язык',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'русский', 'язык'],
    fontSize: 20,
  },
  {
    id: 'now_world',
    label: 'Сейчас окружающий мир',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'окружающий', 'мир'],
    fontSize: 18,
  },
  {
    id: 'now_english',
    label: 'Сейчас английский язык',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'английский', 'язык'],
    fontSize: 19,
  },
  {
    id: 'now_reading',
    label: 'Сейчас чтение',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'чтение'],
    fontSize: 23,
  },
  {
    id: 'now_azbuka',
    label: 'Сейчас азбука',
    category: 'subject',
    style: 'circle',
    rim: '#D67B8A',
    textColor: '#D6284F',
    lines: ['Сейчас', 'азбука'],
    fontSize: 23,
  },

  // === Bouquets (3) ===
  {
    id: 'flowers_orange',
    label: 'Букет цветов',
    category: 'flowers',
    style: 'circle',
    rim: '#D9944A',
    lines: [],
    bouquetSrc: '/stickers/bouquets/flowers_orange.png',
  },
  {
    id: 'flowers_red',
    label: 'Красный букет',
    category: 'flowers',
    style: 'circle',
    rim: '#D98E4A',
    lines: [],
    bouquetSrc: '/stickers/bouquets/flowers_red.png',
  },
  {
    id: 'flowers_yellow',
    label: 'Солнечный букет',
    category: 'flowers',
    style: 'circle',
    rim: '#D98E4A',
    lines: [],
    bouquetSrc: '/stickers/bouquets/flowers_yellow.png',
  },
];

// Backward-compatible aliases so older messages already stored in Firestore continue displaying seamlessly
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

interface SchoolStickerSvgProps {
  stickerId: string;
  size?: 'picker' | 'chat';
}

const BubbleStickerSvg: React.FC<{ def: SchoolStickerDef; uid: string }> = ({
  def,
  uid,
}) => {
  const lineCount = def.lines.length;
  const fz = def.fontSize ?? 22;
  const lineStep = fz * 1.15;
  const startY =
    lineCount === 1
      ? 142
      : lineCount === 2
        ? 131
        : 121;
  const viewH = lineCount === 1 ? 168 : lineCount === 2 ? 174 : 180;

  return (
    <svg
      viewBox={`0 0 220 ${viewH}`}
      className="w-full h-full overflow-visible"
      role="img"
      aria-label={def.label}
    >
      <defs>
        <linearGradient id={`${uid}-bub`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9BD6EA" />
          <stop offset="28%" stopColor="#E6F6FB" />
          <stop offset="68%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BCE5F2" />
        </linearGradient>
        <linearGradient id={`${uid}-atfal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A9D962" />
          <stop offset="100%" stopColor="#6BA331" />
        </linearGradient>
        <linearGradient id={`${uid}-pencil`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#77AF35" />
          <stop offset="50%" stopColor="#A9D962" />
          <stop offset="100%" stopColor="#5D8C27" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-12%" y="-12%" width="124%" height="135%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#0E2954" floodOpacity="0.22" />
        </filter>
      </defs>

      {/* Glossy 3D Speech Bubble with Tail */}
      <g filter={`url(#${uid}-sh)`}>
        {/* Navy 3D side back-shadow */}
        <path
          d="M28,16 L186,16 Q206,16 206,36 L206,68 Q206,88 186,88 L174,88 L184,104 Q186,108 180,106 L154,88 L28,88 Q10,88 10,68 L10,36 Q10,16 28,16 Z"
          fill="#263B4D"
          transform="translate(-4, 2)"
        />
        {/* Main glossy sky-blue bubble */}
        <path
          d="M32,12 L188,12 Q208,12 208,32 L208,68 Q208,88 188,88 L174,88 L181,103 Q182,107 177,104 L151,88 L32,88 Q12,88 12,68 L12,32 Q12,12 32,12 Z"
          fill={`url(#${uid}-bub)`}
          stroke="#4F8AA6"
          strokeWidth="2.4"
        />
        {/* Crisp inner rounded light-blue frame */}
        <rect
          x="19"
          y="18"
          width="182"
          height="63"
          rx="14"
          fill="#FFFFFF"
          fillOpacity="0.72"
          stroke="#88BBD2"
          strokeWidth="1.2"
        />

        {/* Yellow sticky notepad tilted under pencil */}
        <polygon
          points="33,73 66,73 74,56 41,56"
          fill="#FFF078"
          stroke="#758458"
          strokeWidth="1.3"
        />
        {/* Little scribble line on notepad */}
        <path
          d="M42,66 Q50,62 56,66 T65,64"
          fill="none"
          stroke="#64748B"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* ATFAL bold green wordmark */}
        <text
          x="120"
          y="53"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Rounded MT Bold', system-ui, sans-serif"
          fontWeight="900"
          fontSize="37"
          letterSpacing="1.2"
          fill={`url(#${uid}-atfal)`}
          stroke="#4F6E25"
          strokeWidth="1.6"
          paintOrder="stroke fill"
        >
          ATFAL
        </text>

        {/* Green-and-gold pencil tilted across left leg of A */}
        <g transform="translate(65, 21) rotate(22)">
          <rect x="0" y="0" width="9" height="4.5" rx="1.5" fill="#E6A13B" stroke="#5A4620" strokeWidth="1" />
          <rect x="0" y="4.5" width="9" height="3" fill="#E2E8F0" stroke="#5A4620" strokeWidth="0.9" />
          <rect x="0" y="7.5" width="9" height="28" fill={`url(#${uid}-pencil)`} stroke="#42611F" strokeWidth="1" />
          <line x1="3" y1="8" x2="3" y2="35" stroke="#D9F99D" strokeWidth="0.9" opacity="0.65" />
          <polygon points="0,35.5 9,35.5 4.5,46" fill="#FDE68A" stroke="#5A4620" strokeWidth="1" />
          <polygon points="3.1,42.5 5.9,42.5 4.5,46" fill="#334155" />
        </g>

        {/* "school" lower text */}
        <text
          x="127"
          y="73"
          textAnchor="middle"
          fontFamily="'Nunito', system-ui, sans-serif"
          fontWeight="700"
          fontSize="20"
          letterSpacing="0.5"
          fill="#6E7C87"
        >
          school
        </text>

        {/* Wire tail + green/yellow wireless computer mouse */}
        <path
          d="M159,72 C164,77 166,64 172,66"
          fill="none"
          stroke="#64748B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <g transform="translate(170, 58)">
          <ellipse cx="11" cy="9" rx="10.5" ry="7.8" fill="#FFF078" stroke="#4F6E25" strokeWidth="1.4" />
          <path d="M11,1.3 A10.5,7.8 0 0,0 11,16.7 Z" fill="#82B74B" stroke="#4F6E25" strokeWidth="1.1" />
          <line x1="11" y1="1.5" x2="11" y2="16.5" stroke="#4F6E25" strokeWidth="1" />
          <circle cx="8" cy="9" r="1.3" fill="#FFFDF5" />
        </g>
      </g>

      {/* Crisp white-outlined teal caption underneath */}
      <g>
        {def.lines.map((line, i) => (
          <g key={i}>
            {/* Subtle outer teal-dark shadow halo */}
            <text
              x="110"
              y={startY + i * lineStep + 1.2}
              textAnchor="middle"
              fontFamily="'Nunito', 'Manrope', system-ui, sans-serif"
              fontWeight="900"
              fontSize={fz}
              fill="#0E3B46"
              stroke="#0E3B46"
              strokeWidth="6.2"
              strokeLinejoin="round"
              paintOrder="stroke fill"
              opacity="0.28"
            >
              {line}
            </text>
            {/* Clean thick white sticker cut outline */}
            <text
              x="110"
              y={startY + i * lineStep}
              textAnchor="middle"
              fontFamily="'Nunito', 'Manrope', system-ui, sans-serif"
              fontWeight="900"
              fontSize={fz}
              fill="#125C6B"
              stroke="#FFFFFF"
              strokeWidth="5.2"
              strokeLinejoin="round"
              paintOrder="stroke fill"
            >
              {line}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
};

const CircleBadgeStickerSvg: React.FC<{ def: SchoolStickerDef; uid: string }> = ({
  def,
  uid,
}) => {
  const rim = def.rim ?? '#7EB38F';
  const textColor = def.textColor ?? '#20B082';
  const hasArabic = Boolean(def.arabicLines && def.arabicLines.length > 0);
  const fz = def.fontSize ?? 21;
  const az = def.arabicSize ?? 24;

  // Vertical layout inside circle (center y=108, r=77)
  const ruCount = def.lines.length;
  const ruStep = fz * 1.15;
  const ruStartY = hasArabic
    ? def.arabicLines!.length >= 2
      ? 135
      : 144
    : 112 - ((ruCount - 1) * ruStep) / 2 + fz * 0.34;

  const arStartY =
    def.arabicLines && def.arabicLines.length >= 2 ? 93 : 112;

  return (
    <svg
      viewBox="0 0 180 198"
      className="w-full h-full overflow-visible"
      role="img"
      aria-label={def.label}
    >
      <defs>
        <radialGradient id={`${uid}-disc`} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#FCFEFF" />
          <stop offset="100%" stopColor="#EEF3F7" />
        </radialGradient>
        <linearGradient id={`${uid}-school`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFD34E" />
          <stop offset="52%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA6A12" />
        </linearGradient>
        <linearGradient id={`${uid}-atfal-sm`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8F14C" />
          <stop offset="100%" stopColor="#3CB043" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <circle cx="90" cy="112" r="72" />
        </clipPath>
        <filter id={`${uid}-bsh`} x="-12%" y="-10%" width="124%" height="128%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#0E2954" floodOpacity="0.2" />
        </filter>
      </defs>

      {/* Main Round Medallion */}
      <g filter={`url(#${uid}-bsh)`}>
        <circle
          cx="90"
          cy="112"
          r="76"
          fill={`url(#${uid}-disc)`}
          stroke={rim}
          strokeWidth="4.5"
        />
        <circle
          cx="90"
          cy="112"
          r="71.5"
          fill="none"
          stroke={rim}
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
      </g>

      {/* Bouquet photo inside clean circular mask */}
      {def.bouquetSrc && (
        <g clipPath={`url(#${uid}-clip)`}>
          <rect x="14" y="36" width="152" height="152" fill="#FFFFFF" />
          <image
            href={def.bouquetSrc}
            x="24"
            y="62"
            width="132"
            height="132"
            preserveAspectRatio="xMidYMid meet"
          />
          <circle
            cx="90"
            cy="112"
            r="73.5"
            fill="none"
            stroke={rim}
            strokeWidth="3.2"
          />
        </g>
      )}

      {/* Arabic lines for greeting / dua badges */}
      {hasArabic && def.arabicLines && (
        <g>
          {def.arabicLines.map((line, i) => (
            <text
              key={i}
              x="90"
              y={arStartY + i * (az * 1.12)}
              textAnchor="middle"
              direction="rtl"
              fontFamily="'Amiri', 'Noto Naskh Arabic', 'Traditional Arabic', 'Georgia', serif"
              fontWeight="700"
              fontSize={az}
              fill="#1E293B"
            >
              {line}
            </text>
          ))}
        </g>
      )}

      {/* Crisp Russian text lines */}
      {def.lines.length > 0 && (
        <g>
          {def.lines.map((line, i) => (
            <text
              key={i}
              x="90"
              y={ruStartY + i * ruStep}
              textAnchor="middle"
              fontFamily="'Nunito', 'Manrope', system-ui, sans-serif"
              fontWeight={hasArabic ? '800' : '900'}
              fontSize={fz}
              fill={textColor}
            >
              {line}
            </text>
          ))}
        </g>
      )}

      {/* Iconic 3D "SCHOOL ATFAL" header wordmark */}
      <g transform="translate(0, 4)">
        {/* 3D brown extrusion behind SCHOOL */}
        <text
          x="90"
          y="36"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Black', system-ui, sans-serif"
          fontWeight="900"
          fontSize="33"
          letterSpacing="-0.8"
          fill="#8A3408"
          stroke="#7A2D06"
          strokeWidth="3"
          strokeLinejoin="round"
        >
          SCHOOL
        </text>
        <text
          x="90"
          y="33.5"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Black', system-ui, sans-serif"
          fontWeight="900"
          fontSize="33"
          letterSpacing="-0.8"
          fill="#8A3408"
          stroke="#7A2D06"
          strokeWidth="2.4"
          strokeLinejoin="round"
        >
          SCHOOL
        </text>
        {/* Front gold/orange glossy face */}
        <text
          x="90"
          y="30.5"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Black', system-ui, sans-serif"
          fontWeight="900"
          fontSize="33"
          letterSpacing="-0.8"
          fill={`url(#${uid}-school)`}
          stroke="#FFF7D6"
          strokeWidth="0.9"
          paintOrder="stroke fill"
        >
          SCHOOL
        </text>

        {/* Crisp lime-green ATFAL subtitle overlapping top rim */}
        <text
          x="90"
          y="50.5"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Black', system-ui, sans-serif"
          fontWeight="900"
          fontSize="16.5"
          letterSpacing="0.8"
          fill={`url(#${uid}-atfal-sm)`}
          stroke="#FFFFFF"
          strokeWidth="3.8"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          ATFAL
        </text>
        <text
          x="90"
          y="50.5"
          textAnchor="middle"
          fontFamily="'Nunito', 'Arial Black', system-ui, sans-serif"
          fontWeight="900"
          fontSize="16.5"
          letterSpacing="0.8"
          fill={`url(#${uid}-atfal-sm)`}
          stroke="#3E7C26"
          strokeWidth="0.8"
          paintOrder="stroke fill"
        >
          ATFAL
        </text>
      </g>
    </svg>
  );
};

export const SchoolStickerSvg: React.FC<SchoolStickerSvgProps> = ({
  stickerId,
  size = 'chat',
}) => {
  const reactId = useId().replace(/:/g, '');
  const def = SCHOOL_STICKER_MAP.get(stickerId);
  if (!def) return null;

  const wrapperClass =
    size === 'picker'
      ? 'w-full h-full flex items-center justify-center select-none pointer-events-none'
      : def.style === 'bubble'
        ? 'w-44 sm:w-52 aspect-[220/176] flex items-center justify-center select-none pointer-events-none'
        : 'w-36 h-40 sm:w-40 sm:h-44 flex items-center justify-center select-none pointer-events-none';

  return (
    <div className={wrapperClass}>
      {def.style === 'bubble' ? (
        <BubbleStickerSvg def={def} uid={`stk-b-${reactId}`} />
      ) : (
        <CircleBadgeStickerSvg def={def} uid={`stk-c-${reactId}`} />
      )}
    </div>
  );
};
