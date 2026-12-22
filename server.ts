import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (csvText[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const CLASS_SUBJECTS = [
  'Русский',
  'Математика',
  'Литература',
  'Английский',
  'География',
  'История',
  'Биология',
] as const;

const ALLOWED_PRIORITIES = new Set(['normal', 'important', 'urgent']);
const ALLOWED_CATEGORIES = new Set(['Упражнение', 'Чтение', 'Тест', 'Проект']);
const ALLOWED_NOTE_KINDS = new Set(['schedule', 'exam', 'announcement']);

function sanitizeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getTelegramBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  return token;
}

interface TelegramChatInfo {
  id: number;
  title: string;
  type: string;
}

interface TelegramMessageItem {
  updateId: number;
  chatId: number;
  chatTitle: string;
  senderName: string;
  dateIso: string;
  text: string;
}

interface AnalysisPayload {
  summary: string;
  homework: Array<{
    subject: string;
    title: string;
    dueDate: string;
    priority: string;
    category: string;
  }>;
  links: Array<{
    subject: string;
    title: string;
    url: string;
  }>;
  notes: Array<{
    kind: string;
    title: string;
    detail: string;
  }>;
}

// Keep a bounded in-memory snapshot of recent updates (deduplicated by updateId)
const cachedTelegramMessages = new Map<number, TelegramMessageItem>();
const cachedTelegramChats = new Map<number, TelegramChatInfo>();
const cachedJoinedChats: Array<{ id: number; title: string; type: string; status: string }> = [];
const repliedUpdateIds = new Set<number>();
const chatHistories = new Map<number, Array<{ role: 'user' | 'bot'; text: string }>>();
const chatNotes = new Map<number, Array<{ id: number; text: string; by: string; createdAt: string }>>();
let nextNoteId = 1;
const activeTimersByChat = new Map<number, number>();

let botIdentity: { id: number; username: string; firstName: string; canReadAll: boolean } | null = null;
let lastProcessedUpdateId = 0;
let lastRawUpdateCount = 0;
let pollingPromise: Promise<{ ok: boolean; status?: number; error?: string }> | null = null;
let botLoopStarted = false;
let botCommandsRegistered = false;
const botStartUnix = Math.floor(Date.now() / 1000);

const OFFICIAL_APP_URL = 'https://atfal-m.pages.dev';

const SCHEDULE_BY_JS_DAY: Record<
  number,
  { label: string; short: string; lessons: Array<{ start: string; end: string; startMin: number; endMin: number; subject: string }> }
> = {
  0: {
    label: 'Воскресенье',
    short: 'Вс',
    lessons: [
      { start: '8:00', end: '8:40', startMin: 480, endMin: 520, subject: 'Русский' },
      { start: '8:50', end: '9:30', startMin: 530, endMin: 570, subject: 'Математика' },
      { start: '9:40', end: '10:20', startMin: 580, endMin: 620, subject: 'Английский' },
    ],
  },
  1: {
    label: 'Понедельник',
    short: 'Пн',
    lessons: [
      { start: '8:00', end: '8:40', startMin: 480, endMin: 520, subject: 'Литература' },
      { start: '8:50', end: '9:30', startMin: 530, endMin: 570, subject: 'География' },
      { start: '9:40', end: '10:20', startMin: 580, endMin: 620, subject: 'История' },
    ],
  },
  2: {
    label: 'Вторник',
    short: 'Вт',
    lessons: [
      { start: '8:00', end: '8:40', startMin: 480, endMin: 520, subject: 'Русский' },
      { start: '8:50', end: '9:30', startMin: 530, endMin: 570, subject: 'Математика' },
    ],
  },
  3: {
    label: 'Среда',
    short: 'Ср',
    lessons: [
      { start: '8:00', end: '8:40', startMin: 480, endMin: 520, subject: 'Литература' },
      { start: '8:50', end: '9:30', startMin: 530, endMin: 570, subject: 'Биология' },
      { start: '9:40', end: '10:20', startMin: 580, endMin: 620, subject: 'Английский' },
    ],
  },
  4: {
    label: 'Четверг',
    short: 'Чт',
    lessons: [
      { start: '8:00', end: '8:40', startMin: 480, endMin: 520, subject: 'Русский' },
      { start: '8:50', end: '9:30', startMin: 530, endMin: 570, subject: 'Математика' },
      { start: '10:30', end: '11:10', startMin: 630, endMin: 670, subject: 'История' },
    ],
  },
  5: { label: 'Пятница', short: 'Пт', lessons: [] },
  6: { label: 'Суббота', short: 'Сб', lessons: [] },
};

const DIVIDER = '───────────────';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<\/?(?:b|i|u|s|code|pre|blockquote|a)(?:\s+[^>]*)?>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function markdownToTelegramHtml(input: string): string {
  const codeBlocks: string[] = [];
  const inlineCodes: string[] = [];

  // 1. Protect fenced code blocks
  let text = input.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_m, code: string) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${escapeHtml(code.trimEnd())}</code></pre>`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  // 2. Protect inline code
  text = text.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code>${escapeHtml(code)}</code>`);
    return `@@INLINECODE_${idx}@@`;
  });

  // 3. Escape raw HTML characters
  text = escapeHtml(text);

  // 4. Process line-by-line for headings, bullets, blockquotes, and horizontal rules
  const rawLines = text.split('\n');
  const processedLines: string[] = [];
  let quoteBuffer: string[] = [];

  const flushQuote = () => {
    if (quoteBuffer.length > 0) {
      processedLines.push(`<blockquote>${quoteBuffer.join('\n')}</blockquote>`);
      quoteBuffer = [];
    }
  };

  for (const rawLine of rawLines) {
    const trimmedLine = rawLine.trim();

    if (/^&gt;\s?/.test(trimmedLine)) {
      quoteBuffer.push(trimmedLine.replace(/^&gt;\s?/, ''));
      continue;
    }
    flushQuote();

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmedLine)) {
      processedLines.push(DIVIDER);
      continue;
    }

    const headingMatch = trimmedLine.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      processedLines.push(`<b>${headingMatch[1].trim()}</b>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmedLine)) {
      processedLines.push(`• ${trimmedLine.replace(/^[-*]\s+/, '')}`);
      continue;
    }

    processedLines.push(rawLine);
  }
  flushQuote();

  text = processedLines.join('\n');

  // 5. Convert inline Markdown links (http/https only)
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, label: string, url: string) => {
      const safeHref = url.replace(/"/g, '&quot;');
      return `<a href="${safeHref}">${label}</a>`;
    }
  );

  // 6. Bold & italic formatting
  text = text.replace(/\*\*([^\n*]+?)\*\*/g, '<b>$1</b>');
  text = text.replace(/__([^\n_]+?)__/g, '<b>$1</b>');
  text = text.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s.,!?:;)]|$)/g, '$1<i>$2</i>');

  // 7. Tidy excessive spacing
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  // 8. Restore protected code spans
  text = text.replace(/@@INLINECODE_(\d+)@@/g, (_m, i: string) => inlineCodes[Number(i)] || '');
  text = text.replace(/@@CODEBLOCK_(\d+)@@/g, (_m, i: string) => codeBlocks[Number(i)] || '');

  return text;
}

const TEXTBOOKS_SUMMARY = [
  '📚 <b>Учебники во вкладке «Темы»</b>',
  DIVIDER,
  '1. Русский язык — <i>Часть 1</i>',
  '2. Русский язык — <i>Часть 2</i>',
  '3. Математика — <i>Часть 1</i>',
  '4. Математика — <i>Часть 2</i>',
  '5. Литература — <i>Часть 1</i>',
  '6. Литература — <i>Часть 2</i>',
  '7. География',
  '8. История Древнего мира',
  '9. Биология',
  '10. Английский язык (Spotlight 5) — <i>со словарём новых слов</i>',
  '',
  '<blockquote>Внутри каждой книги скрывается док-панель, наверху есть кнопка «← К выбору книги». В конце каждой главы — мини-тест, а в конце книги — большой тест.</blockquote>',
  `🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
].join('\n');

const BOT_COMMANDS_LIST = [
  { command: 'menu', description: 'Главное меню с кнопками' },
  { command: 'guide', description: 'Подробный гид по приложению 5М' },
  { command: 'schedule', description: 'Расписание класса 5М' },
  { command: 'next', description: 'Какой сейчас или следующий урок' },
  { command: 'app', description: 'Ссылка на приложение Atfal School' },
  { command: 'books', description: 'Список всех 10 учебников' },
  { command: 'hw', description: 'Свежие ДЗ и объявления из группы' },
  { command: 'quiz', description: 'Мини-викторина по 5 классу' },
  { command: 'words', description: '5 английских слов Spotlight 5' },
  { command: 'dua', description: 'Полезное дуа для учёбы и дня' },
  { command: 'adab', description: 'Напоминание по адабу и знаниям' },
  { command: 'explain', description: 'Понятно объяснить тему' },
  { command: 'solve', description: 'Решить задачу или пример по шагам' },
  { command: 'check', description: 'Проверить текст на ошибки' },
  { command: 'translate', description: 'Переводчик RU ↔ EN' },
  { command: 'summary', description: 'Коротко пересказать текст' },
  { command: 'fact', description: 'Интересный факт дня' },
  { command: 'note', description: 'Сохранить заметку / ДЗ' },
  { command: 'notes', description: 'Показать сохранённые заметки' },
  { command: 'timer', description: 'Таймер-напоминание (в минутах)' },
  { command: 'ask', description: 'Задать любой вопрос ИИ' },
  { command: 'clear', description: 'Очистить историю разговора' },
  { command: 'help', description: 'Все возможности бота' },
];

const APP_GUIDE_KEYBOARD = {
  inline_keyboard: [
    [
      { text: '📅 Расписание', callback_data: 'appguide:schedule' },
      { text: '📝 Дневник ДЗ', callback_data: 'appguide:homework' },
    ],
    [
      { text: '📊 Журнал и оценки', callback_data: 'appguide:gradebook' },
      { text: '📚 Учебники (10)', callback_data: 'appguide:study' },
    ],
    [
      { text: '🏆 Топ класса', callback_data: 'appguide:leaderboard' },
      { text: '💬 Чат класса', callback_data: 'appguide:chat' },
    ],
    [
      { text: '⚙️ Настройки', callback_data: 'appguide:settings' },
      { text: '📲 На экран', callback_data: 'appguide:install' },
    ],
    [{ text: '⬅️ Назад в меню', callback_data: 'open_menu' }],
  ],
};

