export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface DayColumn {
  key: DayKey;
  shortLabel: string;
  fullLabel: string;
  jsDayIndex: number; // 0 = Sunday ... 6 = Saturday
}

export const ALL_DAYS: DayColumn[] = [
  { key: 'sun', shortLabel: 'Вс', fullLabel: 'Воскресенье', jsDayIndex: 0 },
  { key: 'mon', shortLabel: 'Пн', fullLabel: 'Понедельник', jsDayIndex: 1 },
  { key: 'tue', shortLabel: 'Вт', fullLabel: 'Вторник', jsDayIndex: 2 },
  { key: 'wed', shortLabel: 'Ср', fullLabel: 'Среда', jsDayIndex: 3 },
  { key: 'thu', shortLabel: 'Чт', fullLabel: 'Четверг', jsDayIndex: 4 },
  { key: 'fri', shortLabel: 'Пт', fullLabel: 'Пятница', jsDayIndex: 5 },
  { key: 'sat', shortLabel: 'Сб', fullLabel: 'Суббота', jsDayIndex: 6 },
];

export type WeekPreset = 'sun-thu' | 'mon-fri' | 'mon-sat';

export function getDaysForPreset(preset: WeekPreset): DayColumn[] {
  if (preset === 'mon-fri') {
    return ALL_DAYS.filter((d) =>
      ['mon', 'tue', 'wed', 'thu', 'fri'].includes(d.key)
    );
  }
  if (preset === 'mon-sat') {
    return ALL_DAYS.filter((d) =>
      ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].includes(d.key)
    );
  }
  return ALL_DAYS.filter((d) =>
    ['sun', 'mon', 'tue', 'wed', 'thu'].includes(d.key)
  );
}

export const SCHOOL_DAYS: DayColumn[] = getDaysForPreset('sun-thu');

export interface TimeSlot {
  id: string;
  label: string;
  startMinutes: number;
  endMinutes: number;
}

export const DEFAULT_TIME_SLOTS: TimeSlot[] = [
  { id: 'slot-1', label: '8.00-8.40', startMinutes: 8 * 60, endMinutes: 8 * 60 + 40 },
  { id: 'slot-2', label: '8.50-9.30', startMinutes: 8 * 60 + 50, endMinutes: 9 * 60 + 30 },
  { id: 'slot-3', label: '9.40-10.20', startMinutes: 9 * 60 + 40, endMinutes: 10 * 60 + 20 },
  { id: 'slot-4', label: '10.30-11.10', startMinutes: 10 * 60 + 30, endMinutes: 11 * 60 + 10 },
  { id: 'slot-5', label: '11.20-12.00', startMinutes: 11 * 60 + 20, endMinutes: 12 * 60 },
];

export type ScheduleGrid = Record<string, Partial<Record<DayKey, string>>>;

export const INITIAL_SCHEDULE_5M: ScheduleGrid = {
  'slot-1': {
    sun: 'Русский',
    mon: 'Литература',
    tue: 'Русский',
    wed: 'Литература',
    thu: 'Русский',
  },
  'slot-2': {
    sun: 'Математика',
    mon: 'География',
    tue: 'Математика',
    wed: 'Биология',
    thu: 'Математика',
  },
  'slot-3': {
    sun: 'Английский',
    mon: 'История',
    tue: '',
    wed: 'Английский',
    thu: '',
  },
  'slot-4': {
    sun: '',
    mon: '',
    tue: '',
    wed: '',
    thu: 'История',
  },
  'slot-5': {
    sun: '',
    mon: '',
    tue: '',
    wed: '',
    thu: '',
  },
};

export type ThemeId =
  | 'sunny'
  | 'sky'
  | 'emerald'
  | 'lavender'
  | 'desert'
  | 'sakura'
  | 'ocean'
  | 'night';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  canvasBg: string;
  washGradient: string;
  glowColor: string;
  frameOuterHex: string;
  previewSwatches: [string, string, string];
}