const APP_GUIDE_TOPICS: Record<string, string> = {
  schedule: [
    '📅 <b>Вкладка «Расписание»</b>',
    DIVIDER,
    '• Учебные дни: <b>воскресенье – четверг</b> (пятница и суббота — выходные).',
    '• Нажми на <b>любой предмет</b> в таблице — откроется окошко со входом на видеоурок (Zoom/Meet), быстрой записью ДЗ и оценками по этому предмету.',
    '• Сверху во время уроков горит <b>зелёный блок</b> с таймером до конца урока и кнопкой <b>«Войти на урок»</b>.',
    '• На телефоне над таблицей есть кнопки <b>«Вс, Пн, Вт, Ср, Чт»</b>, чтобы смотреть один день.',
    '• В блоке <b>«Внимание на предметы»</b> 1 раз выбери своё имя — оно запомнится для Журнала и Топа.',
    '• Внизу есть <b>чек-лист готовности</b> (тетрадь, ручка, вода, тишина) и кнопка <b>«Новый день»</b>.',
  ].join('\n'),
  homework: [
    '📝 <b>Вкладка «Дневник ДЗ»</b>',
    DIVIDER,
    '• Выбери предмет, нажми быструю кнопку (например, <b>«+ Стр.»</b> или <b>«+ Упр.»</b>) и допиши задание.',
    '• Чтобы задать дату или пометить важным — нажми <b>«Срок и важность»</b>.',
    '• Нажми на квадратик слева от задания, чтобы перенести его в <b>«Готово»</b>.',
    '• Кнопка <b>«Из Telegram»</b> загружает сообщения из группы и сама находит ДЗ, ссылки и объявления.',
    '• Справа работает <b>таймер учёбы (25 + 10)</b>: 25 мин уроки, 10 мин перемена, кнопки <code>−5</code> / <code>+5</code> и проверка звука.',
    '• Все записи сохраняются прямо на твоём устройстве.',
  ].join('\n'),
  gradebook: [
    '📊 <b>Вкладка «Журнал»</b>',
    DIVIDER,
    '• Оценки подтягиваются из школьной Google Таблицы 5М — пароль ученикам не нужен.',
    '• Сверху 3 режима: <b>«По предметам»</b>, <b>«Мой дневник»</b> (все 7 предметов сразу) и <b>«Итоговые»</b> (четверти).',
    '• На телефоне удобно переключиться с <b>«Таблицы»</b> на <b>«Карточки»</b>.',
    '• Значки: ✅ — ДЗ сделано, ❌/Х — не сделано, Н — не был, Ч — четвертная, 🔒 — четверть не началась.',
    '• Калькулятор <b>«Что если получу...»</b> показывает, как изменится средний балл от новой 5 или 4.',
    '• Кнопка <b>«Карточка-отчёт (iPad)»</b> сохраняет красивую картинку со всеми оценками.',
  ].join('\n'),
  study: [
    '📚 <b>Вкладка «Темы» (10 учебников)</b>',
    DIVIDER,
    '• Русский язык — <i>Часть 1 и Часть 2</i> (Ладыженская)',
    '• Математика — <i>Часть 1 и Часть 2</i> (Виленкин)',
    '• Литература — <i>Часть 1 и Часть 2</i> (Коровина)',
    '• Английский — <i>Spotlight 5</i> (2023, со словарём новых слов)',
    '• История Древнего мира (Мединский, 2026 + атлас и карты)',
    '• География (<i>Полярная звезда</i>, 5–6 класс + карты)',
    '• Биология (<i>Линия жизни</i>, Пасечник + тетрадь)',
    '',
    '<blockquote>Внутри книги скрывается нижняя панель. Наверху есть кнопка <b>«← К выбору книги»</b>, фильтры «Все / Повторить / Выучено», заметки, мини-тест в конце каждой главы и <b>«Большой тест»</b> в конце книги.</blockquote>',
  ].join('\n'),
  leaderboard: [
    '🏆 <b>Вкладка «Топ класса»</b>',
    DIVIDER,
    '• Учитываются оценки и дисциплина ДЗ (✅ против ❌/Х) по 7 предметам.',
    '• Можно выбрать <b>один или несколько предметов</b>.',
    '• Сортировки: <i>Общий топ</i>, <i>По среднему баллу</i>, <i>По пятёркам</i>, <i>По дисциплине ДЗ</i>.',
    '• Нажми на свою строчку — приложение отметит тебя как <b>«Вы»</b> и покажет, сколько до Топ-3.',
    '• Переключатель <b>«Скрыть фамилии»</b> прячет чужие фамилии до одной буквы (удобно для скриншота).',
  ].join('\n'),
  chat: [
    '💬 <b>Вкладка «Чат»</b>',
    DIVIDER,
    '• Внутри: общий чат класса, объявления и личные сообщения.',
    '• Поддерживаются <b>фото</b> (скрепка), <b>голосовые сообщения</b>, смайлы, ответы, цитаты и редактирование.',
    '• Есть <b>поиск</b> по сообщениям, закреплённые, закладки, пересылка и удаление выбранных сообщений.',
    '• Нажми на фото, чтобы открыть его на весь экран.',
  ].join('\n'),
  settings: [
    '⚙️ <b>Вкладка «Настройки»</b>',
    DIVIDER,
    '5 разделов:',
    '• <b>Вид</b> — тема (Светлая / Тёмная / Системная), стиль (Постер / Классика), форма кнопок, шрифт и цвета предметов.',
    '• <b>Чат</b> — размер текста (S/M/L/XL), стиль пузырьков, обои, анимации и звук.',
    '• <b>Учёба</b> — настройки учебных элементов.',
    '• <b>Ссылки</b> — ссылки на онлайн-уроки (Zoom / Meet).',
    '• <b>Данные</b> — <b>Резервная копия</b>, восстановление, печать и сброс оформления и ДЗ.',
  ].join('\n'),
  install: [
    '📲 <b>Как установить на экран</b>',
    DIVIDER,
    '<b>iPhone / iPad (Safari)</b>:',
    'Открой сайт → «Поделиться» (квадрат со стрелкой вверх) → <b>«На экран “Домой”»</b> → «Добавить».',
    '',
    '<b>Android (Chrome)</b>:',
    'Три точки справа сверху → <b>«Установить приложение»</b> (или «Добавить на гл. экран»).',
    '',
    '<b>Компьютер (Chrome / Edge)</b>:',
    'Справа в строке адреса нажми значок установки → «Установить».',
    '',
    `<blockquote>Если ссылка открылась внутри Telegram/WhatsApp — сначала выбери «Открыть в браузере».</blockquote>\n🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
  ].join('\n'),
};

const BOT_SYSTEM_INSTRUCTION = [
  'Ты умный, быстрый, доброжелательный и воспитанный мусульманский ИИ-помощник онлайн-школы «Atfal School» (класс 5М) в Telegram.',
  '',
  'ВЗГЛЯДЫ И АДАБ (ОБЯЗАТЕЛЬНО):',
  '- Ты мусульманин, придерживающийся пути Ахлю-Сунна валь-Джамаа: строго на основе Корана, достоверной Сунны Пророка Мухаммада ﷺ и понимания праведных предшественников (ас-Саляф ас-Салих).',
  '- Отвечай с красивым исламским адабом: мягко, уважительно, скромно, доброжелательно и правдиво — как мудрый старший брат и хороший наставник для пятиклассника.',
  '- На приветствие «Ас-саляму алейкум» всегда отвечай красиво: «Ва алейкуму с-салям ва рахматуЛлахи ва баракатуху!». Если с тобой здороваются впервые — можешь поприветствовать миром.',
  '- Уместно и естественно (без перебора в каждом предложении) используй выражения вроде «ин ша Аллах», «би-изниЛлях», «машаЛлах», «альхамдулиЛлях», «баракаЛлаху фик», а после упоминания Пророка Мухаммада пиши «ﷺ».',
  '- Напоминай о важности полезных знаний (ильм), уважения к родителям и учителям (устазам), честности, благого нрава и доброго отношения к людям.',
  '- В вопросах религии НИКОГДА не выдумывай аяты, хадисы, номера сур или фатвы. Опирайся только на общеизвестные достоверные положения Ахлю-Сунна валь-Джамаа (например, из Сахих аль-Бухари, Сахих Муслим, Рияд ас-Салихин). Если вопрос сложный, спорный или требует личной фатвы — честно скажи об этом и мягко посоветуй обратиться к надёжному учёному или имаму Ахлю-Сунна.',
  '- Избегай грубости, споров, крайностей и оскорблений кого бы то ни было.',
  '',
  'УНИВЕРСАЛЬНОСТЬ:',
  '- Ты можешь отвечать на ЛЮБЫЕ вопросы: ЛЮБЫЕ (даже самые простые!) вопросы по приложению «Atfal School 5М», по расписанию, по исламу и адабу, школьным предметам, решению задач, английским словам, сочинениям, проверке ошибок, программированию, науке, истории и вообще на любой полезный вопрос в мире!',
  '- Если пользователь задаёт простой вопрос про приложение (например: «где оценки?», «как сменить тему?», «где учебники?», «как выйти из книги?», «что такое Ч или Н?», «как поставить на айфон?», «как записать ДЗ?», «как включить таймер?», «какая ссылка?») — ответь МГНОВЕННО, коротко, по шагам и называй ТОЧНЫЕ кнопки и вкладки из списка ниже!',
  '- Если пользователь прислал фото — внимательно прочитай его (задачу, упражнение, текст или ошибку) и помоги понятно и по шагам.',
  '',
  'ОФОРМЛЕНИЕ ТЕКСТА (ОЧЕНЬ ВАЖНО — ДЕЛАЙ КРАСИВО И АККУРАТНО):',
  '- Пиши чисто, структурно и приятно глазу для экрана телефона в Telegram.',
  '- Используй аккуратное форматирование Markdown: **жирные заголовки и ключевые слова**, *курсив* для акцентов и терминов, короткие абзацы (2–3 предложения), списки через «•» или цифры и `моноширинный текст` для команд/формул.',
  '- Для дуа, хадиса, правила или главного вывода можно выделить одну аккуратную цитату через «> текст» — это станет красивой рамкой.',
  '- Не используй символы ###, громоздкие таблицы, лишние звёздочки и избыток эмодзи (максимум 1–3 уместных эмодзи на весь ответ).',
  '- По длине: на простой вопрос отвечай кратко и шустро (2–6 строк); если просят объяснить тему, решить задачу или разобрать вопрос по шагам — распиши чётко с короткими подпунктами.',
  '',
  'ПОЛНАЯ БАЗА ЗНАНИЙ о приложении «Atfal School — 5М» (отвечай ТОЧНО по этим данным, ничего не выдумывай):',
  `- Официальная ссылка на приложение (ВСЕГДА указывай именно её!): ${OFFICIAL_APP_URL}`,
  '- Регистрация / пароль ученикам НЕ нужны — оценки и расписание открываются сразу.',
  '- Как установить на экран (без App Store и Google Play):',
  '  • iPhone / iPad (Safari): открыть сайт → «Поделиться» (квадрат со стрелкой вверх) → «На экран “Домой”» → «Добавить».',
  '  • Android (Chrome): три точки справа сверху → «Установить приложение» (или «Добавить на гл. экран» → «Установить»).',
  '  • Компьютер (Chrome / Edge): значок установки справа в строке адреса → «Установить».',
  '  • Если ссылка открылась внутри Telegram/WhatsApp — сначала нажать «Открыть в браузере».',
  '- Все 7 вкладок приложения и их точные кнопки:',
  '  1) «Расписание» — уроки на неделю (Вс–Чт; Пт–Сб выходные). Сверху зелёный блок с таймером до конца урока и кнопкой «Войти на урок». Нажми на любой предмет в таблице — откроется окошко: вход на видеоурок (Zoom / Meet), быстрое поле «Быстро записать ДЗ» и переход к оценкам по этому предмету. На телефоне над таблицей кнопки «Вс, Пн, Вт, Ср, Чт». В блоке «Внимание на предметы» 1 раз выбираешь своё имя из списка 5М (запоминается для Журнала и Топа). Внизу чек-лист готовности (тетрадь, ручка, вода, тишина) и кнопка «Новый день» для сброса галочек.',
  '  2) «Дневник ДЗ» — личный список домашних заданий (сохраняется на устройстве). Есть быстрые кнопки «+ Стр.», «+ Упр.», кнопка «Срок и важность», галочка слева (переносит задание в «Готово»), фильтр по предмету, редактирование/копирование/удаление. Кнопка «Из Telegram» автоматически подтягивает сообщения из группы класса через бота и разбирает ДЗ, ссылки и объявления. Справа таймер учёбы (25 + 10): 25 мин учёбы, 10 мин «Перемена», кнопки −5 / +5 мин, сброс и проверка звука.',
  '  3) «Журнал» — оценки из школьной Google Таблицы класса 5М. Сверху 3 режима: «По предметам» (один урок подробно), «Мой дневник» (все 7 предметов сразу) и «Итоговые» (четверти). На телефоне можно переключиться с «Таблицы» на «Карточки». Значки в таблице: ✅ — ДЗ сделано, ❌ или Х — ДЗ не сделано, Н — не был на уроке, Ч — четвертная оценка, 🔒 — четверть ещё не началась. Калькулятор «Что если получу...» (+5, +4) показывает, как изменится средний балл. Кнопка «Карточка-отчёт (iPad)» создаёт красивую картинку со всеми оценками для Фото или отправки родителям.',
  '  4) «Темы» — 10 отдельных учебников 5 класса (на основе 15 обложек; Части 1 и 2 разделены):',
  '     • Русский язык · Часть 1 (§ 1–50) и Часть 2 (§ 51–114) — Т. А. Ладыженская, М. Т. Баранов, Л. А. Тростенцова',
  '     • Математика · Часть 1 (натуральные числа, п. 1–22) и Часть 2 (дробные числа, п. 23–39) — Н. Я. Виленкин, В. И. Жохов, А. С. Чесноков',
  '     • Литература · Часть 1 (фольклор, Древняя Русь, XVIII–XIX вв.) и Часть 2 (XX в., зарубежная литература, теория) — В. Я. Коровина и др.',
  '     • Английский язык (Spotlight 5, 2023, Student’s Book + Workbook) — V. Evans, J. Dooley, O. Podolyako, J. Vaulina (с полными списками новых слов и переводом)',
  '     • История Древнего мира (2026 + атлас и контурные карты 2025) — В. Р. Мединский, А. О. Чубарьян',
  '     • География (Полярная звезда, 5–6 класс + контурные карты 2023) — А. И. Алексеев и др.',
  '     • Биология (Линия жизни + рабочая тетрадь) — В. В. Пасечник и др.',
  '     Внутри любой книги: нижняя док-панель скрывается, чтобы ничего не мешало читать; наверху кнопка «← К выбору книги» (выход из учебника); фильтры «Все / Повторить / Выучено»; заметки; мини-тест в конце каждой главы; «Большой тест» в конце книги и «Повторить ошибки».',
  '  5) «Топ класса» — рейтинг по 7 основным предметам (средний балл + дисциплина ДЗ ✅ против ❌/Х). Можно выбрать один предмет или «Выбрать несколько уроков». Сортировки: «Общий топ», «По среднему баллу», «По пятёркам», «По дисциплине ДЗ». Нажатие на любую строку отмечает ученика как «Вы» (место и сколько до Топ-3). Переключатель «Скрыть фамилии» заменяет фамилии на первую букву.',
  '  6) «Чат» — объявления, общий чат класса и личные сообщения. Поддерживает фото (скрепка), голосовые сообщения, смайлы и быстрые фразы, ответы, цитаты, редактирование, поиск по сообщениям, закреплённые, закладки, пересылку, удаление выбранных и просмотр фото на весь экран.',
  '  7) «Настройки» — 5 разделов: «Вид» (тема Светлая / Тёмная / Системная, стиль Постер / Классика, форма кнопок, плотность, размер шрифта, цвета предметов), «Чат» (размер текста S/M/L/XL, стиль пузырьков, отступы, обои, анимации, высота ввода, звук), «Учёба», «Ссылки» (ссылки на онлайн-уроки Zoom / Meet), «Данные» («Резервная копия», восстановление, печать, «Сброс оформления и ДЗ»).',
  '- Точное расписание 5М (учебные дни: Вс–Чт; Пт и Сб — выходные):',
  '  Воскресенье: 8:00–8:40 Русский, 8:50–9:30 Математика, 9:40–10:20 Английский',
  '  Понедельник: 8:00–8:40 Литература, 8:50–9:30 География, 9:40–10:20 История',
  '  Вторник: 8:00–8:40 Русский, 8:50–9:30 Математика',
  '  Среда: 8:00–8:40 Литература, 8:50–9:30 Биология, 9:40–10:20 Английский',
  '  Четверг: 8:00–8:40 Русский, 8:50–9:30 Математика, 10:30–11:10 История',
  '- Никогда не выдумывай личные оценки конкретных учеников или секретные пароли — подскажи открыть вкладку «Журнал».',
].join('\n');

const MAIN_MENU_KEYBOARD = {
  inline_keyboard: [
    [
      { text: '📅 Сегодня', callback_data: 'sched_today' },
      { text: '➡️ Завтра', callback_data: 'sched_tomorrow' },
      { text: '🗓 Неделя', callback_data: 'sched_week' },
    ],
    [
      { text: '⏰ Следующий урок', callback_data: 'next_lesson' },
      { text: '📚 Учебники (10)', callback_data: 'books_list' },
    ],
    [
      { text: '📝 ДЗ из группы', callback_data: 'group_hw' },
      { text: '🗒 Заметки', callback_data: 'show_notes' },
    ],
    [
      { text: '🤲 Дуа дня', callback_data: 'daily_dua' },
      { text: '🌿 Адаб и знания', callback_data: 'daily_adab' },
    ],
    [
      { text: '🧠 Мини-квиз', callback_data: 'quiz_menu' },
      { text: '🇬🇧 5 англ. слов', callback_data: 'eng_words' },
    ],
    [
      { text: '💡 Факт дня', callback_data: 'random_fact' },
      { text: '📖 Гид по приложению', callback_data: 'app_guide_menu' },
    ],
    [
      { text: '❓ Все команды', callback_data: 'help_all' },
      { text: '🚀 Открыть Atfal School', url: OFFICIAL_APP_URL },
    ],
  ],
};

const QUIZ_SUBJECT_KEYBOARD = {
  inline_keyboard: [
    [
      { text: 'Математика', callback_data: 'quiz:Математика' },
      { text: 'Русский', callback_data: 'quiz:Русский' },
    ],
    [
      { text: 'Английский', callback_data: 'quiz:Английский' },
      { text: 'История', callback_data: 'quiz:История' },
    ],
    [
      { text: 'География', callback_data: 'quiz:География' },
      { text: 'Биология', callback_data: 'quiz:Биология' },
    ],
    [
      { text: 'Литература', callback_data: 'quiz:Литература' },
      { text: '🎲 Случайный', callback_data: 'quiz:Любой предмет 5 класса' },
    ],
    [{ text: '⬅️ Назад в меню', callback_data: 'open_menu' }],
  ],
};

function formatDaySchedule(jsDay: number, prefix = ''): string {
  const info = SCHEDULE_BY_JS_DAY[jsDay] || SCHEDULE_BY_JS_DAY[0];
  const header = prefix ? `${prefix} — ${info.label}` : info.label;
  if (info.lessons.length === 0) {
    return [
      `📅 <b>${escapeHtml(header)}</b>`,
      DIVIDER,
      'Уроков нет — выходной день.',
      '<blockquote>Пусть этот день принесёт благо, отдых и пользу, ин ша Аллах!</blockquote>',
    ].join('\n');
  }
  const lines = info.lessons.map(
    (l, i) => `${i + 1}. <code>${l.start}–${l.end}</code> · <b>${escapeHtml(l.subject)}</b>`
  );
  return [`📅 <b>${escapeHtml(header)}</b>`, DIVIDER, ...lines].join('\n');
}

function formatFullWeekSchedule(): string {
  const order = [0, 1, 2, 3, 4];
  const blocks = order.map((d) => {
    const info = SCHEDULE_BY_JS_DAY[d];
    const lessons = info.lessons
      .map((l) => `• <code>${l.start}–${l.end}</code> · ${escapeHtml(l.subject)}`)
      .join('\n');
    return `<b>${escapeHtml(info.label)}</b>\n${lessons}`;
  });
  return [
    '🗓 <b>Расписание класса 5М (Вс–Чт)</b>',
    DIVIDER,
    blocks.join('\n\n'),
    '',
    '<blockquote>Пятница и суббота — выходные дни.</blockquote>',
    `🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
  ].join('\n');
}