export const APP_THEMES: Record<ThemeId, ThemeConfig> = {
  sunny: {
    id: 'sunny',
    name: 'Солнечный Атфаль',
    description: 'Оригинальный тёплый кремово-голубой стиль постера',
    isDark: false,
    canvasBg: '#FFFDF5',
    washGradient:
      'linear-gradient(215deg, #CDEBFB 0%, #E3F4FD 45%, rgba(255,253,245,0) 78%)',
    glowColor: 'radial-gradient(circle, #FEF08A 0%, rgba(254,240,138,0) 72%)',
    frameOuterHex: '#FFD43B',
    previewSwatches: ['#FFFDF5', '#CDEBFB', '#FFD43B'],
  },
  sky: {
    id: 'sky',
    name: 'Небесная лазурь',
    description: 'Свежая небесно-синяя палитра для концентрации',
    isDark: false,
    canvasBg: '#F4FAFF',
    washGradient:
      'linear-gradient(215deg, #BAE6FD 0%, #E0F2FE 50%, rgba(244,250,255,0) 80%)',
    glowColor: 'radial-gradient(circle, #BAE6FD 0%, rgba(186,230,253,0) 72%)',
    frameOuterHex: '#38BDF8',
    previewSwatches: ['#F4FAFF', '#38BDF8', '#112A56'],
  },
  emerald: {
    id: 'emerald',
    name: 'Изумрудный сад',
    description: 'Спокойные мятные и природные зелёные оттенки',
    isDark: false,
    canvasBg: '#F4FBF6',
    washGradient:
      'linear-gradient(215deg, #BBF7D0 0%, #DCFCE7 45%, rgba(244,251,246,0) 78%)',
    glowColor: 'radial-gradient(circle, #FDE68A 0%, rgba(253,230,138,0) 72%)',
    frameOuterHex: '#34D399',
    previewSwatches: ['#F4FBF6', '#34D399', '#112A56'],
  },
  lavender: {
    id: 'lavender',
    name: 'Лавандовый рассвет',
    description: 'Нежные сиреневые и индиго оттенки для онлайн-учёбы',
    isDark: false,
    canvasBg: '#FAF7FF',
    washGradient:
      'linear-gradient(215deg, #DDD6FE 0%, #EDE9FE 48%, rgba(250,247,255,0) 80%)',
    glowColor: 'radial-gradient(circle, #E9D5FF 0%, rgba(233,213,255,0) 72%)',
    frameOuterHex: '#A78BFA',
    previewSwatches: ['#FAF7FF', '#A78BFA', '#1E1B4B'],
  },
  desert: {
    id: 'desert',
    name: 'Восточное золото',
    description: 'Песочный пергамент с бирюзовым и золотым акцентом',
    isDark: false,
    canvasBg: '#FDF9F0',
    washGradient:
      'linear-gradient(215deg, #CCFBF1 0%, #FEF3C7 48%, rgba(253,249,240,0) 80%)',
    glowColor: 'radial-gradient(circle, #FDE68A 0%, rgba(253,230,138,0) 72%)',
    frameOuterHex: '#F59E0B',
    previewSwatches: ['#FDF9F0', '#0D9488', '#F59E0B'],
  },
  sakura: {
    id: 'sakura',
    name: 'Весенняя сакура',
    description: 'Мягкие розовые и небесные оттенки с золотой рамкой',
    isDark: false,
    canvasBg: '#FFF8FA',
    washGradient:
      'linear-gradient(215deg, #FBCFE8 0%, #FCE7F3 46%, rgba(255,248,250,0) 80%)',
    glowColor: 'radial-gradient(circle, #FDE68A 0%, rgba(253,230,138,0) 72%)',
    frameOuterHex: '#F472B6',
    previewSwatches: ['#FFF8FA', '#F472B6', '#112A56'],
  },
  ocean: {
    id: 'ocean',
    name: 'Морской бриз',
    description: 'Кристальная бирюза с солнечными акцентами постера',
    isDark: false,
    canvasBg: '#F2FCFE',
    washGradient:
      'linear-gradient(215deg, #99F6E4 0%, #CFFAFE 48%, rgba(242,252,254,0) 80%)',
    glowColor: 'radial-gradient(circle, #FEF08A 0%, rgba(254,240,138,0) 72%)',
    frameOuterHex: '#14B8A6',
    previewSwatches: ['#F2FCFE', '#14B8A6', '#0E2954'],
  },
  night: {
    id: 'night',
    name: 'Ночной кампус',
    description: 'Тёмная тема для комфортной работы вечером',
    isDark: true,
    canvasBg: '#0B1528',
    washGradient:
      'linear-gradient(215deg, rgba(14,165,233,0.16) 0%, rgba(30,58,138,0.14) 48%, rgba(11,21,40,0) 80%)',
    glowColor:
      'radial-gradient(circle, rgba(250,204,21,0.12) 0%, rgba(11,21,40,0) 72%)',
    frameOuterHex: '#F59E0B',
    previewSwatches: ['#0B1528', '#1E293B', '#F59E0B'],
  },
};

export type CardShape = 'pill' | 'rounded' | 'square';
export type TableDensity = 'compact' | 'normal' | 'spacious';
export type FontScale = 'normal' | 'large';
export type AnimationIntensity = 'off' | 'subtle' | 'playful';
export type BorderStyle = 'poster' | 'classic';

export interface DailyHabitItem {
  id: string;
  label: string;
  done: boolean;
}

export const DEFAULT_DAILY_HABITS: DailyHabitItem[] = [
  { id: 'hab-1', label: 'Подготовить тетрадь, учебник и ручку к уроку', done: false },
  { id: 'hab-2', label: 'Проверить камеру, микрофон и заряд устройства', done: false },
  { id: 'hab-3', label: 'Записать домашние задания в дневник 5М', done: false },
  { id: 'hab-4', label: 'Повторить новые правила или слова 10 минут', done: false },
];

export type ChatFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type ChatBubbleStyle = 'rounded' | 'compact' | 'pill';
export type ChatDensity = 'compact' | 'comfortable' | 'spacious';
export type ChatBubbleWidth = 'normal' | 'wide';
export type ChatWallpaper =
  | 'sky'
  | 'dots'
  | 'grid'
  | 'warm'
  | 'mint'
  | 'lavender'
  | 'midnight'
  | 'plain';
export type ChatAnimationLevel = 'max' | 'smooth' | 'off';
export type ChatComposerHeight = 'compact' | 'normal' | 'tall';
export type ChatDoubleTapEmoji = '❤️' | '👍' | '🔥' | '⭐' | '😊' | '🤲';

export interface ChatSettings {
  fontSize: ChatFontSize;
  bubbleStyle: ChatBubbleStyle;
  density: ChatDensity;
  bubbleWidth: ChatBubbleWidth;
  showAvatars: boolean;
  showTimestamps: boolean;
  showSenderNames: boolean;
  showDayDividers: boolean;
  wallpaper: ChatWallpaper;
  showOrbsAndSparkles: boolean;
  showWatermark: boolean;
  animationLevel: ChatAnimationLevel;
  sendBurst: boolean;
  doubleTapHeart: boolean;
  defaultDoubleTapEmoji: ChatDoubleTapEmoji;
  enterToSend: boolean;
  showEmojiButton: boolean;
  showPaperclipButton: boolean;
  composerHeight: ChatComposerHeight;
  showUnreadBadges: boolean;
  showUnreadDivider: boolean;
  autoScrollOnSend: boolean;
  soundOnReceive: boolean;
  compactChatList: boolean;
}

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  fontSize: 'md',
  bubbleStyle: 'rounded',
  density: 'comfortable',
  bubbleWidth: 'normal',
  showAvatars: true,
  showTimestamps: true,
  showSenderNames: true,
  showDayDividers: true,
  wallpaper: 'sky',
  showOrbsAndSparkles: true,
  showWatermark: true,
  animationLevel: 'max',
  sendBurst: true,
  doubleTapHeart: true,
  defaultDoubleTapEmoji: '❤️',
  enterToSend: true,
  showEmojiButton: true,
  showPaperclipButton: true,
  composerHeight: 'normal',
  showUnreadBadges: true,
  showUnreadDivider: true,
  autoScrollOnSend: true,
  soundOnReceive: true,
  compactChatList: false,
};