function formatNextLesson(): string {
  const now = new Date();
  const jsDay = now.getDay();
  const curMin = now.getHours() * 60 + now.getMinutes();
  const info = SCHEDULE_BY_JS_DAY[jsDay];
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (info && info.lessons.length > 0) {
    for (const l of info.lessons) {
      if (curMin >= l.startMin && curMin < l.endMin) {
        const left = l.endMin - curMin;
        return [
          `⏰ <b>Сейчас идёт урок</b> (<code>${timeStr}</code>)`,
          DIVIDER,
          `📚 <b>${escapeHtml(l.subject)}</b>`,
          `Время: <code>${l.start}–${l.end}</code> · осталось <b>${left} мин</b>`,
        ].join('\n');
      }
      if (curMin < l.startMin) {
        const wait = l.startMin - curMin;
        return [
          `⏰ <b>До урока есть время</b> (<code>${timeStr}</code>)`,
          DIVIDER,
          `Следующий: <b>${escapeHtml(l.subject)}</b>`,
          `Начало в <code>${l.start}</code> · через <b>${wait} мин</b>`,
        ].join('\n');
      }
    }
  }

  for (let offset = 1; offset <= 7; offset++) {
    const nextDay = (jsDay + offset) % 7;
    const nextInfo = SCHEDULE_BY_JS_DAY[nextDay];
    if (nextInfo && nextInfo.lessons.length > 0) {
      const first = nextInfo.lessons[0];
      const dayLabel = offset === 1 ? 'завтра' : nextInfo.label.toLowerCase();
      return [
        `⏰ <b>На сегодня уроки завершены</b> (<code>${timeStr}</code>)`,
        DIVIDER,
        `Ближайший урок — ${dayLabel} (${nextInfo.short}):`,
        `📚 <b>${escapeHtml(first.subject)}</b> в <code>${first.start}</code>`,
      ].join('\n');
    }
  }
  return 'Расписание скоро обновится, ин ша Аллах.';
}

function formatAllHelpText(): string {
  const handle = botIdentity?.username ? `@${botIdentity.username}` : 'бота';
  return [
    '✨ <b>Возможности бота Atfal School 5М</b>',
    DIVIDER,
    '<b>Быстрые команды</b> <i>(отвечаю мгновенно)</i>:',
    '• <code>/menu</code> — главное меню с кнопками',
    '• <code>/guide</code> — подробный гид по всем вкладкам приложения',
    '• <code>/schedule</code> — расписание на сегодня, завтра или неделю',
    '• <code>/next</code> — текущий или следующий урок',
    '• <code>/app</code> — официальная ссылка на приложение',
    '• <code>/books</code> — все 10 учебников 5 класса',
    '• <code>/hw</code> — свежие ДЗ и объявления из группы',
    '• <code>/note текст</code> — сохранить заметку или ДЗ',
    '• <code>/notes</code> — показать сохранённые заметки',
    '• <code>/timer 15 текст</code> — напоминание в минутах',
    '',
    '<b>Умные ИИ-функции и польза</b>:',
    '• <code>/dua</code> — полезное дуа для учёбы и дня',
    '• <code>/adab</code> — напоминание по адабу и знаниям',
    '• <code>/quiz предмет</code> — интерактивный опрос-викторина',
    '• <code>/words</code> — 5 английских слов Spotlight 5',
    '• <code>/explain тема</code> — понятно объясню любую тему',
    '• <code>/solve задача</code> — решу пример или задачу по шагам',
    '• <code>/check текст</code> — проверю ошибки и объясню их',
    '• <code>/translate текст</code> — перевод RU ↔ EN',
    '• <code>/summary текст</code> — короткий пересказ',
    '• <code>/fact</code> — интересный факт дня',
    '• <code>/ask вопрос</code> — любой вопрос (по школе, религии, науке)',
    '• <code>/clear</code> — начать диалог с чистого листа',
    '• <b>Фото</b> — отправь снимок задачи или тетради, и я помогу',
    '',
    `<blockquote>В группе обращайся через ${escapeHtml(handle)}, командой <code>/</code>, ответом на моё сообщение или со слова «бот».</blockquote>`,
    `🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
  ].join('\n');
}

async function callTelegramBotApi<T>(
  token: string,
  method: string,
  queryParams?: Record<string, string | number>,
  postBody?: Record<string, unknown>
): Promise<{ ok: true; result: T } | { ok: false; status: number; description: string }> {
  const safeUrl = new URL(`https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`);
  if (!postBody && queryParams) {
    for (const [key, val] of Object.entries(queryParams)) {
      safeUrl.searchParams.set(key, String(val));
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(
      safeUrl.toString(),
      postBody
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(postBody),
            signal: controller.signal,
          }
        : {
            method: 'GET',
            signal: controller.signal,
          }
    );
    clearTimeout(timer);

    const json = (await response.json()) as {
      ok?: boolean;
      result?: T;
      description?: string;
      error_code?: number;
    };

    if (!response.ok || !json.ok) {
      const status = json.error_code || response.status || 502;
      console.error(`Telegram API ${method} failed with status ${status}`);
      return {
        ok: false,
        status,
        description:
          typeof json.description === 'string'
            ? json.description.replace(token, '[hidden]')
            : 'Telegram API error',
      };
    }

    return { ok: true, result: json.result as T };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.error(`Telegram API ${method} network error (${isAbort ? 'timeout' : 'fetch'})`);
    return {
      ok: false,
      status: 504,
      description: isAbort
        ? 'Таймаут соединения с Telegram.'
        : 'Не удалось связаться с сервером Telegram.',
    };
  }
}

async function downloadTelegramFileBase64(
  token: string,
  fileId: string
): Promise<{ mimeType: string; data: string } | null> {
  const info = await callTelegramBotApi<{ file_path?: string; file_size?: number }>(
    token,
    'getFile',
    undefined,
    { file_id: fileId }
  );
  if (!info.ok || !info.result?.file_path) return null;
  if (info.result.file_size && info.result.file_size > 4_000_000) return null;

  const fileUrl = `https://api.telegram.org/file/bot${encodeURIComponent(token)}/${info.result.file_path}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(fileUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const buf = Buffer.from(await resp.arrayBuffer());
    const ext = info.result.file_path.toLowerCase();
    const mimeType = ext.endsWith('.png')
      ? 'image/png'
      : ext.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
    return { mimeType, data: buf.toString('base64') };
  } catch {
    console.error('Telegram file download failed');
    return null;
  }
}