export interface AppSettings {
  schoolName: string;
  className: string;
  bannerSubtitle: string;
  theme: ThemeId;
  themeMode?: ThemeMode;
  weekPreset: WeekPreset;
  cardShape: CardShape;
  tableDensity: TableDensity;
  fontScale: FontScale;
  animationIntensity: AnimationIntensity;
  borderStyle: BorderStyle;
  showDecorations: boolean;
  enableAnimations: boolean;
  enableSound: boolean;
  showDuaBanner: boolean;
  duaArabic: string;
  duaTranslation: string;
  studentQuote: string;
  showLiveClock: boolean;
  showReadinessChecklist: boolean;
  pomodoroWorkMins: number;
  checklistItems: DailyHabitItem[];
  defaultMeetingUrl: string;
  subjectLinks: Record<string, string>;
  customLinks: Array<{ id: string; title: string; url: string }>;
  subjectColors: Record<string, SubjectColorKey>;
  timeSlots: TimeSlot[];
  chatSettings: ChatSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  schoolName: 'Atfal School',
  className: 'Класс 5М',
  bannerSubtitle: 'Онлайн-школа',
  theme: 'sunny',
  themeMode: 'light',
  weekPreset: 'sun-thu',
  cardShape: 'pill',
  tableDensity: 'normal',
  fontScale: 'normal',
  animationIntensity: 'playful',
  borderStyle: 'poster',
  showDecorations: true,
  enableAnimations: true,
  enableSound: true,
  showDuaBanner: true,
  duaArabic: 'رَبِّ زِدْنِي عِلْمًا',
  duaTranslation: '«Господи, прибавь мне знаний!»',
  studentQuote: 'Каждый урок — шаг к новым знаниям и успехам!',
  showLiveClock: true,
  showReadinessChecklist: true,
  pomodoroWorkMins: 25,
  checklistItems: DEFAULT_DAILY_HABITS,
  defaultMeetingUrl: '',
  subjectLinks: {},
  customLinks: [],
  subjectColors: {},
  timeSlots: DEFAULT_TIME_SLOTS,
  chatSettings: DEFAULT_CHAT_SETTINGS,
};

export type HomeworkPriority = 'normal' | 'important' | 'urgent';

export interface HomeworkItem {
  id: string;
  subject: string;
  title: string;
  dueDate: string;
  priority?: HomeworkPriority;
  category?: string;
  completed: boolean;
  createdAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
}

export interface SchoolResourceLink {
  id: string;
  title: string;
  description: string;
  url: string;
}

export type SubjectColorKey =
  | 'gold'
  | 'blue'
  | 'red'
  | 'green'
  | 'purple'
  | 'teal'
  | 'orange'
  | 'indigo'
  | 'pink';

export interface SubjectStyle {
  key: SubjectColorKey;
  label: string;
  bg: string;
  text: string;
  border: string;
  hoverBg: string;
  accentHex: string;
}

export const SUBJECT_COLOR_PRESETS: Record<SubjectColorKey, SubjectStyle> = {
  gold: {
    key: 'gold',
    label: 'Солнечный',
    bg: 'bg-[#FFC336]',
    text: 'text-[#0E2954]',
    border: 'border-[#E5A312]',
    hoverBg: 'hover:bg-[#FFB718]',
    accentHex: '#FFC336',
  },
  blue: {
    key: 'blue',
    label: 'Голубой',
    bg: 'bg-[#17BDF0]',
    text: 'text-[#0E2954]',
    border: 'border-[#0699C9]',
    hoverBg: 'hover:bg-[#08B2E6]',
    accentHex: '#17BDF0',
  },
  red: {
    key: 'red',
    label: 'Коралловый',
    bg: 'bg-[#F4434E]',
    text: 'text-white',
    border: 'border-[#D12834]',
    hoverBg: 'hover:bg-[#E6323D]',
    accentHex: '#F4434E',
  },
  green: {
    key: 'green',
    label: 'Изумрудный',
    bg: 'bg-[#2BB656]',
    text: 'text-white',
    border: 'border-[#1E9242]',
    hoverBg: 'hover:bg-[#229D48]',
    accentHex: '#2BB656',
  },
  purple: {
    key: 'purple',
    label: 'Фиолетовый',
    bg: 'bg-[#A855F7]',
    text: 'text-white',
    border: 'border-[#8635D6]',
    hoverBg: 'hover:bg-[#9333EA]',
    accentHex: '#A855F7',
  },
  teal: {
    key: 'teal',
    label: 'Бирюзовый',
    bg: 'bg-[#0D9488]',
    text: 'text-white',
    border: 'border-[#0F766E]',
    hoverBg: 'hover:bg-[#0B7C71]',
    accentHex: '#0D9488',
  },
  orange: {
    key: 'orange',
    label: 'Апельсин',
    bg: 'bg-[#F97316]',
    text: 'text-white',
    border: 'border-[#C2410C]',
    hoverBg: 'hover:bg-[#EA580C]',
    accentHex: '#F97316',
  },
  indigo: {
    key: 'indigo',
    label: 'Индиго',
    bg: 'bg-[#4F46E5]',
    text: 'text-white',
    border: 'border-[#3730A3]',
    hoverBg: 'hover:bg-[#4338CA]',
    accentHex: '#4F46E5',
  },
  pink: {
    key: 'pink',
    label: 'Малиновый',
    bg: 'bg-[#EC4899]',
    text: 'text-white',
    border: 'border-[#BE185D]',
    hoverBg: 'hover:bg-[#DB2777]',
    accentHex: '#EC4899',
  },
};

const DEFAULT_SUBJECT_COLOR_MAP: Record<string, SubjectColorKey> = {
  'русский': 'gold',
  'литература': 'gold',
  'математика': 'blue',
  'английский': 'red',
  'география': 'red',
  'история': 'green',
  'биология': 'purple',
};

const FALLBACK_KEYS: SubjectColorKey[] = ['teal', 'orange', 'indigo', 'pink'];

export function getSubjectStyle(
  subjectName: string,
  customColors?: Record<string, SubjectColorKey>
): SubjectStyle {
  const trimmed = subjectName.trim();
  if (customColors && customColors[trimmed]) {
    return SUBJECT_COLOR_PRESETS[customColors[trimmed]];
  }
  const key = trimmed.toLowerCase();
  if (DEFAULT_SUBJECT_COLOR_MAP[key]) {
    return SUBJECT_COLOR_PRESETS[DEFAULT_SUBJECT_COLOR_MAP[key]];
  }
  for (const [knownKey, colorKey] of Object.entries(DEFAULT_SUBJECT_COLOR_MAP)) {
    if (key.includes(knownKey) || knownKey.includes(key)) {
      return SUBJECT_COLOR_PRESETS[colorKey];
    }
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SUBJECT_COLOR_PRESETS[FALLBACK_KEYS[Math.abs(hash) % FALLBACK_KEYS.length]];
}

export const KNOWN_SUBJECTS = [
  'Русский',
  'Литература',
  'Математика',
  'Английский',
  'География',
  'Биология',
  'История',
];

export const HOMEWORK_TEMPLATES = [
  'Выучить правило',
  'Решить номера',
  'Прочитать параграф',
  'Выполнить упражнение',
  'Повторить слова',
  'Подготовиться к тесту',
];

export const STUDENT_QUOTES_PRESETS = [
  'Каждый урок — шаг к новым знаниям и успехам!',
  'Знания украшают человека в любое время.',
  'По чуть-чуть каждый день — и цель достигнута!',
  'Внимательность на уроке экономит время дома.',
];

export function getSubjectStats(
  schedule: ScheduleGrid,
  timeSlots: TimeSlot[],
  days: DayColumn[],
  customColors?: Record<string, SubjectColorKey>
) {
  const counts: Record<string, number> = {};
  let totalLessons = 0;

  for (const slot of timeSlots) {
    const row = schedule[slot.id];
    if (!row) continue;
    for (const day of days) {
      const subj = row[day.key]?.trim();
      if (subj) {
        counts[subj] = (counts[subj] || 0) + 1;
        totalLessons++;
      }
    }
  }

  return {
    totalLessons,
    subjects: Object.entries(counts)
      .map(([name, count]) => ({
        name,
        count,
        style: getSubjectStyle(name, customColors),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru')),
  };
}

export function formatMinutesAsClock(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}.${String(m).padStart(2, '0')}`;
}

export function parseClockToMinutes(clockStr: string, fallback: number): number {
  const m = clockStr.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
  return h * 60 + min;
}

export function playChimeSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 gentle chord
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + index * 0.12;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore audio context blocks
  }
}

export const DEFAULT_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Добро пожаловать в онлайн-кабинет 5М',
    body: 'Проверяйте расписание, подключайтесь к видеоурокам по кнопке «Войти на урок» и отслеживайте оценки в журнале.',
    pinned: true,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_RESOURCES: SchoolResourceLink[] = [
  {
    id: 'res-1',
    title: 'Электронный журнал (Google Таблица)',
    description: 'Исходная таблица оценок класса 5М',
    url: 'https://docs.google.com/spreadsheets/d/114C_po8EF0Up0Zbc898oBxNv_D2YDNUJqtNi1dvVALc/edit?gid=595091036#gid=595091036',
  },
];