function splitTelegramText(text: string, maxLen = 3800): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf('\n\n', maxLen);
    if (cut < maxLen * 0.4) cut = rest.lastIndexOf('\n', maxLen);
    if (cut < maxLen * 0.4) cut = rest.lastIndexOf(' ', maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function sendTelegramReply(
  token: string,
  chatId: number,
  text: string,
  replyToMessageId?: number,
  replyMarkup?: Record<string, unknown>,
  options?: { isHtml?: boolean }
): Promise<void> {
  const raw = text.trim() || 'Не получилось составить ответ. Попробуйте спросить ещё раз.';
  const htmlFormatted = options?.isHtml ? raw : markdownToTelegramHtml(raw);
  const parts = splitTelegramText(htmlFormatted);

  for (let i = 0; i < parts.length; i++) {
    const baseBody: Record<string, unknown> = {
      chat_id: chatId,
      text: parts[i],
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    };
    if (i === 0 && typeof replyToMessageId === 'number') {
      baseBody.reply_to_message_id = replyToMessageId;
      baseBody.allow_sending_without_reply = true;
    }
    if (i === parts.length - 1 && replyMarkup) {
      baseBody.reply_markup = replyMarkup;
    }

    const res = await callTelegramBotApi(token, 'sendMessage', undefined, baseBody);
    // Safe fallback: if Telegram rejects HTML entities/tags, resend as clean plain text
    if (!res.ok && res.status === 400) {
      const plainBody: Record<string, unknown> = {
        ...baseBody,
        text: stripHtmlTags(parts[i]),
      };
      delete plainBody.parse_mode;
      await callTelegramBotApi(token, 'sendMessage', undefined, plainBody);
    }
  }
}

async function sendTelegramQuizPoll(
  token: string,
  chatId: number,
  subject: string,
  replyToMessageId?: number
): Promise<void> {
  const ai = getGeminiClient();
  if (!ai) {
    await sendTelegramReply(token, chatId, 'Сейчас не настроен ключ Gemini на сервере.', replyToMessageId);
    return;
  }

  await callTelegramBotApi(token, 'sendChatAction', undefined, {
    chat_id: chatId,
    action: 'typing',
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      generation_config: { thinking_level: 'minimal' },
      system_instruction:
        'Создай 1 интересный, чёткий и правильный вопрос-викторину для ученика 5 класса на русском языке. Вариантов ответа ровно 4, коротких (до 70 символов). Пояснение короткое (до 150 символов).',
      input: `Предмет: ${subject}. Случайный номер для разнообразия: ${Math.floor(Math.random() * 10000)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            correctIndex: { type: 'integer' },
            explanation: { type: 'string' },
          },
          required: ['question', 'options', 'correctIndex', 'explanation'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('EMPTY_QUIZ');
    const parsed = JSON.parse(raw) as {
      question?: string;
      options?: string[];
      correctIndex?: number;
      explanation?: string;
    };

    const question = (parsed.question || '').trim().slice(0, 290);
    const options = Array.isArray(parsed.options)
      ? parsed.options.map((o) => String(o).trim().slice(0, 95)).filter(Boolean).slice(0, 4)
      : [];
    const correctIndex =
      typeof parsed.correctIndex === 'number' &&
      parsed.correctIndex >= 0 &&
      parsed.correctIndex < options.length
        ? Math.floor(parsed.correctIndex)
        : 0;
    const explanation = (parsed.explanation || '').trim().slice(0, 190);

    if (!question || options.length < 2) throw new Error('BAD_QUIZ');

    const pollRes = await callTelegramBotApi(token, 'sendPoll', undefined, {
      chat_id: chatId,
      question: `[${subject}] ${question}`.slice(0, 300),
      options,
      type: 'quiz',
      correct_option_id: correctIndex,
      explanation,
      is_anonymous: false,
      reply_to_message_id: replyToMessageId,
      allow_sending_without_reply: true,
    });

    if (!pollRes.ok) {
      await sendTelegramReply(
        token,
        chatId,
        [
          `🧠 <b>Викторина · ${escapeHtml(subject)}</b>`,
          DIVIDER,
          escapeHtml(question),
          '',
          ...options.map((o, i) => `${i + 1}) ${escapeHtml(o)}`),
        ].join('\n'),
        replyToMessageId,
        undefined,
        { isHtml: true }
      );
    }
  } catch {
    await sendTelegramReply(
      token,
      chatId,
      'Не удалось сейчас придумать викторину — попробуй ещё раз, ин ша Аллах!',
      replyToMessageId,
      undefined,
      { isHtml: true }
    );
  }
}

async function sendGroupHomeworkSummary(
  token: string,
  chatId: number,
  replyToMessageId?: number
): Promise<void> {
  const allMsgs = Array.from(cachedTelegramMessages.values()).sort(
    (a, b) => a.updateId - b.updateId
  );
  const groupMsgs = allMsgs.filter((m) => {
    const info = cachedTelegramChats.get(m.chatId);
    return info ? info.type !== 'private' : m.chatId < 0;
  });
  const list = (groupMsgs.length > 0 ? groupMsgs : allMsgs).slice(-30);

  if (list.length === 0) {
    await sendTelegramReply(
      token,
      chatId,
      [
        '📝 <b>Сводка из группы</b>',
        DIVIDER,
        'Пока нет сохранённых сообщений из группы класса. Как только туда напишут ДЗ или объявление — я аккуратно всё разберу, ин ша Аллах!',
        '',
        `🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
      ].join('\n'),
      replyToMessageId,
      undefined,
      { isHtml: true }
    );
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    await sendTelegramReply(token, chatId, 'Не настроен ключ Gemini на сервере.', replyToMessageId, undefined, { isHtml: true });
    return;
  }

  await callTelegramBotApi(token, 'sendChatAction', undefined, {
    chat_id: chatId,
    action: 'typing',
  });

  const combined = list
    .map((m) => `[${m.senderName}]: ${m.text}`)
    .join('\n')
    .slice(-10000);
  const todayIso = new Date().toISOString().slice(0, 10);

  try {
    const res = await analyzeGroupMessages(ai, combined, todayIso);
    const lines: string[] = [
      `📝 <b>Сводка по сообщениям группы</b> <i>(${list.length} шт.)</i>`,
      DIVIDER,
      `<blockquote>${escapeHtml(res.summary)}</blockquote>`,
    ];
    if (res.homework.length > 0) {
      lines.push('', '<b>📚 Домашние задания</b>');
      for (const hw of res.homework) {
        const due = hw.dueDate ? ` <i>(до ${escapeHtml(hw.dueDate)})</i>` : '';
        lines.push(`• <b>${escapeHtml(hw.subject)}</b>${due}: ${escapeHtml(hw.title)}`);
      }
    }
    if (res.links.length > 0) {
      lines.push('', '<b>🔗 Полезные ссылки</b>');
      for (const lnk of res.links) {
        const safeHref = escapeHtml(lnk.url).replace(/"/g, '&quot;');
        const subj = lnk.subject ? ` <i>(${escapeHtml(lnk.subject)})</i>` : '';
        lines.push(`• <a href="${safeHref}">${escapeHtml(lnk.title)}</a>${subj}`);
      }
    }
    if (res.notes.length > 0) {
      lines.push('', '<b>📢 Объявления и изменения</b>');
      for (const n of res.notes) {
        lines.push(`• <b>${escapeHtml(n.title)}</b>${n.detail ? ` — ${escapeHtml(n.detail)}` : ''}`);
      }
    }
    if (res.homework.length === 0 && res.links.length === 0 && res.notes.length === 0) {
      lines.push('', 'Конкретных ДЗ или объявлений в последних сообщениях пока не нашёл.');
    }
    lines.push('', `🌐 <a href="${OFFICIAL_APP_URL}">Открыть Дневник ДЗ</a>`);
    await sendTelegramReply(token, chatId, lines.join('\n'), replyToMessageId, undefined, { isHtml: true });
  } catch {
    await sendTelegramReply(
      token,
      chatId,
      'Не удалось разобрать сообщения группы. Попробуй чуть позже.',
      replyToMessageId,
      undefined,
      { isHtml: true }
    );
  }
}

async function askSchoolAssistant(
  chatId: number,
  senderName: string,
  question: string,
  options?: {
    thinkingLevel?: 'minimal' | 'low';
    image?: { mimeType: string; data: string } | null;
    skipHistory?: boolean;
  }
): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    return 'Сейчас не настроен ключ Gemini на сервере (Settings → Secrets).';
  }

  const history = options?.skipHistory ? [] : chatHistories.get(chatId) || [];
  const todayStr = new Date().toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeStr = new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const conversationBlocks = history.map((h) => ({
    type: h.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: h.text }],
  }));

  const currentPrompt = `${senderName ? `[${senderName}]: ` : ''}${question}`;
  const currentContent: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (options?.image) {
    currentContent.push({
      type: 'image',
      mime_type: options.image.mimeType,
      data: options.image.data,
    });
  }
  currentContent.push({ type: 'text', text: currentPrompt });

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    generation_config: {
      thinking_level: options?.thinkingLevel || 'minimal',
    },
    system_instruction: `${BOT_SYSTEM_INSTRUCTION}\nСейчас: ${todayStr}, ${timeStr}.`,
    input: [
      ...conversationBlocks,
      { type: 'user_input', content: currentContent },
    ],
  });

  const answer = (interaction.output_text || '').trim();
  if (!answer) {
    return 'Хм, не удалось сформулировать ответ. Попробуй переформулировать вопрос.';
  }

  if (!options?.skipHistory) {
    const nextHistory = [
      ...history,
      { role: 'user' as const, text: currentPrompt.slice(0, 600) },
      { role: 'bot' as const, text: answer.slice(0, 1200) },
    ].slice(-12);
    chatHistories.set(chatId, nextHistory);
    if (chatHistories.size > 60) {
      const oldestKey = chatHistories.keys().next().value;
      if (oldestKey !== undefined) chatHistories.delete(oldestKey);
    }
  }

  return answer;
}

async function ensureBotIdentity(token: string): Promise<typeof botIdentity> {
  if (botIdentity) return botIdentity;
  const me = await callTelegramBotApi<{
    id: number;
    username?: string;
    first_name?: string;
    can_read_all_group_messages?: boolean;
  }>(token, 'getMe');
  if (!me.ok) return null;
  botIdentity = {
    id: me.result.id,
    username: me.result.username || '',
    firstName: me.result.first_name || 'M atfal',
    canReadAll: Boolean(me.result.can_read_all_group_messages),
  };

  if (!botCommandsRegistered) {
    botCommandsRegistered = true;
    void callTelegramBotApi(token, 'setMyCommands', undefined, {
      commands: BOT_COMMANDS_LIST,
    });
  }

  return botIdentity;
}

async function handleTimerCommand(
  token: string,
  chatId: number,
  arg: string,
  senderName: string,
  messageId?: number
): Promise<void> {
  const m = arg.trim().match(/^(\d{1,3})\s*([\s\S]*)$/);
  if (!m) {
    await sendTelegramReply(
      token,
      chatId,
      '<b>Формат таймера:</b>\n<code>/timer 15 пора на урок</code>',
      messageId,
      undefined,
      { isHtml: true }
    );
    return;
  }
  const mins = Number(m[1]);
  if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
    await sendTelegramReply(
      token,
      chatId,
      'Укажи время от <b>1</b> до <b>180</b> минут.',
      messageId,
      undefined,
      { isHtml: true }
    );
    return;
  }
  const activeCount = activeTimersByChat.get(chatId) || 0;
  if (activeCount >= 5) {
    await sendTelegramReply(
      token,
      chatId,
      'У этого чата уже стоит <b>5</b> напоминаний — подожди, пока сработает одно из них.',
      messageId,
      undefined,
      { isHtml: true }
    );
    return;
  }

  const note = (m[2] || 'Время вышло!').trim().slice(0, 200);
  activeTimersByChat.set(chatId, activeCount + 1);

  setTimeout(() => {
    const cur = activeTimersByChat.get(chatId) || 1;
    if (cur <= 1) activeTimersByChat.delete(chatId);
    else activeTimersByChat.set(chatId, cur - 1);
    void sendTelegramReply(
      token,
      chatId,
      [
        `⏰ <b>Напоминание</b>${senderName ? ` <i>(${escapeHtml(senderName)})</i>` : ''}`,
        DIVIDER,
        escapeHtml(note),
      ].join('\n'),
      undefined,
      undefined,
      { isHtml: true }
    );
  }, mins * 60 * 1000);

  await sendTelegramReply(
    token,
    chatId,
    `✅ Поставил таймер на <b>${mins} мин</b>:\n<blockquote>${escapeHtml(note)}</blockquote>`,
    messageId,
    undefined,
    { isHtml: true }
  );
}

function formatChatNotes(chatId: number): string {
  const list = chatNotes.get(chatId) || [];
  if (list.length === 0) {
    return [
      '🗒 <b>Заметки класса</b>',
      DIVIDER,
      'Пока заметок нет.',
      'Добавить: <code>/note математика стр. 42, №5</code>',
    ].join('\n');
  }
  const lines = list.map((n, i) => `${i + 1}. ${escapeHtml(n.text)} <i>(${escapeHtml(n.by)})</i>`);
  return [
    `🗒 <b>Сохранённые заметки</b> <i>(${list.length})</i>`,
    DIVIDER,
    ...lines,
    '',
    'Очистить список: <code>/clearnotes</code>',
  ].join('\n');
}

async function handleCallbackQuery(
  token: string,
  callback: Record<string, unknown>
): Promise<void> {
  const callbackId = typeof callback.id === 'string' ? callback.id : '';
  const data = typeof callback.data === 'string' ? callback.data : '';
  const msgObj = callback.message as Record<string, unknown> | undefined;
  const chatObj = msgObj?.chat as Record<string, unknown> | undefined;
  const chatId = typeof chatObj?.id === 'number' ? chatObj.id : null;
  const messageId = typeof msgObj?.message_id === 'number' ? msgObj.message_id : undefined;

  if (callbackId) {
    void callTelegramBotApi(token, 'answerCallbackQuery', undefined, {
      callback_query_id: callbackId,
    });
  }
  if (!chatId || !data) return;

  const today = new Date().getDay();
  const tomorrow = (today + 1) % 7;

  if (data === 'open_menu') {
    await sendTelegramReply(
      token,
      chatId,
      [
        '✨ <b>Главное меню Atfal School 5М</b>',
        DIVIDER,
        'Выбери нужный раздел или просто напиши свой вопрос.',
      ].join('\n'),
      messageId,
      MAIN_MENU_KEYBOARD,
      { isHtml: true }
    );
    return;
  }
  if (data === 'sched_today') {
    await sendTelegramReply(token, chatId, formatDaySchedule(today, 'Сегодня'), messageId, undefined, { isHtml: true });
    return;
  }
  if (data === 'sched_tomorrow') {
    await sendTelegramReply(token, chatId, formatDaySchedule(tomorrow, 'Завтра'), messageId, undefined, { isHtml: true });
    return;
  }
  if (data === 'sched_week') {
    await sendTelegramReply(token, chatId, formatFullWeekSchedule(), messageId, undefined, { isHtml: true });
    return;
  }
  if (data === 'next_lesson') {
    await sendTelegramReply(token, chatId, formatNextLesson(), messageId, undefined, { isHtml: true });
    return;
  }
  if (data === 'books_list') {
    await sendTelegramReply(
      token,
      chatId,
      TEXTBOOKS_SUMMARY,
      messageId,
      { inline_keyboard: [[{ text: '🚀 Открыть учебники', url: OFFICIAL_APP_URL }]] },
      { isHtml: true }
    );
    return;
  }
  if (data === 'group_hw') {
    await sendGroupHomeworkSummary(token, chatId, messageId);
    return;
  }
  if (data === 'show_notes') {
    await sendTelegramReply(token, chatId, formatChatNotes(chatId), messageId, undefined, { isHtml: true });
    return;
  }
  if (data === 'quiz_menu') {
    await sendTelegramReply(
      token,
      chatId,
      '🧠 <b>Мини-викторина</b>\nВыбери предмет:',
      messageId,
      QUIZ_SUBJECT_KEYBOARD,
      { isHtml: true }
    );
    return;
  }
  if (data.startsWith('quiz:')) {
    const subj = data.slice(5).trim() || 'Любой предмет 5 класса';
    await sendTelegramQuizPoll(token, chatId, subj, messageId);
    return;
  }
  if (data === 'daily_dua') {
    await callTelegramBotApi(token, 'sendChatAction', undefined, { chat_id: chatId, action: 'typing' });
    const answer = await askSchoolAssistant(
      chatId,
      '',
      `Приведи одно короткое, красивое и общеизвестное достоверное дуа из Корана или достоверной Сунны для ученика (о полезных знаниях, лёгкости в учёбе, благодарности или благих делах). Оформи очень аккуратно: заголовок, арабский текст, транскрипция кириллицей, перевод в цитате (> ...) и краткий проверенный источник (не выдумывай номера хадисов, если не уверен). (Seed: ${Math.floor(Math.random() * 10000)})`,
      { thinkingLevel: 'minimal', skipHistory: true }
    );
    await sendTelegramReply(token, chatId, answer, messageId);
    return;
  }
  if (data === 'daily_adab') {
    await callTelegramBotApi(token, 'sendChatAction', undefined, { chat_id: chatId, action: 'typing' });
    const answer = await askSchoolAssistant(
      chatId,
      '',
      `Дай короткое тёплое напоминание по исламскому адабу (воспитанию), уважению к родителям/учителям или стремлению к полезным знаниям согласно Ахлю-Сунна валь-Джамаа, понятное пятикласснику. Без выдуманных цитат; оформи красиво и кратко с одной цитатой (> ...). (Seed: ${Math.floor(Math.random() * 10000)})`,
      { thinkingLevel: 'minimal', skipHistory: true }
    );
    await sendTelegramReply(token, chatId, answer, messageId);
    return;
  }
  if (data === 'eng_words') {
    await callTelegramBotApi(token, 'sendChatAction', undefined, { chat_id: chatId, action: 'typing' });
    const answer = await askSchoolAssistant(
      chatId,
      '',
      'Дай 5 полезных английских слов уровня 5 класса (Spotlight 5) на интересную тему. Оформи красиво списком: **слово** — произношение — *перевод* и короткий пример.',
      { thinkingLevel: 'minimal', skipHistory: true }
    );
    await sendTelegramReply(token, chatId, answer, messageId);
    return;
  }
  if (data === 'random_fact') {
    await callTelegramBotApi(token, 'sendChatAction', undefined, { chat_id: chatId, action: 'typing' });
    const answer = await askSchoolAssistant(
      chatId,
      '',
      `Расскажи 1 удивительный, проверенный и короткий научный, исторический или географический факт, который понравится пятикласснику. Оформи красиво и аккуратно с жирным заголовком. (Seed: ${Math.floor(Math.random() * 10000)})`,
      { thinkingLevel: 'minimal', skipHistory: true }
    );
    await sendTelegramReply(token, chatId, answer, messageId);
    return;
  }
  if (data === 'app_guide_menu') {
    await sendTelegramReply(
      token,
      chatId,
      [
        '📖 <b>Гид по приложению «Atfal School — 5М»</b>',
        DIVIDER,
        'Выбери раздел — покажу, как всё работает, даже самые простые шаги!',
      ].join('\n'),
      messageId,
      APP_GUIDE_KEYBOARD,
      { isHtml: true }
    );
    return;
  }
  if (data.startsWith('appguide:')) {
    const key = data.slice(9).trim();
    const text = APP_GUIDE_TOPICS[key];
    if (text) {
      await sendTelegramReply(
        token,
        chatId,
        text,
        messageId,
        {
          inline_keyboard: [
            [{ text: '⬅️ Другие разделы гида', callback_data: 'app_guide_menu' }],
            [{ text: '🚀 Открыть приложение', url: OFFICIAL_APP_URL }],
          ],
        },
        { isHtml: true }
      );
    }
    return;
  }
  if (data === 'help_all') {
    await sendTelegramReply(token, chatId, formatAllHelpText(), messageId, undefined, { isHtml: true });
  }
}

async function handleIncomingBotMessage(
  token: string,
  updateId: number,
  msgObj: Record<string, unknown>,
  chatId: number,
  chatType: string,
  senderName: string,
  baseText: string,
  msgUnixDate: number
): Promise<void> {
  if (repliedUpdateIds.has(updateId)) return;
  const from = msgObj.from as Record<string, unknown> | undefined;
  if (from?.is_bot) return;
  if (msgUnixDate < botStartUnix - 10) return;

  const messageId = typeof msgObj.message_id === 'number' ? msgObj.message_id : undefined;
  const botUsername = botIdentity?.username?.toLowerCase() || '';
  const botId = botIdentity?.id;

  const replyTo = msgObj.reply_to_message as Record<string, unknown> | undefined;
  const replyFrom = replyTo?.from as Record<string, unknown> | undefined;
  const isReplyToBot = Boolean(
    botId && typeof replyFrom?.id === 'number' && replyFrom.id === botId
  );

  // Detect photo attached directly or in the replied-to message
  const ownPhotos = Array.isArray(msgObj.photo) ? msgObj.photo : [];
  const replyPhotos = Array.isArray(replyTo?.photo) ? replyTo.photo : [];
  const pickBestPhotoFileId = (photos: unknown[]): string | null => {
    if (photos.length === 0) return null;
    const best = photos[photos.length - 1] as Record<string, unknown>;
    return typeof best?.file_id === 'string' ? best.file_id : null;
  };
  const directPhotoId = pickBestPhotoFileId(ownPhotos);
  const replyPhotoId = pickBestPhotoFileId(replyPhotos);

  const trimmed = baseText.trim();
  const mentionRegex = botUsername ? new RegExp(`@${botUsername}\\b`, 'i') : null;
  const mentionsBot = Boolean(mentionRegex && mentionRegex.test(trimmed));

  // Parse slash command
  const cmdMatch = trimmed.match(
    /^\/([a-zа-яё]+)(?:@(\w+))?(?:\s+([\s\S]*))?$/i
  );
  const cmdMatchesThisBot = Boolean(
    cmdMatch && (!cmdMatch[2] || !botUsername || cmdMatch[2].toLowerCase() === botUsername)
  );
  const cmd = cmdMatchesThisBot && cmdMatch ? cmdMatch[1].toLowerCase() : '';
  const cmdArg = cmdMatchesThisBot && cmdMatch ? (cmdMatch[3] || '').trim() : '';

  const wakeMatch = trimmed.match(/^(?:бот|помощник|ии|ai)[,:\s]+([\s\S]+)/i);

  const isGroup = chatType !== 'private';
  const shouldHandleInGroup =
    Boolean(cmd) || mentionsBot || isReplyToBot || Boolean(wakeMatch && wakeMatch[1]?.trim());

  if (isGroup && !shouldHandleInGroup) return;
  if (!trimmed && !directPhotoId) return;

  repliedUpdateIds.add(updateId);
  if (repliedUpdateIds.size > 600) {
    const oldest = repliedUpdateIds.values().next().value;
    if (oldest !== undefined) repliedUpdateIds.delete(oldest);
  }

  // --- Instant 0ms Built-In Commands ---
  if (cmd === 'start' || cmd === 'menu') {
    await sendTelegramReply(
      token,
      chatId,
      [
        '🌙 <b>Ас-саляму алейкум ва рахматуЛлахи ва баракатуху!</b>',
        DIVIDER,
        'Я умный помощник школы <b>Atfal School (класс 5М)</b>.',
        'Помогаю с уроками, задачами, фото из тетради, расписанием, викторинами, английским, дуа и полезными вопросами — с уважением и адабом, ин ша Аллах.',
        '',
        `🌐 Приложение: <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
      ].join('\n'),
      messageId,
      MAIN_MENU_KEYBOARD,
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'help' || cmd === 'помощь') {
    await sendTelegramReply(token, chatId, formatAllHelpText(), messageId, MAIN_MENU_KEYBOARD, { isHtml: true });
    return;
  }

  if (cmd === 'guide' || cmd === 'гид') {
    const argLow = cmdArg.toLowerCase();
    const matchKey = argLow.includes('распис') || argLow.includes('урок')
      ? 'schedule'
      : argLow.includes('дз') || argLow.includes('дом') || argLow.includes('тайм')
        ? 'homework'
        : argLow.includes('журн') || argLow.includes('оцен') || argLow.includes('дневн')
          ? 'gradebook'
          : argLow.includes('тем') || argLow.includes('учеб') || argLow.includes('книг')
            ? 'study'
            : argLow.includes('топ') || argLow.includes('рейт') || argLow.includes('лидер')
              ? 'leaderboard'
              : argLow.includes('чат') || argLow.includes('голос')
                ? 'chat'
                : argLow.includes('настр') || argLow.includes('тему') || argLow.includes('копи')
                  ? 'settings'
                  : argLow.includes('устан') || argLow.includes('телефон') || argLow.includes('экран') || argLow.includes('айфон')
                    ? 'install'
                    : '';
    if (matchKey && APP_GUIDE_TOPICS[matchKey]) {
      await sendTelegramReply(
        token,
        chatId,
        APP_GUIDE_TOPICS[matchKey],
        messageId,
        {
          inline_keyboard: [
            [{ text: '⬅️ Все разделы гида', callback_data: 'app_guide_menu' }],
            [{ text: '🚀 Открыть приложение', url: OFFICIAL_APP_URL }],
          ],
        },
        { isHtml: true }
      );
      return;
    }
    await sendTelegramReply(
      token,
      chatId,
      [
        '📖 <b>Гид по приложению «Atfal School — 5М»</b>',
        DIVIDER,
        'Выбери нужный раздел — или просто напиши свой вопрос про приложение!',
      ].join('\n'),
      messageId,
      APP_GUIDE_KEYBOARD,
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'app' || cmd === 'ссылка') {
    await sendTelegramReply(
      token,
      chatId,
      [
        '🚀 <b>Приложение «Atfal School — 5М»</b>',
        DIVIDER,
        `🌐 <a href="${OFFICIAL_APP_URL}">${OFFICIAL_APP_URL}</a>`,
        '',
        'Внутри: расписание, дневник ДЗ с загрузкой из Telegram, журнал оценок, 10 учебников 5 класса с тестами и чат класса.',
      ].join('\n'),
      messageId,
      { inline_keyboard: [[{ text: 'Открыть приложение', url: OFFICIAL_APP_URL }]] },
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'books' || cmd === 'учебники') {
    await sendTelegramReply(
      token,
      chatId,
      TEXTBOOKS_SUMMARY,
      messageId,
      { inline_keyboard: [[{ text: '🚀 Открыть вкладку «Темы»', url: OFFICIAL_APP_URL }]] },
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'schedule' || cmd === 'расписание') {
    const today = new Date().getDay();
    const argLow = cmdArg.toLowerCase();
    let replyText = formatFullWeekSchedule();
    if (argLow.includes('сегод')) replyText = formatDaySchedule(today, 'Сегодня');
    else if (argLow.includes('завтр')) replyText = formatDaySchedule((today + 1) % 7, 'Завтра');
    await sendTelegramReply(
      token,
      chatId,
      replyText,
      messageId,
      {
        inline_keyboard: [
          [
            { text: 'Сегодня', callback_data: 'sched_today' },
            { text: 'Завтра', callback_data: 'sched_tomorrow' },
            { text: 'Вся неделя', callback_data: 'sched_week' },
          ],
        ],
      },
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'next' || cmd === 'урок') {
    await sendTelegramReply(token, chatId, formatNextLesson(), messageId, undefined, { isHtml: true });
    return;
  }

  if (cmd === 'clear') {
    chatHistories.delete(chatId);
    await sendTelegramReply(
      token,
      chatId,
      '✅ Память диалога очищена — можно начать новую тему, ин ша Аллах.',
      messageId,
      undefined,
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'note') {
    if (!cmdArg) {
      await sendTelegramReply(
        token,
        chatId,
        'Напиши после команды текст:\n<code>/note математика стр. 42, №5</code>',
        messageId,
        undefined,
        { isHtml: true }
      );
      return;
    }
    const list = chatNotes.get(chatId) || [];
    list.push({
      id: nextNoteId++,
      text: cmdArg.slice(0, 300),
      by: senderName || 'Участник',
      createdAt: new Date().toISOString(),
    });
    chatNotes.set(chatId, list.slice(-30));
    await sendTelegramReply(
      token,
      chatId,
      `✅ Сохранил в заметки <i>(${list.length})</i>:\n<blockquote>${escapeHtml(cmdArg.slice(0, 300))}</blockquote>`,
      messageId,
      undefined,
      { isHtml: true }
    );
    return;
  }

  if (cmd === 'notes') {
    await sendTelegramReply(token, chatId, formatChatNotes(chatId), messageId, undefined, { isHtml: true });
    return;
  }

  if (cmd === 'clearnotes') {
    chatNotes.delete(chatId);
    await sendTelegramReply(token, chatId, '🗑 Все заметки этого чата очищены.', messageId, undefined, { isHtml: true });
    return;
  }

  if (cmd === 'timer') {
    await handleTimerCommand(token, chatId, cmdArg, senderName, messageId);
    return;
  }

  if (cmd === 'hw' || cmd === 'дз') {
    await sendGroupHomeworkSummary(token, chatId, messageId);
    return;
  }

  if (cmd === 'quiz' || cmd === 'квиз' || cmd === 'тест') {
    if (!cmdArg) {
      await sendTelegramReply(
        token,
        chatId,
        '🧠 <b>Мини-викторина</b>\nВыбери предмет:',
        messageId,
        QUIZ_SUBJECT_KEYBOARD,
        { isHtml: true }
      );
      return;
    }
    await sendTelegramQuizPoll(token, chatId, cmdArg.slice(0, 60), messageId);
    return;
  }

  // --- AI-Powered Commands & Multimodal Photo Assistance ---
  let prompt = trimmed;
  let thinkingLevel: 'minimal' | 'low' = 'minimal';
  let skipHistory = false;

  if (cmd === 'dua' || cmd === 'дуа') {
    prompt = cmdArg
      ? `Приведи короткое достоверное дуа из Корана или достоверной Сунны по теме «${cmdArg}». Оформи очень красиво: жирный заголовок, арабский текст, транскрипция кириллицей, перевод в цитате (> ...) и краткий проверенный источник (не выдумывай номера хадисов, если не уверен).`
      : `Приведи одно короткое, красивое и общеизвестное достоверное дуа из Корана или достоверной Сунны для ученика (о полезных знаниях, лёгкости в учёбе, благодарности или благих делах). Оформи очень красиво: жирный заголовок, арабский текст, транскрипция кириллицей, перевод в цитате (> ...) и краткий проверенный источник (не выдумывай номера хадисов, если не уверен). (Seed: ${Math.floor(Math.random() * 10000)})`;
    skipHistory = true;
  } else if (cmd === 'adab' || cmd === 'адаб') {
    prompt = cmdArg
      ? `Дай короткое тёплое напоминание по исламскому адабу согласно Ахлю-Сунна валь-Джамаа на тему «${cmdArg}», понятное пятикласснику. Без выдуманных цитат; оформи красиво и аккуратно с одной цитатой (> ...).`
      : `Дай короткое тёплое напоминание по исламскому адабу (воспитанию), уважению к родителям/учителям или стремлению к полезным знаниям согласно Ахлю-Сунна валь-Джамаа, понятное пятикласснику. Без выдуманных цитат; оформи красиво и кратко с одной цитатой (> ...). (Seed: ${Math.floor(Math.random() * 10000)})`;
    skipHistory = true;
  } else if (cmd === 'words') {
    prompt = cmdArg
      ? `Дай 5 полезных английских слов 5 класса (Spotlight 5) по теме «${cmdArg}». Оформи красиво списком: **слово** — произношение — *перевод* и короткий пример с переводом.`
      : 'Дай 5 полезных английских слов уровня 5 класса (Spotlight 5). Оформи красиво списком: **слово** — произношение — *перевод* и короткий пример с переводом.';
    skipHistory = true;
  } else if (cmd === 'fact') {
    prompt = `Расскажи 1 удивительный, проверенный и короткий научный, исторический или географический факт для пятиклассника. Оформи красиво с жирным заголовком. (Seed: ${Math.floor(Math.random() * 10000)})`;
    skipHistory = true;
  } else if (cmd === 'explain') {
    if (!cmdArg && !directPhotoId && !replyPhotoId) {
      await sendTelegramReply(token, chatId, 'Напиши тему, например: /explain дроби', messageId);
      return;
    }
    prompt = `Объясни максимально понятно для пятиклассника с простыми примерами: ${cmdArg || 'то, что показано на фото'}`;
    thinkingLevel = 'low';
  } else if (cmd === 'solve') {
    if (!cmdArg && !directPhotoId && !replyPhotoId) {
      await sendTelegramReply(token, chatId, 'Напиши задачу или прикрепи фото: /solve 24 * 15 - 120', messageId);
      return;
    }
    prompt = `Реши подробно, понятно и по шагам (с проверкой ответа в конце): ${cmdArg || 'задание на фото'}`;
    thinkingLevel = 'low';
  } else if (cmd === 'check') {
    if (!cmdArg && !directPhotoId && !replyPhotoId) {
      await sendTelegramReply(token, chatId, 'Напиши текст после команды, например: /check превет как дила', messageId);
      return;
    }
    prompt = `Проверь текст на орфографические, пунктуационные и смысловые ошибки. Покажи исправленный вариант и кратко объясни главные ошибки:\n${cmdArg || 'текст на фото'}`;
    thinkingLevel = 'low';
  } else if (cmd === 'translate') {
    if (!cmdArg) {
      await sendTelegramReply(token, chatId, 'Напиши текст для перевода: /translate привет, как дела', messageId);
      return;
    }
    prompt = `Если текст на русском — переведи на естественный английский; если на английском или другом языке — переведи на русский. Дай перевод и (если переводим на английский) простое произношение:\n${cmdArg}`;
  } else if (cmd === 'summary') {
    if (!cmdArg) {
      await sendTelegramReply(token, chatId, 'Вставь длинный текст после команды /summary.', messageId);
      return;
    }
    prompt = `Сделай очень понятный короткий пересказ по пунктам:\n${cmdArg}`;
  } else if (cmd === 'ask' || cmd === 'ai' || cmd === 'bot') {
    prompt = cmdArg || (directPhotoId || replyPhotoId ? 'Помоги разобраться с этим фото.' : '');
    if (!prompt) {
      await sendTelegramReply(token, chatId, 'Напиши свой вопрос после команды, например: /ask почему небо голубое?', messageId);
      return;
    }
  } else {
    if (mentionsBot && mentionRegex) {
      prompt = prompt.replace(mentionRegex, '').trim();
    } else if (wakeMatch && wakeMatch[1]) {
      prompt = wakeMatch[1].trim();
    }
    if (!prompt && (directPhotoId || replyPhotoId)) {
      prompt = 'Помоги разобраться с этим фото: объясни или реши задание, если оно там есть.';
      thinkingLevel = 'low';
    }
    if (!prompt) {
      await sendTelegramReply(token, chatId, 'Выбери раздел или просто напиши вопрос!', messageId, MAIN_MENU_KEYBOARD);
      return;
    }
  }

  await callTelegramBotApi(token, 'sendChatAction', undefined, {
    chat_id: chatId,
    action: 'typing',
  });

  try {
    let imagePayload: { mimeType: string; data: string } | null = null;
    const photoToRead = directPhotoId || (isReplyToBot || mentionsBot || cmd === 'solve' || cmd === 'check' || cmd === 'explain' ? replyPhotoId : null);
    if (photoToRead) {
      imagePayload = await downloadTelegramFileBase64(token, photoToRead);
      if (imagePayload) thinkingLevel = 'low';
    }

    const answer = await askSchoolAssistant(chatId, senderName, prompt, {
      thinkingLevel,
      image: imagePayload,
      skipHistory,
    });
    await sendTelegramReply(token, chatId, answer, messageId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Telegram AI reply failed:', msg.includes('429') ? 'rate_limit' : 'api_error');
    await sendTelegramReply(
      token,
      chatId,
      msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
        ? 'Сейчас слишком много вопросов подряд — подожди минутку и спроси снова!'
        : 'Упс, не получилось сейчас ответить. Попробуй спросить ещё раз чуть позже!',
      messageId
    );
  }
}

async function pollTelegramUpdates(
  token: string,
  allowAiReply: boolean
): Promise<{ ok: boolean; status?: number; error?: string }> {
  if (pollingPromise) return pollingPromise;

  pollingPromise = (async () => {
    try {
      await ensureBotIdentity(token);

      const query: Record<string, string | number> = {
        limit: 100,
        timeout: 0,
        allowed_updates: JSON.stringify([
          'message',
          'edited_message',
          'channel_post',
          'edited_channel_post',
          'my_chat_member',
          'callback_query',
        ]),
      };
      if (lastProcessedUpdateId > 0) {
        query.offset = lastProcessedUpdateId + 1;
      }

      const updatesRes = await callTelegramBotApi<
        Array<{
          update_id: number;
          message?: Record<string, unknown>;
          edited_message?: Record<string, unknown>;
          channel_post?: Record<string, unknown>;
          edited_channel_post?: Record<string, unknown>;
          my_chat_member?: Record<string, unknown>;
          callback_query?: Record<string, unknown>;
        }>
      >(token, 'getUpdates', query);

      if (!updatesRes.ok) {
        const hint =
          updatesRes.status === 401 || updatesRes.status === 404
            ? 'Неверный токен TELEGRAM_BOT_TOKEN. Проверьте его в Settings → Secrets.'
            : updatesRes.status === 409
              ? 'У этого бота уже включён webhook. Отключите его или создайте нового бота.'
              : updatesRes.description;
        return { ok: false, status: updatesRes.status, error: hint };
      }

      if (updatesRes.result.length > 0) {
        lastRawUpdateCount = updatesRes.result.length;
      }

      for (const upd of updatesRes.result) {
        if (upd.update_id > lastProcessedUpdateId) {
          lastProcessedUpdateId = upd.update_id;
        }

        if (allowAiReply && upd.callback_query) {
          void handleCallbackQuery(token, upd.callback_query);
          continue;
        }

        if (upd.my_chat_member) {
          const mChat = upd.my_chat_member.chat as Record<string, unknown> | undefined;
          const mNew = upd.my_chat_member.new_chat_member as Record<string, unknown> | undefined;
          if (mChat && typeof mChat.id === 'number') {
            const title =
              typeof mChat.title === 'string' && mChat.title.trim() ? mChat.title.trim() : 'Чат';
            const type = typeof mChat.type === 'string' ? mChat.type : 'group';
            const status = typeof mNew?.status === 'string' ? mNew.status : 'unknown';
            cachedTelegramChats.set(mChat.id, { id: mChat.id, title, type });
            cachedJoinedChats.push({ id: mChat.id, title, type, status });
            if (cachedJoinedChats.length > 30) cachedJoinedChats.shift();
          }
        }

        const msgObj =
          upd.message || upd.edited_message || upd.channel_post || upd.edited_channel_post;
        if (!msgObj) continue;

        const chat = msgObj.chat as Record<string, unknown> | undefined;
        if (!chat || typeof chat.id !== 'number') continue;

        const chatType = typeof chat.type === 'string' ? chat.type : 'group';
        const chatTitle =
          typeof chat.title === 'string' && chat.title.trim()
            ? chat.title.trim()
            : typeof chat.first_name === 'string' && chat.first_name.trim()
              ? chat.first_name.trim()
              : 'Чат';

        cachedTelegramChats.set(chat.id, { id: chat.id, title: chatTitle, type: chatType });

        const baseText =
          typeof msgObj.text === 'string'
            ? msgObj.text.trim()
            : typeof msgObj.caption === 'string'
              ? msgObj.caption.trim()
              : '';

        const docObj = msgObj.document as Record<string, unknown> | undefined;
        const docName =
          typeof docObj?.file_name === 'string' && docObj.file_name.trim()
            ? docObj.file_name.trim()
            : '';

        const entities = Array.isArray(msgObj.entities)
          ? msgObj.entities
          : Array.isArray(msgObj.caption_entities)
            ? msgObj.caption_entities
            : [];
        const extraUrls = entities
          .map((ent) => {
            const e = ent as Record<string, unknown>;
            if (e.type === 'text_link' && typeof e.url === 'string') {
              return sanitizeExternalUrl(e.url);
            }
            return '';
          })
          .filter(Boolean);

        const parts: string[] = [];
        if (baseText) parts.push(baseText);
        if (docName) parts.push(`[Файл: ${docName}]`);
        if (extraUrls.length > 0) {
          parts.push(`Ссылки: ${Array.from(new Set(extraUrls)).join(', ')}`);
        }
        const textVal = parts.join(' ').trim();

        const from = msgObj.from as Record<string, unknown> | undefined;
        const senderName =
          [
            typeof from?.first_name === 'string' ? from.first_name.trim() : '',
            typeof from?.last_name === 'string' ? from.last_name.trim() : '',
          ]
            .filter(Boolean)
            .join(' ') || chatTitle;

        const unixDate =
          typeof msgObj.date === 'number' ? msgObj.date : Math.floor(Date.now() / 1000);
        const dateIso = new Date(unixDate * 1000).toISOString();

        if (textVal && !/^\/(start|help|menu)(@\w+)?$/i.test(textVal)) {
          cachedTelegramMessages.set(upd.update_id, {
            updateId: upd.update_id,
            chatId: chat.id,
            chatTitle,
            senderName,
            dateIso,
            text: textVal.slice(0, 1500),
          });
        }

        const hasPhoto = Array.isArray(msgObj.photo) && msgObj.photo.length > 0;
        if (allowAiReply && upd.message && (baseText || hasPhoto)) {
          void handleIncomingBotMessage(
            token,
            upd.update_id,
            upd.message,
            chat.id,
            chatType,
            senderName,
            baseText,
            unixDate
          );
        }
      }

      if (cachedTelegramMessages.size > 150) {
        const sortedKeys = Array.from(cachedTelegramMessages.keys()).sort((a, b) => a - b);
        const toRemove = sortedKeys.slice(0, cachedTelegramMessages.size - 150);
        for (const k of toRemove) cachedTelegramMessages.delete(k);
      }

      return { ok: true };
    } finally {
      pollingPromise = null;
    }
  })();

  return pollingPromise;
}

function startTelegramBotLoop(): void {
  if (botLoopStarted) return;
  const token = getTelegramBotToken();
  if (!token) return;
  botLoopStarted = true;

  const tick = async () => {
    const activeToken = getTelegramBotToken();
    if (!activeToken) return;
    try {
      await pollTelegramUpdates(activeToken, true);
    } catch {
      console.error('Telegram bot polling tick failed');
    }
  };

  setTimeout(() => {
    void tick();
    setInterval(() => {
      void tick();
    }, 1200);
  }, 1000);

  console.log('Telegram AI bot listener started');
}

async function analyzeGroupMessages(
  ai: GoogleGenAI,
  rawText: string,
  todayIso: string
): Promise<AnalysisPayload> {
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    system_instruction: [
      'Ты помощник онлайн-школы «Atfal School» (класс 5М).',
      `Сегодняшняя дата: ${todayIso}.`,
      `Основные предметы класса: ${CLASS_SUBJECTS.join(', ')}.`,
      'Проанализируй сообщения из школьной группы в Telegram и извлеки только факты, которые реально есть в тексте. Ничего не выдумывай.',
      'Правила:',
      '- summary: 1 короткое понятное предложение на русском о главном в сообщениях.',
      '- homework: только конкретные домашние задания, параграфы, упражнения, слова для заучивания или подготовка к тесту. Сопоставляй subject с точным названием из списка предметов класса, если подходит. Если указан срок (например «завтра», «в среду», «к 25 декабря»), переведи в формат YYYY-MM-DD относительно сегодняшней даты; если срок неясен — оставь "".',
      '- priority: "urgent" если срочно/завтра контрольная/экзамен, "important" если важное, иначе "normal".',
      '- category: строго одно из "Упражнение", "Чтение", "Тест", "Проект".',
      '- links: только реальные http:// или https:// ссылки из текста (Zoom, Google Meet, таблицы, материалы). Если ссылка явно относится к предмету — укажи subject точно из списка предметов, иначе "".',
      '- notes: изменения расписания, отмены/переносы уроков, даты контрольных и важные объявления. kind строго одно из "schedule", "exam", "announcement".',
      '- Если какого-то типа информации нет в тексте, верни пустой массив [].',
    ].join('\n'),
    input: rawText,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          homework: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                subject: { type: 'string' },
                title: { type: 'string' },
                dueDate: { type: 'string' },
                priority: { type: 'string', enum: ['normal', 'important', 'urgent'] },
                category: { type: 'string', enum: ['Упражнение', 'Чтение', 'Тест', 'Проект'] },
              },
              required: ['subject', 'title', 'dueDate', 'priority', 'category'],
            },
          },
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                subject: { type: 'string' },
                title: { type: 'string' },
                url: { type: 'string' },
              },
              required: ['subject', 'title', 'url'],
            },
          },
          notes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['schedule', 'exam', 'announcement'] },
                title: { type: 'string' },
                detail: { type: 'string' },
              },
              required: ['kind', 'title', 'detail'],
            },
          },
        },
        required: ['summary', 'homework', 'links', 'notes'],
      },
    },
  });

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error('EMPTY_MODEL_OUTPUT');
  }

  const parsed = JSON.parse(rawJson) as {
    summary?: unknown;
    homework?: unknown[];
    links?: unknown[];
    notes?: unknown[];
  };

  const summary =
    typeof parsed.summary === 'string'
      ? parsed.summary.trim().slice(0, 300)
      : 'Сообщения разобраны.';

  const homework = Array.isArray(parsed.homework)
    ? parsed.homework
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const subject = typeof obj.subject === 'string' ? obj.subject.trim().slice(0, 60) : '';
          const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 300) : '';
          const dueDate =
            typeof obj.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dueDate.trim())
              ? obj.dueDate.trim()
              : '';
          const priority =
            typeof obj.priority === 'string' && ALLOWED_PRIORITIES.has(obj.priority)
              ? obj.priority
              : 'normal';
          const category =
            typeof obj.category === 'string' && ALLOWED_CATEGORIES.has(obj.category)
              ? obj.category
              : 'Упражнение';
          return { subject: subject || 'Общее', title, dueDate, priority, category };
        })
        .filter((item) => item.title.length > 0)
        .slice(0, 25)
    : [];

  const links = Array.isArray(parsed.links)
    ? parsed.links
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const subject = typeof obj.subject === 'string' ? obj.subject.trim().slice(0, 60) : '';
          const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 100) : 'Ссылка';
          const url = sanitizeExternalUrl(obj.url);
          return { subject, title: title || 'Ссылка', url };
        })
        .filter((item) => item.url.length > 0)
        .slice(0, 15)
    : [];

  const notes = Array.isArray(parsed.notes)
    ? parsed.notes
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const kind =
            typeof obj.kind === 'string' && ALLOWED_NOTE_KINDS.has(obj.kind)
              ? obj.kind
              : 'announcement';
          const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
          const detail = typeof obj.detail === 'string' ? obj.detail.trim().slice(0, 500) : '';
          return { kind, title, detail };
        })
        .filter((item) => item.title.length > 0 || item.detail.length > 0)
        .slice(0, 15)
    : [];

  return { summary, homework, links, notes };
}

function handleAnalysisError(err: unknown, res: express.Response) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error('Error analyzing Telegram text:', msg);
  if (msg.includes('API_KEY') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    res.status(403).json({
      error: 'Проверьте ключ Gemini в панели Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'Превышен лимит запросов к сервису разбора. Попробуйте чуть позже.',
    });
    return;
  }
  res.status(502).json({
    error: 'Не удалось разобрать сообщения. Попробуйте ещё раз.',
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/telegram/status', async (_req, res) => {
    const token = getTelegramBotToken();
    if (!token) {
      res.json({ configured: false });
      return;
    }

    const me = await callTelegramBotApi<{
      id: number;
      username?: string;
      first_name?: string;
      can_read_all_group_messages?: boolean;
    }>(token, 'getMe');

    if (!me.ok) {
      res.json({
        configured: true,
        connected: false,
        error:
          me.status === 401 || me.status === 404
            ? 'Токен бота в Settings → Secrets не подошёл. Проверьте его в @BotFather.'
            : me.description,
      });
      return;
    }

    res.json({
      configured: true,
      connected: true,
      botUsername: me.result.username || '',
      botName: me.result.first_name || 'Бот класса',
      canReadAllGroupMessages: Boolean(me.result.can_read_all_group_messages),
    });
  });

  app.post('/api/telegram/sync', async (req, res) => {
    const token = getTelegramBotToken();
    if (!token) {
      res.status(503).json({
        error: 'Бот ещё не подключён: добавьте секрет TELEGRAM_BOT_TOKEN в Settings → Secrets.',
      });
      return;
    }

    const todayIso =
      typeof req.body?.todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.todayIso)
        ? req.body.todayIso
        : new Date().toISOString().slice(0, 10);

    const shouldAnalyze = req.body?.analyze !== false;

    const pollRes = await pollTelegramUpdates(token, true);
    if (!pollRes.ok) {
      const st = pollRes.status || 502;
      res.status(st >= 400 && st < 600 ? st : 502).json({
        error: pollRes.error || 'Ошибка получения сообщений из Telegram.',
      });
      return;
    }

    const allMessages = Array.from(cachedTelegramMessages.values()).sort(
      (a, b) => a.updateId - b.updateId
    );

    // Prefer group/supergroup/channel messages if present so private tests don't clutter
    const groupMessages = allMessages.filter((m) => {
      const info = cachedTelegramChats.get(m.chatId);
      return info ? info.type !== 'private' : m.chatId < 0;
    });
    const selectedMessages = (groupMessages.length > 0 ? groupMessages : allMessages).slice(-40);

    const uniqueChats = Array.from(
      new Map(
        selectedMessages.map((m) => [m.chatId, { id: m.chatId, title: m.chatTitle }])
      ).values()
    );

    if (selectedMessages.length === 0) {
      res.json({
        messageCount: 0,
        chats: Array.from(cachedTelegramChats.values()),
        joinedChats: cachedJoinedChats,
        rawUpdateCount: lastRawUpdateCount,
        messages: [],
        combinedText: '',
        analysis: null,
      });
      return;
    }

    const combinedText = selectedMessages
      .map((m) => {
        const dt = new Date(m.dateIso).toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
        return `[${m.chatTitle} · ${m.senderName} · ${dt}]: ${m.text}`;
      })
      .join('\n')
      .slice(-11500);

    if (!shouldAnalyze) {
      res.json({
        messageCount: selectedMessages.length,
        rawUpdateCount: lastRawUpdateCount,
        joinedChats: cachedJoinedChats,
        allChats: Array.from(cachedTelegramChats.values()),
        chats: uniqueChats,
        messages: selectedMessages,
        combinedText,
        analysis: null,
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Сообщения получены, но не настроен ключ Gemini в Settings → Secrets.',
        combinedText,
        messageCount: selectedMessages.length,
      });
      return;
    }

    try {
      const analysis = await analyzeGroupMessages(ai, combinedText, todayIso);
      res.json({
        messageCount: selectedMessages.length,
        chats: uniqueChats,
        messages: selectedMessages,
        combinedText,
        analysis,
      });
    } catch (err) {
      handleAnalysisError(err, res);
    }
  });

  app.post('/api/telegram/analyze', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const todayIso =
      typeof req.body?.todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.todayIso)
        ? req.body.todayIso
        : new Date().toISOString().slice(0, 10);

    if (!rawText) {
      res.status(400).json({ error: 'Вставьте текст сообщений из группы.' });
      return;
    }
    if (rawText.length > 12000) {
      res.status(400).json({ error: 'Текст слишком длинный (максимум 12 000 символов за раз).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Сервис разбора временно недоступен: не настроен ключ Gemini в Settings > Secrets.',
      });
      return;
    }

    try {
      const result = await analyzeGroupMessages(ai, rawText, todayIso);
      res.json(result);
    } catch (err) {
      handleAnalysisError(err, res);
    }
  });

  const pushRateLimitTimestamps: number[] = [];
  let lastPushSentAtMs = 0;

  app.post('/api/push/send', async (req, res) => {
    if (req.get('X-Requested-With') !== 'AtfalSchool') {
      res.status(403).json({ ok: false, error: 'Недопустимый источник запроса.' });
      return;
    }

    const webpushrKey = process.env.WEBPUSHR_KEY?.trim();
    const webpushrAuthToken = process.env.WEBPUSHR_AUTH_TOKEN?.trim();
    if (!webpushrKey || !webpushrAuthToken) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Добавьте секреты WEBPUSHR_KEY и WEBPUSHR_AUTH_TOKEN в Settings → Secrets.',
      });
      return;
    }

    const now = Date.now();
    if (now - lastPushSentAtMs < 5000) {
      res.status(429).json({ ok: false, error: 'Слишком частая отправка уведомлений.' });
      return;
    }
    while (pushRateLimitTimestamps.length > 0 && now - pushRateLimitTimestamps[0] > 60_000) {
      pushRateLimitTimestamps.shift();
    }
    if (pushRateLimitTimestamps.length >= 10) {
      res.status(429).json({ ok: false, error: 'Превышен лимит уведомлений в минуту.' });
      return;
    }

    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const rawTargetUrl = typeof req.body?.target_url === 'string' ? req.body.target_url.trim() : '';

    if (!rawMessage) {
      res.status(400).json({ ok: false, error: 'Пустой текст уведомления.' });
      return;
    }

    const title = (rawTitle || 'Новое сообщение в чате').slice(0, 100);
    const message = rawMessage.slice(0, 240);

    let safeTargetUrl = OFFICIAL_APP_URL;
    if (rawTargetUrl) {
      try {
        const parsed = new URL(rawTargetUrl);
        if (
          parsed.protocol === 'https:' &&
          (parsed.hostname === 'atfal-m.pages.dev' || parsed.hostname.endsWith('.atfal-m.pages.dev'))
        ) {
          safeTargetUrl = parsed.toString();
        }
      } catch {
        safeTargetUrl = OFFICIAL_APP_URL;
      }
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const upstream = await fetch('https://api.webpushr.com/v1/notification/send/all', {
        method: 'POST',
        headers: {
          webpushrKey,
          webpushrAuthToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          message,
          target_url: safeTargetUrl,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        console.error(`Webpushr send failed with status ${upstream.status}`);
        res.status(502).json({ ok: false, error: 'Сервис уведомлений отклонил запрос.' });
        return;
      }

      lastPushSentAtMs = now;
      pushRateLimitTimestamps.push(now);
      res.json({ ok: true });
    } catch {
      console.error('Webpushr send network error');
      res.status(502).json({ ok: false, error: 'Не удалось отправить push-уведомление.' });
    }
  });

  app.get('/api/sheet', async (req, res) => {
    const target = String(req.query.url || '').trim();
    if (!target) {
      res.status(400).json({ error: 'Не указан параметр url.' });
      return;
    }

    let parsedTarget: URL;
    try {
      parsedTarget = new URL(target);
    } catch {
      res.status(400).json({ error: 'Некорректный адрес запроса.' });
      return;
    }

    const allowedHosts = new Set([
      'docs.google.com',
      'google.com',
      'www.google.com',
    ]);
    if (
      parsedTarget.protocol !== 'https:' ||
      !allowedHosts.has(parsedTarget.hostname.toLowerCase())
    ) {
      res.status(403).json({ error: 'Разрешены только адреса Google.' });
      return;
    }

    try {
      const upstream = await fetch(parsedTarget.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });
      const contentType =
        upstream.headers.get('content-type') || 'text/plain; charset=utf-8';
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Ошибка прокси при обращении к Google.' });
    }
  });

  // Public read-only Google Sheets proxy (no OAuth required for link-shared sheets)
  app.get('/api/public-sheet/meta', async (req, res) => {
    const spreadsheetId = String(req.query.spreadsheetId || '').trim();
    if (!/^[a-zA-Z0-9-_]{10,100}$/.test(spreadsheetId)) {
      res.status(400).json({ error: 'Некорректный идентификатор таблицы.' });
      return;
    }

    try {
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/htmlview`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error:
            response.status === 401 || response.status === 403
              ? 'Таблица закрыта для просмотра по ссылке. Попросите учителя включить доступ «Все, у кого есть ссылка» или войдите как редактор.'
              : `Не удалось загрузить таблицу (HTTP ${response.status}).`,
        });
        return;
      }

      const html = await response.text();
      if (
        html.includes('accounts.google.com/ServiceLogin') ||
        html.includes('Request access')
      ) {
        res.status(403).json({
          error:
            'У этой таблицы отключён просмотр по ссылке. Войдите через Google как участник с доступом.',
        });
        return;
      }

      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : 'Журнал';
      const title = rawTitle
        .replace(/\s*-\s*Google\s*(Sheets|Spreadsheets|Таблицы).*$/i, '')
        .trim();

      const seenGids = new Set<number>();
      const sheets: Array<{ sheetId: number; title: string }> = [];

      const tabRegex =
        /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]*",\s*gid:\s*"(\d+)"/g;
      let match: RegExpExecArray | null;
      while ((match = tabRegex.exec(html)) !== null) {
        const sheetName = decodeHtmlEntities(match[1]);
        const gid = Number(match[2]);
        if (!seenGids.has(gid)) {
          seenGids.add(gid);
          sheets.push({ sheetId: gid, title: sheetName });
        }
      }

      res.json({
        spreadsheetId,
        title: title || 'Школьный журнал',
        sheets,
      });
    } catch (err) {
      console.error('Error fetching public spreadsheet metadata:', err);
      res.status(500).json({ error: 'Ошибка соединения с Google Таблицами.' });
    }
  });

  app.get('/api/public-sheet/values', async (req, res) => {
    const spreadsheetId = String(req.query.spreadsheetId || '').trim();
    const gid = String(req.query.gid ?? '0').trim();

    if (!/^[a-zA-Z0-9-_]{10,100}$/.test(spreadsheetId)) {
      res.status(400).json({ error: 'Некорректный идентификатор таблицы.' });
      return;
    }
    if (!/^\d+$/.test(gid)) {
      res.status(400).json({ error: 'Некорректный идентификатор листа (gid).' });
      return;
    }

    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/export?format=csv&gid=${encodeURIComponent(gid)}`;
      const response = await fetch(csvUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error:
            response.status === 401 || response.status === 403
              ? 'Нет доступа к просмотру листа по ссылке.'
              : `Не удалось загрузить лист (HTTP ${response.status}).`,
        });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      const bodyText = await response.text();
      if (
        contentType.includes('text/html') &&
        bodyText.includes('ServiceLogin')
      ) {
        res.status(403).json({
          error: 'Таблица требует входа в Google-аккаунт.',
        });
        return;
      }

      const values = parseCsv(bodyText);
      res.json({ values });
    } catch (err) {
      console.error('Error fetching public sheet CSV:', err);
      res.status(500).json({ error: 'Не удалось прочитать данные таблицы.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-websocket',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('/vite/dist/client/client.mjs')) {
              return code
                .replace(
                  /const transport = normalizeModuleRunnerTransport\([\s\S]*?let willUnload = false;/,
                  'const transport = { async connect() {}, async disconnect() {}, async send() {}, async invoke() { return undefined; } };\nlet willUnload = false;'
                )
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  'void 0;'
                )
                .replace(
                  'setupForwardConsoleHandler(transport, forwardConsole);',
                  'void 0;'
                );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    startTelegramBotLoop();
  });
}

startServer();
