import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sendAppNotification, triggerBackgroundChatPush } from '../utils/notifications';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Forward,
  Globe,
  HelpCircle,
  ImagePlus,
  Info,
  KeyRound,
  Lightbulb,
  Link2,
  ListChecks,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Mic,
  MoreVertical,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Quote,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Square,
  Timer,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AnimationIntensity,
  APP_THEMES,
  BorderStyle,
  ChatSettings,
  DEFAULT_CHAT_SETTINGS,
  ThemeConfig,
} from '../data/schoolData';
import {
  AnonymousAuthDisabledError,
  BroadcastMessageItem,
  CLASS_5M_DEFAULT_USTAZ_ROSTER,
  CLASS_5M_STUDENT_ACCOUNTS,
  computeDirectThreadId,
  DEFAULT_USTAZ_NAME,
  deleteBroadcastMessage,
  deleteDirectMessage,
  deleteGeneralMessage,
  DirectMessageItem,
  editBroadcastMessage,
  editDirectMessage,
  editGeneralMessage,
  ensureChatAuth,
  exitStudentSession,
  exitUstazRole,
  formatJournalStaffRoleTitle,
  formatJournalTeacherTitle,
  formatVoiceDuration,
  GeneralMessageItem,
  getCurrentStudentSession,
  getCurrentUstazMember,
  getFirebaseConsoleLinks,
  getStaffProfileMeta,
  getUstazRoster,
  ImageAttachment,
  InvalidStudentPasswordError,
  InvalidUstazCodeError,
  isQuotaExceededError,
  LEGACY_MISLABELED_ROSTER_ENTRIES,
  loginAsStudentWithPassword,
  loginAsUstazWithCode,
  markThreadRead,
  MAX_AUDIO_DATA_URL_LENGTH,
  MAX_CHAT_NAME_LENGTH,
  MAX_CHAT_TEXT_LENGTH,
  MAX_IMAGE_DATA_URL_LENGTH,
  MAX_VOICE_SECONDS,
  normalizeStaffBaseName,
  sendBroadcastMessage,
  sendDirectMessage,
  sendGeneralMessage,
  StaffRoleType,
  StudentSessionProfile,
  StudentThreadSummary,
  subscribeBroadcasts,
  subscribeGeneralMessages,
  subscribeLoggedInStudentAccountIds,
  subscribeStaffDirectThreads,
  subscribeStudentDirectThreads,
  subscribeStudentThreadMessages,
  testFirestoreConnection,
  UstazMemberProfile,
  VoiceAttachment,
} from '../services/chatFirebase';
import {
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
  loadSavedStudentName,
  preloadSheetsInBatches,
} from '../services/gradebookCache';
import { filterClass5MSubjects } from '../utils/gradebookParser';
import {
  EvaporationBurst,
  MessageEvaporationOverlay,
} from './MessageEvaporationOverlay';
import {
  ForwardMessageModal,
  ForwardTarget,
  TelegramActionPayload,
  TelegramContextMenu,
  TelegramSwipeMessageRow,
} from './TelegramContextMenu';
import {
  encodeStickerMessage,
  parseStickerIdFromText,
  SCHOOL_STICKER_MAP,
  SCHOOL_STICKERS,
  SchoolStickerSvg,
  StickerCategory,
} from './SchoolStickers';
import {
  ProfileCardData,
  UserProfileCardModal,
} from './UserProfileCardModal';
import {
  AUDIO_RECORDING_CONSTRAINTS,
  blobToDataUrl,
  LiveVoiceMeter,
  pickSupportedAudioMimeType,
  VoiceBubblePlayer,
} from './VoiceChatControls';
import {
  copyTextSafely,
  formatPlainQuote,
  formatQuoteBlock,
} from '../utils/clipboard';

export type ChatNavTab =
  | 'schedule'
  | 'homework'
  | 'gradebook'
  | 'leaderboard'
  | 'chat'
  | 'settings';

interface ChatViewProps {
  hasToken: boolean;
  frameColorHex: string;
  theme?: ThemeConfig;
  schoolName?: string;
  className?: string;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
  enableSound?: boolean;
  onToggleSound?: () => void;
  chatSettings?: ChatSettings;
  onCloseChat?: () => void;
  onOpenChatChange?: (isOpen: boolean) => void;
  onNavigateTab?: (tab: ChatNavTab) => void;
}

interface ReplyTarget {
  id: string;
  senderName: string;
  snippet: string;
}

interface EditingTarget {
  id: string;
  senderName: string;
  originalText: string;
  hasMedia: boolean;
  threadId?: string;
}

interface PinnedMessageEntry {
  id: string;
  senderName: string;
  preview: string;
}

type InfoDrawerTab = 'info' | 'photos' | 'voice' | 'bookmarks';

const DRAFTS_STORAGE_KEY = 'atfal_5m_chat_drafts_v1';
const BOOKMARKS_STORAGE_KEY = 'atfal_5m_chat_bookmarks_v1';
const PINS_STORAGE_KEY = 'atfal_5m_chat_pins_v1';
const REACTIONS_STORAGE_KEY = 'atfal_5m_chat_reactions_v1';
const LAST_SEEN_STORAGE_KEY = 'atfal_5m_chat_last_seen_v1';
const LAST_STUDENT_ACCOUNT_KEY = 'atfal_5m_last_student_account_id_v1';
const LAST_USTAZ_NAME_KEY = 'atfal_5m_last_ustaz_name_v1';

const QUICK_EMOJIS = [
  '🌙',
  '📚',
  '✨',
  '🤲',
  '👍',
  '✅',
  '🌟',
  '💡',
  '📝',
  '🎓',
  '🕌',
  '🤝',
  '❤️',
  '😊',
  '🔔',
  '📖',
];

const QUICK_PHRASES_5M = [
  'Ассаляму алейкум ва рахматуЛлахи ва баракатух!',
  'Ва алейкум ассалям ва рахматуЛлахи ва баракатух!',
  'БаракАллаху фикум!',
  'ДжазакаЛлаху хайран!',
  'Я готов(а) к уроку!',
  'Подскажите, пожалуйста, какое домашнее задание?',
  'У меня вопрос по сегодняшней теме...',
];

const REACTION_OPTIONS = ['👍', '❤️', '🤲', '🌟'];

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors
  }
}

function playSoftChatTone(kind: 'send' | 'receive' | 'bookmark'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    if (kind === 'send') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    } else if (kind === 'bookmark') {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    } else {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.09);
    }
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 220);
  } catch {
    // Ignore audio context restriction errors
  }
}

async function compressChatImageFile(file: File): Promise<ImageAttachment> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите изображение (JPG, PNG, WebP или GIF).');
  }
  // Keep small GIFs directly if within Firestore limit
  if (file.type === 'image/gif' && file.size <= 220000) {
    const rawUrl = await blobToDataUrl(file);
    if (rawUrl.length <= MAX_IMAGE_DATA_URL_LENGTH - 5000) {
      return { imageDataUrl: rawUrl };
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
      el.src = objectUrl;
    });

    const maxDims = [1080, 860, 680, 520];
    const qualities = [0.84, 0.72, 0.58, 0.44];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Браузер не поддерживает обработку фото.');
    }

    for (const maxDim of maxDims) {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      for (const q of qualities) {
        const jpegUrl = canvas.toDataURL('image/jpeg', q);
        if (jpegUrl.length <= MAX_IMAGE_DATA_URL_LENGTH - 5000) {
          return { imageDataUrl: jpegUrl };
        }
      }
    }

    throw new Error(
      'Изображение слишком большое даже после сжатия. Выберите фото поменьше.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

class ChatErrorBoundary extends React.Component<
  { children: React.ReactNode; onCloseChat?: () => void },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; onCloseChat?: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Непредвиденная ошибка' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex-1 bg-[#FFFDF5] dark:bg-[#0B1528] flex items-center justify-center p-6 min-h-[360px]">
          <div className="p-6 rounded-3xl bg-rose-50 border-2 border-[#0E2954] text-rose-900 space-y-3 max-w-md w-full shadow-md">
            <div className="flex items-center gap-2 font-display font-extrabold text-base">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Не удалось открыть вкладку «Чат»</span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              Проверьте подключение к интернету и попробуйте перезагрузить чат.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Попробовать снова
              </button>
              {this.props.onCloseChat && (
                <button
                  type="button"
                  onClick={this.props.onCloseChat}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-white border-2 border-[#0E2954] text-[#0E2954] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  В школу
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function formatMessageClock(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayDivider(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - msgDay) / 86400000);
  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  });
}

function getInitials(name: string): string {
  const clean = name
    .replace(
      /^(?:классная\s+руководительница|классный\s+руководитель|кл\.\s*рук\.?|модератор|устаз[а]?)\s+/i,
      ''
    )
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || '5М';
}

const AVATAR_COLORS = [
  'bg-sky-500 text-white',
  'bg-emerald-500 text-white',
  'bg-violet-500 text-white',
  'bg-amber-500 text-[#0E2954]',
  'bg-rose-500 text-white',
  'bg-indigo-500 text-white',
  'bg-teal-500 text-white',
];

function getAvatarBg(
  key: string,
  isStaff: boolean,
  staffRole?: StaffRoleType
): string {
  if (isStaff) {
    const resolvedRole = staffRole || getStaffProfileMeta(key).role;
    if (resolvedRole === 'classLead') {
      return 'bg-amber-500 text-[#0E2954] dark:bg-amber-400 dark:text-[#0E2954]';
    }
    if (resolvedRole === 'moderator') {
      return 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-slate-950';
    }
    if (resolvedRole === 'ustaz_m') {
      return 'bg-[#1D4ED8] text-white dark:bg-sky-500 dark:text-slate-950';
    }
    return 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950';
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getSenderNameColor(
  key: string,
  isStaff: boolean,
  staffRole?: StaffRoleType
): string {
  if (isStaff) {
    const resolvedRole = staffRole || getStaffProfileMeta(key).role;
    if (resolvedRole === 'classLead') {
      return 'text-amber-700 dark:text-amber-300';
    }
    if (resolvedRole === 'moderator') {
      return 'text-indigo-700 dark:text-indigo-300';
    }
    if (resolvedRole === 'ustaz_m') {
      return 'text-[#1D4ED8] dark:text-sky-300';
    }
    return 'text-teal-700 dark:text-teal-300';
  }
  const palette = [
    'text-sky-700 dark:text-sky-300',
    'text-emerald-700 dark:text-emerald-300',
    'text-violet-700 dark:text-violet-300',
    'text-rose-700 dark:text-rose-300',
    'text-indigo-700 dark:text-indigo-300',
    'text-teal-700 dark:text-teal-300',
  ];
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

function getStaffRoleLabel(displayName: string): string {
  return getStaffProfileMeta(displayName).roleLabel;
}

function getRedundantFreeStaffBadge(displayName: string): string | null {
  const meta = getStaffProfileMeta(displayName);
  const shortLower = meta.shortDisplayName.toLowerCase();
  if (
    shortLower.startsWith('кл. рук.') ||
    shortLower.startsWith('модератор') ||
    shortLower.startsWith('устаз ') ||
    shortLower.startsWith('устаза ')
  ) {
    return null;
  }
  return meta.roleShortLabel;
}

function sanitizeSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

type ParsedRichCard =
  | {
      kind: 'poll';
      question: string;
      options: string[];
    }
  | {
      kind: 'checklist';
      title: string;
      items: string[];
    }
  | {
      kind: 'homework';
      subject: string;
      task: string;
      deadline: string;
    }
  | {
      kind: 'reminder';
      timeLabel: string;
      note: string;
    }
  | {
      kind: 'link';
      title: string;
      url: string;
      hostname: string;
    }
  | {
      kind: 'subject';
      subject: string;
      body: string;
    }
  | {
      kind: 'callout';
      tone: 'important' | 'question' | 'idea' | 'pin' | 'quote';
      label: string;
      body: string;
      trailingText?: string;
    }
  | {
      kind: 'spoiler';
      caption: string;
      secret: string;
    }
  | {
      kind: 'sticker';
      stickerId: string;
    };

function parseRichCard(body: string): ParsedRichCard | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  // 0. Standalone School Sticker
  const stickerId = parseStickerIdFromText(trimmed);
  if (stickerId) {
    return { kind: 'sticker', stickerId };
  }

  // 1. Poll card
  const pollMatch = trimmed.match(/^📊\s*Опрос:\s*([^\n]+)\n([\s\S]+)$/);
  if (pollMatch) {
    const lines = pollMatch[2]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const options = lines
      .map((l) => l.replace(/^(?:[1-9]️⃣|[1-9][.)])\s*/, '').trim())
      .filter(Boolean);
    if (options.length >= 2 && options.length <= 6) {
      return {
        kind: 'poll',
        question: pollMatch[1].trim(),
        options,
      };
    }
  }

  // 2. Homework card
  if (/^📝\s*Домашнее задание\b/i.test(trimmed)) {
    const subjMatch = trimmed.match(/📚\s*Предмет:\s*([^\n]*)/i);
    const taskMatch = trimmed.match(
      /📌\s*Задание:\s*([\s\S]*?)(?=\n⏰\s*Срок:|$)/i
    );
    const deadlineMatch = trimmed.match(/⏰\s*Срок:\s*([^\n]*)/i);
    const subject = (subjMatch?.[1] || '').trim();
    const task = (taskMatch?.[1] || '').trim();
    const deadline = (deadlineMatch?.[1] || '').trim();
    if (subject || task || deadline) {
      return {
        kind: 'homework',
        subject: subject || 'Урок',
        task: task || 'См. подробности у устаза',
        deadline: deadline || 'К следующему уроку',
      };
    }
  }

  // 3. Checklist card
  const checkMatch = trimmed.match(/^✅\s*([^\n]+)\n([\s\S]+)$/);
  if (checkMatch) {
    const lines = checkMatch[2]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const hasMarker = lines.every((l) => /^(?:▫️|☑️|☐|☑|•|-|\*)\s*/.test(l));
    if (lines.length >= 1 && hasMarker) {
      const items = lines
        .map((l) => l.replace(/^(?:▫️|☑️|☐|☑|•|-|\*)\s*/, '').trim())
        .filter(Boolean);
      if (items.length >= 1) {
        return {
          kind: 'checklist',
          title: checkMatch[1].trim() || 'Чек-лист',
          items,
        };
      }
    }
  }

  // 4. Reminder card
  const remMatch = trimmed.match(/^⏰\s*Напоминание\s*\(([^)\n]{1,60})\):\s*([\s\S]+)$/);
  if (remMatch) {
    return {
      kind: 'reminder',
      timeLabel: remMatch[1].trim(),
      note: remMatch[2].trim(),
    };
  }

  // 5. Link preview card
  const linkWithTitle = trimmed.match(/^🔗\s*([^\n]+)\n(https?:\/\/\S+)\s*$/i);
  if (linkWithTitle) {
    const safeUrl = sanitizeSafeHttpUrl(linkWithTitle[2]);
    if (safeUrl) {
      const hostname = new URL(safeUrl).hostname.replace(/^www\./, '');
      return {
        kind: 'link',
        title: linkWithTitle[1].trim(),
        url: safeUrl,
        hostname,
      };
    }
  }
  const linkOnly = trimmed.match(/^🔗\s*(https?:\/\/\S+)\s*$/i);
  if (linkOnly) {
    const safeUrl = sanitizeSafeHttpUrl(linkOnly[1]);
    if (safeUrl) {
      const hostname = new URL(safeUrl).hostname.replace(/^www\./, '');
      return {
        kind: 'link',
        title: hostname,
        url: safeUrl,
        hostname,
      };
    }
  }

  // 6. Subject badge message
  const subjBadgeMatch = trimmed.match(/^📚\s*\[([^\]\n]{1,40})\]:\s*([\s\S]+)$/);
  if (subjBadgeMatch) {
    return {
      kind: 'subject',
      subject: subjBadgeMatch[1].trim(),
      body: subjBadgeMatch[2].trim(),
    };
  }

  // 7. Styled callouts & quotes (quotes cleanly separate trailing reply text!)
  const quoteMatch = trimmed.match(/^❝\s*Цитата:\s*([\s\S]+)$/i);
  if (quoteMatch && quoteMatch[1].trim()) {
    const rest = quoteMatch[1].trim();
    // Case A: ❝ Цитата: «quoted text» (optional — Author) + newline + user reply text
    const guillemetSplit = rest.match(
      /^(«[\s\S]*?»(?:\s*[—–-]\s*[^\n]+)?)\s*\n+\s*([\s\S]+)$/
    );
    if (guillemetSplit && guillemetSplit[1].trim()) {
      return {
        kind: 'callout',
        tone: 'quote',
        label: 'Цитата',
        body: guillemetSplit[1].trim(),
        trailingText: guillemetSplit[2].trim(),
      };
    }
    // Case B: blank-line separated quote block + user reply text
    const blankLineIdx = rest.indexOf('\n\n');
    if (blankLineIdx > 0) {
      const qBody = rest.slice(0, blankLineIdx).trim();
      const qTrail = rest.slice(blankLineIdx + 2).trim();
      if (qBody) {
        return {
          kind: 'callout',
          tone: 'quote',
          label: 'Цитата',
          body: qBody,
          trailingText: qTrail || undefined,
        };
      }
    }
    return {
      kind: 'callout',
      tone: 'quote',
      label: 'Цитата',
      body: rest,
    };
  }

  const calloutPatterns: Array<{
    re: RegExp;
    tone: 'important' | 'question' | 'idea' | 'pin';
    label: string;
  }> = [
    { re: /^❗\s*Важно:\s*([\s\S]+)$/i, tone: 'important', label: 'Важно' },
    { re: /^❓\s*Вопрос:\s*([\s\S]+)$/i, tone: 'question', label: 'Вопрос' },
    { re: /^💡\s*Идея:\s*([\s\S]+)$/i, tone: 'idea', label: 'Идея' },
    { re: /^📌\s*Напоминаю:\s*([\s\S]+)$/i, tone: 'pin', label: 'Напоминаю' },
  ];
  for (const cp of calloutPatterns) {
    const m = trimmed.match(cp.re);
    if (m && m[1].trim()) {
      return {
        kind: 'callout',
        tone: cp.tone,
        label: cp.label,
        body: m[1].trim(),
      };
    }
  }

  // 8. Standalone Spoiler Card
  const spoilerCardMatch = trimmed.match(/^([^|\n]{0,80}?)\s*\|\|([^|\n]{1,400})\|\|\s*$/);
  if (spoilerCardMatch && spoilerCardMatch[2].trim()) {
    return {
      kind: 'spoiler',
      caption: spoilerCardMatch[1].replace(/:\s*$/, '').trim(),
      secret: spoilerCardMatch[2].trim(),
    };
  }

  // 9. Bare URL auto-card
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    const safeUrl = sanitizeSafeHttpUrl(trimmed);
    if (safeUrl) {
      const hostname = new URL(safeUrl).hostname.replace(/^www\./, '');
      return {
        kind: 'link',
        title: hostname,
        url: safeUrl,
        hostname,
      };
    }
  }

  return null;
}

const SpoilerTicketCard: React.FC<{
  caption: string;
  secret: string;
  query: string;
}> = ({ caption, secret, query }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      className={`relative w-full min-w-[210px] max-w-[330px] overflow-hidden text-left rounded-2xl border-2 p-3 transition-colors cursor-pointer ${
        revealed
          ? 'bg-gradient-to-br from-slate-50 to-sky-50/70 dark:from-slate-800 dark:to-slate-900 border-sky-400/70'
          : 'bg-gradient-to-br from-[#0E2954] via-[#1E293B] to-[#0F172A] border-[#38BDF8]/50 text-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider ${
            revealed ? 'text-[#1D4ED8] dark:text-sky-300' : 'text-[#FFE135]'
          }`}
        >
          {revealed ? (
            <Eye className="w-3.5 h-3.5" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" />
          )}
          {revealed ? 'Скрытый текст открыт' : 'Секретное сообщение'}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
            revealed
              ? 'bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200'
              : 'bg-white/15 text-white/90'
          }`}
        >
          {revealed ? 'Скрыть' : 'Нажми'}
        </span>
      </div>
      {caption && (
        <div
          className={`text-[11.5px] font-bold mb-1 ${
            revealed ? 'text-[#475569] dark:text-slate-300' : 'text-sky-200'
          }`}
        >
          {caption}
        </div>
      )}
      <div
        className={`relative text-[14px] font-extrabold leading-snug break-words transition-all duration-200 ${
          revealed
            ? 'text-[#0E2954] dark:text-white blur-0'
            : 'text-white/25 blur-[6px] select-none'
        }`}
      >
        {renderHighlightedText(secret, query)}
      </div>
      {!revealed && (
        <motion.span
          aria-hidden="true"
          animate={{ x: ['-120%', '140%'] }}
          transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
        />
      )}
    </motion.button>
  );
};

const RICH_POLL_VOTES_KEY = 'atfal_chat_poll_votes_v1';
const RICH_CHECKLIST_STATE_KEY = 'atfal_chat_checklist_done_v1';
const RICH_HW_DONE_KEY = 'atfal_chat_hw_done_v1';
const RICH_REMINDER_DONE_KEY = 'atfal_chat_reminder_done_v1';

function parseReplyQuotedText(raw: string): {
  quoteAuthor?: string;
  quoteBody?: string;
  body: string;
} {
  const match = raw.match(/^↩\s*([^:\n]{1,60}):\s*«([^»\n]{1,140})»\n([\s\S]*)$/);
  if (!match) {
    return { body: raw };
  }
  return {
    quoteAuthor: match[1].trim(),
    quoteBody: match[2].trim(),
    body: match[3],
  };
}

const SpoilerSpan: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <motion.span
      role="button"
      tabIndex={0}
      whileTap={{ scale: 0.94 }}
      animate={
        revealed
          ? { scale: [0.95, 1.04, 1], filter: 'blur(0px)' }
          : { scale: 1 }
      }
      transition={{ duration: 0.24, ease: 'easeOut' }}
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          setRevealed((v) => !v);
        }
      }}
      title={
        revealed
          ? 'Скрытый текст (нажмите, чтобы снова скрыть)'
          : 'Скрытый текст — нажмите, чтобы открыть'
      }
      className={`relative overflow-hidden inline-block rounded-md px-1.5 py-0.5 mx-0.5 transition-colors cursor-pointer select-none ${
        revealed
          ? 'bg-[#0E2954]/10 dark:bg-white/15 text-inherit'
          : 'bg-[#0E2954] dark:bg-slate-600 text-transparent blur-[3.5px] hover:opacity-90'
      }`}
    >
      {children}
      {!revealed && (
        <motion.span
          aria-hidden="true"
          animate={{ x: ['-120%', '140%'] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      )}
    </motion.span>
  );
};

interface ReactionBurstItem {
  id: number;
  msgId: string;
  emoji: string;
}

const SEND_BURST_VECTORS = [
  { x: -46, y: -42, color: '#FFD43B', size: 7, delay: 0 },
  { x: -24, y: -62, color: '#38BDF8', size: 6, delay: 0.03 },
  { x: 0, y: -70, color: '#F59E0B', size: 8, delay: 0.01 },
  { x: 24, y: -58, color: '#1D4ED8', size: 6, delay: 0.04 },
  { x: 42, y: -38, color: '#34D399', size: 7, delay: 0.02 },
  { x: -34, y: -18, color: '#FB7185', size: 5, delay: 0.05 },
  { x: 30, y: -16, color: '#A78BFA', size: 6, delay: 0.03 },
  { x: -6, y: -48, color: '#FDE047', size: 5, delay: 0.06 },
];

const REACTION_BURST_VECTORS = [
  { x: -32, y: -54, rotate: -18, scale: 1.05, delay: 0 },
  { x: -12, y: -72, rotate: 10, scale: 1.25, delay: 0.04 },
  { x: 10, y: -66, rotate: -10, scale: 1.15, delay: 0.02 },
  { x: 30, y: -48, rotate: 20, scale: 0.95, delay: 0.06 },
  { x: 0, y: -90, rotate: 4, scale: 1.35, delay: 0.08 },
];

const AMBIENT_SPARKLES = [
  { left: '12%', top: '16%', size: 7, delay: 0, dur: 4.4 },
  { left: '84%', top: '14%', size: 6, delay: 1.1, dur: 5.1 },
  { left: '22%', top: '68%', size: 5, delay: 0.6, dur: 4.8 },
  { left: '76%', top: '62%', size: 8, delay: 1.8, dur: 5.6 },
  { left: '52%', top: '28%', size: 5, delay: 2.3, dur: 4.2 },
  { left: '90%', top: '82%', size: 6, delay: 0.9, dur: 5.3 },
];

const SendCelebrationBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  if (burstKey <= 0) return null;
  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute right-5 bottom-5 z-50"
    >
      {SEND_BURST_VECTORS.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
          animate={{
            x: p.x,
            y: p.y,
            scale: [0.4, 1.35, 0],
            opacity: [1, 1, 0],
            rotate: idx % 2 === 0 ? 140 : -140,
          }}
          transition={{
            duration: 0.62,
            delay: p.delay,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: idx % 3 === 0 ? '2px' : '9999px',
          }}
          className="absolute left-0 top-0 block shadow-xs"
        />
      ))}
    </div>
  );
};

const FloatingReactionBurst: React.FC<{
  burst: ReactionBurstItem;
  alignRight: boolean;
}> = ({ burst, alignRight }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute bottom-2 z-50 ${
      alignRight ? 'right-6' : 'left-6'
    }`}
  >
    {REACTION_BURST_VECTORS.map((v, idx) => (
      <motion.span
        key={`${burst.id}-${idx}`}
        initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
        animate={{
          x: v.x,
          y: v.y,
          opacity: [0, 1, 1, 0],
          scale: [0.4, v.scale, v.scale * 0.85, 0.4],
          rotate: v.rotate,
        }}
        transition={{
          duration: 0.82,
          delay: v.delay,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute text-lg leading-none select-none drop-shadow-sm"
      >
        {burst.emoji}
      </motion.span>
    ))}
  </div>
);

function highlightQuerySegment(segment: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return segment;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = segment.split(re);
  if (parts.length <= 1) return segment;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="px-0.5 rounded bg-[#FFE135] text-[#0E2954] font-semibold"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const spoilerParts = text.split(/(\|\|[^|\n]{1,220}\|\|)/g);
  if (spoilerParts.length <= 1) {
    return highlightQuerySegment(text, query);
  }
  return spoilerParts.map((part, idx) => {
    if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
      const inner = part.slice(2, -2);
      return (
        <SpoilerSpan key={`sp-${idx}`}>
          {highlightQuerySegment(inner, query)}
        </SpoilerSpan>
      );
    }
    return (
      <React.Fragment key={`tx-${idx}`}>
        {highlightQuerySegment(part, query)}
      </React.Fragment>
    );
  });
}

const AtfalLogoEmblem: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'sm', className = '' }) => {
  const leafCls =
    size === 'lg'
      ? 'w-7 h-5 sm:w-9 sm:h-6'
      : size === 'md'
        ? 'w-5 h-3.5'
        : 'w-3.5 h-2.5';
  const bookCls =
    size === 'lg'
      ? 'w-16 h-10 sm:w-20 sm:h-13'
      : size === 'md'
        ? 'w-10 h-6'
        : 'w-7 h-4';

  return (
    <span className={`inline-flex items-end justify-center shrink-0 ${className}`}>
      <svg
        className={`${leafCls} text-[#2E7D32] dark:text-emerald-400 -mr-0.5 mb-0.5 shrink-0`}
        viewBox="0 0 48 34"
        fill="none"
        aria-hidden="true"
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
        className={`${bookCls} shrink-0`}
        viewBox="0 0 110 72"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 20 C24 10, 44 12, 55 24 L55 62 C42 52, 22 50, 8 58 Z"
          fill="#FFFFFF"
          stroke="#0E2954"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M102 20 C86 10, 66 12, 55 24 L55 62 C68 52, 88 50, 102 58 Z"
          fill="#E0F2FE"
          stroke="#0E2954"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M12 58 L55 64 L98 58"
          stroke="#1D4ED8"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="18" y1="28" x2="43" y2="27" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="18" y1="38" x2="43" y2="37" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="18" y1="48" x2="39" y2="47" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="67" y1="27" x2="92" y2="28" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="67" y1="37" x2="92" y2="38" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="71" y1="47" x2="92" y2="48" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
      </svg>

      <svg
        className={`${leafCls} text-[#2E7D32] dark:text-emerald-400 -ml-0.5 mb-0.5 scale-x-[-1] shrink-0`}
        viewBox="0 0 48 34"
        fill="none"
        aria-hidden="true"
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
    </span>
  );
};

const SPRING_BUBBLE = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 30,
  mass: 0.72,
};

const SPRING_UI = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
};

const ChatViewInner: React.FC<ChatViewProps> = ({
  hasToken,
  frameColorHex,
  theme = APP_THEMES.sunny,
  schoolName = 'Атфаль',
  className = '5М',
  enableAnimations = true,
  animationIntensity = 'playful',
  borderStyle = 'poster',
  enableSound = true,
  onToggleSound,
  chatSettings,
  onCloseChat,
  onOpenChatChange,
  onNavigateTab,
}) => {
  const cs = useMemo(
    () => ({ ...DEFAULT_CHAT_SETTINGS, ...(chatSettings || {}) }),
    [chatSettings]
  );
  const prefersReduced = useReducedMotion();
  const shouldAnimate =
    enableAnimations &&
    animationIntensity !== 'off' &&
    cs.animationLevel !== 'off' &&
    !prefersReduced;
  const isPlayful =
    shouldAnimate &&
    animationIntensity === 'playful' &&
    cs.animationLevel === 'max';
  const accentHex = theme.frameOuterHex || frameColorHex || '#FFD43B';

  const chatFontSizeCls =
    cs.fontSize === 'sm'
      ? 'text-[12.5px]'
      : cs.fontSize === 'lg'
        ? 'text-[15.5px]'
        : cs.fontSize === 'xl'
          ? 'text-[17px]'
          : 'text-[14px]';

  const chatWallpaperCls =
    cs.wallpaper === 'dots'
      ? 'bg-[#F0F7FD] dark:bg-[#0D1A2E] bg-[radial-gradient(#93C5FD_1.2px,transparent_1.2px)] [background-size:18px_18px]'
      : cs.wallpaper === 'grid'
        ? 'bg-[#FFFDF5] dark:bg-[#0D1829] bg-[linear-gradient(to_right,#BFDBFE_1px,transparent_1px),linear-gradient(to_bottom,#BFDBFE_1px,transparent_1px)] [background-size:24px_24px]'
        : cs.wallpaper === 'warm'
          ? 'bg-gradient-to-br from-[#FEF3C7]/75 via-[#FFFDF5] to-[#FFEDD5]/70 dark:from-[#1E1A12] dark:to-[#111827]'
          : cs.wallpaper === 'mint'
            ? 'bg-gradient-to-br from-[#DCFCE7]/75 via-[#F0FDF4] to-[#E0F2FE]/70 dark:from-[#0C221B] dark:to-[#0F172A]'
            : cs.wallpaper === 'lavender'
              ? 'bg-gradient-to-br from-[#EDE9FE]/75 via-[#FAF5FF] to-[#E0F2FE]/70 dark:from-[#1A162D] dark:to-[#0F172A]'
              : cs.wallpaper === 'midnight'
                ? 'bg-gradient-to-br from-[#0B1528] via-[#13223D] to-[#1E3A5F]'
                : cs.wallpaper === 'plain'
                  ? 'bg-white dark:bg-slate-900'
                  : '';

  const [authReady, setAuthReady] = useState(false);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [anonymousDisabled, setAnonymousDisabled] = useState(false);
  const [quotaBlocked, setQuotaBlocked] = useState(false);

  // Verified identities
  const [ustazProfile, setUstazProfile] = useState<UstazMemberProfile | null>(
    null
  );
  const [studentSession, setStudentSession] =
    useState<StudentSessionProfile | null>(null);

  // Full-screen Account Login state
  const [authModalMode, setAuthModalMode] = useState<
    'closed' | 'student' | 'ustaz'
  >('closed');
  const [mobileAuthStep, setMobileAuthStep] = useState<'pick' | 'password'>(
    'pick'
  );
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [lastStudentAccountId, setLastStudentAccountId] = useState<
    string | null
  >(() => {
    try {
      const stored = localStorage.getItem(LAST_STUDENT_ACCOUNT_KEY);
      if (
        stored &&
        CLASS_5M_STUDENT_ACCOUNTS.some((account) => account.id === stored)
      ) {
        return stored;
      }
    } catch {
      // Ignore storage read errors
    }
    const saved = loadSavedStudentName().trim().toLowerCase();
    const match = CLASS_5M_STUDENT_ACCOUNTS.find(
      (a) => a.name.toLowerCase() === saved
    );
    return match?.id || null;
  });
  const [selectedStudentAccountId, setSelectedStudentAccountId] =
    useState<string>(() => {
      try {
        const stored = localStorage.getItem(LAST_STUDENT_ACCOUNT_KEY);
        if (
          stored &&
          CLASS_5M_STUDENT_ACCOUNTS.some((account) => account.id === stored)
        ) {
          return stored;
        }
      } catch {
        // Ignore storage read errors
      }
      const saved = loadSavedStudentName().trim().toLowerCase();
      const match = CLASS_5M_STUDENT_ACCOUNTS.find(
        (a) => a.name.toLowerCase() === saved
      );
      return match?.id || CLASS_5M_STUDENT_ACCOUNTS[0].id;
    });
  const [studentPasswordInput, setStudentPasswordInput] = useState('');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [isSubmittingStudentAuth, setIsSubmittingStudentAuth] = useState(false);
  const [studentAuthError, setStudentAuthError] = useState<string | null>(null);
  const [studentFailedAttempts, setStudentFailedAttempts] = useState(0);
  const [studentCooldownUntilMs, setStudentCooldownUntilMs] = useState(0);
  const [studentShakeKey, setStudentShakeKey] = useState(0);
  const studentPasswordInputRef = useRef<HTMLInputElement | null>(null);

  const [ustazSearchQuery, setUstazSearchQuery] = useState('');
  const [showCustomUstazInput, setShowCustomUstazInput] = useState(false);
  const [ustazCodeInput, setUstazCodeInput] = useState('');
  const [showUstazPassword, setShowUstazPassword] = useState(false);
  const [ustazNameInput, setUstazNameInput] = useState(() => {
    try {
      const savedUstaz = localStorage.getItem(LAST_USTAZ_NAME_KEY);
      if (savedUstaz?.trim()) return savedUstaz.trim();
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_USTAZ_NAME;
  });
  const [isSubmittingUstazAuth, setIsSubmittingUstazAuth] = useState(false);
  const [ustazAuthError, setUstazAuthError] = useState<string | null>(null);
  const [ustazFailedAttempts, setUstazFailedAttempts] = useState(0);
  const [ustazCooldownUntilMs, setUstazCooldownUntilMs] = useState(0);
  const [ustazShakeKey, setUstazShakeKey] = useState(0);
  const ustazPasswordInputRef = useRef<HTMLInputElement | null>(null);

  // Staff roster
  const [sheetUstazRoster, setSheetUstazRoster] = useState<string[]>(
    CLASS_5M_DEFAULT_USTAZ_ROSTER
  );
  const [ustazNamesRoster, setUstazNamesRoster] = useState<string[]>(
    CLASS_5M_DEFAULT_USTAZ_ROSTER
  );
  const [selectedUstazRecipient, setSelectedUstazRecipient] =
    useState<string>(DEFAULT_USTAZ_NAME);

  // Messenger navigation & panels (full-screen chat picker -> full-screen open chat)
  const [activeChannelTab, setActiveChannelTab] = useState<
    'general' | 'direct' | 'broadcast'
  >('general');
  const [hasSelectedChat, setHasSelectedChat] = useState(false);
  const [mobileShowFeed, setMobileShowFeed] = useState(false);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [infoDrawerTab, setInfoDrawerTab] = useState<InfoDrawerTab>('info');

  // Message streams
  const [generalMessages, setGeneralMessages] = useState<GeneralMessageItem[]>(
    []
  );
  const [broadcasts, setBroadcasts] = useState<BroadcastMessageItem[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessageItem[]>([]);
  const [studentThreads, setStudentThreads] = useState<StudentThreadSummary[]>(
    []
  );
  const [studentDirectThreads, setStudentDirectThreads] = useState<
    StudentThreadSummary[]
  >([]);
  const [activeDmThreadId, setActiveDmThreadId] = useState<string | null>(null);
  const [loggedInStudentAccountIds, setLoggedInStudentAccountIds] = useState<
    string[]
  >([]);
  const [selectedThreadAccountId, setSelectedThreadAccountId] = useState<
    string | null
  >(null);
  const [sidebarSearch, setSidebarSearch] = useState('');

  useEffect(() => {
    onOpenChatChange?.(hasSelectedChat && mobileShowFeed);
  }, [hasSelectedChat, mobileShowFeed, onOpenChatChange]);

  useEffect(() => {
    return () => {
      onOpenChatChange?.(false);
    };
  }, [onOpenChatChange]);

  // Rich Messenger Features: Search, Bookmarks, Local Pins, Reactions, Drafts, Emoji/Phrase Popover
  const [showInChatSearch, setShowInChatSearch] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const inChatSearchInputRef = useRef<HTMLInputElement | null>(null);

  const [draftsByChannel, setDraftsByChannel] = useState<
    Record<string, string>
  >(() => readStorageJson<Record<string, string>>(DRAFTS_STORAGE_KEY, {}));
  const [bookmarksMap, setBookmarksMap] = useState<Record<string, boolean>>(
    () => readStorageJson<Record<string, boolean>>(BOOKMARKS_STORAGE_KEY, {})
  );
  const [pinnedByChannel, setPinnedByChannel] = useState<
    Record<string, PinnedMessageEntry>
  >(() =>
    readStorageJson<Record<string, PinnedMessageEntry>>(PINS_STORAGE_KEY, {})
  );
  const [localReactions, setLocalReactions] = useState<Record<string, string>>(
    () => readStorageJson<Record<string, string>>(REACTIONS_STORAGE_KEY, {})
  );
  const [lastSeenByChannel, setLastSeenByChannel] = useState<
    Record<string, number>
  >(() => readStorageJson<Record<string, number>>(LAST_SEEN_STORAGE_KEY, {}));
  const [manualUnreadDm, setManualUnreadDm] = useState<Record<string, boolean>>(
    {}
  );
  const [showOnlyUnreadChats, setShowOnlyUnreadChats] = useState(false);
  const [feedUnreadDivider, setFeedUnreadDivider] = useState<{
    cutoffMs: number;
    count: number;
    includeMine?: boolean;
  } | null>(null);
  const suppressAutoSeenChannelRef = useRef<string | null>(null);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [emojiPickerTab, setEmojiPickerTab] = useState<
    'emoji' | 'stickers' | 'phrases'
  >('emoji');
  const [stickerCategoryFilter, setStickerCategoryFilter] = useState<
    'all' | StickerCategory
  >('all');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [activeProfileCard, setActiveProfileCard] =
    useState<ProfileCardData | null>(null);
  const [evaporationBursts, setEvaporationBursts] = useState<
    EvaporationBurst[]
  >([]);
  const [evaporatingMsgIds, setEvaporatingMsgIds] = useState<Set<string>>(
    () => new Set()
  );
  const [ctxMenuMsg, setCtxMenuMsg] = useState<TelegramActionPayload | null>(
    null
  );
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<Set<string>>(
    () => new Set()
  );
  const [forwardQueue, setForwardQueue] = useState<TelegramActionPayload[]>([]);
  const [isForwarding, setIsForwarding] = useState(false);
  const [floatingDateLabel, setFloatingDateLabel] = useState<string>('');
  const [floatingDateVisible, setFloatingDateVisible] = useState<boolean>(false);
  const floatingDateTimerRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef<number>(0);
  const backSwipeRef = useRef<{
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const [attachPanelView, setAttachPanelView] = useState<
    | 'grid'
    | 'poll'
    | 'checklist'
    | 'link'
    | 'spoiler'
    | 'reminder'
    | 'schedule'
    | 'subject'
    | 'quote'
    | 'hw'
  >('grid');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [checklistTitle, setChecklistTitle] = useState('Список дел');
  const [checklistDraft, setChecklistDraft] = useState('');
  const [checklistItems, setChecklistItems] = useState<string[]>([]);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [spoilerPrefix, setSpoilerPrefix] = useState('');
  const [spoilerSecret, setSpoilerSecret] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [reminderTimeLabel, setReminderTimeLabel] = useState('Сегодня в 18:00');
  const [hwSubject, setHwSubject] = useState('Математика');
  const [hwTask, setHwTask] = useState('');
  const [hwDeadline, setHwDeadline] = useState('На следующий урок');
  const [selectedQuickSubject, setSelectedQuickSubject] = useState('Математика');
  const [subjectQuickText, setSubjectQuickText] = useState('');
  const [selectedCalloutKind, setSelectedCalloutKind] = useState<
    '❗ Важно: ' | '❓ Вопрос: ' | '💡 Идея: ' | '📌 Напоминаю: ' | '❝ Цитата: '
  >('❗ Важно: ');
  const [calloutQuickText, setCalloutQuickText] = useState('');
  const [pollVotesByMsg, setPollVotesByMsg] = useState<Record<string, number>>(() =>
    readStorageJson<Record<string, number>>(RICH_POLL_VOTES_KEY, {})
  );
  const [checklistDoneByMsg, setChecklistDoneByMsg] = useState<
    Record<string, number[]>
  >(() => readStorageJson<Record<string, number[]>>(RICH_CHECKLIST_STATE_KEY, {}));
  const [hwDoneByMsg, setHwDoneByMsg] = useState<Record<string, boolean>>(() =>
    readStorageJson<Record<string, boolean>>(RICH_HW_DONE_KEY, {})
  );
  const [reminderDoneByMsg, setReminderDoneByMsg] = useState<
    Record<string, boolean>
  >(() => readStorageJson<Record<string, boolean>>(RICH_REMINDER_DONE_KEY, {}));
  const [chatSubjects, setChatSubjects] = useState<string[]>([
    'Математика',
    'Арабский язык',
    'Таджвид',
    'Русский язык',
    'Английский язык',
    'История',
    'Литература',
    'Информатика',
  ]);
  const [scheduledDraft, setScheduledDraft] = useState<{
    text: string;
    voice?: VoiceAttachment;
    image?: ImageAttachment;
    secondsLeft: number;
  } | null>(null);

  // Composer, Photo, Edit, Voice & Modals state
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<{
    text: string;
    author: string;
  } | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditingTarget | null>(
    null
  );
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<ImageAttachment | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [chatToast, setChatToast] = useState<string | null>(null);
  const chatToastTimerRef = useRef<number | null>(null);
  const [activeTouchMsgId, setActiveTouchMsgId] = useState<string | null>(null);
  const [sendBurstKey, setSendBurstKey] = useState(0);
  const [reactionBursts, setReactionBursts] = useState<ReactionBurstItem[]>([]);
  const burstSeqRef = useRef(0);
  const [isSending, setIsSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [activeVoiceStream, setActiveVoiceStream] = useState<MediaStream | null>(
    null
  );
  const [pendingVoice, setPendingVoice] = useState<VoiceAttachment | null>(
    null
  );
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const discardRecordingRef = useRef<boolean>(false);
  const sendAfterStopRef = useRef<boolean>(false);

  // Feed scroll tracking & element refs for jump-to-message
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const msgNodeMapRef = useRef<Record<string, HTMLDivElement | null>>({});
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [unseenScrolledCount, setUnseenScrolledCount] = useState(0);
  const prevCountRef = useRef(0);
  const forceScrollBottomRef = useRef<boolean>(true);
  const pendingInitialScrollChannelRef = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const consoleLinks = useMemo(() => getFirebaseConsoleLinks(), []);

  // Channel storage key for drafts & local pins (isolated per student + staff pair)
  const channelStorageKey = useMemo(() => {
    if (activeChannelTab === 'general') return 'general';
    if (activeChannelTab === 'broadcast') return 'broadcast';
    if (ustazProfile) {
      return `direct_${selectedThreadAccountId || 'none'}__${normalizeStaffBaseName(
        ustazProfile.displayName
      )}`;
    }
    const staffKey = normalizeStaffBaseName(
      selectedUstazRecipient || DEFAULT_USTAZ_NAME
    );
    return `direct_${studentSession?.accountId || 'guest'}__${staffKey}`;
  }, [
    activeChannelTab,
    ustazProfile,
    selectedThreadAccountId,
    studentSession,
    selectedUstazRecipient,
  ]);

  const draftText = draftsByChannel[channelStorageKey] || '';
  const setDraftText = useCallback(
    (nextVal: string | ((prev: string) => string)) => {
      setDraftsByChannel((prev) => {
        const cur = prev[channelStorageKey] || '';
        const computed =
          typeof nextVal === 'function' ? nextVal(cur) : nextVal;
        const updated = { ...prev, [channelStorageKey]: computed };
        writeStorageJson(DRAFTS_STORAGE_KEY, updated);
        return updated;
      });
    },
    [channelStorageKey]
  );

  // Escape key handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxImageUrl) {
        setLightboxImageUrl(null);
        return;
      }
      if (authModalMode !== 'closed') {
        setAuthModalMode('closed');
        return;
      }
      if (activeTouchMsgId) {
        setActiveTouchMsgId(null);
        return;
      }
      if (showAttachMenu) {
        setShowAttachMenu(false);
        return;
      }
      if (showEmojiPicker) {
        setShowEmojiPicker(false);
        return;
      }
      if (showInChatSearch) {
        setShowInChatSearch(false);
        setInChatSearchQuery('');
        return;
      }
      if (showInfoDrawer) {
        setShowInfoDrawer(false);
        return;
      }
      if (hasSelectedChat || mobileShowFeed) {
        setMobileShowFeed(false);
        setHasSelectedChat(false);
        return;
      }
      if (onCloseChat) {
        onCloseChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    lightboxImageUrl,
    authModalMode,
    activeTouchMsgId,
    showAttachMenu,
    showEmojiPicker,
    showInChatSearch,
    showInfoDrawer,
    hasSelectedChat,
    mobileShowFeed,
    onCloseChat,
  ]);

  // Load Ustaz / Staff roster from Google Sheets in background
  useEffect(() => {
    let cancelled = false;
    async function loadRoster() {
      try {
        const cfg = loadSavedSheetConfig();
        const meta = await getOrFetchSpreadsheetMeta(cfg.spreadsheetId, {
          useOAuth: hasToken,
        });
        const subjects = filterClass5MSubjects(meta.sheets);
        const finalSheet = meta.sheets.find((s) => /итогов/i.test(s.title));
        const sheetsToScan = [
          ...subjects,
          ...(finalSheet ? [finalSheet] : []),
        ];
        if (sheetsToScan.length === 0) return;

        const allSheetRows = await preloadSheetsInBatches(
          cfg.spreadsheetId,
          sheetsToScan,
          { useOAuth: hasToken, batchSize: 4 }
        );

        const teacherSubjects = new Map<string, Set<string>>();
        const specialRoles = new Map<string, 'classLead' | 'moderator'>();

        for (const tab of sheetsToScan) {
          const rows = allSheetRows[String(tab.sheetId)] || [];
          const topRows = rows.slice(0, 12);
          for (const row of topRows) {
            for (const cell of row) {
              const trimmed = (cell || '').trim();
              if (!trimmed) continue;
              const teacherMatch = trimmed.match(
                /^Преподаватель\s*:\s*(.+)$/i
              );
              if (teacherMatch?.[1]) {
                const name = teacherMatch[1].trim();
                if (name.length >= 2) {
                  if (!teacherSubjects.has(name)) {
                    teacherSubjects.set(name, new Set());
                  }
                  const shortSubj = tab.title.replace(/\s*язык$/i, '');
                  teacherSubjects.get(name)?.add(shortSubj);
                }
              }
              const classLeadMatch = trimmed.match(
                /^Классный\s+руководитель\s*:\s*(.+)$/i
              );
              if (classLeadMatch?.[1]) {
                const name = classLeadMatch[1].trim();
                if (name.length >= 2) {
                  specialRoles.set(name, 'classLead');
                }
              }
              const modMatch = trimmed.match(/^Модератор\s*:\s*(.+)$/i);
              if (modMatch?.[1]) {
                const name = modMatch[1].trim();
                if (name.length >= 2 && !specialRoles.has(name)) {
                  specialRoles.set(name, 'moderator');
                }
              }
            }
          }
        }

        const extractedTeachers: string[] = [];
        for (const [rawName, subjSet] of teacherSubjects.entries()) {
          const subjLabel = Array.from(subjSet).join(', ');
          const formatted = formatJournalTeacherTitle(rawName, subjLabel);
          if (formatted) extractedTeachers.push(formatted);
        }
        for (const [rawName, roleType] of specialRoles.entries()) {
          if (teacherSubjects.has(rawName)) continue;
          const formatted = formatJournalStaffRoleTitle(rawName, roleType);
          if (formatted) extractedTeachers.push(formatted);
        }

        if (!cancelled && extractedTeachers.length > 0) {
          setSheetUstazRoster(extractedTeachers);
        }
        if (!cancelled && subjects.length > 0) {
          const cleanSubj = subjects
            .map((s) => s.title.trim())
            .filter(Boolean);
          if (cleanSubj.length > 0) {
            setChatSubjects(cleanSubj);
          }
        }
      } catch {
        // Fallback to default 5M roster
      }
    }
    loadRoster();
    return () => {
      cancelled = true;
    };
  }, [hasToken]);

  const bootstrapChat = useCallback(async () => {
    setIsInitializing(true);
    setInitError(null);
    setAnonymousDisabled(false);
    setQuotaBlocked(false);

    try {
      const user = await ensureChatAuth();
      setCurrentUid(user.uid);
      await testFirestoreConnection();

      const [existingUstaz, existingStudent, roster] = await Promise.all([
        getCurrentUstazMember(user.uid),
        getCurrentStudentSession(user.uid),
        getUstazRoster(),
      ]);

      setUstazProfile(existingUstaz);
      setStudentSession(existingStudent);
      setUstazNamesRoster(roster);
      if (roster.length > 0) {
        setSelectedUstazRecipient((prev) =>
          roster.includes(prev) ? prev : roster[0]
        );
      }

      setAuthReady(true);
    } catch (err) {
      if (err instanceof AnonymousAuthDisabledError) {
        setAnonymousDisabled(true);
      } else if (isQuotaExceededError(err)) {
        setQuotaBlocked(true);
      } else {
        setInitError(
          err instanceof Error
            ? err.message
            : 'Не удалось подключиться к чату. Проверьте интернет.'
        );
      }
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    bootstrapChat();
  }, [bootstrapChat]);

  const stopRecordingResources = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      mediaStreamRef.current = null;
    }
    setActiveVoiceStream(null);
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      discardRecordingRef.current = true;
      stopRecordingResources();
    };
  }, [stopRecordingResources]);

  const handleSubscribeError = useCallback((err: Error) => {
    if (isQuotaExceededError(err)) {
      setQuotaBlocked(true);
    } else {
      setActionError('Ошибка обновления сообщений. Проверьте подключение.');
    }
  }, []);

  // Track seen message IDs so notifications only fire for genuinely NEW incoming messages
  const seenGeneralIdsRef = useRef<Set<string> | null>(null);
  const seenBroadcastIdsRef = useRef<Set<string> | null>(null);

  // Subscribe to General Chat & Broadcasts immediately on authReady
  useEffect(() => {
    if (!authReady) return;
    const unsubGeneral = subscribeGeneralMessages(
      (messages) => {
        setGeneralMessages(messages);
        if (seenGeneralIdsRef.current === null) {
          seenGeneralIdsRef.current = new Set(messages.map((m) => m.id));
          return;
        }
        const seen = seenGeneralIdsRef.current;
        for (const msg of messages) {
          if (!seen.has(msg.id)) {
            seen.add(msg.id);
            if (currentUid && msg.senderUid === currentUid) continue;
            const preview = msg.text
              ? msg.text
              : msg.imageDataUrl
                ? 'Фотография'
                : msg.audioDataUrl
                  ? 'Голосовое сообщение'
                  : 'Новое сообщение';
            sendAppNotification({
              category: 'chatMessages',
              title: `Чат 5М · ${msg.senderName || 'Участник'}`,
              body: preview,
              targetTab: 'chat',
              dedupeKey: `chat-gen-${msg.id}`,
              dedupeWindowMs: 120_000,
            });
          }
        }
      },
      handleSubscribeError
    );
    const unsubBroadcast = subscribeBroadcasts(
      (items) => {
        setBroadcasts(items);
        if (seenBroadcastIdsRef.current === null) {
          seenBroadcastIdsRef.current = new Set(items.map((m) => m.id));
          return;
        }
        const seen = seenBroadcastIdsRef.current;
        for (const msg of items) {
          if (!seen.has(msg.id)) {
            seen.add(msg.id);
            if (currentUid && msg.senderUid === currentUid) continue;
            const preview = msg.text
              ? msg.text
              : msg.imageDataUrl
                ? 'Новое фото-объявление'
                : msg.audioDataUrl
                  ? 'Голосовое объявление'
                  : 'Новое объявление';
            sendAppNotification({
              category: 'broadcasts',
              title: `Объявление · ${msg.senderName || 'Устаз'}`,
              body: preview,
              targetTab: 'chat',
              dedupeKey: `chat-bc-${msg.id}`,
              dedupeWindowMs: 120_000,
            });
          }
        }
      },
      handleSubscribeError
    );
    return () => {
      unsubGeneral();
      unsubBroadcast();
    };
  }, [authReady, handleSubscribeError, currentUid]);

  // Subscribe to ONLY THIS staff member's private threads + logged-in student accounts
  useEffect(() => {
    if (!authReady || !ustazProfile) {
      setStudentThreads([]);
      setLoggedInStudentAccountIds([]);
      return;
    }
    const unsubThreads = subscribeStaffDirectThreads(
      ustazProfile.displayName,
      (threads) => {
        setStudentThreads(threads);
      },
      handleSubscribeError
    );
    const unsubLoggedStudents = subscribeLoggedInStudentAccountIds(
      (accountIds) => {
        setLoggedInStudentAccountIds(accountIds);
      },
      handleSubscribeError
    );
    return () => {
      unsubThreads();
      unsubLoggedStudents();
    };
  }, [authReady, ustazProfile, handleSubscribeError]);

  // Subscribe to logged-in student's own private threads (one per staff member)
  useEffect(() => {
    if (!authReady || ustazProfile || !studentSession) {
      setStudentDirectThreads([]);
      return;
    }
    const unsubStudentThreads = subscribeStudentDirectThreads(
      studentSession.accountId,
      (threads) => {
        setStudentDirectThreads(threads);
      },
      handleSubscribeError
    );
    return () => {
      unsubStudentThreads();
    };
  }, [authReady, ustazProfile, studentSession, handleSubscribeError]);

  const activeStudentAccountSet = useMemo(() => {
    const allowed = new Set<string>(loggedInStudentAccountIds);
    for (const th of studentThreads) {
      allowed.add(th.studentUid);
    }
    return allowed;
  }, [loggedInStudentAccountIds, studentThreads]);

  useEffect(() => {
    if (!ustazProfile) return;
    const activeIds = Array.from(activeStudentAccountSet);
    if (
      selectedThreadAccountId &&
      activeStudentAccountSet.has(selectedThreadAccountId)
    ) {
      return;
    }
    const nextId = activeIds[0] ?? null;
    if (selectedThreadAccountId !== nextId) {
      setSelectedThreadAccountId(nextId);
      if (activeChannelTab === 'direct' && !nextId) {
        setHasSelectedChat(false);
        setMobileShowFeed(false);
      }
    }
  }, [
    ustazProfile,
    activeStudentAccountSet,
    selectedThreadAccountId,
    activeChannelTab,
  ]);

  const activeDmAccountId = ustazProfile
    ? selectedThreadAccountId
    : studentSession
      ? studentSession.accountId
      : null;

  const activeDmStaffName = ustazProfile
    ? ustazProfile.displayName
    : selectedUstazRecipient || DEFAULT_USTAZ_NAME;

  // Compute deterministic per-(student, staff) direct thread ID
  useEffect(() => {
    let cancelled = false;
    if (!activeDmAccountId || !activeDmStaffName) {
      setActiveDmThreadId(null);
      return;
    }
    computeDirectThreadId(activeDmAccountId, activeDmStaffName)
      .then((tid) => {
        if (!cancelled) setActiveDmThreadId(tid);
      })
      .catch(() => {
        if (!cancelled) setActiveDmThreadId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDmAccountId, activeDmStaffName]);

  const activeDmThreadExists = useMemo(() => {
    if (!activeDmThreadId) return false;
    if (ustazProfile) {
      return studentThreads.some((t) => t.threadId === activeDmThreadId);
    }
    if (studentSession) {
      return studentDirectThreads.some((t) => t.threadId === activeDmThreadId);
    }
    return false;
  }, [
    activeDmThreadId,
    ustazProfile,
    studentThreads,
    studentSession,
    studentDirectThreads,
  ]);

  useEffect(() => {
    if (!authReady || !activeDmThreadId || !activeDmThreadExists) {
      setDirectMessages([]);
      return;
    }
    const unsub = subscribeStudentThreadMessages(
      activeDmThreadId,
      setDirectMessages,
      handleSubscribeError
    );
    return () => unsub();
  }, [authReady, activeDmThreadId, activeDmThreadExists, handleSubscribeError]);

  // Mark DM thread read when opened by recipient
  useEffect(() => {
    if (!authReady || !hasSelectedChat || activeChannelTab !== 'direct' || !activeDmThreadId) {
      return;
    }
    if (ustazProfile) {
      const th = studentThreads.find((t) => t.threadId === activeDmThreadId);
      if (th?.unreadForUstaz) {
        void markThreadRead(activeDmThreadId, 'ustaz');
      }
    } else if (studentSession) {
      const th = studentDirectThreads.find(
        (t) => t.threadId === activeDmThreadId
      );
      if (th?.unreadForStudent) {
        void markThreadRead(activeDmThreadId, 'student');
      }
    }
  }, [
    authReady,
    hasSelectedChat,
    activeChannelTab,
    activeDmThreadId,
    ustazProfile,
    studentThreads,
    studentSession,
    studentDirectThreads,
  ]);

  const currentStreamLatestMs = useMemo(() => {
    const list =
      activeChannelTab === 'general'
        ? generalMessages
        : activeChannelTab === 'direct'
          ? directMessages
          : broadcasts;
    return list.length > 0 ? list[list.length - 1].createdAtMs : 0;
  }, [activeChannelTab, generalMessages, directMessages, broadcasts]);

  const updateChannelLastSeen = useCallback(
    (channelKey: string, seenAtMs: number) => {
      setLastSeenByChannel((prev) => {
        if ((prev[channelKey] ?? 0) === seenAtMs) return prev;
        const next = { ...prev, [channelKey]: seenAtMs };
        writeStorageJson(LAST_SEEN_STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  // Keep open channel's lastSeenByChannel updated as user views live messages near bottom
  useEffect(() => {
    if (!authReady || !hasSelectedChat || !mobileShowFeed) return;
    if (suppressAutoSeenChannelRef.current === channelStorageKey) return;
    if (showScrollBottomBtn) return;

    if (ustazProfile && activeChannelTab === 'direct' && activeDmAccountId) {
      setManualUnreadDm((prev) => {
        if (!prev[activeDmAccountId]) return prev;
        const next = { ...prev };
        delete next[activeDmAccountId];
        return next;
      });
    }

    if (currentStreamLatestMs <= 0) return;
    const prevSeen = lastSeenByChannel[channelStorageKey] ?? 0;
    if (currentStreamLatestMs > prevSeen) {
      updateChannelLastSeen(channelStorageKey, currentStreamLatestMs);
    }
  }, [
    authReady,
    hasSelectedChat,
    mobileShowFeed,
    channelStorageKey,
    showScrollBottomBtn,
    currentStreamLatestMs,
    lastSeenByChannel,
    updateChannelLastSeen,
    ustazProfile,
    activeChannelTab,
    activeDmAccountId,
  ]);

  const currentTabMessageCount =
    activeChannelTab === 'general'
      ? generalMessages.length
      : activeChannelTab === 'direct'
        ? directMessages.length
        : broadcasts.length;

  const scrollFeedToBottom = useCallback(
    (smooth = true) => {
      const el = feedScrollRef.current;
      if (!el) return;
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      setShowScrollBottomBtn(false);
      setUnseenScrolledCount(0);
      if (smooth) {
        suppressAutoSeenChannelRef.current = null;
        if (currentStreamLatestMs > 0) {
          updateChannelLastSeen(channelStorageKey, currentStreamLatestMs);
        }
      }
    },
    [channelStorageKey, currentStreamLatestMs, updateChannelLastSeen]
  );

  const jumpToMessage = useCallback((msgId: string) => {
    window.requestAnimationFrame(() => {
      const node = msgNodeMapRef.current[msgId];
      if (!node) return;
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      window.setTimeout(() => {
        setHighlightedMsgId((prev) => (prev === msgId ? null : prev));
      }, 1700);
    });
  }, []);

  useEffect(() => {
    forceScrollBottomRef.current = true;
    pendingInitialScrollChannelRef.current = channelStorageKey;
    prevCountRef.current = currentTabMessageCount;
    setUnseenScrolledCount(0);
    setReplyTarget(null);
    setEditingTarget(null);
    setPendingImage(null);
    setActiveTouchMsgId(null);
    setShowEmojiPicker(false);
  }, [activeChannelTab, selectedThreadAccountId, hasSelectedChat, channelStorageKey]);

  const handleFeedScroll = () => {
    const el = feedScrollRef.current;
    if (!el) return;
    const currentTop = el.scrollTop;
    const delta = Math.abs(currentTop - lastScrollTopRef.current);
    lastScrollTopRef.current = currentTop;

    const distanceFromBottom = el.scrollHeight - currentTop - el.clientHeight;
    const isFar = distanceFromBottom > 150;
    setShowScrollBottomBtn(isFar);
    if (!isFar) {
      setUnseenScrolledCount(0);
    }

    // Telegram-style floating date pill showing top visible message day while actively scrolling
    if (delta > 3 && el.scrollHeight > el.clientHeight + 40 && currentTop > 12) {
      const containerTop = el.getBoundingClientRect().top + 28;
      const rows = el.querySelectorAll<HTMLElement>('[data-day-label]');
      let foundLabel: string | null = null;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom >= containerTop) {
          foundLabel = row.getAttribute('data-day-label');
          break;
        }
      }
      if (foundLabel) {
        setFloatingDateLabel((prev) => (prev === foundLabel ? prev : foundLabel!));
        setFloatingDateVisible(true);
        if (floatingDateTimerRef.current !== null) {
          window.clearTimeout(floatingDateTimerRef.current);
        }
        floatingDateTimerRef.current = window.setTimeout(() => {
          setFloatingDateVisible(false);
          floatingDateTimerRef.current = null;
        }, 1050);
      }
    }
  };

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(120, Math.max(42, ta.scrollHeight))}px`;
  }, [draftText]);

  const isLoggedIn = Boolean(ustazProfile || studentSession);

  const selectedStudentAccount = useMemo(
    () =>
      CLASS_5M_STUDENT_ACCOUNTS.find((a) => a.id === selectedStudentAccountId) ||
      CLASS_5M_STUDENT_ACCOUNTS[0],
    [selectedStudentAccountId]
  );

  const filteredStudentAccounts = useMemo(() => {
    const q = studentSearchQuery.trim().toLowerCase();
    if (!q) return CLASS_5M_STUDENT_ACCOUNTS;
    return CLASS_5M_STUDENT_ACCOUNTS.filter((a) =>
      a.name.toLowerCase().includes(q)
    );
  }, [studentSearchQuery]);

  const openLoginModal = (mode: 'student' | 'ustaz') => {
    setStudentAuthError(null);
    setUstazAuthError(null);
    setStudentSearchQuery('');
    setUstazSearchQuery('');
    setShowCustomUstazInput(false);
    setMobileAuthStep('pick');
    if (mode === 'ustaz' && !ustazNameInput.trim()) {
      setUstazNameInput(DEFAULT_USTAZ_NAME);
    }
    setAuthModalMode(mode);
  };

  useEffect(() => {
    if (authModalMode === 'closed') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAuthModalMode('closed');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModalMode]);

  const handleStudentAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (studentCooldownUntilMs > now) {
      const secs = Math.ceil((studentCooldownUntilMs - now) / 1000);
      setStudentAuthError(
        `Слишком много неверных попыток. Подождите ${secs} сек.`
      );
      setStudentShakeKey((k) => k + 1);
      return;
    }

    setStudentAuthError(null);
    setIsSubmittingStudentAuth(true);
    try {
      const session = await loginAsStudentWithPassword(
        selectedStudentAccountId,
        studentPasswordInput
      );
      setStudentSession(session);
      setLastStudentAccountId(session.accountId);
      try {
        localStorage.setItem(LAST_STUDENT_ACCOUNT_KEY, session.accountId);
      } catch {
        // Ignore storage errors
      }
      setStudentPasswordInput('');
      setShowStudentPassword(false);
      setAuthModalMode('closed');
      setStudentFailedAttempts(0);
      setStudentCooldownUntilMs(0);
    } catch (err) {
      setStudentShakeKey((k) => k + 1);
      if (err instanceof InvalidStudentPasswordError) {
        const nextAttempts = studentFailedAttempts + 1;
        setStudentFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setStudentCooldownUntilMs(Date.now() + 15000);
          setStudentFailedAttempts(0);
          setStudentAuthError(
            'Неверный пароль. Подождите 15 секунд перед следующей попыткой.'
          );
        } else {
          setStudentAuthError(err.message);
        }
      } else if (err instanceof AnonymousAuthDisabledError) {
        setAnonymousDisabled(true);
        setAuthModalMode('closed');
      } else {
        setStudentAuthError(
          err instanceof Error
            ? err.message
            : 'Не удалось войти в аккаунт ученика.'
        );
      }
    } finally {
      setIsSubmittingStudentAuth(false);
    }
  };

  const handleExitStudentMode = async () => {
    setActionError(null);
    try {
      await exitStudentSession();
      setStudentSession(null);
      setPendingVoice(null);
      setReplyTarget(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось выйти из аккаунта.'
      );
    }
  };

  const handleUstazAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (ustazCooldownUntilMs > now) {
      const secs = Math.ceil((ustazCooldownUntilMs - now) / 1000);
      setUstazAuthError(
        `Слишком много неверных попыток. Подождите ${secs} сек.`
      );
      setUstazShakeKey((k) => k + 1);
      return;
    }

    setUstazAuthError(null);
    setIsSubmittingUstazAuth(true);
    try {
      const profile = await loginAsUstazWithCode(
        ustazCodeInput,
        ustazNameInput
      );

      setUstazProfile(profile);
      try {
        localStorage.setItem(LAST_USTAZ_NAME_KEY, profile.displayName);
      } catch {
        // Ignore storage errors
      }
      setAuthModalMode('closed');
      setUstazCodeInput('');
      setShowUstazPassword(false);
      setUstazFailedAttempts(0);
      setUstazCooldownUntilMs(0);
      const freshRoster = await getUstazRoster();
      setUstazNamesRoster(freshRoster);
    } catch (err) {
      setUstazShakeKey((k) => k + 1);
      if (err instanceof InvalidUstazCodeError) {
        const nextAttempts = ustazFailedAttempts + 1;
        setUstazFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setUstazCooldownUntilMs(Date.now() + 15000);
          setUstazFailedAttempts(0);
          setUstazAuthError(
            'Неверный пароль. Подождите 15 секунд перед следующей попыткой.'
          );
        } else {
          setUstazAuthError(err.message);
        }
      } else if (err instanceof AnonymousAuthDisabledError) {
        setAnonymousDisabled(true);
        setAuthModalMode('closed');
      } else {
        setUstazAuthError(
          err instanceof Error ? err.message : 'Не удалось войти как устаз.'
        );
      }
    } finally {
      setIsSubmittingUstazAuth(false);
    }
  };

  const handleExitUstazMode = async () => {
    setActionError(null);
    try {
      await exitUstazRole();
      setUstazProfile(null);
      setLoggedInStudentAccountIds([]);
      setSelectedThreadAccountId(null);
      setPendingVoice(null);
      setReplyTarget(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Не удалось выйти из режима устаза.'
      );
    }
  };

  const handleImageFileSelect = useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    setActionError(null);
    setIsProcessingImage(true);
    try {
      const compressed = await compressChatImageFile(file);
      setPendingImage(compressed);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось обработать фото.'
      );
    } finally {
      setIsProcessingImage(false);
      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }
      if (cameraInputRef.current) {
        cameraInputRef.current.value = '';
      }
    }
  }, []);

  const formatOutboundText = useCallback(
    (rawText: string, hasVoice: boolean, hasImage: boolean): string => {
      const cleanBody = rawText.trim();
      const quoteBlock = quoteTarget
        ? formatQuoteBlock(quoteTarget.text, quoteTarget.author)
        : '';
      const withQuote = quoteBlock
        ? cleanBody
          ? `${quoteBlock}\n\n${cleanBody}`
          : quoteBlock
        : cleanBody;
      if (!replyTarget) {
        return withQuote.slice(0, MAX_CHAT_TEXT_LENGTH);
      }
      const prefix = `↩ ${replyTarget.senderName.slice(0, 48)}: «${replyTarget.snippet.slice(0, 90)}»\n`;
      const fallbackTag = hasVoice
        ? 'Голосовое сообщение'
        : hasImage
          ? 'Фото'
          : '';
      const finalBody = withQuote || fallbackTag;
      return `${prefix}${finalBody}`.slice(0, MAX_CHAT_TEXT_LENGTH);
    },
    [replyTarget, quoteTarget]
  );

  const sendPayload = useCallback(
    async (
      textValue: string,
      voicePayload?: VoiceAttachment,
      imagePayload?: ImageAttachment
    ) => {
      if (!isLoggedIn) {
        openLoginModal('student');
        return;
      }

      // Edit existing message flow
      if (editingTarget) {
        const cleanEdit = textValue.trim().slice(0, MAX_CHAT_TEXT_LENGTH);
        if (!cleanEdit && !editingTarget.hasMedia) {
          setActionError('Введите новый текст сообщения.');
          return;
        }
        setIsSending(true);
        setActionError(null);
        try {
          if (activeChannelTab === 'general') {
            await editGeneralMessage(
              editingTarget.id,
              cleanEdit,
              editingTarget.hasMedia
            );
          } else if (activeChannelTab === 'broadcast') {
            await editBroadcastMessage(
              editingTarget.id,
              cleanEdit,
              editingTarget.hasMedia
            );
          } else if (activeChannelTab === 'direct') {
            const targetThreadId = editingTarget.threadId || activeDmThreadId;
            if (!targetThreadId) return;
            await editDirectMessage(
              targetThreadId,
              editingTarget.id,
              cleanEdit,
              editingTarget.hasMedia
            );
          }
          if (enableSound) {
            playSoftChatTone('send');
          }
          setEditingTarget(null);
          setDraftText('');
          setShowEmojiPicker(false);
        } catch (err) {
          if (isQuotaExceededError(err)) {
            setQuotaBlocked(true);
          } else {
            setActionError(
              err instanceof Error
                ? err.message
                : 'Не удалось изменить сообщение.'
            );
          }
        } finally {
          setIsSending(false);
        }
        return;
      }

      const trimmed = textValue.trim();
      if (!trimmed && !voicePayload && !imagePayload && !quoteTarget) return;

      const composedText = formatOutboundText(
        trimmed,
        Boolean(voicePayload),
        Boolean(imagePayload)
      );

      setIsSending(true);
      setActionError(null);
      setVoiceError(null);
      try {
        if (activeChannelTab === 'general') {
          if (ustazProfile) {
            await sendGeneralMessage({
              senderRole: 'ustaz',
              senderAccountId: 'ustaz',
              senderName: ustazProfile.displayName,
              text: composedText,
              voice: voicePayload,
              image: imagePayload,
            });
          } else if (studentSession) {
            await sendGeneralMessage({
              senderRole: 'student',
              senderAccountId: studentSession.accountId,
              senderName: studentSession.studentName,
              text: composedText,
              voice: voicePayload,
              image: imagePayload,
            });
          }
        } else if (activeChannelTab === 'broadcast') {
          if (!ustazProfile) return;
          await sendBroadcastMessage(
            ustazProfile.displayName,
            composedText,
            voicePayload,
            imagePayload
          );
        } else if (activeChannelTab === 'direct') {
          if (ustazProfile) {
            const targetAccount = CLASS_5M_STUDENT_ACCOUNTS.find(
              (s) => s.id === selectedThreadAccountId
            );
            const targetThread = studentThreads.find(
              (t) => t.studentUid === selectedThreadAccountId
            );
            const targetName =
              targetAccount?.name || targetThread?.studentName || '';
            if (!selectedThreadAccountId || !targetName) {
              setActionError('Выберите ученика из списка слева.');
              return;
            }
            await sendDirectMessage({
              targetStudentUid: selectedThreadAccountId,
              targetStudentName: targetName,
              ustazName: ustazProfile.displayName,
              senderRole: 'ustaz',
              senderName: ustazProfile.displayName,
              text: composedText,
              voice: voicePayload,
              image: imagePayload,
            });
          } else if (studentSession) {
            await sendDirectMessage({
              targetStudentUid: studentSession.accountId,
              targetStudentName: studentSession.studentName,
              ustazName: selectedUstazRecipient || DEFAULT_USTAZ_NAME,
              senderRole: 'student',
              senderName: studentSession.studentName,
              text: composedText,
              voice: voicePayload,
              image: imagePayload,
            });
          }
        }

        // Trigger background Webpushr push notification via secure server endpoint
        const pushPreview = composedText.trim()
          ? composedText.trim()
          : imagePayload
            ? 'Отправлена фотография'
            : voicePayload
              ? 'Отправлено голосовое сообщение'
              : 'Новое сообщение';
        const pushTitle =
          activeChannelTab === 'broadcast'
            ? 'Новое объявление в чате'
            : 'Новое сообщение в чате';
        const pushSender = ustazProfile?.displayName || studentSession?.studentName || '';
        void triggerBackgroundChatPush({
          title: pushTitle,
          message: pushSender ? `${pushSender}: ${pushPreview}` : pushPreview,
          targetUrl: 'https://atfal-m.pages.dev',
        });

        if (enableSound) {
          playSoftChatTone('send');
        }
        setSendBurstKey((k) => k + 1);
        setDraftText('');
        setPendingVoice(null);
        setPendingImage(null);
        setReplyTarget(null);
        setQuoteTarget(null);
        setShowEmojiPicker(false);
        forceScrollBottomRef.current = true;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setQuotaBlocked(true);
        } else {
          setActionError(
            err instanceof Error
              ? err.message
              : 'Не удалось отправить сообщение.'
          );
        }
      } finally {
        setIsSending(false);
      }
    },
    [
      isLoggedIn,
      editingTarget,
      activeDmThreadId,
      formatOutboundText,
      activeChannelTab,
      ustazProfile,
      studentSession,
      selectedThreadAccountId,
      studentThreads,
      selectedUstazRecipient,
      enableSound,
      setDraftText,
      quoteTarget,
    ]
  );

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending || isProcessingImage) return;
    await sendPayload(
      draftText,
      pendingVoice || undefined,
      pendingImage || undefined
    );
  };

  // Countdown timer for Telegram-style delayed message sending
  useEffect(() => {
    if (!scheduledDraft) return;
    if (scheduledDraft.secondsLeft <= 0) {
      const ready = scheduledDraft;
      setScheduledDraft(null);
      void sendPayload(ready.text, ready.voice, ready.image);
      return;
    }
    const timerId = window.setTimeout(() => {
      setScheduledDraft((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [scheduledDraft, sendPayload]);

  const scheduleCurrentDraftSend = (delaySec: number) => {
    const trimmed = draftText.trim();
    if (!trimmed && !pendingVoice && !pendingImage) {
      setActionError('Сначала введите текст, запишите голосовое или выберите фото.');
      return;
    }
    setScheduledDraft({
      text: draftText,
      voice: pendingVoice || undefined,
      image: pendingImage || undefined,
      secondsLeft: delaySec,
    });
    setDraftText('');
    setPendingVoice(null);
    setPendingImage(null);
    setShowAttachMenu(false);
    setAttachPanelView('grid');
  };

  // Voice recording controls
  const startVoiceRecording = async () => {
    if (!isLoggedIn) {
      openLoginModal('student');
      return;
    }
    if (isRecording || isSending) return;
    setVoiceError(null);
    setActionError(null);
    setShowEmojiPicker(false);
    setShowAttachMenu(false);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError(
        'Ваш браузер не поддерживает запись голосовых сообщений.'
      );
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_RECORDING_CONSTRAINTS,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      mediaStreamRef.current = stream;
      setActiveVoiceStream(stream);

      const mimeType = pickSupportedAudioMimeType();
      const options: MediaRecorderOptions = {
        audioBitsPerSecond: 24000,
        ...(mimeType ? { mimeType } : {}),
      };
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      discardRecordingRef.current = false;
      sendAfterStopRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const shouldDiscard = discardRecordingRef.current;
        const shouldSendNow = sendAfterStopRef.current;
        const elapsedSec = Math.max(
          1,
          Math.min(
            MAX_VOICE_SECONDS,
            Math.round((Date.now() - recordStartMsRef.current) / 1000)
          )
        );
        const chunks = audioChunksRef.current;
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        stopRecordingResources();

        if (shouldDiscard || chunks.length === 0) return;

        try {
          const blob = new Blob(chunks, { type: finalMime });
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
            setVoiceError(
              'Запись получилась слишком длинной. Попробуйте записать чуть короче (до 2–3 минут).'
            );
            return;
          }
          const voiceObj: VoiceAttachment = {
            audioDataUrl: dataUrl,
            audioDurationSec: elapsedSec,
          };
          if (shouldSendNow) {
            await sendPayload(draftText, voiceObj);
          } else {
            setPendingVoice(voiceObj);
          }
        } catch (err) {
          setVoiceError(
            err instanceof Error
              ? err.message
              : 'Не удалось обработать голосовое сообщение.'
          );
        }
      };

      recordStartMsRef.current = Date.now();
      setRecordingSeconds(0);
      setIsRecording(true);
      setPendingVoice(null);
      recorder.start(1000);

      recordTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordingSeconds(Math.min(MAX_VOICE_SECONDS, secs));
        if (
          secs >= MAX_VOICE_SECONDS &&
          mediaRecorderRef.current?.state === 'recording'
        ) {
          sendAfterStopRef.current = false;
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch {
      stopRecordingResources();
      setVoiceError(
        'Нет доступа к микрофону. Разрешите микрофон в браузере и попробуйте снова.'
      );
    }
  };

  const stopAndPreviewVoice = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
      stopRecordingResources();
      return;
    }
    discardRecordingRef.current = false;
    sendAfterStopRef.current = false;
    mediaRecorderRef.current.stop();
  };

  const stopAndSendVoice = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
      return;
    }
    discardRecordingRef.current = false;
    sendAfterStopRef.current = true;
    mediaRecorderRef.current.stop();
  };

  const cancelVoiceRecording = () => {
    discardRecordingRef.current = true;
    sendAfterStopRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingResources();
    }
  };

  const showChatToast = useCallback((label: string) => {
    setChatToast(label);
    if (chatToastTimerRef.current !== null) {
      window.clearTimeout(chatToastTimerRef.current);
    }
    chatToastTimerRef.current = window.setTimeout(() => {
      setChatToast(null);
      chatToastTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(
    () => () => {
      if (chatToastTimerRef.current !== null) {
        window.clearTimeout(chatToastTimerRef.current);
      }
    },
    []
  );

  const handleCopyText = async (
    msgId: string,
    rawText: string,
    customText?: string
  ) => {
    const { body } = parseReplyQuotedText(rawText);
    const toCopy = (customText ?? (body || rawText)).trim();
    if (!toCopy) return;
    const ok = await copyTextSafely(toCopy);
    if (ok) {
      setCopiedMsgId(msgId);
      showChatToast(customText ? 'Фрагмент скопирован' : 'Скопировано');
      window.setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 1500);
    } else {
      showChatToast('Не удалось скопировать');
    }
  };

  const handleCopyQuote = async (
    text: string,
    author: string,
    dateLabel?: string
  ) => {
    const formatted = formatPlainQuote(text, author, dateLabel);
    if (!formatted) return;
    const ok = await copyTextSafely(formatted);
    showChatToast(ok ? 'Цитата скопирована' : 'Не удалось скопировать');
  };

  const handleQuoteInsert = (quotedText: string, author: string) => {
    if (!isLoggedIn) {
      openLoginModal('student');
      return;
    }
    const clean = quotedText.trim();
    if (!clean) return;
    setEditingTarget(null);
    setReplyTarget(null);
    setQuoteTarget({ text: clean, author: author.trim() });
    showChatToast('Цитата прикреплена — напиши сообщение ниже');
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleInsertDraft = (text: string) => {
    if (!isLoggedIn) {
      openLoginModal('student');
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    setDraftText((prev) => (prev.trim() ? `${prev.trim()}\n${clean}` : clean));
    showChatToast('Вставлено в поле ввода');
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleShareMessage = async (text: string, author: string) => {
    const shareText = formatPlainQuote(text, author);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: `Атфаль 5М — ${author}`, text: shareText });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    const ok = await copyTextSafely(shareText);
    showChatToast(ok ? 'Скопировано для отправки' : 'Не удалось поделиться');
  };

  const handleSearchSimilar = (query: string) => {
    const q = query.trim();
    if (!q) return;
    setShowInChatSearch(true);
    setInChatSearchQuery(q);
    setActiveSearchMatchIdx(0);
  };

  const handleStartReply = (
    id: string,
    senderName: string,
    text: string,
    hasAudio: boolean,
    hasImage = false,
    customSnippet?: string
  ) => {
    if (!isLoggedIn) {
      openLoginModal('student');
      return;
    }
    const { body } = parseReplyQuotedText(text);
    const clean = (customSnippet || body || '').replace(/\s+/g, ' ').trim();
    const snippet = clean
      ? clean.slice(0, 90)
      : hasImage
        ? 'Фото'
        : hasAudio
          ? 'Голосовое сообщение'
          : 'Сообщение';
    setEditingTarget(null);
    setQuoteTarget(null);
    setReplyTarget({ id, senderName, snippet });
    setActiveTouchMsgId(null);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleStartEdit = (
    id: string,
    senderName: string,
    rawText: string,
    hasMedia: boolean,
    threadId?: string
  ) => {
    if (!isLoggedIn) return;
    setReplyTarget(null);
    setQuoteTarget(null);
    setPendingVoice(null);
    setPendingImage(null);
    setEditingTarget({
      id,
      senderName,
      originalText: rawText,
      hasMedia,
      threadId,
    });
    setDraftText(rawText);
    setActiveTouchMsgId(null);
    window.requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (ta) {
        ta.focus();
        const len = ta.value.length;
        ta.setSelectionRange(len, len);
      }
    });
  };

  const toggleBookmark = (msgId: string) => {
    setBookmarksMap((prev) => {
      const next = { ...prev };
      if (next[msgId]) {
        delete next[msgId];
      } else {
        next[msgId] = true;
        if (enableSound) playSoftChatTone('bookmark');
      }
      writeStorageJson(BOOKMARKS_STORAGE_KEY, next);
      return next;
    });
    setActiveTouchMsgId(null);
  };

  const toggleLocalPin = (
    msgId: string,
    senderName: string,
    rawText: string,
    hasAudio: boolean,
    hasImage = false
  ) => {
    setPinnedByChannel((prev) => {
      const next = { ...prev };
      if (next[channelStorageKey]?.id === msgId) {
        delete next[channelStorageKey];
      } else {
        const { body } = parseReplyQuotedText(rawText);
        const clean = (body || '').replace(/\s+/g, ' ').trim();
        next[channelStorageKey] = {
          id: msgId,
          senderName,
          preview: clean
            ? clean.slice(0, 100)
            : hasImage
              ? '📷 Фото'
              : hasAudio
                ? '🎤 Голосовое сообщение'
                : 'Сообщение',
        };
        if (enableSound) playSoftChatTone('bookmark');
      }
      writeStorageJson(PINS_STORAGE_KEY, next);
      return next;
    });
    setActiveTouchMsgId(null);
  };

  const triggerReactionBurst = useCallback((msgId: string, emoji: string) => {
    const id = ++burstSeqRef.current;
    setReactionBursts((prev) => [...prev.slice(-6), { id, msgId, emoji }]);
    window.setTimeout(() => {
      setReactionBursts((prev) => prev.filter((item) => item.id !== id));
    }, 950);
  }, []);

  const toggleReaction = (msgId: string, emoji: string) => {
    setLocalReactions((prev) => {
      const next = { ...prev };
      if (next[msgId] === emoji) {
        delete next[msgId];
      } else {
        next[msgId] = emoji;
        if (enableSound) playSoftChatTone('bookmark');
        if (shouldAnimate) triggerReactionBurst(msgId, emoji);
      }
      writeStorageJson(REACTIONS_STORAGE_KEY, next);
      return next;
    });
    setActiveTouchMsgId(null);
  };

  const insertIntoDraft = (snippet: string, asNewLine = false) => {
    setDraftText((prev) => {
      if (!prev) return snippet;
      if (asNewLine) return `${prev.trimEnd()}\n${snippet}`.slice(0, MAX_CHAT_TEXT_LENGTH);
      return `${prev}${snippet}`.slice(0, MAX_CHAT_TEXT_LENGTH);
    });
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  // Show ONLY students who have logged into an account OR already messaged THIS specific staff member
  const combinedUstazStudentList = useMemo(() => {
    const threadByAccount = new Map(
      studentThreads.map((t) => [t.studentUid, t])
    );
    const items: StudentThreadSummary[] = CLASS_5M_STUDENT_ACCOUNTS.filter(
      (stu) => activeStudentAccountSet.has(stu.id)
    ).map((stu) => {
      const existing = threadByAccount.get(stu.id);
      return (
        existing || {
          threadId: '',
          studentUid: stu.id,
          studentName: stu.name,
          ustazName: ustazProfile?.displayName || DEFAULT_USTAZ_NAME,
          recipientStaffKey: normalizeStaffBaseName(
            ustazProfile?.displayName || DEFAULT_USTAZ_NAME
          ),
          lastMessagePreview: '',
          lastSenderRole: 'student',
          unreadForUstaz: false,
          unreadForStudent: false,
          updatedAtMs: 0,
        }
      );
    });
    items.sort((a, b) => {
      const aUnread = a.unreadForUstaz || Boolean(manualUnreadDm[a.studentUid]);
      const bUnread = b.unreadForUstaz || Boolean(manualUnreadDm[b.studentUid]);
      if (aUnread !== bUnread) {
        return aUnread ? -1 : 1;
      }
      if (a.updatedAtMs !== b.updatedAtMs) {
        return b.updatedAtMs - a.updatedAtMs;
      }
      return a.studentName.localeCompare(b.studentName, 'ru');
    });
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter((t) => t.studentName.toLowerCase().includes(q));
  }, [
    studentThreads,
    activeStudentAccountSet,
    sidebarSearch,
    ustazProfile,
    manualUnreadDm,
  ]);

  const studentThreadByStaffKey = useMemo(() => {
    const map = new Map<string, StudentThreadSummary>();
    for (const th of studentDirectThreads) {
      map.set(th.recipientStaffKey, th);
    }
    return map;
  }, [studentDirectThreads]);

  const unreadUstazTotal = useMemo(
    () =>
      studentThreads.filter(
        (t) => t.unreadForUstaz || Boolean(manualUnreadDm[t.studentUid])
      ).length,
    [studentThreads, manualUnreadDm]
  );

  const isOwnGeneralMessage = useCallback(
    (m: GeneralMessageItem) =>
      Boolean(
        (ustazProfile &&
          m.senderRole === 'ustaz' &&
          (m.senderUid === currentUid ||
            m.senderName === ustazProfile.displayName)) ||
          (studentSession &&
            m.senderRole === 'student' &&
            (m.senderAccountId === studentSession.accountId ||
              m.senderUid === currentUid))
      ),
    [ustazProfile, studentSession, currentUid]
  );

  const isOwnBroadcastMessage = useCallback(
    (m: BroadcastMessageItem) =>
      Boolean(
        ustazProfile &&
          (m.senderUid === currentUid ||
            m.senderName === ustazProfile.displayName)
      ),
    [ustazProfile, currentUid]
  );

  const generalUnreadCount = useMemo(() => {
    const cutoff = lastSeenByChannel.general ?? 0;
    const forceOwn = suppressAutoSeenChannelRef.current === 'general';
    return generalMessages.filter(
      (m) => m.createdAtMs > cutoff && (forceOwn || !isOwnGeneralMessage(m))
    ).length;
  }, [generalMessages, lastSeenByChannel.general, isOwnGeneralMessage]);

  const broadcastUnreadCount = useMemo(() => {
    const cutoff = lastSeenByChannel.broadcast ?? 0;
    const forceOwn = suppressAutoSeenChannelRef.current === 'broadcast';
    return broadcasts.filter(
      (m) => m.createdAtMs > cutoff && (forceOwn || !isOwnBroadcastMessage(m))
    ).length;
  }, [broadcasts, lastSeenByChannel.broadcast, isOwnBroadcastMessage]);

  const studentDirectUnreadCount = useMemo(() => {
    if (ustazProfile || !studentSession) return 0;
    return studentDirectThreads.filter((th) => th.unreadForStudent).length;
  }, [ustazProfile, studentSession, studentDirectThreads]);

  const totalUnreadChatsMessages = useMemo(
    () =>
      generalUnreadCount +
      broadcastUnreadCount +
      (ustazProfile ? unreadUstazTotal : studentDirectUnreadCount),
    [
      generalUnreadCount,
      broadcastUnreadCount,
      ustazProfile,
      unreadUstazTotal,
      studentDirectUnreadCount,
    ]
  );

  const markAllChatsRead = useCallback(() => {
    suppressAutoSeenChannelRef.current = null;
    setFeedUnreadDivider(null);
    setManualUnreadDm({});
    setLastSeenByChannel((prev) => {
      const next = { ...prev };
      const latestGen =
        generalMessages.length > 0
          ? generalMessages[generalMessages.length - 1].createdAtMs
          : Date.now();
      const latestBc =
        broadcasts.length > 0
          ? broadcasts[broadcasts.length - 1].createdAtMs
          : Date.now();
      next.general = Math.max(next.general ?? 0, latestGen);
      next.broadcast = Math.max(next.broadcast ?? 0, latestBc);
      if (studentSession) {
        for (const th of studentDirectThreads) {
          const stuKey = `direct_${studentSession.accountId}__${th.recipientStaffKey}`;
          next[stuKey] = Math.max(next[stuKey] ?? 0, th.updatedAtMs || Date.now());
        }
      }
      writeStorageJson(LAST_SEEN_STORAGE_KEY, next);
      return next;
    });
    if (ustazProfile) {
      for (const th of studentThreads) {
        if (th.unreadForUstaz && th.threadId) {
          void markThreadRead(th.threadId, 'ustaz');
        }
      }
    } else if (studentSession) {
      for (const th of studentDirectThreads) {
        if (th.unreadForStudent && th.threadId) {
          void markThreadRead(th.threadId, 'student');
        }
      }
    }
  }, [
    generalMessages,
    broadcasts,
    studentSession,
    ustazProfile,
    studentThreads,
    studentDirectThreads,
  ]);

  const selectedDmStudentName = useMemo(() => {
    if (!selectedThreadAccountId) return '';
    return (
      CLASS_5M_STUDENT_ACCOUNTS.find((s) => s.id === selectedThreadAccountId)
        ?.name ||
      studentThreads.find((t) => t.studentUid === selectedThreadAccountId)
        ?.studentName ||
      ''
    );
  }, [selectedThreadAccountId, studentThreads]);

  const mergedUstazList = useMemo(() => {
    const combined = [
      ...sheetUstazRoster,
      ...ustazNamesRoster,
      ...CLASS_5M_DEFAULT_USTAZ_ROSTER,
    ];
    const result: string[] = [];
    const seenBase = new Set<string>();
    for (const raw of combined) {
      const clean = raw.trim();
      if (!clean || LEGACY_MISLABELED_ROSTER_ENTRIES.has(clean)) continue;
      const base = getStaffProfileMeta(clean).baseKey.toLowerCase();
      if (!seenBase.has(base)) {
        seenBase.add(base);
        result.push(clean);
      }
    }
    return result.length > 0 ? result : CLASS_5M_DEFAULT_USTAZ_ROSTER;
  }, [sheetUstazRoster, ustazNamesRoster]);

  const filteredUstazList = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return mergedUstazList;
    return mergedUstazList.filter((name) => name.toLowerCase().includes(q));
  }, [mergedUstazList, sidebarSearch]);

  const sidebarQuery = sidebarSearch.trim().toLowerCase();
  const showGeneralInSidebar =
    !sidebarQuery ||
    `общий чат ${className}`.toLowerCase().includes(sidebarQuery) ||
    'чат класса'.includes(sidebarQuery);
  const showBroadcastInSidebar =
    !sidebarQuery ||
    'объявления'.includes(sidebarQuery) ||
    'новости'.includes(sidebarQuery);
  const showDirectUstazInSidebar =
    !sidebarQuery ||
    'личка с устазом'.includes(sidebarQuery) ||
    'устаз'.includes(sidebarQuery);

  // Unified list for the active feed (supports search, photo/voice filter, bookmarks filter, edit permissions)
  const activeFeedMessages = useMemo(() => {
    if (activeChannelTab === 'general') {
      return generalMessages.map((m) => {
        const isMine = Boolean(
          (ustazProfile &&
            m.senderRole === 'ustaz' &&
            (m.senderUid === currentUid ||
              m.senderName === ustazProfile.displayName)) ||
            (studentSession &&
              m.senderRole === 'student' &&
              (m.senderAccountId === studentSession.accountId ||
                m.senderUid === currentUid))
        );
        return {
          ...m,
          canEdit: isMine,
          canDelete: Boolean(ustazProfile || isMine),
          isMine,
        };
      });
    }
    if (activeChannelTab === 'broadcast') {
      return broadcasts.map((m) => {
        const isMine = Boolean(
          ustazProfile &&
            (m.senderUid === currentUid ||
              m.senderName === ustazProfile.displayName)
        );
        return {
          ...m,
          senderAccountId: 'ustaz',
          canEdit: isMine,
          canDelete: Boolean(ustazProfile),
          isMine,
        };
      });
    }
    return directMessages.map((m) => {
      const isMine = Boolean(
        (ustazProfile && m.senderRole === 'ustaz') ||
          (!ustazProfile &&
            studentSession &&
            m.senderRole === 'student' &&
            studentSession.accountId === m.studentUid)
      );
      const canEdit = Boolean(
        (ustazProfile &&
          m.senderRole === 'ustaz' &&
          (m.senderUid === currentUid ||
            m.senderName === ustazProfile.displayName)) ||
          (studentSession &&
            m.senderRole === 'student' &&
            (studentSession.accountId === m.studentUid ||
              m.senderUid === currentUid))
      );
      return {
        ...m,
        senderAccountId: m.senderRole === 'ustaz' ? 'ustaz' : m.studentUid,
        canEdit,
        canDelete: Boolean(ustazProfile || canEdit),
        isMine,
      };
    });
  }, [
    activeChannelTab,
    generalMessages,
    broadcasts,
    directMessages,
    ustazProfile,
    studentSession,
    currentUid,
  ]);

  const photoFeedMessages = useMemo(
    () => activeFeedMessages.filter((m) => Boolean(m.imageDataUrl)),
    [activeFeedMessages]
  );

  const voiceFeedMessages = useMemo(
    () => activeFeedMessages.filter((m) => Boolean(m.audioDataUrl)),
    [activeFeedMessages]
  );

  const bookmarkedFeedMessages = useMemo(
    () => activeFeedMessages.filter((m) => Boolean(bookmarksMap[m.id])),
    [activeFeedMessages, bookmarksMap]
  );

  // In-chat search match IDs
  const searchMatchIds = useMemo(() => {
    const q = inChatSearchQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    return activeFeedMessages
      .filter(
        (m) =>
          m.text.toLowerCase().includes(q) ||
          m.senderName.toLowerCase().includes(q)
      )
      .map((m) => m.id);
  }, [activeFeedMessages, inChatSearchQuery]);

  useEffect(() => {
    if (searchMatchIds.length === 0) {
      setActiveSearchMatchIdx(0);
      return;
    }
    const lastIdx = searchMatchIds.length - 1;
    setActiveSearchMatchIdx(lastIdx);
    jumpToMessage(searchMatchIds[lastIdx]);
  }, [searchMatchIds, jumpToMessage]);

  const stepSearchMatch = (dir: -1 | 1) => {
    if (searchMatchIds.length === 0) return;
    const next =
      (activeSearchMatchIdx + dir + searchMatchIds.length) %
      searchMatchIds.length;
    setActiveSearchMatchIdx(next);
    jumpToMessage(searchMatchIds[next]);
  };

  // Resolve quote click back to original message in current stream
  const handleQuoteClick = (quoteAuthor: string, quoteBody: string) => {
    const target = activeFeedMessages.find((m) => {
      if (!m.senderName.toLowerCase().includes(quoteAuthor.toLowerCase())) {
        return false;
      }
      const { body } = parseReplyQuotedText(m.text);
      const sample = (body || '').toLowerCase();
      return (
        sample.includes(quoteBody.slice(0, 24).toLowerCase()) ||
        (quoteBody === 'Голосовое сообщение' && Boolean(m.audioDataUrl)) ||
        (quoteBody === 'Фото' && Boolean(m.imageDataUrl))
      );
    });
    if (target) {
      jumpToMessage(target.id);
    }
  };

  const handleEvaporationComplete = useCallback((id: string) => {
    setEvaporationBursts((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleDeleteMessage = async (
    msgId: string,
    threadId?: string,
    sweepFromRight = true
  ) => {
    if (shouldAnimate && typeof document !== 'undefined') {
      const el = document.querySelector(`[data-msg-id="${msgId}"]`);
      if (el) {
        const bubbleEl =
          (el.querySelector('[data-msg-bubble="true"]') as HTMLElement | null) ||
          (el as HTMLElement);
        const rect = bubbleEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const isDark = document.documentElement.classList.contains('dark');
          const computed = window.getComputedStyle(bubbleEl);
          const bgRaw = computed.backgroundColor;
          const surfaceColor =
            bgRaw && bgRaw !== 'rgba(0, 0, 0, 0)' && bgRaw !== 'transparent'
              ? bgRaw
              : isDark
                ? sweepFromRight
                  ? '#173663'
                  : '#162238'
                : sweepFromRight
                  ? '#DCF3FE'
                  : '#FFFDF5';
          const inkColor =
            computed.color || (isDark ? '#E2E8F0' : '#0E2954');
          const parsedRadius = parseFloat(computed.borderTopLeftRadius || '20');
          const borderRadius = Number.isFinite(parsedRadius)
            ? parsedRadius
            : 20;
          const colors = isDark
            ? ['#38BDF8', '#93C5FD', '#FFE135', '#E2E8F0', '#1E3A8A']
            : ['#1D4ED8', '#60A5FA', '#FFE135', '#0E2954', '#E0F2FE'];
          const burstId = `evap-${msgId}-${Date.now()}`;
          setEvaporatingMsgIds((prev) => {
            const next = new Set(prev);
            next.add(msgId);
            return next;
          });
          setEvaporationBursts((prev) => [
            ...prev,
            {
              id: burstId,
              rect: {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              },
              colors,
              surfaceColor,
              inkColor,
              borderRadius,
              sweepFromRight,
            },
          ]);
          await new Promise((r) => window.setTimeout(r, 290));
        }
      }
    }

    try {
      if (activeChannelTab === 'general') {
        await deleteGeneralMessage(msgId);
      } else if (activeChannelTab === 'broadcast') {
        await deleteBroadcastMessage(msgId);
      } else if (threadId || activeDmThreadId) {
        await deleteDirectMessage(threadId || activeDmThreadId!, msgId);
      }
    } finally {
      setEvaporatingMsgIds((prev) => {
        if (!prev.has(msgId)) return prev;
        const next = new Set(prev);
        next.delete(msgId);
        return next;
      });
    }
  };

  useEffect(() => {
    setSelectionMode(false);
    setSelectedMsgIds(new Set());
    setCtxMenuMsg(null);
    setFloatingDateLabel('');
    setFloatingDateVisible(false);
    lastScrollTopRef.current = 0;
  }, [channelStorageKey]);

  useEffect(() => {
    return () => {
      if (floatingDateTimerRef.current !== null) {
        window.clearTimeout(floatingDateTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const getReadablePreview = useCallback(
    (rawText: string, hasAudio?: boolean, hasImage?: boolean): string => {
      const parsed = parseReplyQuotedText(rawText || '');
      const body = (parsed.body || '').trim();
      const stickerId = parseStickerIdFromText(body);
      if (stickerId) {
        const st = SCHOOL_STICKER_MAP.get(stickerId);
        return `🎨 ${st?.label || 'Стикер'}`;
      }
      if (body) return body.replace(/\n+/g, ' ').slice(0, 140);
      if (hasAudio && hasImage) return '🎤 Голосовое и фото';
      if (hasAudio) return '🎤 Голосовое сообщение';
      if (hasImage) return '📷 Фотография';
      return 'Сообщение';
    },
    []
  );

  const speakMessageText = useCallback((rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const parsed = parseReplyQuotedText(rawText || '');
    const clean = (parsed.body || '')
      .replace(/\[\[STICKER:[^\]]+\]\]/g, '')
      .replace(/\[[^\]]+\]/g, ' ')
      .trim();
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'ru-RU';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore unavailable TTS engines
    }
  }, []);

  const markUnreadFromMsg = useCallback(
    (msg: { id: string; createdAtMs: number; isMine: boolean }) => {
      const cutoff = Math.max(0, msg.createdAtMs - 1);
      const includeMine = Boolean(msg.isMine);
      const count = activeFeedMessages.filter(
        (item) => item.createdAtMs > cutoff && (includeMine || !item.isMine)
      ).length;
      suppressAutoSeenChannelRef.current = channelStorageKey;
      updateChannelLastSeen(channelStorageKey, cutoff);
      if (ustazProfile && activeChannelTab === 'direct' && activeDmAccountId) {
        setManualUnreadDm((prev) => ({
          ...prev,
          [activeDmAccountId]: true,
        }));
      }
      setFeedUnreadDivider({
        cutoffMs: cutoff,
        count: Math.max(1, count),
        includeMine,
      });
    },
    [
      activeFeedMessages,
      channelStorageKey,
      ustazProfile,
      activeChannelTab,
      activeDmAccountId,
    ]
  );

  const toggleSelectMsg = useCallback((id: string) => {
    setSelectedMsgIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      if (next.size === 0) {
        setSelectionMode(false);
      }
      return next;
    });
  }, []);

  const exitSelectionMode = useCallback(() => {
    setSelectionMode(false);
    setSelectedMsgIds(new Set());
  }, []);

  const buildPayloadFromFeedMsg = useCallback(
    (msg: (typeof activeFeedMessages)[number]): TelegramActionPayload => {
      const threadId = 'threadId' in msg ? msg.threadId : undefined;
      return {
        id: msg.id,
        senderName: msg.senderName,
        senderRole: msg.senderRole,
        senderAccountId: msg.senderAccountId,
        senderUid: msg.senderUid,
        createdAtMs: msg.createdAtMs,
        text: msg.text,
        previewText: getReadablePreview(
          msg.text,
          Boolean(msg.audioDataUrl),
          Boolean(msg.imageDataUrl)
        ),
        audioDataUrl: msg.audioDataUrl,
        imageDataUrl: msg.imageDataUrl,
        canEdit: msg.canEdit,
        canDelete: msg.canDelete,
        isMine: msg.isMine,
        threadId,
      };
    },
    [getReadablePreview]
  );

  const selectedPayloads = useMemo(() => {
    if (selectedMsgIds.size === 0) return [] as TelegramActionPayload[];
    return activeFeedMessages
      .filter((m) => selectedMsgIds.has(m.id))
      .map(buildPayloadFromFeedMsg);
  }, [activeFeedMessages, selectedMsgIds, buildPayloadFromFeedMsg]);

  const handleBulkCopy = useCallback(() => {
    if (selectedPayloads.length === 0) return;
    const joined = selectedPayloads
      .map((m) => `${m.senderName}: ${m.previewText}`)
      .join('\n');
    void copyTextSafely(joined).then((ok) => {
      showChatToast(
        ok ? `Скопировано сообщений: ${selectedPayloads.length}` : 'Не удалось скопировать'
      );
    });
    exitSelectionMode();
  }, [selectedPayloads, exitSelectionMode, showChatToast]);

  const handleBulkBookmark = useCallback(() => {
    for (const m of selectedPayloads) {
      if (!bookmarksMap[m.id]) toggleBookmark(m.id);
    }
    exitSelectionMode();
  }, [selectedPayloads, bookmarksMap, exitSelectionMode]);

  const handleBulkDelete = useCallback(async () => {
    const deletable = selectedPayloads.filter((m) => m.canDelete);
    exitSelectionMode();
    for (const m of deletable) {
      void handleDeleteMessage(m.id, m.threadId, m.isMine);
      await new Promise((r) => window.setTimeout(r, 90));
    }
  }, [selectedPayloads, exitSelectionMode]);

  const forwardTargets = useMemo<ForwardTarget[]>(() => {
    if (!isLoggedIn) return [];
    const list: ForwardTarget[] = [
      {
        key: 'general',
        label: 'Общий чат',
        subtitle: `Весь класс ${className}`,
        channel: 'general',
      },
    ];
    if (ustazProfile) {
      list.push({
        key: 'broadcast',
        label: 'Объявления',
        subtitle: 'Официальный канал класса',
        channel: 'broadcast',
      });
      for (const th of studentThreads) {
        list.push({
          key: `dm_stu_${th.studentUid}`,
          label: th.studentName,
          subtitle: 'Личный чат с учеником',
          channel: 'direct',
          studentUid: th.studentUid,
        });
      }
    } else if (studentSession) {
      for (const uName of mergedUstazList) {
        const meta = getStaffProfileMeta(uName);
        list.push({
          key: `dm_staff_${uName}`,
          label: meta.shortDisplayName,
          subtitle: meta.roleLabel || 'Наставник',
          channel: 'direct',
          staffName: uName,
        });
      }
    }
    return list;
  }, [
    isLoggedIn,
    className,
    ustazProfile,
    studentSession,
    studentThreads,
    mergedUstazList,
  ]);

  const handleForwardToTarget = useCallback(
    async (target: ForwardTarget) => {
      if (forwardQueue.length === 0 || isForwarding) return;
      setIsForwarding(true);
      try {
        for (const msg of forwardQueue) {
          const parsed = parseReplyQuotedText(msg.text || '');
          const cleanBody = (parsed.body || '').trim() || msg.previewText;
          const forwardText = `↪ Переслано от ${msg.senderName}\n${cleanBody}`.slice(
            0,
            MAX_CHAT_TEXT_LENGTH
          );
          if (target.channel === 'general') {
            if (ustazProfile) {
              await sendGeneralMessage({
                senderRole: 'ustaz',
                senderAccountId: 'ustaz',
                senderName: ustazProfile.displayName,
                text: forwardText,
              });
            } else if (studentSession) {
              await sendGeneralMessage({
                senderRole: 'student',
                senderAccountId: studentSession.accountId,
                senderName: studentSession.studentName,
                text: forwardText,
              });
            }
          } else if (target.channel === 'broadcast' && ustazProfile) {
            await sendBroadcastMessage(ustazProfile.displayName, forwardText);
          } else if (target.channel === 'direct') {
            if (ustazProfile && target.studentUid) {
              await sendDirectMessage({
                targetStudentUid: target.studentUid,
                targetStudentName: target.label,
                ustazName: ustazProfile.displayName,
                senderRole: 'ustaz',
                senderName: ustazProfile.displayName,
                text: forwardText,
              });
            } else if (studentSession && target.staffName) {
              await sendDirectMessage({
                targetStudentUid: studentSession.accountId,
                targetStudentName: studentSession.studentName,
                ustazName: target.staffName,
                senderRole: 'student',
                senderName: studentSession.studentName,
                text: forwardText,
              });
            }
          }
        }
        if (enableSound) playSoftChatTone('send');
        setForwardQueue([]);
        exitSelectionMode();
      } catch {
        setActionError('Не удалось переслать сообщение.');
      } finally {
        setIsForwarding(false);
      }
    },
    [
      forwardQueue,
      isForwarding,
      ustazProfile,
      studentSession,
      enableSound,
      exitSelectionMode,
    ]
  );

  const canComposeInCurrentTab =
    activeChannelTab === 'general'
      ? isLoggedIn
      : activeChannelTab === 'direct'
        ? Boolean(ustazProfile ? selectedThreadAccountId : studentSession)
        : Boolean(ustazProfile);

  const hasSendableContent = editingTarget
    ? Boolean(draftText.trim() || editingTarget.hasMedia)
    : Boolean(draftText.trim() || pendingVoice || pendingImage || quoteTarget);

  const lastGeneral = generalMessages[generalMessages.length - 1];
  const lastBroadcast = broadcasts[broadcasts.length - 1];
  const lastDirect = directMessages[directMessages.length - 1];
  const activePinned = pinnedByChannel[channelStorageKey];

  const shortDmStudentName = useMemo(() => {
    if (!selectedDmStudentName) return '';
    const parts = selectedDmStudentName.trim().split(/\s+/);
    return parts.slice(0, 2).join(' ');
  }, [selectedDmStudentName]);

  const activeDmStaffMeta = useMemo(
    () => getStaffProfileMeta(selectedUstazRecipient || DEFAULT_USTAZ_NAME),
    [selectedUstazRecipient]
  );

  const shortDmStaffName = activeDmStaffMeta.shortDisplayName;

  const activeChannelTitle =
    activeChannelTab === 'general'
      ? `Общий чат`
      : activeChannelTab === 'broadcast'
        ? `Объявления`
        : ustazProfile
          ? shortDmStudentName || 'Диалоги'
          : shortDmStaffName || 'Личка';

  const activeChannelSubtitle =
    activeChannelTab === 'general'
      ? `Класс ${className}`
      : activeChannelTab === 'broadcast'
        ? `Новости ${className}`
        : ustazProfile
          ? 'Личный чат'
          : activeDmStaffMeta.subject
            ? `${activeDmStaffMeta.roleLabel} · ${activeDmStaffMeta.subject}`
            : activeDmStaffMeta.roleLabel;

  const openStaffCard = useCallback(
    (rawStaffName: string, allowDm = true) => {
      const meta = getStaffProfileMeta(rawStaffName);
      const canDm = allowDm && Boolean(studentSession) && !ustazProfile;
      setActiveProfileCard({
        kind: meta.role,
        displayName: meta.shortDisplayName,
        initials: getInitials(meta.rawName),
        avatarBgClass: getAvatarBg(meta.rawName, true, meta.role),
        className,
        roleTitle: meta.roleLabel,
        subject: meta.subject || undefined,
        hasToken,
        description:
          meta.role === 'classLead'
            ? `Классная руководительница ${className}: помогает с расписанием, объявлениями и связью с семьёй.`
            : meta.role === 'moderator'
              ? `Модератор чата ${className}: следит за порядком, безопасностью и помогает с техническими вопросами.`
              : meta.role === 'ustaz_m'
                ? `Устаз ${className}: проводит уроки, отвечает на вопросы и проверяет домашние задания.`
                : `Устаза ${className}: проводит уроки, отвечает на вопросы и проверяет домашние задания.`,
        onOpenJournal: meta.subject
          ? () => onNavigateTab?.('gradebook')
          : undefined,
        onMessageClick: canDm
          ? () => {
              const target =
                mergedUstazList.find(
                  (u) => normalizeStaffBaseName(u) === meta.baseKey
                ) || rawStaffName;
              selectConversation('direct', undefined, target);
              setShowInfoDrawer(false);
            }
          : undefined,
        messageButtonLabel: 'Написать лично',
      });
    },
    [className, studentSession, ustazProfile, mergedUstazList, hasToken, onNavigateTab]
  );

  const openStudentCard = useCallback(
    (studentName: string, studentUid?: string) => {
      const canDm =
        Boolean(ustazProfile) &&
        Boolean(studentUid) &&
        activeStudentAccountSet.has(studentUid!);
      setActiveProfileCard({
        kind: 'student',
        displayName: studentName,
        fullName: studentName,
        initials: getInitials(studentName),
        avatarBgClass: getAvatarBg(studentUid || studentName, false),
        className,
        roleTitle: 'Ученик',
        hasToken,
        description: `Ученик ${className} в онлайн-школе Atfal School.`,
        onOpenJournal: () => onNavigateTab?.('gradebook'),
        onMessageClick:
          canDm && studentUid
            ? () => {
                selectConversation('direct', studentUid);
                setShowInfoDrawer(false);
              }
            : undefined,
        messageButtonLabel: 'Написать ученику',
      });
    },
    [className, ustazProfile, activeStudentAccountSet, hasToken, onNavigateTab]
  );

  const togglePollVote = useCallback((cardKey: string, optionIdx: number) => {
    setPollVotesByMsg((prev) => {
      const next = { ...prev };
      if (next[cardKey] === optionIdx) {
        delete next[cardKey];
      } else {
        next[cardKey] = optionIdx;
      }
      writeStorageJson(RICH_POLL_VOTES_KEY, next);
      return next;
    });
  }, []);

  const toggleChecklistItem = useCallback((cardKey: string, itemIdx: number) => {
    setChecklistDoneByMsg((prev) => {
      const cur = prev[cardKey] || [];
      const exists = cur.includes(itemIdx);
      const next = {
        ...prev,
        [cardKey]: exists ? cur.filter((i) => i !== itemIdx) : [...cur, itemIdx],
      };
      writeStorageJson(RICH_CHECKLIST_STATE_KEY, next);
      return next;
    });
  }, []);

  const toggleHwDone = useCallback((cardKey: string) => {
    setHwDoneByMsg((prev) => {
      const next = { ...prev, [cardKey]: !prev[cardKey] };
      writeStorageJson(RICH_HW_DONE_KEY, next);
      return next;
    });
  }, []);

  const toggleReminderDone = useCallback((cardKey: string) => {
    setReminderDoneByMsg((prev) => {
      const next = { ...prev, [cardKey]: !prev[cardKey] };
      writeStorageJson(RICH_REMINDER_DONE_KEY, next);
      return next;
    });
  }, []);

  const renderRichCardBlock = (
    card: ParsedRichCard,
    cardKey: string,
    isMine: boolean
  ) => {
    if (card.kind === 'poll') {
      const selectedIdx = pollVotesByMsg[cardKey];
      const hasVoted = typeof selectedIdx === 'number';
      return (
        <div
          className={`w-full min-w-[215px] sm:min-w-[250px] max-w-[340px] rounded-2xl p-3 border-2 ${
            isMine
              ? 'bg-white/90 dark:bg-slate-900/75 border-[#1D4ED8]/30 dark:border-sky-400/35'
              : 'bg-gradient-to-br from-amber-50 via-white to-sky-50/70 dark:from-slate-800/95 dark:to-slate-900/90 border-amber-300/80 dark:border-amber-500/40'
          }`}
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-5 h-5 rounded-lg bg-amber-400/90 text-[#0E2954] flex items-center justify-center shrink-0">
              <BarChart3 className="w-3 h-3" />
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Опрос
            </span>
          </div>
          <div className="text-[14px] font-extrabold text-[#0E2954] dark:text-white leading-snug mb-2.5">
            {renderHighlightedText(card.question, inChatSearchQuery)}
          </div>
          <div className="space-y-1.5">
            {card.options.map((opt, idx) => {
              const isSelected = selectedIdx === idx;
              const pct = hasVoted ? (isSelected ? 100 : 0) : 0;
              return (
                <motion.button
                  key={`${cardKey}-opt-${idx}`}
                  type="button"
                  whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePollVote(cardKey, idx);
                  }}
                  className={`relative w-full overflow-hidden text-left rounded-xl px-2.5 py-2 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#1D4ED8] dark:border-sky-400 bg-sky-50/80 dark:bg-sky-950/60'
                      : 'border-[#DCE8F5] dark:border-slate-700 bg-white/85 dark:bg-slate-800/70 hover:border-[#0E2954]/40'
                  }`}
                >
                  {hasVoted && (
                    <motion.span
                      aria-hidden="true"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className={`absolute inset-y-0 left-0 ${
                        isSelected
                          ? 'bg-[#1D4ED8]/18 dark:bg-sky-400/20'
                          : 'bg-slate-200/50 dark:bg-slate-700/30'
                      }`}
                    />
                  )}
                  <span className="relative flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#0E2954] dark:text-slate-100">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-slate-300 dark:border-slate-500'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <span className="break-words">{opt}</span>
                    </span>
                    {hasVoted && (
                      <span className="text-[10.5px] font-mono-tabular font-black text-[#1D4ED8] dark:text-sky-300 shrink-0">
                        {pct}%
                      </span>
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {hasVoted ? 'Ваш выбор сохранён' : 'Нажмите на вариант, чтобы выбрать'}
          </div>
        </div>
      );
    }

    if (card.kind === 'checklist') {
      const doneArr = checklistDoneByMsg[cardKey] || [];
      const doneCount = doneArr.filter((i) => i >= 0 && i < card.items.length).length;
      const pct = card.items.length
        ? Math.round((doneCount / card.items.length) * 100)
        : 0;
      return (
        <div
          className={`w-full min-w-[215px] sm:min-w-[250px] max-w-[340px] rounded-2xl p-3 border-2 ${
            isMine
              ? 'bg-white/90 dark:bg-slate-900/75 border-emerald-400/50'
              : 'bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 dark:from-slate-800/95 dark:to-emerald-950/35 border-emerald-300/80 dark:border-emerald-500/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <ListChecks className="w-3 h-3" />
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Чек-лист
              </span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-[10px] font-mono-tabular font-black text-emerald-800 dark:text-emerald-200">
              {doneCount}/{card.items.length}
            </span>
          </div>
          <div className="text-[13.5px] font-extrabold text-[#0E2954] dark:text-white leading-snug mb-2">
            {renderHighlightedText(card.title, inChatSearchQuery)}
          </div>
          <div className="h-1.5 w-full rounded-full bg-emerald-100 dark:bg-slate-700 overflow-hidden mb-2.5">
            <motion.div
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              className="h-full rounded-full bg-emerald-500"
            />
          </div>
          <div className="space-y-1.5">
            {card.items.map((item, idx) => {
              const checked = doneArr.includes(idx);
              return (
                <button
                  key={`${cardKey}-chk-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleChecklistItem(cardKey, idx);
                  }}
                  className="w-full flex items-start gap-2 text-left rounded-xl px-2 py-1.5 hover:bg-emerald-100/50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-emerald-400/80 dark:border-emerald-500/60 bg-white dark:bg-slate-900'
                    }`}
                  >
                    {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                  <span
                    className={`text-[13px] leading-snug break-words transition-opacity ${
                      checked
                        ? 'line-through opacity-55 font-medium'
                        : 'font-semibold text-[#0E2954] dark:text-slate-100'
                    }`}
                  >
                    {renderHighlightedText(item, inChatSearchQuery)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (card.kind === 'homework') {
      const done = Boolean(hwDoneByMsg[cardKey]);
      return (
        <div
          className={`w-full min-w-[220px] sm:min-w-[260px] max-w-[350px] rounded-2xl overflow-hidden border-2 ${
            done
              ? 'border-emerald-400/70 bg-emerald-50/70 dark:bg-emerald-950/30'
              : 'border-[#0E2954]/20 dark:border-sky-400/35 bg-white/95 dark:bg-slate-900/80'
          }`}
        >
          <div className="px-3 py-2 bg-gradient-to-r from-[#0E2954] to-[#1D4ED8] text-white flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5 text-[#FFE135]" />
              Домашнее задание
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold truncate max-w-[130px]">
              {card.subject}
            </span>
          </div>
          <div className="p-3 space-y-2">
            <div className="text-[13.5px] font-semibold text-[#0E2954] dark:text-slate-100 whitespace-pre-wrap break-words leading-snug">
              {renderHighlightedText(card.task, inChatSearchQuery)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-[10.5px] font-extrabold text-amber-800 dark:text-amber-200">
                <Clock className="w-3 h-3" />
                {card.deadline}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleHwDone(cardKey);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black border cursor-pointer transition-colors ${
                  done
                    ? 'bg-emerald-500 border-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-800 border-[#0E2954]/20 dark:border-slate-600 text-[#0E2954] dark:text-slate-100 hover:bg-emerald-50'
                }`}
              >
                <Check className="w-3 h-3" />
                {done ? 'Сделано' : 'Отметить'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (card.kind === 'reminder') {
      const done = Boolean(reminderDoneByMsg[cardKey]);
      return (
        <div
          className={`w-full min-w-[205px] max-w-[330px] rounded-2xl p-3 border-2 ${
            done
              ? 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700 opacity-80'
              : 'bg-gradient-to-br from-violet-50 via-white to-amber-50/70 dark:from-violet-950/50 dark:to-slate-900/80 border-violet-300 dark:border-violet-500/45'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-300">
              <Bell className="w-3.5 h-3.5" />
              Напоминание
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/70 text-[10px] font-extrabold text-violet-800 dark:text-violet-200">
              <Clock className="w-2.5 h-2.5" />
              {card.timeLabel}
            </span>
          </div>
          <div
            className={`text-[13.5px] font-semibold leading-snug break-words mb-2 ${
              done ? 'line-through text-slate-500' : 'text-[#0E2954] dark:text-slate-100'
            }`}
          >
            {renderHighlightedText(card.note, inChatSearchQuery)}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleReminderDone(cardKey);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black border cursor-pointer transition-colors ${
              done
                ? 'bg-emerald-500 border-emerald-600 text-white'
                : 'bg-white dark:bg-slate-800 border-violet-300 dark:border-violet-600 text-violet-700 dark:text-violet-200'
            }`}
          >
            <Check className="w-3 h-3" />
            {done ? 'Выполнено' : 'Готово'}
          </button>
        </div>
      );
    }

    if (card.kind === 'link') {
      return (
        <a
          href={card.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="block w-full min-w-[205px] max-w-[330px] rounded-2xl border-l-4 border-l-[#1D4ED8] border border-[#1D4ED8]/25 bg-white/95 dark:bg-slate-900/80 p-3 hover:bg-sky-50/70 dark:hover:bg-slate-800/90 transition-colors group/link"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#1D4ED8] dark:text-sky-300 truncate">
              <Globe className="w-3 h-3 shrink-0" />
              {card.hostname}
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300 shrink-0 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
          </div>
          <div className="text-[13.5px] font-extrabold text-[#0E2954] dark:text-white leading-snug break-words">
            {renderHighlightedText(card.title, inChatSearchQuery)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {card.url}
          </div>
        </a>
      );
    }

    if (card.kind === 'subject') {
      return (
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-900/60 border border-orange-300/80 dark:border-orange-600/50 text-[10.5px] font-black text-orange-800 dark:text-orange-200">
            <BookOpen className="w-3 h-3" />
            {card.subject}
          </span>
          <p className="text-[14px] whitespace-pre-wrap break-words leading-[1.45]">
            {renderHighlightedText(card.body, inChatSearchQuery)}
          </p>
        </div>
      );
    }

    if (card.kind === 'sticker') {
      return (
        <motion.div
          initial={shouldAnimate ? { scale: 0.6, rotate: -6, opacity: 0 } : false}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          whileHover={shouldAnimate ? { scale: 1.08, rotate: 3 } : undefined}
          whileTap={shouldAnimate ? { scale: 0.92, rotate: -3 } : undefined}
          transition={SPRING_UI}
          className="inline-block select-none py-0.5"
        >
          <SchoolStickerSvg stickerId={card.stickerId} size="chat" />
        </motion.div>
      );
    }

    if (card.kind === 'spoiler') {
      return (
        <SpoilerTicketCard
          caption={card.caption}
          secret={card.secret}
          query={inChatSearchQuery}
        />
      );
    }

    const calloutStyles = {
      important: {
        wrap: 'border-l-rose-500 bg-rose-50/90 dark:bg-rose-950/45 border-rose-200 dark:border-rose-800/50',
        badge: 'text-rose-700 dark:text-rose-300',
        icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
        bodyCls: 'font-bold text-[#0E2954] dark:text-slate-100',
      },
      question: {
        wrap: 'border-l-sky-500 bg-sky-50/90 dark:bg-sky-950/45 border-sky-200 dark:border-sky-800/50',
        badge: 'text-sky-700 dark:text-sky-300',
        icon: <HelpCircle className="w-3.5 h-3.5 shrink-0" />,
        bodyCls: 'font-semibold text-[#0E2954] dark:text-slate-100',
      },
      idea: {
        wrap: 'border-l-amber-500 bg-amber-50/95 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/50',
        badge: 'text-amber-700 dark:text-amber-300',
        icon: <Lightbulb className="w-3.5 h-3.5 shrink-0" />,
        bodyCls: 'font-semibold text-[#0E2954] dark:text-slate-100',
      },
      pin: {
        wrap: 'border-l-violet-500 bg-violet-50/90 dark:bg-violet-950/45 border-violet-200 dark:border-violet-800/50',
        badge: 'text-violet-700 dark:text-violet-300',
        icon: <Pin className="w-3.5 h-3.5 shrink-0" />,
        bodyCls: 'font-semibold text-[#0E2954] dark:text-slate-100',
      },
      quote: {
        wrap: 'border-l-[#0E2954] dark:border-l-sky-300 bg-slate-100/90 dark:bg-slate-800/75 border-slate-200 dark:border-slate-700',
        badge: 'text-[#0E2954] dark:text-sky-300',
        icon: <Quote className="w-3.5 h-3.5 shrink-0" />,
        bodyCls: 'italic font-medium text-[#0E2954] dark:text-slate-100',
      },
    }[card.tone];

    return (
      <div className="space-y-2">
        <div
          className={`w-full min-w-[180px] rounded-xl border border-l-4 px-3 py-2 ${calloutStyles.wrap}`}
        >
          <div
            className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider mb-1 ${calloutStyles.badge}`}
          >
            {calloutStyles.icon}
            {card.label}
          </div>
          <p
            className={`text-[13.5px] whitespace-pre-wrap break-words leading-[1.45] ${calloutStyles.bodyCls}`}
          >
            {renderHighlightedText(card.body, inChatSearchQuery)}
          </p>
        </div>
        {card.trailingText && (
          <p className="text-[14px] whitespace-pre-wrap break-words leading-[1.45]">
            {renderHighlightedText(card.trailingText, inChatSearchQuery)}
          </p>
        )}
      </div>
    );
  };

  const renderBubbleContent = (opts: {
    rawText: string;
    imageDataUrl?: string;
    audioDataUrl?: string;
    audioDurationSec?: number;
    isMine?: boolean;
    isStaff?: boolean;
    timestampMs?: number;
    editedAtMs?: number;
    reactionEmoji?: string;
    msgId?: string;
    actionsTrigger?: React.ReactNode;
  }) => {
    const {
      rawText,
      imageDataUrl,
      audioDataUrl,
      audioDurationSec,
      isMine = false,
      isStaff = false,
      timestampMs = Date.now(),
      editedAtMs,
      reactionEmoji,
      msgId,
      actionsTrigger,
    } = opts;
    const parsed = parseReplyQuotedText(rawText);
    const richCard = parsed.body ? parseRichCard(parsed.body) : null;
    const richCardKey = msgId || `${timestampMs}-${rawText.slice(0, 24)}`;

    return (
      <>
        {parsed.quoteAuthor && parsed.quoteBody && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleQuoteClick(parsed.quoteAuthor!, parsed.quoteBody!);
            }}
            className={`w-full text-left rounded-xl px-2.5 py-1.5 text-[11.5px] leading-snug mb-1.5 border cursor-pointer transition-colors ${
              isMine
                ? 'bg-[#FFFDF5]/85 dark:bg-slate-800/80 border-[#1D4ED8]/25 text-[#0E2954] dark:text-slate-100 hover:bg-[#FFFDF5]'
                : 'bg-[#E5F6FE]/70 dark:bg-slate-800/70 border-[#0E2954]/15 text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F6FE]'
            }`}
          >
            <div className="font-extrabold text-[10.5px] text-[#1D4ED8] dark:text-sky-300 truncate">
              {parsed.quoteAuthor}
            </div>
            <div className="truncate opacity-80">{parsed.quoteBody}</div>
          </button>
        )}

        {imageDataUrl && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxImageUrl(imageDataUrl);
            }}
            aria-label="Открыть фото на весь экран"
            className="block mb-1.5 rounded-xl overflow-hidden border-2 border-[#0E2954]/20 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 cursor-zoom-in group/img focus:outline-none"
          >
            <img
              src={imageDataUrl}
              alt="Фото в чате"
              loading="lazy"
              className="max-h-72 w-full sm:max-w-[320px] object-cover transition-transform duration-200 group-hover/img:scale-[1.02]"
            />
          </button>
        )}

        {audioDataUrl && (
          <VoiceBubblePlayer
            audioDataUrl={audioDataUrl}
            durationSec={audioDurationSec}
            isMine={isMine}
            isUstaz={isStaff}
            frameColorHex={accentHex}
          />
        )}

        {richCard ? (
          <div className="space-y-1">
            {renderRichCardBlock(richCard, richCardKey, isMine)}
            <div className="flex items-center justify-end">
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold select-none shrink-0 ${
                  isMine
                    ? 'text-[#1D4ED8] dark:text-sky-300/90'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {msgId && bookmarksMap[msgId] && (
                  <Bookmark className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                )}
                {editedAtMs && (
                  <span className="font-sans italic font-semibold opacity-75">
                    изм.
                  </span>
                )}
                {cs.showTimestamps && formatMessageClock(timestampMs)}
                {isMine && cs.showTimestamps && (
                  <Check className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                )}
                {actionsTrigger}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5">
            {parsed.body && (
              <p className={`${chatFontSizeCls} whitespace-pre-wrap break-words leading-[1.45] flex-1 min-w-[60px]`}>
                {renderHighlightedText(parsed.body, inChatSearchQuery)}
              </p>
            )}
            <span
              className={`ml-auto inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold select-none shrink-0 translate-y-[1px] ${
                isMine
                  ? 'text-[#1D4ED8] dark:text-sky-300/90'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              {msgId && bookmarksMap[msgId] && (
                <Bookmark className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
              )}
              {editedAtMs && (
                <span className="font-sans italic font-semibold opacity-75">
                  изм.
                </span>
              )}
              {cs.showTimestamps && formatMessageClock(timestampMs)}
              {isMine && cs.showTimestamps && (
                <Check className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
              )}
              {actionsTrigger}
            </span>
          </div>
        )}

        <AnimatePresence>
          {reactionEmoji && (
            <motion.button
              type="button"
              key={`react-${reactionEmoji}`}
              onClick={(e) => {
                e.stopPropagation();
                if (msgId) toggleReaction(msgId, reactionEmoji);
              }}
              initial={shouldAnimate ? { scale: 0.85, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              exit={shouldAnimate ? { scale: 0.8, opacity: 0 } : undefined}
              transition={{ duration: 0.14 }}
              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFE135]/75 dark:bg-slate-700 border border-[#0E2954]/25 text-xs leading-none cursor-pointer shadow-2xs transition-transform active:scale-90"
            >
              <span>{reactionEmoji}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </>
    );
  };

  const renderMessageDropdownMenu = (
    msg: {
      id: string;
      senderName: string;
      senderRole: 'student' | 'ustaz';
      senderAccountId: string;
      senderUid: string;
      createdAtMs: number;
      text: string;
      audioDataUrl?: string;
      imageDataUrl?: string;
      canEdit: boolean;
      canDelete: boolean;
      isMine: boolean;
      threadId?: string;
    },
    openUpward = false
  ) => {
    const reactionEmoji = localReactions[msg.id];
    const isBookmarked = Boolean(bookmarksMap[msg.id]);
    const isPinned = activePinned?.id === msg.id;
    const hasMedia = Boolean(msg.audioDataUrl || msg.imageDataUrl);

    return (
      <motion.div
        initial={shouldAnimate ? { opacity: 0, scale: 0.92, y: openUpward ? 6 : -6 } : false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={
          shouldAnimate
            ? { opacity: 0, scale: 0.92, y: openUpward ? 6 : -6 }
            : undefined
        }
        transition={{ duration: 0.14 }}
        onClick={(e) => e.stopPropagation()}
        className={`absolute z-50 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border-[2.5px] border-[#0E2954] dark:border-slate-500 bg-[#FFFDF5] dark:bg-slate-900 shadow-2xl p-1.5 space-y-1 ${
          openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
        } ${msg.isMine ? 'right-0' : 'left-0'}`}
      >
        {/* Quick Emoji Reactions */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#E5F6FE]/70 dark:bg-slate-800/80">
          {REACTION_OPTIONS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => toggleReaction(msg.id, em)}
              className={`h-9 rounded-lg text-lg leading-none flex items-center justify-center cursor-pointer transition-transform active:scale-90 sm:hover:scale-110 ${
                reactionEmoji === em
                  ? 'bg-[#FFE135] border border-[#0E2954]/50 shadow-2xs'
                  : 'hover:bg-white dark:hover:bg-slate-700'
              }`}
            >
              {em}
            </button>
          ))}
        </div>

        {/* Reply */}
        {isLoggedIn && activeChannelTab !== 'broadcast' && (
          <button
            type="button"
            onClick={() =>
              handleStartReply(
                msg.id,
                msg.senderName,
                msg.text,
                Boolean(msg.audioDataUrl),
                Boolean(msg.imageDataUrl)
              )
            }
            className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Reply className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <span>Ответить</span>
          </button>
        )}

        {/* Edit */}
        {msg.canEdit && (
          <button
            type="button"
            onClick={() =>
              handleStartEdit(
                msg.id,
                msg.senderName,
                msg.text,
                hasMedia,
                msg.threadId
              )
            }
            className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Pencil className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <span>Изменить</span>
          </button>
        )}

        {/* Forward */}
        {isLoggedIn && (
          <button
            type="button"
            onClick={() => {
              setActiveTouchMsgId(null);
              setForwardQueue([
                {
                  ...msg,
                  previewText: getReadablePreview(
                    msg.text,
                    Boolean(msg.audioDataUrl),
                    Boolean(msg.imageDataUrl)
                  ),
                },
              ]);
            }}
            className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Forward className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Переслать</span>
          </button>
        )}

        {/* Select Multiple */}
        <button
          type="button"
          onClick={() => {
            setActiveTouchMsgId(null);
            setSelectionMode(true);
            setSelectedMsgIds(new Set([msg.id]));
          }}
          className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
        >
          <CheckSquare className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
          <span>Выбрать</span>
        </button>

        {/* Speak (TTS) */}
        {msg.text && (
          <button
            type="button"
            onClick={() => {
              setActiveTouchMsgId(null);
              speakMessageText(msg.text);
            }}
            className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
            <span>Озвучить</span>
          </button>
        )}

        {/* Bookmark */}
        <button
          type="button"
          onClick={() => toggleBookmark(msg.id)}
          className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Bookmark
            className={`w-3.5 h-3.5 shrink-0 ${
              isBookmarked
                ? 'fill-[#F59E0B] text-[#F59E0B]'
                : 'text-[#64748B] dark:text-slate-400'
            }`}
          />
          <span>{isBookmarked ? 'Убрать из закладок' : 'В закладки'}</span>
        </button>

        {/* Pin */}
        <button
          type="button"
          onClick={() =>
            toggleLocalPin(
              msg.id,
              msg.senderName,
              msg.text,
              Boolean(msg.audioDataUrl),
              Boolean(msg.imageDataUrl)
            )
          }
          className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
        >
          {isPinned ? (
            <PinOff className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          ) : (
            <Pin className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
          )}
          <span>{isPinned ? 'Открепить' : 'Закрепить в шапке'}</span>
        </button>

        {/* Copy */}
        {msg.text && (
          <button
            type="button"
            onClick={() => {
              handleCopyText(msg.id, msg.text);
              setActiveTouchMsgId(null);
            }}
            className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
          >
            {copiedMsgId === msg.id ? (
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
            )}
            <span>Копировать текст</span>
          </button>
        )}

        {/* Mark Unread From This Message */}
        <button
          type="button"
          onClick={() => {
            markUnreadFromMsg(msg);
            setActiveTouchMsgId(null);
          }}
          className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Bell className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
          <span>Отметить непрочитанным</span>
        </button>

        {/* Delete */}
        {msg.canDelete && (
          <div className="pt-1 border-t border-[#DCE8F5] dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTouchMsgId(null);
                handleDeleteMessage(msg.id, msg.threadId, msg.isMine);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Удалить</span>
            </button>
          </div>
        )}
      </motion.div>
    );
  };

  const renderComposerArea = (placeholderText: string) => {
    if (!isLoggedIn) {
      return (
        <div className="relative z-40 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#0E2954] dark:text-slate-300 min-w-0">
            <Lock className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <span className="truncate font-bold">
              Войдите в свой аккаунт, чтобы писать и отправлять голосовые
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.04 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
              onClick={() => openLoginModal('student')}
              style={{ backgroundColor: accentHex }}
              className="px-4 py-2 rounded-full border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold cursor-pointer shadow-2xs hover:brightness-95 transition-all"
            >
              Войти ученику
            </motion.button>
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.04 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
              onClick={() => openLoginModal('ustaz')}
              className="px-3.5 py-2 rounded-full border-2 border-[#0E2954]/30 dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 text-xs font-bold cursor-pointer hover:bg-[#E5F6FE] dark:hover:bg-slate-700 transition-colors"
            >
              Устаз
            </motion.button>
          </div>
          </div>
        </div>
      );
    }

    if (activeChannelTab === 'broadcast' && !ustazProfile) {
      return (
        <div className="relative z-40 px-4 sm:px-6 py-3.5 pb-[calc(0.85rem+env(safe-area-inset-bottom))] border-t border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] dark:text-slate-300">
            <span className="flex items-center gap-2 font-semibold">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-sky-400" />
              Канал объявлений — только для чтения учениками
            </span>
            <button
              type="button"
              onClick={() => selectConversation('general')}
              className="font-extrabold text-[#1D4ED8] dark:text-amber-300 hover:underline cursor-pointer"
            >
              Перейти в общий чат →
            </button>
          </div>
        </div>
      );
    }

    if (activeChannelTab === 'direct' && ustazProfile && !selectedThreadAccountId) {
      return (
        <div className="relative z-40 px-4 sm:px-6 py-3.5 pb-[calc(0.85rem+env(safe-area-inset-bottom))] border-t border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 text-xs font-semibold text-[#475569] dark:text-slate-400 text-center">
          Выберите ученика из списка чатов, чтобы написать личное сообщение
        </div>
      );
    }

    const recordProgressPct = Math.min(
      100,
      Math.round((recordingSeconds / MAX_VOICE_SECONDS) * 100)
    );

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-40 border-t border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-3 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      >
        <div className="max-w-4xl mx-auto w-full space-y-2.5 relative">
        {/* Emoji & Quick School Phrases Popover */}
        <AnimatePresence>
          {showEmojiPicker && (
            <motion.div
              initial={
                shouldAnimate
                  ? { opacity: 0, y: 12, scale: 0.95 }
                  : false
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                shouldAnimate
                  ? { opacity: 0, y: 8, scale: 0.95 }
                  : undefined
              }
              transition={SPRING_UI}
              className="absolute bottom-full left-3 sm:left-5 mb-2.5 z-50 w-[calc(100%-1.5rem)] max-w-sm max-h-[min(58dvh,380px)] flex flex-col rounded-3xl border-[2.5px] border-[#0E2954] dark:border-slate-600 bg-[#FFFDF5] dark:bg-slate-900 shadow-2xl overflow-hidden"
            >
              <div className="p-2 border-b-2 border-[#0E2954]/20 dark:border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-b from-[#BCE8FC] via-[#E5F6FE] to-[#BCE8FC] dark:from-slate-800 dark:to-slate-900 shrink-0">
                <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-[#0E2954]/15 min-w-0">
                  <button
                    type="button"
                    onClick={() => setEmojiPickerTab('emoji')}
                    style={
                      emojiPickerTab === 'emoji'
                        ? { backgroundColor: accentHex }
                        : undefined
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                      emojiPickerTab === 'emoji'
                        ? 'text-[#0E2954] border border-[#0E2954]/70'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Смайлы
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmojiPickerTab('stickers')}
                    style={
                      emojiPickerTab === 'stickers'
                        ? { backgroundColor: accentHex }
                        : undefined
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                      emojiPickerTab === 'stickers'
                        ? 'text-[#0E2954] border border-[#0E2954]/70'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Стикеры
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmojiPickerTab('phrases')}
                    style={
                      emojiPickerTab === 'phrases'
                        ? { backgroundColor: accentHex }
                        : undefined
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                      emojiPickerTab === 'phrases'
                        ? 'text-[#0E2954] border border-[#0E2954]/70'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Фразы
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Закрыть панель смайлов"
                  onClick={() => setShowEmojiPicker(false)}
                  className="p-1.5 rounded-full text-[#0E2954] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {emojiPickerTab === 'emoji' ? (
                  <motion.div
                    key="emoji-grid"
                    initial={shouldAnimate ? { opacity: 0, x: -12 } : false}
                    animate={{ opacity: 1, x: 0 }}
                    exit={shouldAnimate ? { opacity: 0, x: 12 } : undefined}
                    transition={{ duration: 0.16 }}
                    className="p-3 grid grid-cols-8 gap-1.5 overflow-y-auto"
                  >
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => insertIntoDraft(em)}
                        className="h-9 rounded-xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 text-lg leading-none flex items-center justify-center cursor-pointer transition-transform active:scale-90 sm:hover:scale-110"
                      >
                        {em}
                      </button>
                    ))}
                  </motion.div>
                ) : emojiPickerTab === 'stickers' ? (
                  <motion.div
                    key="stickers-grid"
                    initial={shouldAnimate ? { opacity: 0, scale: 0.94 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldAnimate ? { opacity: 0, scale: 0.94 } : undefined}
                    transition={{ duration: 0.16 }}
                    className="flex flex-col min-h-0 flex-1 overflow-hidden"
                  >
                    <div className="px-2 pt-2 pb-1.5 flex items-center gap-1 overflow-x-auto border-b border-[#DCE8F5] dark:border-slate-800 shrink-0">
                      {(
                        [
                          { id: 'all', label: 'Все' },
                          { id: 'bubble', label: 'ATFAL' },
                          { id: 'greeting', label: 'Салям' },
                          { id: 'study', label: 'Уроки' },
                          { id: 'praise', label: 'Похвала' },
                          { id: 'subject', label: 'Предметы' },
                          { id: 'flowers', label: 'Цветы' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setStickerCategoryFilter(cat.id)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                            stickerCategoryFilter === cat.id
                              ? 'bg-[#1D4ED8] text-white shadow-2xs'
                              : 'bg-[#E5F6FE]/70 dark:bg-slate-800 text-[#0E2954] dark:text-slate-300 hover:bg-[#D0ECFC] dark:hover:bg-slate-700'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                    <div className="p-2.5 grid grid-cols-3 gap-2 overflow-y-auto overscroll-y-contain flex-1">
                      {SCHOOL_STICKERS.filter(
                        (s) =>
                          stickerCategoryFilter === 'all' ||
                          s.category === stickerCategoryFilter
                      ).map((stk) => (
                        <button
                          key={stk.id}
                          type="button"
                          onClick={() => {
                            setShowEmojiPicker(false);
                            void sendPayload(encodeStickerMessage(stk.id));
                          }}
                          title={stk.label.replace(/\n/g, ' ')}
                          aria-label={`Отправить стикер: ${stk.label.replace(/\n/g, ' ')}`}
                          className="aspect-square p-1.5 rounded-2xl bg-white/75 dark:bg-slate-800/75 hover:bg-[#E5F6FE] dark:hover:bg-slate-700/80 border border-transparent hover:border-[#1D4ED8]/25 transition-transform active:scale-90 sm:hover:scale-105 cursor-pointer flex items-center justify-center"
                        >
                          <SchoolStickerSvg stickerId={stk.id} size="picker" />
                        </button>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="phrases-list"
                    initial={shouldAnimate ? { opacity: 0, x: 12 } : false}
                    animate={{ opacity: 1, x: 0 }}
                    exit={shouldAnimate ? { opacity: 0, x: -12 } : undefined}
                    transition={{ duration: 0.16 }}
                    className="p-2 overflow-y-auto space-y-1"
                  >
                    {QUICK_PHRASES_5M.map((phrase, pIdx) => (
                      <motion.button
                        key={phrase}
                        type="button"
                        initial={shouldAnimate ? { opacity: 0, x: 10 } : false}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: pIdx * 0.025, duration: 0.18 }}
                        whileHover={shouldAnimate ? { x: 4 } : undefined}
                        whileTap={shouldAnimate ? { scale: 0.98 } : undefined}
                        onClick={() => {
                          insertIntoDraft(phrase, true);
                          setShowEmojiPicker(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        {phrase}
                      </motion.button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Telegram-Style Paperclip Attachment & Functions Menu */}
        <AnimatePresence>
          {showAttachMenu && (
            <motion.div
              initial={
                shouldAnimate
                  ? { opacity: 0, y: 14, scale: 0.94 }
                  : false
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                shouldAnimate
                  ? { opacity: 0, y: 10, scale: 0.94 }
                  : undefined
              }
              transition={SPRING_UI}
              className="absolute bottom-full left-3 sm:left-5 mb-2.5 z-50 w-[calc(100%-1.5rem)] max-w-md max-h-[min(66dvh,450px)] flex flex-col rounded-3xl border-[2.5px] border-[#0E2954] dark:border-slate-600 bg-[#FFFDF5] dark:bg-slate-900 shadow-2xl overflow-hidden"
            >
              <div className="px-3 py-2.5 border-b-2 border-[#0E2954]/20 dark:border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-b from-[#BCE8FC] via-[#E5F6FE] to-[#BCE8FC] dark:from-slate-800 dark:to-slate-900 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {attachPanelView !== 'grid' ? (
                    <button
                      type="button"
                      onClick={() => setAttachPanelView('grid')}
                      aria-label="Назад к меню вложений"
                      className="w-7 h-7 rounded-full bg-white/90 dark:bg-slate-800 border border-[#0E2954]/20 text-[#0E2954] dark:text-slate-100 flex items-center justify-center cursor-pointer hover:bg-[#FFE135]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  ) : (
                    <span
                      style={{ backgroundColor: accentHex }}
                      className="w-7 h-7 rounded-full border border-[#0E2954] text-[#0E2954] flex items-center justify-center shrink-0"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className="font-display font-black text-xs sm:text-sm text-[#0E2954] dark:text-white truncate">
                    {attachPanelView === 'grid' && 'Вложения и функции'}
                    {attachPanelView === 'poll' && 'Создать опрос'}
                    {attachPanelView === 'checklist' && 'Список задач / Чек-лист'}
                    {attachPanelView === 'spoiler' && 'Скрытый текст (спойлер)'}
                    {attachPanelView === 'link' && 'Карточка ссылки'}
                    {attachPanelView === 'reminder' && 'Карточка напоминания'}
                    {attachPanelView === 'schedule' && 'Таймер отправки'}
                    {attachPanelView === 'subject' && `Предметы класса ${className}`}
                    {attachPanelView === 'quote' && 'Выделенный блок / Цитата'}
                    {attachPanelView === 'hw' && 'Карточка ДЗ'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Закрыть меню скрепки"
                  onClick={() => {
                    setShowAttachMenu(false);
                    setAttachPanelView('grid');
                  }}
                  className="p-1.5 rounded-full text-[#0E2954] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {attachPanelView === 'grid' && (
                <div className="p-3 overflow-y-auto">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {[
                      {
                        id: 'photo',
                        label: 'Фото',
                        sub: 'Из галереи',
                        icon: <ImagePlus className="w-5 h-5" />,
                        tileCls: 'bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700',
                        disabled: Boolean(editingTarget) || isProcessingImage,
                        onClick: () => {
                          setShowAttachMenu(false);
                          imageInputRef.current?.click();
                        },
                      },
                      {
                        id: 'camera',
                        label: 'Камера',
                        sub: 'Сделать снимок',
                        icon: <Camera className="w-5 h-5" />,
                        tileCls: 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700',
                        disabled: Boolean(editingTarget) || isProcessingImage,
                        onClick: () => {
                          setShowAttachMenu(false);
                          cameraInputRef.current?.click();
                        },
                      },
                      {
                        id: 'voice',
                        label: 'Голосовое',
                        sub: 'Запись звука',
                        icon: <Mic className="w-5 h-5" />,
                        tileCls: 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700',
                        disabled: Boolean(editingTarget) || isSending,
                        onClick: () => {
                          setShowAttachMenu(false);
                          void startVoiceRecording();
                        },
                      },
                      {
                        id: 'poll',
                        label: 'Опрос',
                        sub: 'Голосование',
                        icon: <BarChart3 className="w-5 h-5" />,
                        tileCls: 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('poll'),
                      },
                      {
                        id: 'checklist',
                        label: 'Чек-лист',
                        sub: 'Список дел',
                        icon: <ListChecks className="w-5 h-5" />,
                        tileCls: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('checklist'),
                      },
                      {
                        id: 'spoiler',
                        label: 'Спойлер',
                        sub: 'Скрытый текст',
                        icon: <EyeOff className="w-5 h-5" />,
                        tileCls: 'bg-slate-200 dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 border-slate-300 dark:border-slate-600',
                        disabled: false,
                        onClick: () => setAttachPanelView('spoiler'),
                      },
                      {
                        id: 'link',
                        label: 'Ссылка',
                        sub: 'Сайт / урок',
                        icon: <Link2 className="w-5 h-5" />,
                        tileCls: 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('link'),
                      },
                      {
                        id: 'reminder',
                        label: 'Напомнить',
                        sub: 'Время и дата',
                        icon: <Clock className="w-5 h-5" />,
                        tileCls: 'bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('reminder'),
                      },
                      {
                        id: 'schedule',
                        label: 'Таймер',
                        sub: 'Отложить',
                        icon: <Timer className="w-5 h-5" />,
                        tileCls: 'bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700',
                        disabled: Boolean(editingTarget),
                        onClick: () => setAttachPanelView('schedule'),
                      },
                      {
                        id: 'subject',
                        label: 'Предмет',
                        sub: `Уроки ${className}`,
                        icon: <BookOpen className="w-5 h-5" />,
                        tileCls: 'bg-orange-100 dark:bg-orange-900/60 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('subject'),
                      },
                      {
                        id: 'quote',
                        label: 'Выделить',
                        sub: 'Цитата / Важно',
                        icon: <Quote className="w-5 h-5" />,
                        tileCls: 'bg-cyan-100 dark:bg-cyan-900/60 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('quote'),
                      },
                      {
                        id: 'hw',
                        label: 'ДЗ',
                        sub: 'Карточка урока',
                        icon: <FileText className="w-5 h-5" />,
                        tileCls: 'bg-lime-100 dark:bg-lime-900/60 text-lime-700 dark:text-lime-300 border-lime-300 dark:border-lime-700',
                        disabled: false,
                        onClick: () => setAttachPanelView('hw'),
                      },
                    ].map((tool, toolIdx) => (
                      <motion.button
                        key={tool.id}
                        type="button"
                        disabled={tool.disabled}
                        initial={
                          shouldAnimate
                            ? { opacity: 0, y: 14, scale: 0.8 }
                            : false
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          ...SPRING_UI,
                          delay: Math.min(0.28, toolIdx * 0.025),
                        }}
                        whileHover={
                          shouldAnimate && !tool.disabled
                            ? { y: -4, scale: 1.06, rotate: toolIdx % 2 === 0 ? -1.5 : 1.5 }
                            : undefined
                        }
                        whileTap={
                          shouldAnimate && !tool.disabled
                            ? { scale: 0.9 }
                            : undefined
                        }
                        onClick={tool.onClick}
                        className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl border border-[#DCE8F5] dark:border-slate-700/80 bg-white dark:bg-slate-800/80 hover:border-[#0E2954] dark:hover:border-sky-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <motion.span
                          whileHover={
                            shouldAnimate && !tool.disabled
                              ? { rotate: [0, -12, 10, 0] }
                              : undefined
                          }
                          transition={{ duration: 0.35 }}
                          className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${tool.tileCls}`}
                        >
                          {tool.icon}
                        </motion.span>
                        <span className="text-[11.5px] font-extrabold text-[#0E2954] dark:text-slate-100 leading-tight">
                          {tool.label}
                        </span>
                        <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 leading-none truncate max-w-full">
                          {tool.sub}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {attachPanelView === 'poll' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <div>
                    <label className="block font-extrabold text-[#0E2954] dark:text-slate-200 mb-1">
                      Вопрос опроса
                    </label>
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="Например: Во сколько встречаемся на урок?"
                      className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#0E2954] dark:text-slate-200">
                        Варианты ответа
                      </span>
                      {pollOptions.length < 5 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions((p) => [...p, ''])}
                          className="font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer"
                        >
                          + Вариант
                        </button>
                      )}
                    </div>
                    {pollOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <span className="w-5 text-center font-extrabold text-slate-400">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPollOptions((prev) =>
                              prev.map((item, i) => (i === idx ? val : item))
                            );
                          }}
                          placeholder={`Вариант ${idx + 1}`}
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPollOptions((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label="Удалить вариант"
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const q = pollQuestion.trim() || 'Опрос';
                        const validOpts = pollOptions
                          .map((o) => o.trim())
                          .filter(Boolean);
                        if (validOpts.length < 2) return;
                        const formatted = `📊 Опрос: ${q}\n${validOpts
                          .map((o, i) => `${i + 1}️⃣ ${o}`)
                          .join('\n')}`;
                        insertIntoDraft(formatted, true);
                        setPollQuestion('');
                        setPollOptions(['', '']);
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      disabled={
                        pollOptions.filter((o) => o.trim().length > 0).length < 2
                      }
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      Вставить в текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        onClick={() => {
                          const q = pollQuestion.trim() || 'Опрос';
                          const validOpts = pollOptions
                            .map((o) => o.trim())
                            .filter(Boolean);
                          if (validOpts.length < 2) return;
                          const formatted = `📊 Опрос: ${q}\n${validOpts
                            .map((o, i) => `${i + 1}️⃣ ${o}`)
                            .join('\n')}`;
                          setPollQuestion('');
                          setPollOptions(['', '']);
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(formatted);
                        }}
                        disabled={
                          pollOptions.filter((o) => o.trim().length > 0).length < 2
                        }
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'checklist' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <input
                    type="text"
                    value={checklistTitle}
                    onChange={(e) => setChecklistTitle(e.target.value)}
                    placeholder="Название чек-листа"
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={checklistDraft}
                      onChange={(e) => setChecklistDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && checklistDraft.trim()) {
                          e.preventDefault();
                          setChecklistItems((p) => [
                            ...p,
                            checklistDraft.trim(),
                          ]);
                          setChecklistDraft('');
                        }
                      }}
                      placeholder="Добавить пункт..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!checklistDraft.trim()) return;
                        setChecklistItems((p) => [...p, checklistDraft.trim()]);
                        setChecklistDraft('');
                      }}
                      style={{ backgroundColor: accentHex }}
                      className="px-3 py-1.5 rounded-xl border border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  {checklistItems.length > 0 && (
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {checklistItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700"
                        >
                          <span className="truncate font-semibold text-[#0E2954] dark:text-slate-100">
                            ☑️ {item}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setChecklistItems((p) =>
                                p.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={
                        checklistItems.length === 0 && !checklistDraft.trim()
                      }
                      onClick={() => {
                        const items = checklistDraft.trim()
                          ? [...checklistItems, checklistDraft.trim()]
                          : checklistItems;
                        if (items.length === 0) return;
                        const formatted = `✅ ${checklistTitle.trim() || 'Чек-лист'}\n${items
                          .map((it) => `▫️ ${it}`)
                          .join('\n')}`;
                        insertIntoDraft(formatted, true);
                        setChecklistItems([]);
                        setChecklistDraft('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={
                          checklistItems.length === 0 && !checklistDraft.trim()
                        }
                        onClick={() => {
                          const items = checklistDraft.trim()
                            ? [...checklistItems, checklistDraft.trim()]
                            : checklistItems;
                          if (items.length === 0) return;
                          const formatted = `✅ ${checklistTitle.trim() || 'Чек-лист'}\n${items
                            .map((it) => `▫️ ${it}`)
                            .join('\n')}`;
                          setChecklistItems([]);
                          setChecklistDraft('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(formatted);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'spoiler' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-snug">
                    Скрытый текст размывается в сообщении, и на него нужно нажать, чтобы прочитать — как спойлер в Telegram.
                  </p>
                  <input
                    type="text"
                    value={spoilerPrefix}
                    onChange={(e) => setSpoilerPrefix(e.target.value)}
                    placeholder="Подпись (необязательно, напр.: Ответ задачи:)"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    value={spoilerSecret}
                    onChange={(e) => setSpoilerSecret(e.target.value)}
                    placeholder="Текст под спойлером..."
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#0E2954]/25 dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!spoilerSecret.trim()}
                      onClick={() => {
                        const secret = spoilerSecret.replace(/\|/g, '').trim();
                        if (!secret) return;
                        const snippet = spoilerPrefix.trim()
                          ? `${spoilerPrefix.trim()} ||${secret}||`
                          : `||${secret}||`;
                        insertIntoDraft(snippet, false);
                        setSpoilerPrefix('');
                        setSpoilerSecret('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!spoilerSecret.trim()}
                        onClick={() => {
                          const secret = spoilerSecret.replace(/\|/g, '').trim();
                          if (!secret) return;
                          const snippet = spoilerPrefix.trim()
                            ? `${spoilerPrefix.trim()} ||${secret}||`
                            : `||${secret}||`;
                          setSpoilerPrefix('');
                          setSpoilerSecret('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(snippet);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'link' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder="Название (напр.: Материал по уроку)"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!linkUrl.trim()}
                      onClick={() => {
                        const rawUrl = linkUrl.trim();
                        if (!rawUrl) return;
                        const normalized = /^https?:\/\//i.test(rawUrl)
                          ? rawUrl
                          : `https://${rawUrl}`;
                        const safe = sanitizeSafeHttpUrl(normalized);
                        if (!safe) return;
                        const textSnippet = linkTitle.trim()
                          ? `🔗 ${linkTitle.trim()}\n${safe}`
                          : `🔗 ${safe}`;
                        insertIntoDraft(textSnippet, true);
                        setLinkTitle('');
                        setLinkUrl('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!linkUrl.trim()}
                        onClick={() => {
                          const rawUrl = linkUrl.trim();
                          if (!rawUrl) return;
                          const normalized = /^https?:\/\//i.test(rawUrl)
                            ? rawUrl
                            : `https://${rawUrl}`;
                          const safe = sanitizeSafeHttpUrl(normalized);
                          if (!safe) return;
                          const textSnippet = linkTitle.trim()
                            ? `🔗 ${linkTitle.trim()}\n${safe}`
                            : `🔗 ${safe}`;
                          setLinkTitle('');
                          setLinkUrl('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(textSnippet);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'reminder' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Через 1 час',
                      'Сегодня в 18:00',
                      'Завтра утром',
                      'На следующем уроке',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setReminderTimeLabel(preset)}
                        style={
                          reminderTimeLabel === preset
                            ? { backgroundColor: accentHex }
                            : undefined
                        }
                        className={`px-2.5 py-1 rounded-xl font-bold border cursor-pointer ${
                          reminderTimeLabel === preset
                            ? 'border-[#0E2954] text-[#0E2954]'
                            : 'border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reminderNote}
                    onChange={(e) => setReminderNote(e.target.value)}
                    placeholder="О чём напомнить?"
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!reminderNote.trim()}
                      onClick={() => {
                        if (!reminderNote.trim()) return;
                        insertIntoDraft(
                          `⏰ Напоминание (${reminderTimeLabel}): ${reminderNote.trim()}`,
                          true
                        );
                        setReminderNote('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!reminderNote.trim()}
                        onClick={() => {
                          if (!reminderNote.trim()) return;
                          const payload = `⏰ Напоминание (${reminderTimeLabel}): ${reminderNote.trim()}`;
                          setReminderNote('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(payload);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'schedule' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-snug">
                    Сначала напишите сообщение (или выберите фото/голосовое), а затем выберите таймер — оно отправится автоматически.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { sec: 5, label: 'Через 5 сек' },
                      { sec: 15, label: 'Через 15 сек' },
                      { sec: 30, label: 'Через 30 сек' },
                      { sec: 60, label: 'Через 1 мин' },
                    ].map((opt) => (
                      <button
                        key={opt.sec}
                        type="button"
                        disabled={!hasSendableContent}
                        onClick={() => scheduleCurrentDraftSend(opt.sec)}
                        style={{ backgroundColor: accentHex }}
                        className="py-2.5 px-3 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        ⏱ {opt.label}
                      </button>
                    ))}
                  </div>
                  {!hasSendableContent && (
                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      Поле сообщения сейчас пустое.
                    </div>
                  )}
                </div>
              )}

              {attachPanelView === 'subject' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {chatSubjects.map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setSelectedQuickSubject(subj)}
                        style={
                          selectedQuickSubject === subj
                            ? { backgroundColor: accentHex }
                            : undefined
                        }
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          selectedQuickSubject === subj
                            ? 'border-[#0E2954] text-[#0E2954]'
                            : 'bg-white dark:bg-slate-800 border-[#DCE8F5] dark:border-slate-700 hover:border-[#0E2954] text-[#0E2954] dark:text-slate-100'
                        }`}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={subjectQuickText}
                    onChange={(e) => setSubjectQuickText(e.target.value)}
                    placeholder={`Сообщение по предмету «${selectedQuickSubject}»...`}
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const snippet = subjectQuickText.trim()
                          ? `📚 [${selectedQuickSubject}]: ${subjectQuickText.trim()}`
                          : `📚 [${selectedQuickSubject}]: `;
                        insertIntoDraft(snippet, true);
                        setSubjectQuickText('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!subjectQuickText.trim()}
                        onClick={() => {
                          if (!subjectQuickText.trim()) return;
                          const payload = `📚 [${selectedQuickSubject}]: ${subjectQuickText.trim()}`;
                          setSubjectQuickText('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(payload);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'quote' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: '❗ Важно: ', label: 'Важно', cls: 'border-rose-300 text-rose-700 dark:text-rose-300' },
                        { key: '❓ Вопрос: ', label: 'Вопрос', cls: 'border-sky-300 text-sky-700 dark:text-sky-300' },
                        { key: '💡 Идея: ', label: 'Идея', cls: 'border-amber-300 text-amber-700 dark:text-amber-300' },
                        { key: '📌 Напоминаю: ', label: 'Напоминаю', cls: 'border-violet-300 text-violet-700 dark:text-violet-300' },
                        { key: '❝ Цитата: ', label: 'Цитата', cls: 'border-slate-300 text-[#0E2954] dark:text-slate-200' },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.key}
                        type="button"
                        onClick={() => setSelectedCalloutKind(fmt.key)}
                        style={
                          selectedCalloutKind === fmt.key
                            ? { backgroundColor: accentHex }
                            : undefined
                        }
                        className={`px-2.5 py-1.5 rounded-xl border-2 font-extrabold cursor-pointer transition-colors ${
                          selectedCalloutKind === fmt.key
                            ? 'border-[#0E2954] text-[#0E2954]'
                            : `bg-white dark:bg-slate-800 ${fmt.cls}`
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={calloutQuickText}
                    onChange={(e) => setCalloutQuickText(e.target.value)}
                    placeholder="Текст выделенного блока..."
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8] resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const snippet = calloutQuickText.trim()
                          ? `${selectedCalloutKind}${calloutQuickText.trim()}`
                          : selectedCalloutKind;
                        insertIntoDraft(snippet, true);
                        setCalloutQuickText('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!calloutQuickText.trim()}
                        onClick={() => {
                          if (!calloutQuickText.trim()) return;
                          const payload = `${selectedCalloutKind}${calloutQuickText.trim()}`;
                          setCalloutQuickText('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(payload);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить
                      </button>
                    )}
                  </div>
                </div>
              )}

              {attachPanelView === 'hw' && (
                <div className="p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {chatSubjects.slice(0, 6).map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setHwSubject(subj)}
                        style={
                          hwSubject === subj
                            ? { backgroundColor: accentHex }
                            : undefined
                        }
                        className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                          hwSubject === subj
                            ? 'border-[#0E2954] text-[#0E2954]'
                            : 'bg-white dark:bg-slate-800 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-slate-200'
                        }`}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={hwSubject}
                    onChange={(e) => setHwSubject(e.target.value)}
                    placeholder="Предмет..."
                    className="w-full px-3 py-1.5 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <textarea
                    rows={2}
                    value={hwTask}
                    onChange={(e) => setHwTask(e.target.value)}
                    placeholder="Что нужно сделать (страница, упражнение)..."
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8] resize-none"
                  />
                  <input
                    type="text"
                    value={hwDeadline}
                    onChange={(e) => setHwDeadline(e.target.value)}
                    placeholder="Срок (напр.: До пятницы)"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={!hwTask.trim()}
                      onClick={() => {
                        if (!hwTask.trim()) return;
                        const payload = `📝 Домашнее задание\n📚 Предмет: ${hwSubject.trim() || 'Урок'}\n📌 Задание: ${hwTask.trim()}\n⏰ Срок: ${hwDeadline.trim() || 'К следующему уроку'}`;
                        insertIntoDraft(payload, true);
                        setHwTask('');
                        setShowAttachMenu(false);
                        setAttachPanelView('grid');
                      }}
                      className="flex-1 py-2 rounded-xl border-2 border-[#0E2954]/25 bg-white dark:bg-slate-800 font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer disabled:opacity-45"
                    >
                      В текст
                    </button>
                    {!editingTarget && (
                      <button
                        type="button"
                        disabled={!hwTask.trim()}
                        onClick={() => {
                          if (!hwTask.trim()) return;
                          const payload = `📝 Домашнее задание\n📚 Предмет: ${hwSubject.trim() || 'Урок'}\n📌 Задание: ${hwTask.trim()}\n⏰ Срок: ${hwDeadline.trim() || 'К следующему уроку'}`;
                          setHwTask('');
                          setShowAttachMenu(false);
                          setAttachPanelView('grid');
                          void sendPayload(payload);
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="flex-1 py-2 rounded-xl border-2 border-[#0E2954] font-extrabold text-[#0E2954] cursor-pointer disabled:opacity-45"
                      >
                        Отправить ДЗ
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delayed / Scheduled Send Countdown Banner */}
        <AnimatePresence>
          {scheduledDraft && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FFE135]/40 dark:bg-amber-950/50 border-2 border-[#0E2954]/30 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Timer className="w-4 h-4 text-[#0E2954] dark:text-amber-300 shrink-0 animate-pulse" />
                  <div className="min-w-0">
                    <span className="font-extrabold text-[#0E2954] dark:text-amber-200">
                      Отправка через {scheduledDraft.secondsLeft} сек
                    </span>
                    <span className="ml-2 text-[#475569] dark:text-slate-300 truncate">
                      {scheduledDraft.text.trim().slice(0, 42) || 'Вложение'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const ready = scheduledDraft;
                      setScheduledDraft(null);
                      void sendPayload(ready.text, ready.voice, ready.image);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0E2954] text-white font-extrabold text-[11px] cursor-pointer"
                  >
                    Сейчас
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftText(scheduledDraft.text);
                      if (scheduledDraft.voice) setPendingVoice(scheduledDraft.voice);
                      if (scheduledDraft.image) setPendingImage(scheduledDraft.image);
                      setScheduledDraft(null);
                    }}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[#0E2954]/25 font-bold text-[11px] text-[#0E2954] dark:text-slate-200 cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {voiceError && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, y: -4 } : undefined}
              className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-2"
            >
              <span>{voiceError}</span>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="font-bold underline cursor-pointer shrink-0"
              >
                Скрыть
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hidden Image & Camera File Inputs */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleImageFileSelect(e.target.files?.[0])}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleImageFileSelect(e.target.files?.[0])}
        />

        {/* Edit Message Banner */}
        <AnimatePresence>
          {editingTarget && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FFFBEB] dark:bg-slate-800 border-2 border-[#D97706]/50 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Pencil className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#D97706] dark:text-amber-300 text-[11px]">
                      Редактирование сообщения
                    </div>
                    <div className="text-[#475569] dark:text-slate-300 truncate text-[11.5px]">
                      {editingTarget.originalText || '📷 Медиасообщение'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Отменить редактирование"
                  onClick={() => {
                    setEditingTarget(null);
                    setDraftText('');
                  }}
                  className="p-1 text-slate-500 hover:text-[#0E2954] dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reply Quote Preview */}
        <AnimatePresence>
          {replyTarget && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#E5F6FE] dark:bg-slate-800 border border-[#1D4ED8]/25 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Reply className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#1D4ED8] dark:text-sky-300 text-[11px] truncate">
                      Ответ: {replyTarget.senderName}
                    </div>
                    <div className="text-[#475569] dark:text-slate-300 truncate text-[11.5px]">
                      {replyTarget.snippet}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Отменить ответ"
                  onClick={() => setReplyTarget(null)}
                  className="p-1 text-slate-500 hover:text-[#0E2954] dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Separate Quote Attachment Preview (typed text goes separately below!) */}
        <AnimatePresence>
          {quoteTarget && !editingTarget && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-50/95 dark:bg-slate-800 border-2 border-amber-300/70 dark:border-amber-500/40 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Quote className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#B45309] dark:text-amber-300 text-[11px] truncate">
                      Цитата{quoteTarget.author ? `: ${quoteTarget.author}` : ''}
                    </div>
                    <div className="text-[#475569] dark:text-slate-300 italic truncate text-[11.5px]">
                      «{quoteTarget.text}»
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Убрать цитату"
                  onClick={() => setQuoteTarget(null)}
                  className="p-1 text-slate-500 hover:text-[#0E2954] dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pending Photo Attachment Preview */}
        <AnimatePresence>
          {(pendingImage || isProcessingImage) && !editingTarget && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8, scale: 0.97 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldAnimate ? { opacity: 0, y: 6, scale: 0.97 } : undefined}
              transition={SPRING_UI}
              className="px-3 py-2 rounded-2xl bg-[#E5F6FE] dark:bg-slate-800 border-2 border-[#0E2954]/25 dark:border-slate-700 flex items-center justify-between gap-3"
            >
              {isProcessingImage ? (
                <div className="flex items-center gap-2 text-xs font-bold text-[#1D4ED8] dark:text-sky-300">
                  <div className="w-4 h-4 rounded-full border-2 border-[#1D4ED8] border-t-transparent animate-spin" />
                  <span>Сжимаем фото для отправки...</span>
                </div>
              ) : (
                pendingImage && (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={pendingImage.imageDataUrl}
                        alt="Предпросмотр фото"
                        className="w-12 h-12 rounded-xl object-cover border-2 border-[#0E2954]/30 shrink-0"
                      />
                      <div className="min-w-0 text-xs">
                        <div className="font-extrabold text-[#0E2954] dark:text-white truncate">
                          Фото готово к отправке
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                          Добавьте подпись или нажмите отправить
                        </div>
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                      onClick={() => setPendingImage(null)}
                      aria-label="Удалить прикреплённое фото"
                      className="p-2 rounded-full text-slate-600 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </motion.button>
                  </>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pending Recorded Voice Preview */}
        <AnimatePresence>
          {pendingVoice && !isRecording && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8, scale: 0.97 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldAnimate ? { opacity: 0, y: 6, scale: 0.97 } : undefined}
              transition={SPRING_UI}
              className="px-3 py-1.5 rounded-2xl bg-[#E5F6FE] dark:bg-slate-800 border-2 border-[#0E2954]/25 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex-1 min-w-[190px]">
                <VoiceBubblePlayer
                  audioDataUrl={pendingVoice.audioDataUrl}
                  durationSec={pendingVoice.audioDurationSec}
                  isMine
                  frameColorHex={accentHex}
                />
              </div>
              <motion.button
                type="button"
                whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                onClick={() => setPendingVoice(null)}
                aria-label="Удалить голосовую запись"
                className="p-2 rounded-full text-slate-600 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Recording Bar OR Morphing Composer */}
        <AnimatePresence mode="wait" initial={false}>
          {isRecording ? (
            <motion.div
              key="recording-bar"
              initial={shouldAnimate ? { opacity: 0, scale: 0.97 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldAnimate ? { opacity: 0, scale: 0.97 } : undefined}
              transition={{ duration: 0.16 }}
              className="rounded-2xl bg-rose-50 dark:bg-rose-950/45 border-2 border-rose-300 dark:border-rose-700 overflow-hidden"
            >
              <div className="h-1 bg-rose-200 dark:bg-rose-900">
                <div
                  className="h-full bg-rose-500 transition-all duration-200"
                  style={{ width: `${recordProgressPct}%` }}
                />
              </div>
              <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  <span className="text-xs font-extrabold font-mono-tabular text-rose-700 dark:text-rose-200">
                    {formatVoiceDuration(recordingSeconds)} /{' '}
                    {formatVoiceDuration(MAX_VOICE_SECONDS)}
                  </span>
                  <LiveVoiceMeter stream={activeVoiceStream} />
                </div>
                <div className="flex items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
                    onClick={cancelVoiceRecording}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Отмена
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
                    onClick={stopAndPreviewVoice}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#0E2954]/25 text-xs font-bold text-[#0E2954] dark:text-slate-100 shadow-2xs cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Стоп
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={shouldAnimate ? { scale: 1.06 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.92 } : undefined}
                    onClick={stopAndSendVoice}
                    aria-label="Отправить голосовое"
                    style={{ backgroundColor: accentHex }}
                    className="w-10 h-10 rounded-full border-2 border-[#0E2954] text-[#0E2954] flex items-center justify-center cursor-pointer shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="text-bar"
              initial={shouldAnimate ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={shouldAnimate ? { opacity: 0 } : undefined}
              onSubmit={handleSendMessage}
              className="flex items-end gap-2"
            >
              {cs.showPaperclipButton && (
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.1, rotate: -14 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.86 } : undefined}
                onClick={() => {
                  setShowEmojiPicker(false);
                  setShowAttachMenu((v) => {
                    const next = !v;
                    if (next) setAttachPanelView('grid');
                    return next;
                  });
                }}
                disabled={!canComposeInCurrentTab || isProcessingImage}
                title="Вложения и функции (как в Telegram)"
                aria-label="Вложения и функции"
                className={`relative w-[42px] h-[42px] rounded-2xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-45 ${
                  showAttachMenu || pendingImage || scheduledDraft
                    ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                    : 'bg-white dark:bg-slate-800 border-[#DCE8F5] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                }`}
              >
                <motion.span
                  animate={shouldAnimate ? { rotate: showAttachMenu ? 45 : 0 } : undefined}
                  transition={SPRING_UI}
                  className="inline-flex"
                >
                  <Paperclip className="w-5 h-5" />
                </motion.span>
                {(pendingImage || scheduledDraft) && (
                  <motion.span
                    animate={shouldAnimate ? { scale: [1, 1.3, 1] } : undefined}
                    transition={{ duration: 1.4, repeat: Infinity }}
                    className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#1D4ED8] border-2 border-white dark:border-slate-900"
                  />
                )}
              </motion.button>
              )}

              {cs.showEmojiButton && (
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.1, rotate: 12 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.86 } : undefined}
                onClick={() => {
                  setShowAttachMenu(false);
                  setShowEmojiPicker((v) => !v);
                }}
                disabled={!canComposeInCurrentTab}
                title="Смайлы и быстрые фразы"
                aria-label="Смайлы и быстрые фразы"
                className={`w-[42px] h-[42px] rounded-2xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-45 ${
                  showEmojiPicker
                    ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                    : 'bg-white dark:bg-slate-800 border-[#DCE8F5] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                }`}
              >
                <motion.span
                  animate={
                    shouldAnimate
                      ? { rotate: showEmojiPicker ? 20 : 0, scale: showEmojiPicker ? 1.12 : 1 }
                      : undefined
                  }
                  transition={SPRING_UI}
                  className="inline-flex"
                >
                  <Smile className="w-5 h-5" />
                </motion.span>
              </motion.button>
              )}

              <textarea
                ref={textareaRef}
                rows={cs.composerHeight === 'tall' ? 2 : 1}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onPaste={(e) => {
                  const files = e.clipboardData?.files;
                  if (files && files.length > 0) {
                    const imgFile = Array.from(files).find((f) =>
                      f.type.startsWith('image/')
                    );
                    if (imgFile && !editingTarget) {
                      e.preventDefault();
                      handleImageFileSelect(imgFile);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (cs.enterToSend && e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                disabled={!canComposeInCurrentTab}
                maxLength={MAX_CHAT_TEXT_LENGTH}
                placeholder={
                  editingTarget
                    ? 'Измените текст сообщения...'
                    : placeholderText
                }
                className={`flex-1 ${
                  cs.composerHeight === 'compact'
                    ? 'min-h-[36px] py-1.5'
                    : cs.composerHeight === 'tall'
                      ? 'min-h-[60px] py-3'
                      : 'min-h-[42px] py-2.5'
                } max-h-[120px] px-4 ${chatFontSizeCls} rounded-2xl bg-white dark:bg-slate-800/95 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:border-[#1D4ED8] dark:focus:border-sky-400 transition-colors`}
              />

              <AnimatePresence mode="popLayout" initial={false}>
                {hasSendableContent ? (
                  <motion.button
                    key={editingTarget ? 'save-edit-btn' : 'send-btn'}
                    type="submit"
                    disabled={!canComposeInCurrentTab || isSending}
                    aria-label={
                      editingTarget
                        ? 'Сохранить изменения'
                        : 'Отправить сообщение'
                    }
                    style={{ backgroundColor: accentHex }}
                    initial={
                      shouldAnimate
                        ? { scale: 0.4, rotate: -38, opacity: 0 }
                        : false
                    }
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={
                      shouldAnimate
                        ? { scale: 0.4, rotate: 30, opacity: 0 }
                        : undefined
                    }
                    whileHover={
                      shouldAnimate
                        ? { scale: 1.12, rotate: -8, y: -2 }
                        : undefined
                    }
                    whileTap={
                      shouldAnimate
                        ? { scale: 0.84, rotate: 12 }
                        : undefined
                    }
                    transition={SPRING_UI}
                    className="w-[44px] h-[44px] rounded-full border-2 border-[#0E2954] dark:border-amber-300 text-[#0E2954] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-95 disabled:opacity-50 shadow-sm"
                  >
                    {editingTarget ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <Send className="w-4 h-4 translate-x-[-0.5px]" />
                    )}
                  </motion.button>
                ) : (
                  <motion.button
                    key="mic-btn"
                    type="button"
                    onClick={startVoiceRecording}
                    disabled={!canComposeInCurrentTab || isSending}
                    title="Записать голосовое сообщение"
                    aria-label="Записать голосовое сообщение"
                    initial={
                      shouldAnimate
                        ? { scale: 0.45, rotate: 24, opacity: 0 }
                        : false
                    }
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={
                      shouldAnimate
                        ? { scale: 0.45, rotate: -24, opacity: 0 }
                        : undefined
                    }
                    whileHover={shouldAnimate ? { scale: 1.08 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.88 } : undefined}
                    transition={SPRING_UI}
                    className="w-[44px] h-[44px] rounded-full border-2 border-[#0E2954]/80 dark:border-slate-600 bg-[#E5F6FE] dark:bg-slate-800 text-[#0E2954] dark:text-sky-300 hover:bg-[#FFE135] dark:hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 transition-colors"
                  >
                    <Mic className="w-4 h-4" />
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.form>
          )}
        </AnimatePresence>
        {shouldAnimate && cs.sendBurst && <SendCelebrationBurst burstKey={sendBurstKey} />}
        </div>
      </div>
    );
  };

  const firstUnreadMsgId = useMemo(() => {
    if (!feedUnreadDivider) return null;
    const found = activeFeedMessages.find(
      (m) =>
        m.createdAtMs > feedUnreadDivider.cutoffMs &&
        (feedUnreadDivider.includeMine || !m.isMine)
    );
    return found ? found.id : null;
  }, [activeFeedMessages, feedUnreadDivider]);

  // Telegram-accurate initial scroll: wait until feed DOM + messages are loaded,
  // then jump straight to the FIRST UNREAD message (if any) or the VERY BOTTOM.
  useEffect(() => {
    if (!hasSelectedChat || !mobileShowFeed) return;
    const el = feedScrollRef.current;
    if (!el) return;

    const needsInitial =
      pendingInitialScrollChannelRef.current === channelStorageKey;

    if (needsInitial) {
      if (activeFeedMessages.length === 0) {
        // Still waiting for Firestore messages to arrive for this chat
        return;
      }
      pendingInitialScrollChannelRef.current = null;
      forceScrollBottomRef.current = false;
      prevCountRef.current = activeFeedMessages.length;

      const applyJump = () => {
        const scroller = feedScrollRef.current;
        if (!scroller) return;
        const targetUnreadId = cs.showUnreadDivider ? firstUnreadMsgId : null;
        if (targetUnreadId) {
          const unreadNode = scroller.querySelector<HTMLElement>(
            `[data-msg-id="${targetUnreadId}"]`
          );
          if (unreadNode) {
            const scRect = scroller.getBoundingClientRect();
            const nodeRect = unreadNode.getBoundingClientRect();
            const targetTop =
              scroller.scrollTop + (nodeRect.top - scRect.top) - 96;
            scroller.scrollTop = Math.max(0, targetTop);
            lastScrollTopRef.current = scroller.scrollTop;
            setFloatingDateVisible(false);
            const distBottom =
              scroller.scrollHeight -
              scroller.scrollTop -
              scroller.clientHeight;
            setShowScrollBottomBtn(distBottom > 150);
            return;
          }
        }
        scroller.scrollTop = scroller.scrollHeight;
        lastScrollTopRef.current = scroller.scrollTop;
        setFloatingDateVisible(false);
        setShowScrollBottomBtn(false);
        setUnseenScrolledCount(0);
      };

      const rafId = window.requestAnimationFrame(() => {
        applyJump();
        // One short settle pass after fonts/audio cards finish measuring
        window.setTimeout(applyJump, 120);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    // Live updates while chat is already open
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const diff = activeFeedMessages.length - prevCountRef.current;
    prevCountRef.current = activeFeedMessages.length;

    if (forceScrollBottomRef.current || distanceFromBottom < 140) {
      forceScrollBottomRef.current = false;
      window.requestAnimationFrame(() => scrollFeedToBottom(false));
    } else if (diff > 0) {
      setUnseenScrolledCount((prev) => prev + diff);
      if (enableSound) {
        playSoftChatTone('receive');
      }
    }
  }, [
    channelStorageKey,
    activeFeedMessages.length,
    firstUnreadMsgId,
    cs.showUnreadDivider,
    hasSelectedChat,
    mobileShowFeed,
    scrollFeedToBottom,
    enableSound,
  ]);

  const selectConversation = (
    tab: 'general' | 'direct' | 'broadcast',
    threadAccountId?: string,
    ustazRecipientName?: string
  ) => {
    const targetStaffKey = ustazProfile
      ? normalizeStaffBaseName(ustazProfile.displayName)
      : normalizeStaffBaseName(
          ustazRecipientName || selectedUstazRecipient || DEFAULT_USTAZ_NAME
        );
    const dmTargetId = ustazProfile
      ? threadAccountId || selectedThreadAccountId || 'none'
      : studentSession?.accountId || 'guest';
    const targetChannelKey =
      tab === 'general'
        ? 'general'
        : tab === 'broadcast'
          ? 'broadcast'
          : `direct_${dmTargetId}__${targetStaffKey}`;
    const prevCutoff = lastSeenByChannel[targetChannelKey] ?? 0;

    let unreadHere = 0;
    let latestHere = 0;
    if (tab === 'general') {
      unreadHere = generalMessages.filter(
        (m) => m.createdAtMs > prevCutoff && !isOwnGeneralMessage(m)
      ).length;
      latestHere =
        generalMessages.length > 0
          ? generalMessages[generalMessages.length - 1].createdAtMs
          : 0;
    } else if (tab === 'broadcast') {
      unreadHere = broadcasts.filter(
        (m) => m.createdAtMs > prevCutoff && !isOwnBroadcastMessage(m)
      ).length;
      latestHere =
        broadcasts.length > 0
          ? broadcasts[broadcasts.length - 1].createdAtMs
          : 0;
    } else if (!ustazProfile && studentSession) {
      const th = studentThreadByStaffKey.get(targetStaffKey);
      if (th?.unreadForStudent) {
        unreadHere = 1;
        void markThreadRead(th.threadId, 'student');
      }
      if (th?.updatedAtMs) latestHere = th.updatedAtMs;
    } else if (ustazProfile && threadAccountId) {
      const th = studentThreads.find((t) => t.studentUid === threadAccountId);
      if (th?.unreadForUstaz || manualUnreadDm[threadAccountId]) {
        unreadHere = 1;
      }
      setManualUnreadDm((prev) => {
        if (!prev[threadAccountId]) return prev;
        const next = { ...prev };
        delete next[threadAccountId];
        return next;
      });
    }

    suppressAutoSeenChannelRef.current = null;
    if (unreadHere > 0) {
      setFeedUnreadDivider({ cutoffMs: prevCutoff, count: unreadHere });
    } else {
      setFeedUnreadDivider(null);
    }
    if (latestHere > prevCutoff) {
      updateChannelLastSeen(targetChannelKey, latestHere);
    }

    pendingInitialScrollChannelRef.current = targetChannelKey;
    forceScrollBottomRef.current = true;
    setActiveChannelTab(tab);
    if (threadAccountId) {
      setSelectedThreadAccountId(threadAccountId);
    }
    if (ustazRecipientName) {
      setSelectedUstazRecipient(ustazRecipientName);
    }
    setHasSelectedChat(true);
    setMobileShowFeed(true);
    setShowInChatSearch(false);
    setInChatSearchQuery('');
    setActiveTouchMsgId(null);
    setShowEmojiPicker(false);
    setShowAttachMenu(false);
  };

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={shouldAnimate ? { opacity: 0 } : undefined}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      style={{ backgroundColor: theme.canvasBg }}
      className="relative w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden text-[#0E2954] dark:text-slate-100"
    >
      {/* Full-Screen Messenger Shell (Full-Screen Chat Selector <-> 100% Full-Screen Open Chat) */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <AnimatePresence mode="wait">
        {/* 1. FULL-SCREEN CHAT SELECTOR (Original Atfal Styling + Short Clean Title) */}
        {(!hasSelectedChat || !mobileShowFeed) && (
        <motion.aside
          key="chat-selector-screen"
          initial={shouldAnimate ? { opacity: 0, x: -24, scale: 0.99 } : false}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={shouldAnimate ? { opacity: 0, x: -24, scale: 0.985 } : undefined}
          transition={SPRING_UI}
          className="w-full h-full flex-1 min-h-0 flex flex-col bg-[#FFFDF5]/98 dark:bg-[#0E182B] z-20 overflow-hidden"
        >
          {/* Atfal Logo Brand Header (short title so full name always shows cleanly) */}
          <div className="px-4 sm:px-6 py-3 border-b-[2.5px] border-[#0E2954]/80 dark:border-slate-800 bg-gradient-to-b from-[#BCE8FC] via-[#E5F6FE] to-[#BCE8FC] dark:from-[#122645] dark:via-[#162C4E] dark:to-[#10203B] shrink-0">
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <motion.div
                  animate={shouldAnimate ? { y: [0, -3, 0], rotate: [0, -3, 3, 0] } : undefined}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <AtfalLogoEmblem size="sm" />
                </motion.div>
                <span className="font-display font-black text-base sm:text-xl tracking-tight text-[#0E2954] dark:text-white whitespace-nowrap">
                  Чаты
                </span>
                <motion.span
                  animate={shouldAnimate ? { rotate: [-2.5, 2.5, -2.5] } : undefined}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ backgroundColor: accentHex }}
                  className="inline-flex items-center justify-center rounded-full border-2 border-[#0E2954] dark:border-amber-300 p-0.5 shrink-0 shadow-2xs"
                >
                  <span className="border border-dashed border-[#D97706]/80 rounded-full px-1.5 py-0 font-display font-black text-[11px] leading-tight text-[#0E2954]">
                    {className}
                  </span>
                </motion.span>
              </div>
              <span className="text-[11px] sm:text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300 whitespace-nowrap shrink-0">
                {schoolName}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="max-w-3xl mx-auto w-full flex flex-col">
              {/* Account Status Card */}
              <motion.div
                initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_UI, delay: 0.04 }}
                className="px-4 sm:px-6 pt-4 pb-2.5"
              >
                {ustazProfile ? (
                  (() => {
                    const selfMeta = getStaffProfileMeta(ustazProfile.displayName);
                    return (
                      <div className="p-3 rounded-2xl bg-gradient-to-b from-[#E5F6FE] to-[#FFFDF5] dark:from-slate-800 dark:to-slate-800/90 border-2 border-[#1D4ED8]/50 dark:border-slate-700 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openStaffCard(ustazProfile.displayName, false)}
                          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                        >
                          <div
                            className={`w-9 h-9 rounded-full border-2 border-[#0E2954] text-xs font-black flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${getAvatarBg(
                              ustazProfile.displayName,
                              true,
                              selfMeta.role
                            )}`}
                          >
                            {getInitials(ustazProfile.displayName)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate text-[#0E2954] dark:text-white">
                              {selfMeta.shortDisplayName}
                            </div>
                            <div className="text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-300 truncate">
                              {selfMeta.roleLabel}
                              {selfMeta.subject ? ` · ${selfMeta.subject}` : ''}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={handleExitUstazMode}
                          title="Выйти"
                          className="p-2 rounded-xl text-slate-600 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer shrink-0"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })()
                ) : studentSession ? (
                  <div className="p-3 rounded-2xl bg-gradient-to-b from-[#E5F6FE] to-[#FFFDF5] dark:from-slate-800 dark:to-slate-800/90 border-2 border-[#0E2954]/30 dark:border-slate-700 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openStudentCard(
                          studentSession.studentName,
                          studentSession.accountId
                        )
                      }
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                    >
                      <div
                        className={`w-9 h-9 rounded-full border-2 border-[#0E2954]/80 text-xs font-black flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${getAvatarBg(
                          studentSession.accountId,
                          false
                        )}`}
                      >
                        {getInitials(studentSession.studentName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {studentSession.studentName}
                        </div>
                        <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-300">
                          Ученик {className}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openLoginModal('ustaz')}
                        title="Войти как устаз"
                        className="p-1.5 rounded-xl text-slate-500 hover:text-[#1D4ED8] hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleExitStudentMode}
                        title="Выйти из аккаунта"
                        className="p-1.5 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{ borderColor: '#0E2954' }}
                    className="p-3 rounded-2xl bg-[#FFFBEB] dark:bg-slate-800/80 border-2 flex items-center justify-between gap-2"
                  >
                    <div className="text-xs font-extrabold text-[#0E2954] dark:text-slate-200 leading-tight">
                      Только чтение
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <motion.button
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
                        onClick={() => openLoginModal('student')}
                        style={{ backgroundColor: accentHex }}
                        className="px-3 py-1.5 rounded-full border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] cursor-pointer"
                      >
                        Войти
                      </motion.button>
                      <button
                        type="button"
                        onClick={() => openLoginModal('ustaz')}
                        className="px-2.5 py-1.5 rounded-full border-2 border-[#0E2954]/30 dark:border-slate-600 bg-white dark:bg-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Устаз
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>

              {/* Search Conversations */}
              <div className="px-4 sm:px-6 pb-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sidebarSearch}
                    onChange={(e) => setSidebarSearch(e.target.value)}
                    placeholder={
                      ustazProfile
                        ? 'Поиск чатов и учеников...'
                        : 'Найти чат или устаза...'
                    }
                    className="w-full pl-8 pr-8 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {sidebarSearch && (
                    <button
                      type="button"
                      onClick={() => setSidebarSearch('')}
                      aria-label="Очистить поиск"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E2954] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Channels & Direct Threads Directory (Original Look + Unread Messages Controls) */}
              <div className="px-3 sm:px-5 pb-6 space-y-2">
                <div className="px-2 py-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1D4ED8] dark:text-sky-300">
                    Выберите чат · {className}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowOnlyUnreadChats((v) => !v)}
                      style={
                        showOnlyUnreadChats
                          ? { backgroundColor: accentHex }
                          : undefined
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer ${
                        showOnlyUnreadChats
                          ? 'border-[#0E2954] text-[#0E2954] shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-[#0E2954]/20 dark:border-slate-700 text-[#0E2954] dark:text-slate-200 hover:border-[#1D4ED8]'
                      }`}
                    >
                      <Bell className="w-3 h-3" />
                      <span>Непрочитанные</span>
                      {totalUnreadChatsMessages > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-mono-tabular font-black inline-flex items-center justify-center">
                          {totalUnreadChatsMessages}
                        </span>
                      )}
                    </button>
                    {totalUnreadChatsMessages > 0 && (
                      <button
                        type="button"
                        onClick={markAllChatsRead}
                        title="Отметить все чаты прочитанными"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E5F6FE] dark:bg-slate-800 border border-[#1D4ED8]/30 text-[#1D4ED8] dark:text-sky-300 hover:brightness-95 cursor-pointer"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span className="hidden sm:inline">Прочитать все</span>
                      </button>
                    )}
                  </div>
                </div>

                {showOnlyUnreadChats && totalUnreadChatsMessages === 0 && (
                  <div className="mx-1 p-5 rounded-2xl bg-white/85 dark:bg-slate-800/75 border-2 border-[#DCE8F5] dark:border-slate-700 text-center space-y-2.5">
                    <div className="text-sm font-black text-[#0E2954] dark:text-white">
                      Непрочитанных сообщений нет
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Все сообщения в общих чатах, объявлениях и личке прочитаны.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowOnlyUnreadChats(false)}
                      style={{ backgroundColor: accentHex }}
                      className="px-4 py-1.5 rounded-full border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] cursor-pointer"
                    >
                      Показать все чаты
                    </button>
                  </div>
                )}

                {/* Channel 1: General */}
                {showGeneralInSidebar && (!showOnlyUnreadChats || generalUnreadCount > 0) && (
                  <motion.button
                    type="button"
                    initial={shouldAnimate ? { opacity: 0, y: 12, scale: 0.98 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    whileHover={shouldAnimate ? { x: 4, scale: 1.008 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.98 } : undefined}
                    transition={{ ...SPRING_UI, delay: 0.05 }}
                    onClick={() => selectConversation('general')}
                    className={`relative w-full text-left px-3 py-2.5 rounded-2xl flex items-center gap-3 cursor-pointer transition-colors border-2 ${
                      generalUnreadCount > 0
                        ? 'bg-[#E5F6FE]/65 dark:bg-sky-950/35 border-[#1D4ED8]/30 hover:bg-[#E5F6FE]'
                        : 'border-transparent hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div
                      className="relative z-10 w-10 h-10 rounded-full border-2 border-[#0E2954] bg-[#E5F6FE] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 flex items-center justify-center shrink-0"
                    >
                      <MessagesSquare className="w-4 h-4" />
                    </div>
                    <div className="relative z-10 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold truncate">
                          Общий чат {className}
                        </span>
                        {lastGeneral && (
                          <span className="text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 shrink-0">
                            {formatMessageClock(lastGeneral.createdAtMs)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 mt-0.5">
                        <span
                          className={`text-[11.5px] truncate ${
                            generalUnreadCount > 0
                              ? 'font-bold text-[#0E2954] dark:text-slate-100'
                              : 'text-[#475569] dark:text-slate-300'
                          }`}
                        >
                          {lastGeneral
                            ? `${lastGeneral.senderName.split(' ')[0]}: ${
                                lastGeneral.imageDataUrl && !lastGeneral.text
                                  ? '📷 Фото'
                                  : lastGeneral.audioDataUrl && !lastGeneral.text
                                    ? '🎤 Голосовое'
                                    : parseStickerIdFromText(lastGeneral.text)
                                      ? `🎨 ${
                                          SCHOOL_STICKER_MAP.get(
                                            parseStickerIdFromText(
                                              lastGeneral.text
                                            )!
                                          )?.label.replace('\n', ' ') || 'Стикер'
                                        }`
                                      : parseReplyQuotedText(lastGeneral.text)
                                          .body || lastGeneral.text
                              }`
                            : 'Чат класса и устазов'}
                        </span>
                        {generalUnreadCount > 0 ? (
                          <motion.span
                            animate={shouldAnimate ? { scale: [1, 1.12, 1] } : undefined}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                            className="min-w-[20px] px-1.5 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[10px] font-mono-tabular font-black text-center shrink-0 shadow-2xs"
                          >
                            {generalUnreadCount}
                          </motion.span>
                        ) : generalMessages.length > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-700 border border-[#0E2954]/20 text-[10px] font-mono-tabular font-extrabold text-[#64748B] dark:text-slate-300 shrink-0">
                            {generalMessages.length}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </motion.button>
                )}

                {/* Channel 2: Broadcasts */}
                {showBroadcastInSidebar && (!showOnlyUnreadChats || broadcastUnreadCount > 0) && (
                  <motion.button
                    type="button"
                    initial={shouldAnimate ? { opacity: 0, y: 12, scale: 0.98 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    whileHover={shouldAnimate ? { x: 4, scale: 1.008 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.98 } : undefined}
                    transition={{ ...SPRING_UI, delay: 0.09 }}
                    onClick={() => selectConversation('broadcast')}
                    className={`relative w-full text-left px-3 py-2.5 rounded-2xl flex items-center gap-3 cursor-pointer transition-colors border-2 ${
                      broadcastUnreadCount > 0
                        ? 'bg-[#FFFBEB] dark:bg-amber-950/30 border-[#F59E0B]/45 hover:bg-[#FFFBEB]'
                        : 'border-transparent hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div
                      className="relative z-10 w-10 h-10 rounded-full border-2 border-[#0E2954] bg-[#FFFBEB] dark:bg-slate-800 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0"
                    >
                      <Megaphone className="w-4 h-4" />
                    </div>
                    <div className="relative z-10 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold truncate">
                          Объявления
                        </span>
                        {lastBroadcast && (
                          <span className="text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 shrink-0">
                            {formatMessageClock(lastBroadcast.createdAtMs)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 mt-0.5">
                        <span
                          className={`text-[11.5px] truncate ${
                            broadcastUnreadCount > 0
                              ? 'font-bold text-[#0E2954] dark:text-slate-100'
                              : 'text-[#475569] dark:text-slate-300'
                          }`}
                        >
                          {lastBroadcast
                            ? lastBroadcast.imageDataUrl && !lastBroadcast.text
                              ? '📷 Фото-объявление'
                              : lastBroadcast.audioDataUrl && !lastBroadcast.text
                                ? '🎤 Голосовое объявление'
                                : parseStickerIdFromText(lastBroadcast.text)
                                  ? '🎨 Стикер'
                                  : lastBroadcast.text
                            : 'Важные новости от устазов'}
                        </span>
                        {broadcastUnreadCount > 0 ? (
                          <motion.span
                            animate={shouldAnimate ? { scale: [1, 1.12, 1] } : undefined}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                            className="min-w-[20px] px-1.5 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[10px] font-mono-tabular font-black text-center shrink-0 shadow-2xs"
                          >
                            {broadcastUnreadCount}
                          </motion.span>
                        ) : broadcasts.length > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-700 border border-[#0E2954]/20 text-[10px] font-mono-tabular font-extrabold text-[#64748B] dark:text-slate-300 shrink-0">
                            {broadcasts.length}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </motion.button>
                )}

                {/* Channel 3: Student 1-on-1 Direct per Staff Member (strictly isolated) */}
                {!ustazProfile && studentSession && filteredUstazList.length > 0 && (
                  <div className="pt-2 space-y-1">
                    <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      <span>Личные чаты · {className}</span>
                      {studentDirectUnreadCount > 0 && (
                        <span className="text-rose-600 dark:text-rose-400 font-black">
                          {studentDirectUnreadCount} непрочитан.
                        </span>
                      )}
                    </div>
                    {filteredUstazList
                      .filter((uName) => {
                        if (!showOnlyUnreadChats) return true;
                        const th = studentThreadByStaffKey.get(
                          normalizeStaffBaseName(uName)
                        );
                        return Boolean(th?.unreadForStudent);
                      })
                      .map((uName, uIdx) => {
                        const meta = getStaffProfileMeta(uName);
                        const th = studentThreadByStaffKey.get(meta.baseKey);
                        const isUnread = Boolean(th?.unreadForStudent);
                        return (
                          <motion.button
                            key={uName}
                            type="button"
                            initial={shouldAnimate ? { opacity: 0, x: -12 } : false}
                            animate={{ opacity: 1, x: 0 }}
                            whileHover={shouldAnimate ? { x: 5, scale: 1.01 } : undefined}
                            whileTap={shouldAnimate ? { scale: 0.98 } : undefined}
                            transition={{ ...SPRING_UI, delay: Math.min(0.32, 0.1 + uIdx * 0.035) }}
                            onClick={() =>
                              selectConversation('direct', undefined, uName)
                            }
                            className={`relative w-full text-left px-3 py-2.5 rounded-2xl flex items-center gap-2.5 cursor-pointer transition-colors border-2 ${
                              isUnread
                                ? 'bg-[#E5F6FE]/65 dark:bg-sky-950/35 border-[#1D4ED8]/35 hover:bg-[#E5F6FE]'
                                : 'border-transparent hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                openStaffCard(uName, true);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openStaffCard(uName, true);
                                }
                              }}
                              title="Открыть карточку"
                              className={`w-9 h-9 rounded-full border border-[#0E2954] text-[10.5px] font-black flex items-center justify-center shrink-0 hover:scale-105 transition-transform ${getAvatarBg(
                                uName,
                                true,
                                meta.role
                              )}`}
                            >
                              {getInitials(uName)}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-extrabold truncate text-[#0E2954] dark:text-slate-100">
                                  {meta.shortDisplayName}
                                </div>
                                {isUnread ? (
                                  <motion.span
                                    animate={shouldAnimate ? { scale: [1, 1.1, 1] } : undefined}
                                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                                    className="px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[9.5px] font-black shrink-0 shadow-2xs"
                                  >
                                    Новое
                                  </motion.span>
                                ) : th?.updatedAtMs ? (
                                  <span className="text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 shrink-0">
                                    {formatMessageClock(th.updatedAtMs)}
                                  </span>
                                ) : null}
                              </div>
                              <div
                                className={`text-[10.5px] truncate mt-0.5 ${
                                  isUnread
                                    ? 'font-bold text-[#0E2954] dark:text-slate-100'
                                    : 'font-semibold text-[#64748B] dark:text-slate-400'
                                }`}
                              >
                                {th?.lastMessagePreview
                                  ? th.lastMessagePreview
                                  : meta.subject
                                    ? `${meta.roleLabel} · ${meta.subject}`
                                    : meta.roleLabel}
                              </div>
                            </div>
                          </motion.button>
                        );
                      })}
                  </div>
                )}

                {/* Channel Section for Ustaz: Only students who logged into an account */}
                {ustazProfile && (!showOnlyUnreadChats || unreadUstazTotal > 0) && (
                  <div className="pt-2 space-y-1">
                    <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      <span>Личные диалоги · {className}</span>
                      {unreadUstazTotal > 0 && (
                        <span className="text-rose-600 dark:text-rose-400 font-black">
                          {unreadUstazTotal} непрочитан.
                        </span>
                      )}
                    </div>

                    {combinedUstazStudentList.length === 0 ? (
                      <div className="px-3 py-4 rounded-2xl bg-white/75 dark:bg-slate-800/50 border border-[#DCE8F5] dark:border-slate-700 text-xs text-center text-[#64748B] dark:text-slate-400">
                        {sidebarSearch.trim()
                          ? 'Никого не найдено среди вошедших учеников'
                          : 'Пока никто из учеников не вошёл в аккаунт'}
                      </div>
                    ) : (
                      combinedUstazStudentList
                        .filter(
                          (th) =>
                            !showOnlyUnreadChats ||
                            th.unreadForUstaz ||
                            Boolean(manualUnreadDm[th.studentUid])
                        )
                        .map((th, sIdx) => {
                          const isThreadUnread =
                            th.unreadForUstaz ||
                            Boolean(manualUnreadDm[th.studentUid]);
                          return (
                            <motion.button
                              key={th.studentUid}
                              type="button"
                              initial={shouldAnimate ? { opacity: 0, x: -12 } : false}
                              animate={{ opacity: 1, x: 0 }}
                              whileHover={shouldAnimate ? { x: 5, scale: 1.01 } : undefined}
                              whileTap={shouldAnimate ? { scale: 0.98 } : undefined}
                              transition={{ ...SPRING_UI, delay: Math.min(0.32, 0.08 + sIdx * 0.03) }}
                              onClick={() =>
                                selectConversation('direct', th.studentUid)
                              }
                              className={`relative w-full text-left px-3 py-2 rounded-2xl flex items-center gap-2.5 cursor-pointer transition-colors border-2 ${
                                isThreadUnread
                                  ? 'bg-[#E5F6FE]/65 dark:bg-sky-950/35 border-[#1D4ED8]/30 hover:bg-[#E5F6FE]'
                                  : 'border-transparent hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openStudentCard(th.studentName, th.studentUid);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openStudentCard(th.studentName, th.studentUid);
                                  }
                                }}
                                title="Открыть карточку ученика"
                                className={`relative z-10 w-9 h-9 rounded-full border border-[#0E2954]/60 text-[11px] font-extrabold flex items-center justify-center shrink-0 hover:scale-105 transition-transform ${getAvatarBg(
                                  th.studentUid,
                                  false
                                )}`}
                              >
                                {getInitials(th.studentName)}
                              </span>
                              <div className="relative z-10 flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold truncate">
                                    {th.studentName}
                                  </span>
                                  {isThreadUnread ? (
                                    <motion.span
                                      animate={shouldAnimate ? { scale: [1, 1.1, 1] } : undefined}
                                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                                      className="px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[9.5px] font-black shrink-0 shadow-2xs"
                                    >
                                      Непрочитано
                                    </motion.span>
                                  ) : th.updatedAtMs > 0 ? (
                                    <span className="text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 shrink-0">
                                      {formatMessageClock(th.updatedAtMs)}
                                    </span>
                                  ) : null}
                                </div>
                                <div
                                  className={`text-[11px] truncate mt-0.5 ${
                                    isThreadUnread
                                      ? 'font-bold text-[#0E2954] dark:text-slate-100'
                                      : 'text-[#64748B] dark:text-slate-400'
                                  }`}
                                >
                                  {th.lastMessagePreview || 'В сети · начать диалог'}
                                </div>
                              </div>
                            </motion.button>
                          );
                        })
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.aside>
        )}

        {/* 2. 100% FULL-SCREEN ACTIVE CONVERSATION STAGE */}
        {hasSelectedChat && mobileShowFeed && (
        <motion.section
          key="active-chat-screen"
          initial={shouldAnimate ? { opacity: 0, x: 28, scale: 0.99 } : false}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={shouldAnimate ? { opacity: 0, x: 28, scale: 0.99 } : undefined}
          transition={SPRING_UI}
          onTouchStart={(e) => {
            if (e.touches.length !== 1 || selectionMode) return;
            const touch = e.touches[0];
            if (touch.clientX < 28) {
              backSwipeRef.current = {
                startX: touch.clientX,
                startY: touch.clientY,
                active: true,
              };
            }
          }}
          onTouchEnd={(e) => {
            const st = backSwipeRef.current;
            backSwipeRef.current = null;
            if (!st || !st.active || e.changedTouches.length !== 1) return;
            const touch = e.changedTouches[0];
            const dx = touch.clientX - st.startX;
            const dy = touch.clientY - st.startY;
            if (dx > 75 && Math.abs(dy) < 55) {
              setMobileShowFeed(false);
              setHasSelectedChat(false);
              setActiveTouchMsgId(null);
              setShowEmojiPicker(false);
              setShowInfoDrawer(false);
              exitSelectionMode();
            }
          }}
          className="flex flex-1 w-full h-full min-w-0 flex-col relative"
        >
          {/* Minimalist Telegram-Style Header with Short Unclipped Titles */}
          <header className="px-3 sm:px-6 py-3 border-b border-[#0E2954]/12 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md z-20 shrink-0">
            <div className="max-w-4xl mx-auto w-full flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <motion.button
                  type="button"
                  whileHover={shouldAnimate ? { x: -2, scale: 1.03 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.92 } : undefined}
                  onClick={() => {
                    setMobileShowFeed(false);
                    setHasSelectedChat(false);
                    setActiveTouchMsgId(null);
                    setShowEmojiPicker(false);
                    setShowInfoDrawer(false);
                  }}
                  aria-label="К списку чатов"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-full bg-white dark:bg-slate-800 border border-[#0E2954]/20 dark:border-slate-700 text-xs font-extrabold text-[#0E2954] dark:text-white cursor-pointer hover:bg-[#FFE135] dark:hover:bg-slate-700 transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Чаты</span>
                </motion.button>

                <motion.button
                  key={`avatar-${channelStorageKey}`}
                  type="button"
                  disabled={activeChannelTab !== 'direct'}
                  onClick={() => {
                    if (activeChannelTab !== 'direct') return;
                    if (ustazProfile && selectedDmStudentName) {
                      openStudentCard(
                        selectedDmStudentName,
                        selectedThreadAccountId || undefined
                      );
                    } else {
                      openStaffCard(
                        selectedUstazRecipient || DEFAULT_USTAZ_NAME,
                        false
                      );
                    }
                  }}
                  title={
                    activeChannelTab === 'direct'
                      ? 'Открыть карточку'
                      : undefined
                  }
                  initial={shouldAnimate ? { scale: 0.72, rotate: -10 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  whileHover={shouldAnimate ? { scale: 1.08, rotate: -4 } : undefined}
                  transition={SPRING_UI}
                  style={
                    activeChannelTab !== 'direct'
                      ? { backgroundColor: accentHex }
                      : undefined
                  }
                  className={`relative w-10 h-10 rounded-full border-2 border-[#0E2954] dark:border-amber-300 flex items-center justify-center shrink-0 text-xs font-black ${
                    activeChannelTab === 'direct' ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    activeChannelTab === 'direct' && ustazProfile && selectedThreadAccountId
                      ? getAvatarBg(selectedThreadAccountId, false)
                      : activeChannelTab === 'direct'
                        ? getAvatarBg(
                            selectedUstazRecipient || DEFAULT_USTAZ_NAME,
                            true,
                            activeDmStaffMeta.role
                          )
                        : 'text-[#0E2954] dark:bg-amber-400'
                  }`}
                >
                  {activeChannelTab === 'general' ? (
                    <MessagesSquare className="w-4 h-4" />
                  ) : activeChannelTab === 'broadcast' ? (
                    <Megaphone className="w-4 h-4" />
                  ) : ustazProfile && selectedDmStudentName ? (
                    getInitials(selectedDmStudentName)
                  ) : (
                    getInitials(selectedUstazRecipient || DEFAULT_USTAZ_NAME)
                  )}
                </motion.button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`title-${channelStorageKey}`}
                    initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
                    transition={{ duration: 0.16 }}
                    onClick={() => {
                      if (activeChannelTab !== 'direct') return;
                      if (ustazProfile && selectedDmStudentName) {
                        openStudentCard(
                          selectedDmStudentName,
                          selectedThreadAccountId || undefined
                        );
                      } else {
                        openStaffCard(
                          selectedUstazRecipient || DEFAULT_USTAZ_NAME,
                          false
                        );
                      }
                    }}
                    className={`min-w-0 ${
                      activeChannelTab === 'direct' ? 'cursor-pointer' : ''
                    }`}
                  >
                    <h2 className="font-display font-black text-sm sm:text-base leading-tight text-[#0E2954] dark:text-white whitespace-nowrap truncate">
                      {activeChannelTitle}
                    </h2>
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap mt-0.5 truncate">
                      {activeChannelSubtitle}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Clean 2-Button Utility Group */}
              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileHover={shouldAnimate ? { scale: 1.07 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                  onClick={() => {
                    setShowInChatSearch((v) => !v);
                    window.setTimeout(
                      () => inChatSearchInputRef.current?.focus(),
                      100
                    );
                  }}
                  title="Поиск по сообщениям"
                  aria-label="Поиск по сообщениям"
                  className={`min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    showInChatSearch
                      ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                      : 'bg-white dark:bg-slate-800 border-[#0E2954]/15 dark:border-slate-700 text-[#0E2954] dark:text-slate-300 hover:border-[#1D4ED8]'
                  }`}
                >
                  <motion.span
                    animate={shouldAnimate ? { rotate: showInChatSearch ? 90 : 0 } : undefined}
                    transition={SPRING_UI}
                    className="inline-flex"
                  >
                    <Search className="w-4 h-4" />
                  </motion.span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={shouldAnimate ? { scale: 1.07 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                  onClick={() => setShowInfoDrawer((v) => !v)}
                  title="Информация и медиа"
                  aria-label="Информация и медиа"
                  className={`min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    showInfoDrawer
                      ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                      : 'bg-white dark:bg-slate-800 border-[#0E2954]/15 dark:border-slate-700 text-[#0E2954] dark:text-slate-300 hover:border-[#1D4ED8]'
                  }`}
                >
                  {showInfoDrawer ? (
                    <PanelRightClose className="w-4 h-4" />
                  ) : (
                    <PanelRightOpen className="w-4 h-4" />
                  )}
                </motion.button>
              </div>
            </div>
          </header>

          {/* Student DM Ustaz Selector Strip */}
          {activeChannelTab === 'direct' &&
            !ustazProfile &&
            isLoggedIn &&
            mergedUstazList.length > 0 && (
              <div className="px-3 sm:px-6 py-2 border-b border-[#DCE8F5] dark:border-slate-800 bg-[#E5F6FE]/50 dark:bg-slate-900/80 z-10 shrink-0 overflow-hidden">
                <div className="max-w-4xl mx-auto flex items-center gap-2 min-w-0 text-xs">
                  <span className="font-bold text-[#0E2954] dark:text-slate-200 shrink-0">
                    Кому:
                  </span>
                  <div className="flex-1 min-w-0 max-w-sm">
                    <select
                      value={
                        mergedUstazList.includes(selectedUstazRecipient)
                          ? selectedUstazRecipient
                          : mergedUstazList[0]
                      }
                      onChange={(e) => setSelectedUstazRecipient(e.target.value)}
                      className="w-full min-w-0 max-w-full truncate px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#0E2954]/20 dark:border-slate-700 text-[#0E2954] dark:text-white text-xs font-bold focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {mergedUstazList.map((uName) => {
                        const meta = getStaffProfileMeta(uName);
                        return (
                          <option key={uName} value={uName}>
                            {meta.shortDisplayName}
                            {meta.subject ? ` · ${meta.subject}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>
            )}

          {/* Clean In-Chat Search Bar (No Filters) */}
          <AnimatePresence>
            {showInChatSearch && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                animate={{ opacity: 1, height: 'auto' }}
                exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                transition={{ duration: 0.16 }}
                className="overflow-hidden border-b border-[#DCE8F5] dark:border-slate-800 bg-[#FFFDF5] dark:bg-slate-900 z-10 shrink-0"
              >
                <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  <input
                    ref={inChatSearchInputRef}
                    type="text"
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    placeholder="Найти текст или автора..."
                    className="flex-1 text-xs sm:text-sm font-semibold bg-transparent text-[#0E2954] dark:text-white focus:outline-none"
                  />
                  {inChatSearchQuery && (
                    <span className="text-[11px] font-mono-tabular font-bold text-[#64748B] dark:text-slate-400 shrink-0">
                      {searchMatchIds.length > 0
                        ? `${activeSearchMatchIdx + 1} / ${searchMatchIds.length}`
                        : '0 совпадений'}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={searchMatchIds.length === 0}
                    onClick={() => stepSearchMatch(-1)}
                    aria-label="Предыдущее совпадение"
                    className="p-1.5 rounded-lg hover:bg-[#E5F6FE] dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={searchMatchIds.length === 0}
                    onClick={() => stepSearchMatch(1)}
                    aria-label="Следующее совпадение"
                    className="p-1.5 rounded-lg hover:bg-[#E5F6FE] dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowInChatSearch(false);
                      setInChatSearchQuery('');
                    }}
                    aria-label="Закрыть поиск"
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Local Pinned Message Strip (shown only when a message is explicitly pinned) */}
          <AnimatePresence>
            {activePinned && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0, y: -6 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
                className="px-4 sm:px-6 py-2 border-b border-[#DCE8F5] dark:border-slate-800 bg-[#FFFBEB]/90 dark:bg-slate-900/95 text-xs z-10 shrink-0"
              >
                <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToMessage(activePinned.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer hover:opacity-80"
                  >
                    <Pin className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span className="font-extrabold text-[#0E2954] dark:text-amber-300 shrink-0">
                      Закреплено:
                    </span>
                    <span className="truncate text-[#475569] dark:text-slate-300 font-medium">
                      {activePinned.senderName}: {activePinned.preview}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Открепить сообщение"
                    onClick={() =>
                      setPinnedByChannel((prev) => {
                        const next = { ...prev };
                        delete next[channelStorageKey];
                        writeStorageJson(PINS_STORAGE_KEY, next);
                        return next;
                      })
                    }
                    className="p-1 text-slate-400 hover:text-[#0E2954] cursor-pointer shrink-0"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Notices (Anonymous disabled / Quota / Action error) */}
          {anonymousDisabled && (
            <div className="m-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400 text-[#0E2954] dark:text-amber-100 space-y-2 z-10 max-w-4xl mx-auto w-[calc(100%-2rem)]">
              <div className="flex items-start gap-2">
                <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold">
                    Включите анонимный вход (Anonymous) в Firebase Console
                  </div>
                  <div className="opacity-80">
                    Authentication → Sign-in method → Anonymous → Enable.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={consoleLinks.authProvidersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#1D4ED8] text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Firebase Console
                </a>
                <button
                  type="button"
                  onClick={bootstrapChat}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-[#0E2954]/20 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Проверить
                </button>
              </div>
            </div>
          )}

          {quotaBlocked && (
            <div className="m-4 p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-center justify-between gap-2 text-xs z-10 max-w-4xl mx-auto w-[calc(100%-2rem)]">
              <span className="font-bold">
                Достигнут дневной лимит Firebase Firestore
              </span>
              <a
                href={consoleLinks.firestoreUpgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline shrink-0"
              >
                Открыть консоль
              </a>
            </div>
          )}

          {(initError || actionError) && (
            <div className="mx-auto mt-3 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between gap-2 z-10 max-w-4xl w-[calc(100%-2rem)]">
              <span>{initError || actionError}</span>
              <button
                type="button"
                onClick={
                  initError ? bootstrapChat : () => setActionError(null)
                }
                className="font-bold underline cursor-pointer shrink-0"
              >
                {initError ? 'Повторить' : 'Скрыть'}
              </button>
            </div>
          )}

          {/* FEED AREA (with Poster Theme Wash, Ambient Drifting Orbs & Twinkling Sparkles) */}
          <div className={`flex-1 min-h-0 relative overflow-hidden ${chatWallpaperCls}`}>
            {cs.wallpaper === 'sky' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-80"
                style={{ background: theme.washGradient }}
              />
            )}
            {cs.showOrbsAndSparkles && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-20 w-96 h-96 rounded-full opacity-50"
                  style={{ background: theme.glowColor }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-28 -right-24 w-80 h-80 rounded-full opacity-35"
                  style={{ background: theme.glowColor }}
                />
                {AMBIENT_SPARKLES.slice(0, 6).map((sp, spIdx) => (
                  <span
                    key={spIdx}
                    aria-hidden="true"
                    style={{
                      left: sp.left,
                      top: sp.top,
                      width: sp.size,
                      height: sp.size,
                      backgroundColor: accentHex,
                    }}
                    className="pointer-events-none absolute rounded-full opacity-30"
                  />
                ))}
              </>
            )}
            {cs.wallpaper === 'sky' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.06]"
                style={{
                  backgroundImage:
                    'radial-gradient(#0E2954 1.1px, transparent 1.1px)',
                  backgroundSize: '22px 22px',
                }}
              />
            )}
            {cs.showWatermark && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.05] dark:opacity-[0.04]"
              >
                <AtfalLogoEmblem size="lg" className="scale-150" />
              </div>
            )}

            {isInitializing ? (
              <div className="relative z-10 h-full flex flex-col items-center justify-center gap-3 text-[#475569] dark:text-slate-400">
                <motion.div
                  animate={shouldAnimate ? { rotate: 360 } : undefined}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  className="w-7 h-7 rounded-full border-[3px] border-[#1D4ED8] border-t-transparent"
                />
                <span className="text-xs font-bold">
                  Открываем мессенджер класса {className}...
                </span>
              </div>
            ) : activeChannelTab === 'direct' && !isLoggedIn ? (
              <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                <motion.div
                  initial={shouldAnimate ? { scale: 0.85, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING_UI}
                  style={{ backgroundColor: accentHex }}
                  className="w-14 h-14 rounded-2xl border-2 border-[#0E2954] text-[#0E2954] flex items-center justify-center shadow-sm"
                >
                  <Lock className="w-6 h-6" />
                </motion.div>
                <h4 className="font-display font-black text-base text-[#0E2954] dark:text-white">
                  Личные сообщения защищены паролем
                </h4>
                <p className="text-xs text-[#475569] dark:text-slate-300 max-w-sm leading-relaxed">
                  Войдите под своим именем и личным паролем ученика {className}, чтобы вести приватный диалог и отправлять голосовые устазам.
                </p>
                <motion.button
                  type="button"
                  whileHover={shouldAnimate ? { scale: 1.04 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
                  onClick={() => openLoginModal('student')}
                  style={{ backgroundColor: accentHex }}
                  className="px-5 py-2.5 rounded-full border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  Войти в аккаунт ученика
                </motion.button>
              </div>
            ) : (
              <div
                ref={feedScrollRef}
                onScroll={handleFeedScroll}
                onClick={() => {
                  setActiveTouchMsgId(null);
                  setShowEmojiPicker(false);
                  setShowAttachMenu(false);
                }}
                className="relative z-10 h-full overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y px-4 sm:px-8 pt-6 pb-8"
              >
                <div className="max-w-4xl mx-auto w-full min-h-full flex flex-col overflow-x-clip">
                {activeFeedMessages.length === 0 ? (
                  <motion.div
                    initial={shouldAnimate ? { opacity: 0, scale: 0.94 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={SPRING_UI}
                    className="flex-1 flex flex-col items-center justify-center text-center text-xs text-[#475569] dark:text-slate-400 space-y-2 px-4"
                  >
                    <motion.div
                      animate={shouldAnimate ? { y: [0, -7, 0], rotate: [0, -3, 3, 0] } : undefined}
                      transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <AtfalLogoEmblem size="md" />
                    </motion.div>
                    <span className="font-extrabold text-sm text-[#0E2954] dark:text-slate-200">
                      {activeChannelTab === 'broadcast'
                        ? `Объявлений для ${className} пока нет`
                        : 'Сообщений пока нет'}
                    </span>
                    <span>
                      Напишите первое сообщение или запишите голосовую заметку ниже.
                    </span>
                  </motion.div>
                ) : (
                  <AnimatePresence initial={false}>
                    {activeFeedMessages.map((msg, idx) => {
                      const prev =
                        idx > 0 ? activeFeedMessages[idx - 1] : null;
                      const next =
                        idx < activeFeedMessages.length - 1
                          ? activeFeedMessages[idx + 1]
                          : null;

                      const showDayDivider =
                        !prev ||
                        getDayKey(prev.createdAtMs) !==
                          getDayKey(msg.createdAtMs);
                      const isFirstInGroup =
                        showDayDivider ||
                        !prev ||
                        prev.senderAccountId !== msg.senderAccountId ||
                        prev.senderName !== msg.senderName ||
                        msg.createdAtMs - prev.createdAtMs >= 180000;
                      const isLastInGroup =
                        !next ||
                        getDayKey(next.createdAtMs) !==
                          getDayKey(msg.createdAtMs) ||
                        next.senderAccountId !== msg.senderAccountId ||
                        next.senderName !== msg.senderName ||
                        next.createdAtMs - msg.createdAtMs >= 180000;

                      const isStaff = msg.senderRole === 'ustaz';
                      const showActions = activeTouchMsgId === msg.id;
                      const isHighlighted = highlightedMsgId === msg.id;
                      const reactionEmoji = localReactions[msg.id];
                      const openUpward =
                        idx >= activeFeedMessages.length - 2 &&
                        activeFeedMessages.length > 2;
                      const msgThreadId =
                        'threadId' in msg ? msg.threadId : undefined;
                      const activeBurstsForMsg = reactionBursts.filter(
                        (b) => b.msgId === msg.id
                      );
                      const actionPayload = {
                        id: msg.id,
                        senderName: msg.senderName,
                        senderRole: msg.senderRole,
                        senderAccountId: msg.senderAccountId,
                        senderUid: msg.senderUid,
                        createdAtMs: msg.createdAtMs,
                        text: msg.text,
                        audioDataUrl: msg.audioDataUrl,
                        imageDataUrl: msg.imageDataUrl,
                        canEdit: msg.canEdit,
                        canDelete: msg.canDelete,
                        isMine: msg.isMine,
                        threadId: msgThreadId,
                      };

                      const fullActionPayload: TelegramActionPayload = {
                        ...actionPayload,
                        previewText: getReadablePreview(
                          msg.text,
                          Boolean(msg.audioDataUrl),
                          Boolean(msg.imageDataUrl)
                        ),
                      };

                      const isMenuOpenForMsg =
                        ctxMenuMsg?.id === msg.id || showActions;

                      const insideDotsButton = (
                        <motion.button
                          type="button"
                          whileHover={shouldAnimate ? { scale: 1.15 } : undefined}
                          whileTap={shouldAnimate ? { scale: 0.85 } : undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTouchMsgId(null);
                            setCtxMenuMsg(fullActionPayload);
                          }}
                          aria-label="Действия с сообщением"
                          title="Действия с сообщением"
                          className={`w-6 h-6 -mr-1 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            isMenuOpenForMsg
                              ? 'bg-[#FFE135] text-[#0E2954] shadow-2xs'
                              : 'text-[#0E2954]/55 dark:text-slate-300/75 hover:bg-[#0E2954]/10 dark:hover:bg-white/10 hover:text-[#0E2954] dark:hover:text-white'
                          }`}
                        >
                          <motion.span
                            animate={
                              shouldAnimate
                                ? { rotate: isMenuOpenForMsg ? 90 : 0 }
                                : undefined
                            }
                            transition={SPRING_UI}
                            className="inline-flex"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </motion.span>
                        </motion.button>
                      );

                      if (activeChannelTab === 'broadcast') {
                        return (
                          <motion.div
                            key={msg.id}
                            data-day-label={formatDayDivider(msg.createdAtMs)}
                            ref={(el) => {
                              msgNodeMapRef.current[msg.id] = el;
                            }}
                            initial={
                              shouldAnimate
                                ? { opacity: 0, y: 18, scale: 0.94, rotate: -0.6 }
                                : false
                            }
                            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                            exit={
                              shouldAnimate
                                ? { opacity: 0, scale: 0.88 }
                                : undefined
                            }
                            transition={SPRING_BUBBLE}
                            className={`relative ${showActions ? 'z-50' : 'z-10'}`}
                          >
                            {cs.showDayDividers && showDayDivider && (
                              <motion.div
                                initial={shouldAnimate ? { opacity: 0, scale: 0.9 } : false}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={SPRING_UI}
                                className="py-4 flex items-center justify-center gap-3 max-w-2xl mx-auto"
                              >
                                <motion.div
                                  initial={shouldAnimate ? { scaleX: 0 } : false}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: 0.45 }}
                                  className="flex-1 h-px origin-right bg-[#0E2954]/12 dark:bg-slate-700"
                                />
                                <span className="px-3.5 py-1 rounded-full bg-[#FFFDF5]/95 dark:bg-slate-800 border border-[#0E2954]/15 text-[11px] font-bold text-[#0E2954] dark:text-slate-300 shadow-2xs shrink-0">
                                  {formatDayDivider(msg.createdAtMs)}
                                </span>
                                <motion.div
                                  initial={shouldAnimate ? { scaleX: 0 } : false}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: 0.45 }}
                                  className="flex-1 h-px origin-left bg-[#0E2954]/12 dark:bg-slate-700"
                                />
                              </motion.div>
                            )}
                            {cs.showUnreadDivider && msg.id === firstUnreadMsgId && feedUnreadDivider && (
                              <motion.div
                                initial={shouldAnimate ? { opacity: 0, scale: 0.88 } : false}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={SPRING_UI}
                                className="my-3.5 flex items-center gap-2.5 max-w-2xl mx-auto"
                              >
                                <div className="flex-1 h-px bg-[#1D4ED8]/35 dark:bg-sky-400/35" />
                                <motion.button
                                  type="button"
                                  animate={shouldAnimate ? { scale: [1, 1.04, 1] } : undefined}
                                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                                  onClick={() => setFeedUnreadDivider(null)}
                                  className="px-3.5 py-1 rounded-full bg-[#1D4ED8] dark:bg-sky-500 text-white text-[11px] font-extrabold shadow-sm inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
                                >
                                  <span>
                                    Непрочитанные сообщения ({feedUnreadDivider.count})
                                  </span>
                                  <X className="w-3 h-3 opacity-80" />
                                </motion.button>
                                <div className="flex-1 h-px bg-[#1D4ED8]/35 dark:bg-sky-400/35" />
                              </motion.div>
                            )}
                            <div
                              data-msg-id={msg.id}
                              className={`transition-all duration-300 ${
                                evaporatingMsgIds.has(msg.id)
                                  ? 'opacity-0 scale-95 pointer-events-none'
                                  : 'opacity-100 scale-100'
                              }`}
                            >
                              <TelegramSwipeMessageRow
                                isMine={true}
                                canReply={false}
                                quickReactEmoji={cs.defaultDoubleTapEmoji || '❤️'}
                                selectionMode={selectionMode}
                                isSelected={selectedMsgIds.has(msg.id)}
                                disabled={evaporatingMsgIds.has(msg.id)}
                                onToggleSelect={() => toggleSelectMsg(msg.id)}
                                onSwipeReply={() => {}}
                                onSwipeReact={() =>
                                  toggleReaction(msg.id, cs.defaultDoubleTapEmoji || '❤️')
                                }
                                onLongPress={() => setCtxMenuMsg({ ...fullActionPayload, isMine: true })}
                                onContextMenuOpen={() => setCtxMenuMsg({ ...fullActionPayload, isMine: true })}
                              >
                                <motion.div
                                  data-msg-bubble="true"
                                  whileHover={shouldAnimate ? { y: -2 } : undefined}
                                  transition={{ duration: 0.16 }}
                                  onDoubleClick={() => {
                                    if (cs.doubleTapHeart) {
                                      toggleReaction(msg.id, cs.defaultDoubleTapEmoji);
                                    }
                                  }}
                                  className={`group relative max-w-2xl mx-auto my-2.5 rounded-2xl border bg-[#FFFDF5] dark:bg-[#152238] px-4 py-3.5 transition-shadow shadow-2xs ${
                                    isHighlighted
                                      ? 'border-[#F59E0B] ring-4 ring-[#FFE135]/60'
                                      : 'border-[#0E2954]/20 dark:border-slate-700'
                                  }`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                      <span className="text-xs font-black text-[#1D4ED8] dark:text-sky-300">
                                        {msg.senderName}
                                      </span>
                                      <div className="relative flex items-center gap-1.5">
                                        <motion.button
                                          type="button"
                                          whileHover={shouldAnimate ? { scale: 1.12 } : undefined}
                                          whileTap={shouldAnimate ? { scale: 0.86 } : undefined}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveTouchMsgId(null);
                                            setCtxMenuMsg({
                                              ...fullActionPayload,
                                              isMine: true,
                                            });
                                          }}
                                          aria-label="Действия с сообщением"
                                          title="Действия с сообщением"
                                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                                            isMenuOpenForMsg
                                              ? 'bg-[#FFE135] text-[#0E2954]'
                                              : 'text-[#0E2954]/55 dark:text-slate-400 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 hover:text-[#0E2954]'
                                          }`}
                                        >
                                          <motion.span
                                            animate={
                                              shouldAnimate
                                                ? { rotate: isMenuOpenForMsg ? 90 : 0 }
                                                : undefined
                                            }
                                            transition={SPRING_UI}
                                            className="inline-flex"
                                          >
                                            <MoreVertical className="w-4 h-4" />
                                          </motion.span>
                                        </motion.button>
                                      </div>
                                    </div>
                                    {renderBubbleContent({
                                      rawText: msg.text,
                                      imageDataUrl: msg.imageDataUrl,
                                      audioDataUrl: msg.audioDataUrl,
                                      audioDurationSec: msg.audioDurationSec,
                                      isMine: false,
                                      isStaff: true,
                                      timestampMs: msg.createdAtMs,
                                      editedAtMs: msg.editedAtMs,
                                      reactionEmoji,
                                      msgId: msg.id,
                                    })}
                                    {activeBurstsForMsg.map((burst) => (
                                      <FloatingReactionBurst
                                        key={burst.id}
                                        burst={burst}
                                        alignRight={true}
                                      />
                                    ))}
                                </motion.div>
                              </TelegramSwipeMessageRow>
                            </div>
                          </motion.div>
                        );
                      }

                      return (
                        <motion.div
                          key={msg.id}
                          data-day-label={formatDayDivider(msg.createdAtMs)}
                          ref={(el) => {
                            msgNodeMapRef.current[msg.id] = el;
                          }}
                          initial={
                            shouldAnimate
                              ? {
                                  opacity: 0,
                                  y: 16,
                                  x: msg.isMine ? 16 : -16,
                                  scale: 0.92,
                                  rotate: msg.isMine ? 1.2 : -1.2,
                                }
                              : false
                          }
                          animate={{ opacity: 1, y: 0, x: 0, scale: 1, rotate: 0 }}
                          exit={
                            shouldAnimate
                              ? {
                                  opacity: 0,
                                  scale: 0.85,
                                  x: msg.isMine ? 18 : -18,
                                  transition: { duration: 0.16 },
                                }
                              : undefined
                          }
                          transition={SPRING_BUBBLE}
                          className={`relative ${showActions ? 'z-50' : 'z-10'}`}
                        >
                          {cs.showDayDividers && showDayDivider && (
                            <motion.div
                              initial={shouldAnimate ? { opacity: 0, scale: 0.9 } : false}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={SPRING_UI}
                              className="py-4 flex items-center justify-center gap-3"
                            >
                              <motion.div
                                initial={shouldAnimate ? { scaleX: 0 } : false}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.45 }}
                                className="flex-1 h-px origin-right bg-[#0E2954]/12 dark:bg-slate-700"
                              />
                              <span className="px-3.5 py-1 rounded-full bg-[#FFFDF5]/95 dark:bg-slate-800/90 border border-[#0E2954]/15 dark:border-slate-700 text-[11px] font-bold text-[#0E2954] dark:text-slate-300 shadow-2xs shrink-0">
                                {formatDayDivider(msg.createdAtMs)}
                              </span>
                              <motion.div
                                initial={shouldAnimate ? { scaleX: 0 } : false}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.45 }}
                                className="flex-1 h-px origin-left bg-[#0E2954]/12 dark:bg-slate-700"
                              />
                            </motion.div>
                          )}
                          {cs.showUnreadDivider && msg.id === firstUnreadMsgId && feedUnreadDivider && (
                            <motion.div
                              initial={shouldAnimate ? { opacity: 0, scale: 0.88 } : false}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={SPRING_UI}
                              className="my-3.5 flex items-center gap-2.5"
                            >
                              <div className="flex-1 h-px bg-[#1D4ED8]/35 dark:bg-sky-400/35" />
                              <motion.button
                                type="button"
                                animate={shouldAnimate ? { scale: [1, 1.04, 1] } : undefined}
                                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                                onClick={() => setFeedUnreadDivider(null)}
                                className="px-3.5 py-1 rounded-full bg-[#1D4ED8] dark:bg-sky-500 text-white text-[11px] font-extrabold shadow-sm inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
                              >
                                <span>
                                  Непрочитанные сообщения ({feedUnreadDivider.count})
                                </span>
                                <X className="w-3 h-3 opacity-80" />
                              </motion.button>
                              <div className="flex-1 h-px bg-[#1D4ED8]/35 dark:bg-sky-400/35" />
                            </motion.div>
                          )}

                          <TelegramSwipeMessageRow
                            isMine={msg.isMine}
                            canReply={isLoggedIn}
                            quickReactEmoji={cs.defaultDoubleTapEmoji || '❤️'}
                            selectionMode={selectionMode}
                            isSelected={selectedMsgIds.has(msg.id)}
                            disabled={evaporatingMsgIds.has(msg.id)}
                            onToggleSelect={() => toggleSelectMsg(msg.id)}
                            onSwipeReply={() =>
                              handleStartReply(
                                msg.id,
                                msg.senderName,
                                msg.text,
                                Boolean(msg.audioDataUrl),
                                Boolean(msg.imageDataUrl)
                              )
                            }
                            onSwipeReact={() =>
                              toggleReaction(msg.id, cs.defaultDoubleTapEmoji || '❤️')
                            }
                            onLongPress={() => setCtxMenuMsg(fullActionPayload)}
                            onContextMenuOpen={() => setCtxMenuMsg(fullActionPayload)}
                          >
                          <div
                            data-msg-id={msg.id}
                            className={`group flex items-end gap-2.5 transition-all duration-300 ${
                              evaporatingMsgIds.has(msg.id)
                                ? 'opacity-0 scale-95 pointer-events-none'
                                : 'opacity-100 scale-100'
                            } ${
                              msg.isMine ? 'justify-end' : 'justify-start'
                            } ${
                              isFirstInGroup
                                ? cs.density === 'compact'
                                  ? 'mt-2'
                                  : cs.density === 'spacious'
                                    ? 'mt-6'
                                    : 'mt-4'
                                : cs.density === 'compact'
                                  ? 'mt-0.5'
                                  : cs.density === 'spacious'
                                    ? 'mt-2.5'
                                    : 'mt-1.5'
                            }`}
                          >
                            {!msg.isMine && cs.showAvatars && (
                              <div className="w-8 shrink-0">
                                {isLastInGroup && (
                                  <motion.button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (isStaff) {
                                        openStaffCard(msg.senderName, true);
                                      } else {
                                        openStudentCard(
                                          msg.senderName,
                                          msg.senderAccountId
                                        );
                                      }
                                    }}
                                    title="Открыть карточку"
                                    aria-label={`Открыть карточку: ${msg.senderName}`}
                                    whileHover={shouldAnimate ? { scale: 1.15, rotate: -6 } : undefined}
                                    whileTap={shouldAnimate ? { scale: 0.92 } : undefined}
                                    transition={SPRING_UI}
                                    className={`w-8 h-8 rounded-full border border-[#0E2954]/50 text-[11px] font-extrabold flex items-center justify-center shadow-2xs cursor-pointer ${getAvatarBg(
                                      msg.senderAccountId || msg.senderName,
                                      isStaff,
                                      isStaff
                                        ? getStaffProfileMeta(msg.senderName).role
                                        : undefined
                                    )}`}
                                  >
                                    {getInitials(msg.senderName)}
                                  </motion.button>
                                )}
                              </div>
                            )}

                            <div
                              className={`relative flex flex-col ${
                                cs.bubbleWidth === 'wide'
                                  ? 'max-w-[92%] sm:max-w-[85%]'
                                  : 'max-w-[82%] sm:max-w-[70%]'
                              } min-w-0`}
                            >
                              {(() => {
                                const msgParsed = parseReplyQuotedText(msg.text);
                                const msgCard = msgParsed.body
                                  ? parseRichCard(msgParsed.body)
                                  : null;
                                const isStandaloneCard = Boolean(
                                  msgCard &&
                                    msgCard.kind !== 'subject' &&
                                    !msg.imageDataUrl &&
                                    !msg.audioDataUrl &&
                                    !msgParsed.quoteAuthor
                                );
                                const msgStaffMeta = isStaff
                                  ? getStaffProfileMeta(msg.senderName)
                                  : null;
                                const senderDisplay = msgStaffMeta
                                  ? msgStaffMeta.shortDisplayName
                                  : msg.senderName;
                                return (
                              <motion.div
                                data-msg-bubble="true"
                                whileHover={shouldAnimate ? { y: -1.5, scale: 1.008 } : undefined}
                                transition={{ duration: 0.14 }}
                                onDoubleClick={() => {
                                  if (cs.doubleTapHeart) {
                                    toggleReaction(msg.id, cs.defaultDoubleTapEmoji);
                                  }
                                }}
                                className={`relative transition-shadow min-w-0 ${
                                  isStandaloneCard
                                    ? `p-0 bg-transparent border-0 ${
                                        isHighlighted
                                          ? 'ring-4 ring-[#FFE135]/70 rounded-2xl'
                                          : ''
                                      }`
                                    : `${
                                        cs.density === 'compact'
                                          ? 'px-3 py-1.5'
                                          : cs.density === 'spacious'
                                            ? 'px-4 py-3.5'
                                            : 'px-3.5 sm:px-4 py-2.5'
                                      } border ${
                                        isHighlighted
                                          ? 'border-[#F59E0B] ring-4 ring-[#FFE135]/70'
                                          : msg.isMine
                                            ? 'border-[#1D4ED8]/35 dark:border-sky-400/40'
                                            : 'border-[#0E2954]/15 dark:border-slate-700'
                                      } ${
                                        msg.isMine
                                          ? `bg-gradient-to-b from-[#D5F0FD] via-[#E9F8FF] to-[#DCF3FE] dark:from-[#173663] dark:to-[#13294B] text-[#0E2954] dark:text-slate-100 ${
                                              cs.bubbleStyle === 'pill'
                                                ? 'rounded-[26px]'
                                                : cs.bubbleStyle === 'compact'
                                                  ? 'rounded-[12px]'
                                                  : 'rounded-[20px]'
                                            } ${
                                              isLastInGroup ? 'rounded-br-[6px]' : ''
                                            }`
                                          : `bg-[#FFFDF5] dark:bg-[#162238] text-[#0E2954] dark:text-slate-100 ${
                                              cs.bubbleStyle === 'pill'
                                                ? 'rounded-[26px]'
                                                : cs.bubbleStyle === 'compact'
                                                  ? 'rounded-[12px]'
                                                  : 'rounded-[20px]'
                                            } ${
                                              isLastInGroup ? 'rounded-bl-[6px]' : ''
                                            }`
                                      }`
                                }`}
                              >
                                {!msg.isMine && isFirstInGroup && cs.showSenderNames && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (isStaff) {
                                        openStaffCard(msg.senderName, true);
                                      } else {
                                        openStudentCard(
                                          msg.senderName,
                                          msg.senderAccountId
                                        );
                                      }
                                    }}
                                    className={`flex items-baseline gap-1.5 cursor-pointer hover:underline ${
                                      isStandaloneCard ? 'mb-1 px-1' : 'mb-0.5'
                                    }`}
                                  >
                                    <span
                                      className={`text-[12px] font-extrabold truncate ${getSenderNameColor(
                                        msg.senderAccountId || msg.senderName,
                                        isStaff,
                                        msgStaffMeta?.role
                                      )}`}
                                    >
                                      {senderDisplay}
                                    </span>
                                    {msgStaffMeta?.subject && (
                                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0 truncate max-w-[120px]">
                                        {msgStaffMeta.subject}
                                      </span>
                                    )}
                                  </button>
                                )}

                                {renderBubbleContent({
                                  rawText: msg.text,
                                  imageDataUrl: msg.imageDataUrl,
                                  audioDataUrl: msg.audioDataUrl,
                                  audioDurationSec: msg.audioDurationSec,
                                  isMine: msg.isMine,
                                  isStaff,
                                  timestampMs: msg.createdAtMs,
                                  editedAtMs: msg.editedAtMs,
                                  reactionEmoji,
                                  msgId: msg.id,
                                  actionsTrigger: insideDotsButton,
                                })}
                                {activeBurstsForMsg.map((burst) => (
                                  <FloatingReactionBurst
                                    key={burst.id}
                                    burst={burst}
                                    alignRight={msg.isMine}
                                  />
                                ))}
                              </motion.div>
                                );
                              })()}

                              <AnimatePresence>
                                {showActions &&
                                  renderMessageDropdownMenu(
                                    actionPayload,
                                    openUpward
                                  )}
                              </AnimatePresence>
                            </div>
                          </div>
                          </TelegramSwipeMessageRow>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                )}
                </div>
              </div>
            )}

            {/* Floating Telegram-style Date Pill (outside scroll container to prevent layout shift / flicker) */}
            <AnimatePresence>
              {floatingDateVisible && floatingDateLabel && !isInitializing && (
                <motion.div
                  initial={shouldAnimate ? { opacity: 0, y: -8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30"
                >
                  <span className="inline-block px-3.5 py-1 rounded-full bg-[#0E2954]/92 dark:bg-slate-800/95 text-white text-[11px] font-bold shadow-md border border-white/15 whitespace-nowrap">
                    {floatingDateLabel}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Floating Scroll-to-Bottom Button */}
            <AnimatePresence>
              {showScrollBottomBtn && !isInitializing && (
                <motion.button
                  type="button"
                  initial={
                    shouldAnimate
                      ? { opacity: 0, scale: 0.6, y: 16 }
                      : false
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                    shouldAnimate
                      ? { opacity: 0, scale: 0.6, y: 16 }
                      : undefined
                  }
                  whileHover={shouldAnimate ? { scale: 1.12 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.88 } : undefined}
                  transition={SPRING_UI}
                  onClick={() => scrollFeedToBottom(true)}
                  title={
                    unseenScrolledCount > 0
                      ? `Новых непрочитанных сообщений: ${unseenScrolledCount}`
                      : 'Вниз к последним сообщениям'
                  }
                  aria-label="К новым сообщениям"
                  style={{ backgroundColor: accentHex }}
                  className="absolute bottom-4 right-4 z-20 w-10 h-10 rounded-full border-2 border-[#0E2954] text-[#0E2954] shadow-md flex items-center justify-center cursor-pointer"
                >
                  <motion.span
                    animate={shouldAnimate ? { y: [0, 3, 0] } : undefined}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-flex"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </motion.span>
                  {unseenScrolledCount > 0 && (
                    <motion.span
                      animate={shouldAnimate ? { scale: [1, 1.18, 1] } : undefined}
                      transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute -top-2 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-black font-mono-tabular flex items-center justify-center border border-white"
                    >
                      {unseenScrolledCount}
                    </motion.span>
                  )}
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* Multi-Select Action Bar OR Composer Dock */}
          {selectionMode ? (
            <div className="relative z-40 px-3 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
              <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={exitSelectionMode}
                    aria-label="Отменить выбор"
                    className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <span className="text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-white truncate">
                    Выбрано: {selectedMsgIds.size}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleBulkCopy}
                    title="Копировать"
                    aria-label="Копировать выбранные"
                    className="h-9 px-2.5 sm:px-3 rounded-full bg-[#E5F6FE] dark:bg-slate-800 border border-[#1D4ED8]/30 text-[#0E2954] dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#D0ECFC] dark:hover:bg-slate-700"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Копия</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkBookmark}
                    title="В закладки"
                    aria-label="Добавить выбранные в закладки"
                    className="h-9 px-2.5 sm:px-3 rounded-full bg-[#FEF3C7] dark:bg-amber-950/50 border border-amber-400/50 text-[#92400E] dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Закладки</span>
                  </button>
                  {isLoggedIn && (
                    <button
                      type="button"
                      onClick={() => setForwardQueue(selectedPayloads)}
                      title="Переслать"
                      aria-label="Переслать выбранные"
                      className="h-9 px-2.5 sm:px-3 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Forward className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Переслать</span>
                    </button>
                  )}
                  {selectedPayloads.some((m) => m.canDelete) && (
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      title="Удалить выбранные"
                      aria-label="Удалить выбранные"
                      className="h-9 px-2.5 sm:px-3 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-400/50 text-rose-600 dark:text-rose-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Удалить</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            !isInitializing &&
            !(activeChannelTab === 'direct' && !isLoggedIn) &&
            renderComposerArea(
              activeChannelTab === 'broadcast'
                ? 'Объявление...'
                : 'Сообщение...'
            )
          )}
        </motion.section>
        )}
        </AnimatePresence>

        {/* 3. RIGHT COLLAPSIBLE INFO & MEDIA DRAWER */}
        <AnimatePresence>
          {showInfoDrawer && (
            <>
              <motion.div
                key="info-drawer-scrim"
                initial={shouldAnimate ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                exit={shouldAnimate ? { opacity: 0 } : undefined}
                transition={{ duration: 0.16 }}
                onClick={() => setShowInfoDrawer(false)}
                className="fixed inset-0 z-[55] bg-[#0B1528]/40 md:hidden"
              />
              <motion.aside
                key="info-drawer-panel"
                initial={shouldAnimate ? { opacity: 0, x: 36 } : false}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldAnimate ? { opacity: 0, x: 36 } : undefined}
                transition={SPRING_UI}
                className="fixed md:static inset-y-0 right-0 z-[60] w-full max-w-xs sm:w-80 shrink-0 flex flex-col border-l-2 border-[#0E2954]/15 dark:border-slate-800 bg-[#FFFDF5] dark:bg-[#0E182B] shadow-2xl md:shadow-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
              >
              <div className="px-4 py-3 border-b-2 border-[#DCE8F5] dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-black text-sm">
                  <Info className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                  <span>Инфо и медиа</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInfoDrawer(false)}
                  aria-label="Закрыть панель информации"
                  className="p-1.5 rounded-xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Sub-tabs */}
              <div className="p-2 border-b border-[#DCE8F5] dark:border-slate-800 grid grid-cols-4 gap-1 bg-[#E5F6FE]/50 dark:bg-slate-900">
                {(
                  [
                    { id: 'info', label: 'Люди' },
                    {
                      id: 'photos',
                      label: `Фото (${photoFeedMessages.length})`,
                    },
                    {
                      id: 'voice',
                      label: `Голос (${voiceFeedMessages.length})`,
                    },
                    {
                      id: 'bookmarks',
                      label: `Закл. (${bookmarkedFeedMessages.length})`,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInfoDrawerTab(t.id)}
                    style={
                      infoDrawerTab === t.id
                        ? { backgroundColor: accentHex }
                        : undefined
                    }
                    className={`py-1.5 px-1.5 rounded-xl text-[10.5px] font-extrabold cursor-pointer transition-colors truncate ${
                      infoDrawerTab === t.id
                        ? 'text-[#0E2954] border border-[#0E2954]/50'
                        : 'text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {infoDrawerTab === 'info' && (
                  <>
                    <div className="p-3 rounded-2xl bg-[#E5F6FE]/70 dark:bg-slate-800/80 border border-[#0E2954]/15 space-y-2">
                      <div className="text-xs font-black text-[#0E2954] dark:text-white">
                        {activeChannelTitle}
                      </div>
                      <div className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed">
                        {activeChannelSubtitle}. Всего сообщений:{' '}
                        <span className="font-mono-tabular font-bold">
                          {activeFeedMessages.length}
                        </span>
                        , голосовых:{' '}
                        <span className="font-mono-tabular font-bold">
                          {voiceFeedMessages.length}
                        </span>
                        .
                      </div>
                      {onToggleSound && (
                        <button
                          type="button"
                          onClick={onToggleSound}
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#0E2954]/15 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-[#0E2954] dark:text-slate-200 cursor-pointer hover:border-[#1D4ED8]"
                        >
                          <span className="flex items-center gap-2">
                            {enableSound ? (
                              <Volume2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                            ) : (
                              <VolumeX className="w-4 h-4 text-slate-400" />
                            )}
                            <span>Звуки чата</span>
                          </span>
                          <span className="text-[11px] text-[#1D4ED8] dark:text-sky-300">
                            {enableSound ? 'Вкл' : 'Выкл'}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Наставники и руководство ({mergedUstazList.length})</span>
                      </div>
                      <div className="space-y-1">
                        {mergedUstazList.map((uName) => {
                          const meta = getStaffProfileMeta(uName);
                          return (
                            <button
                              key={uName}
                              type="button"
                              onClick={() => openStaffCard(uName, true)}
                              className="w-full text-left px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 hover:border-[#1D4ED8] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                            >
                              <span
                                className={`w-7 h-7 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                  uName,
                                  true,
                                  meta.role
                                )}`}
                              >
                                {getInitials(uName)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[#0E2954] dark:text-white">
                                  {meta.shortDisplayName}
                                </span>
                                <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                  {meta.subject
                                    ? `${meta.roleLabel} · ${meta.subject}`
                                    : meta.roleLabel}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        <Users className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Ученики {className} ({CLASS_5M_STUDENT_ACCOUNTS.length})</span>
                      </div>
                      <div className="space-y-1">
                        {CLASS_5M_STUDENT_ACCOUNTS.map((stu) => {
                          const canMessage =
                            Boolean(ustazProfile) &&
                            activeStudentAccountSet.has(stu.id);
                          return (
                            <button
                              key={stu.id}
                              type="button"
                              onClick={() => openStudentCard(stu.name, stu.id)}
                              className="w-full text-left px-2.5 py-1.5 rounded-xl border border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#E5F6FE] dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                    stu.id,
                                    false
                                  )}`}
                                >
                                  {getInitials(stu.name)}
                                </span>
                                <span className="truncate">{stu.name}</span>
                              </span>
                              {canMessage && (
                                <span className="text-[10px] text-[#1D4ED8] dark:text-sky-300 shrink-0">
                                  Профиль
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {infoDrawerTab === 'photos' && (
                  <div className="space-y-2.5">
                    {photoFeedMessages.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#64748B] dark:text-slate-400">
                        В этом чате ещё нет фотографий.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {photoFeedMessages.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-2xl overflow-hidden bg-white dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 flex flex-col"
                          >
                            {m.imageDataUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImageUrl(m.imageDataUrl!)}
                                className="block w-full aspect-square overflow-hidden cursor-zoom-in"
                              >
                                <img
                                  src={m.imageDataUrl}
                                  alt={m.senderName}
                                  className="w-full h-full object-cover hover:scale-105 transition-transform"
                                />
                              </button>
                            )}
                            <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[10px]">
                              <span className="font-bold truncate">
                                {m.senderName.split(' ')[0]}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  jumpToMessage(m.id);
                                  setShowInfoDrawer(false);
                                }}
                                className="text-[#1D4ED8] dark:text-sky-300 font-extrabold hover:underline cursor-pointer shrink-0"
                              >
                                К сообщ.
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {infoDrawerTab === 'voice' && (
                  <div className="space-y-2.5">
                    {voiceFeedMessages.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#64748B] dark:text-slate-400">
                        В этом чате ещё нет голосовых записей.
                      </div>
                    ) : (
                      voiceFeedMessages.map((m) => (
                        <div
                          key={m.id}
                          className="p-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold truncate">
                              {m.senderName}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                jumpToMessage(m.id);
                                setShowInfoDrawer(false);
                              }}
                              className="text-[#1D4ED8] dark:text-sky-300 font-bold hover:underline cursor-pointer shrink-0"
                            >
                              Перейти
                            </button>
                          </div>
                          {m.audioDataUrl && (
                            <VoiceBubblePlayer
                              audioDataUrl={m.audioDataUrl}
                              durationSec={m.audioDurationSec}
                              isMine={m.isMine}
                              isUstaz={m.senderRole === 'ustaz'}
                              frameColorHex={accentHex}
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {infoDrawerTab === 'bookmarks' && (
                  <div className="space-y-2">
                    {bookmarkedFeedMessages.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#64748B] dark:text-slate-400">
                        Нажмите на иконку закладки у любого сообщения, чтобы сохранить его здесь.
                      </div>
                    ) : (
                      bookmarkedFeedMessages.map((m) => (
                        <div
                          key={m.id}
                          className="p-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold truncate">
                              {m.senderName}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  jumpToMessage(m.id);
                                  setShowInfoDrawer(false);
                                }}
                                className="text-[#1D4ED8] dark:text-sky-300 font-bold hover:underline cursor-pointer"
                              >
                                Найти
                              </button>
                              <button
                                type="button"
                                aria-label="Убрать из закладок"
                                onClick={() => toggleBookmark(m.id)}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-[#475569] dark:text-slate-300 line-clamp-3">
                            {parseReplyQuotedText(m.text).body ||
                              (m.imageDataUrl
                                ? '📷 Фото'
                                : m.audioDataUrl
                                  ? '🎤 Голосовое сообщение'
                                  : 'Сообщение')}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Full-Screen Ergonomic Account Sign-In Experience */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {authModalMode !== 'closed' && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0, y: 12 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldAnimate ? { opacity: 0, y: 10 } : undefined}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[90] h-[100dvh] w-full flex flex-col bg-gradient-to-br from-[#F0F7FF] via-[#FFFDF5] to-[#E5F6FE] dark:from-[#081020] dark:via-[#0F172A] dark:to-[#091529] text-[#0E2954] dark:text-slate-100 overflow-hidden"
              >
                {/* Full-Screen Top Bar */}
                <header className="shrink-0 px-4 sm:px-6 pt-[calc(0.65rem+env(safe-area-inset-top))] pb-3 border-b-2 border-[#DCE8F5] dark:border-slate-800 bg-[#FFFDF5]/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
                  <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (mobileAuthStep === 'password') {
                          setMobileAuthStep('pick');
                        } else {
                          setAuthModalMode('closed');
                        }
                      }}
                      className="min-h-[44px] px-3 rounded-2xl bg-[#E5F6FE]/80 dark:bg-slate-800 hover:bg-[#E5F6FE] dark:hover:bg-slate-700 border border-[#0E2954]/20 dark:border-slate-700 text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <span className="md:hidden">
                        {mobileAuthStep === 'password' ? 'К списку' : 'Назад'}
                      </span>
                      <span className="hidden md:inline">Назад</span>
                    </button>

                    <div className="flex items-center gap-2.5 min-w-0">
                      <AtfalLogoEmblem size="sm" />
                      <h2 className="font-display text-base sm:text-lg font-black text-[#0E2954] dark:text-white whitespace-nowrap">
                        Вход в аккаунт
                      </h2>
                    </div>

                    <button
                      type="button"
                      aria-label="Закрыть окно входа"
                      onClick={() => setAuthModalMode('closed')}
                      className="min-h-[44px] min-w-[44px] rounded-2xl text-slate-500 hover:text-[#0E2954] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-[#DCE8F5] dark:hover:border-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </header>

                {/* Scrollable Full-Screen Workspace */}
                <div className="flex-1 min-h-0 overflow-y-auto">
                  <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-5">
                    {/* Tactile Role Switcher */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex p-1.5 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-[#0E2954]/20 dark:border-slate-700 shadow-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setStudentAuthError(null);
                            setMobileAuthStep('pick');
                            setAuthModalMode('student');
                          }}
                          className={`relative min-h-[44px] px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition-colors whitespace-nowrap flex items-center justify-center gap-2 ${
                            authModalMode === 'student'
                              ? 'text-[#0E2954]'
                              : 'text-slate-500 dark:text-slate-400 hover:text-[#0E2954] dark:hover:text-white'
                          }`}
                        >
                          {authModalMode === 'student' && (
                            <motion.span
                              layoutId="tg-login-role"
                              transition={SPRING_UI}
                              style={{ backgroundColor: accentHex }}
                              className="absolute inset-0 rounded-xl border-2 border-[#0E2954]"
                            />
                          )}
                          <UserCheck className="relative z-10 w-4 h-4 shrink-0" />
                          <span className="relative z-10">Ученик {className}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setUstazAuthError(null);
                            setMobileAuthStep('pick');
                            if (!ustazNameInput.trim()) {
                              setUstazNameInput(DEFAULT_USTAZ_NAME);
                            }
                            setAuthModalMode('ustaz');
                          }}
                          className={`relative min-h-[44px] px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition-colors whitespace-nowrap flex items-center justify-center gap-2 ${
                            authModalMode === 'ustaz'
                              ? 'text-[#0E2954]'
                              : 'text-slate-500 dark:text-slate-400 hover:text-[#0E2954] dark:hover:text-white'
                          }`}
                        >
                          {authModalMode === 'ustaz' && (
                            <motion.span
                              layoutId="tg-login-role"
                              transition={SPRING_UI}
                              style={{ backgroundColor: accentHex }}
                              className="absolute inset-0 rounded-xl border-2 border-[#0E2954]"
                            />
                          )}
                          <ShieldCheck className="relative z-10 w-4 h-4 shrink-0" />
                          <span className="relative z-10">Устаз</span>
                        </button>
                      </div>

                      <div className="hidden md:flex items-center gap-2 text-xs font-bold text-[#475569] dark:text-slate-400">
                        <span>{schoolName} · Класс {className}</span>
                      </div>
                    </div>

                    {authModalMode === 'student' ? (
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start">
                        {/* Left Column: Account Picker */}
                        <section
                          className={`md:col-span-7 space-y-3.5 ${
                            mobileAuthStep === 'password' ? 'hidden md:block' : 'block'
                          }`}
                        >
                          <div className="space-y-1">
                            <h3 className="font-display text-lg sm:text-xl font-black text-[#0E2954] dark:text-white">
                              Выберите своё имя
                            </h3>
                            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400">
                              Нажмите на свою фамилию, чтобы перейти ко вводу пароля
                            </p>
                          </div>

                          {/* Quick Resume Card for Saved / Last Account */}
                          {lastStudentAccountId &&
                            !studentSearchQuery.trim() &&
                            (() => {
                              const savedAcc = CLASS_5M_STUDENT_ACCOUNTS.find(
                                (a) => a.id === lastStudentAccountId
                              );
                              if (!savedAcc) return null;
                              return (
                                <motion.button
                                  type="button"
                                  whileTap={
                                    shouldAnimate ? { scale: 0.985 } : undefined
                                  }
                                  onClick={() => {
                                    setSelectedStudentAccountId(savedAcc.id);
                                    setStudentAuthError(null);
                                    setMobileAuthStep('password');
                                    window.setTimeout(
                                      () =>
                                        studentPasswordInputRef.current?.focus(),
                                      120
                                    );
                                  }}
                                  className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#E5F6FE] to-[#FFFBEB] dark:from-slate-800 dark:to-slate-800/80 border-2 border-[#0E2954] dark:border-amber-400/60 flex items-center justify-between gap-3 text-left cursor-pointer shadow-xs hover:brightness-[0.99] transition-all"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span
                                      className={`w-10 h-10 rounded-full border-2 border-[#0E2954] text-xs font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                        savedAcc.id,
                                        false
                                      )}`}
                                    >
                                      {getInitials(savedAcc.name)}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300">
                                        Быстрый вход
                                      </div>
                                      <div className="text-sm font-black text-[#0E2954] dark:text-white truncate">
                                        {savedAcc.name}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    style={{ backgroundColor: accentHex }}
                                    className="px-3 py-1.5 rounded-xl border border-[#0E2954] text-xs font-black text-[#0E2954] inline-flex items-center gap-1 shrink-0"
                                  >
                                    Далее
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </span>
                                </motion.button>
                              );
                            })()}

                          {/* Search Bar */}
                          <div className="relative">
                            <Search className="w-4 h-4 text-[#1D4ED8] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={studentSearchQuery}
                              onChange={(e) =>
                                setStudentSearchQuery(e.target.value)
                              }
                              placeholder="Поиск ученика по фамилии или имени..."
                              className="w-full h-11 pl-10 pr-10 text-sm font-semibold rounded-2xl bg-white dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                            />
                            {studentSearchQuery && (
                              <button
                                type="button"
                                aria-label="Очистить поиск"
                                onClick={() => setStudentSearchQuery('')}
                                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#0E2954] dark:hover:text-white absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* Spacious Student Cards Grid */}
                          {filteredStudentAccounts.length === 0 ? (
                            <div className="p-6 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 text-center text-sm text-[#475569] dark:text-slate-300">
                              Никого не найдено по запросу «{studentSearchQuery}»
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {filteredStudentAccounts.map((stu) => {
                                const selected =
                                  stu.id === selectedStudentAccountId;
                                return (
                                  <motion.button
                                    key={stu.id}
                                    type="button"
                                    whileTap={
                                      shouldAnimate ? { scale: 0.98 } : undefined
                                    }
                                    onClick={() => {
                                      setSelectedStudentAccountId(stu.id);
                                      setStudentAuthError(null);
                                      setMobileAuthStep('password');
                                      window.setTimeout(
                                        () =>
                                          studentPasswordInputRef.current?.focus(),
                                        120
                                      );
                                    }}
                                    className={`relative min-h-[56px] w-full text-left px-3.5 py-2.5 rounded-2xl border-2 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                                      selected
                                        ? 'bg-[#E5F6FE] dark:bg-slate-800 border-[#0E2954] dark:border-sky-400 text-[#0E2954] dark:text-white shadow-xs'
                                        : 'bg-white dark:bg-slate-800/75 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 hover:border-[#1D4ED8]/50 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <span className="flex items-center gap-3 min-w-0">
                                      <span
                                        className={`w-9 h-9 rounded-full border border-[#0E2954]/30 text-xs font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                          stu.id,
                                          false
                                        )}`}
                                      >
                                        {getInitials(stu.name)}
                                      </span>
                                      <span className="text-sm font-bold truncate">
                                        {stu.name}
                                      </span>
                                    </span>
                                    {selected ? (
                                      <Check className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                                    ) : (
                                      <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-500 md:hidden shrink-0" />
                                    )}
                                  </motion.button>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* Right Column: Selected Student & Password Form */}
                        <section
                          className={`md:col-span-5 md:sticky md:top-6 ${
                            mobileAuthStep === 'pick' ? 'hidden md:block' : 'block'
                          }`}
                        >
                          <form
                            onSubmit={handleStudentAuthSubmit}
                            className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border-[3px] border-[#0E2954] dark:border-slate-600 shadow-lg space-y-5"
                          >
                            <div className="flex items-center justify-between gap-2 md:hidden">
                              <button
                                type="button"
                                onClick={() => setMobileAuthStep('pick')}
                                className="min-h-[40px] px-3 rounded-xl bg-[#F0F7FF] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                Сменить ученика
                              </button>
                            </div>

                            {/* Selected Profile Card */}
                            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#F0F7FF] dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700">
                              <div
                                className={`w-14 h-14 rounded-2xl border-2 border-[#0E2954] text-base font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                  selectedStudentAccount.id,
                                  false
                                )}`}
                              >
                                {getInitials(selectedStudentAccount.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-base sm:text-lg font-black text-[#0E2954] dark:text-white leading-tight truncate">
                                  {selectedStudentAccount.name}
                                </div>
                                <div className="text-xs font-semibold text-[#475569] dark:text-slate-400 mt-0.5">
                                  Ученик · {className}
                                </div>
                              </div>
                            </div>

                            <motion.div
                              key={studentShakeKey}
                              animate={
                                shouldAnimate && studentShakeKey > 0
                                  ? { x: [0, -7, 7, -5, 5, 0] }
                                  : undefined
                              }
                              transition={{ duration: 0.32 }}
                              className="space-y-2"
                            >
                              <label
                                htmlFor="tg-student-password"
                                className="block text-sm font-extrabold text-[#0E2954] dark:text-slate-200"
                              >
                                Личный пароль
                              </label>
                              <div className="relative">
                                <input
                                  id="tg-student-password"
                                  ref={studentPasswordInputRef}
                                  type={
                                    showStudentPassword ? 'text' : 'password'
                                  }
                                  value={studentPasswordInput}
                                  onChange={(e) => {
                                    setStudentPasswordInput(e.target.value);
                                    if (studentAuthError) {
                                      setStudentAuthError(null);
                                    }
                                  }}
                                  placeholder="Введите ваш пароль..."
                                  minLength={3}
                                  maxLength={32}
                                  autoComplete="current-password"
                                  required
                                  className="w-full h-12 pl-4 pr-12 text-base rounded-2xl bg-[#FFFDF5] dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                                />
                                <button
                                  type="button"
                                  aria-label={
                                    showStudentPassword
                                      ? 'Скрыть пароль'
                                      : 'Показать пароль'
                                  }
                                  onClick={() =>
                                    setShowStudentPassword((prev) => !prev)
                                  }
                                  className="w-11 h-11 rounded-xl flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E2954] dark:hover:text-white cursor-pointer"
                                >
                                  {showStudentPassword ? (
                                    <EyeOff className="w-5 h-5" />
                                  ) : (
                                    <Eye className="w-5 h-5" />
                                  )}
                                </button>
                              </div>
                            </motion.div>

                            {studentAuthError && (
                              <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-700 dark:text-rose-200 text-xs sm:text-sm font-semibold">
                                {studentAuthError}
                              </div>
                            )}

                            <motion.button
                              type="submit"
                              disabled={isSubmittingStudentAuth}
                              whileHover={
                                shouldAnimate ? { scale: 1.01 } : undefined
                              }
                              whileTap={
                                shouldAnimate ? { scale: 0.98 } : undefined
                              }
                              style={{ backgroundColor: accentHex }}
                              className="w-full h-12 rounded-2xl border-2 border-[#0E2954] text-[#0E2954] text-base font-black cursor-pointer hover:brightness-95 disabled:opacity-60 transition-all shadow-sm"
                            >
                              {isSubmittingStudentAuth
                                ? 'Входим...'
                                : 'Войти в аккаунт'}
                            </motion.button>

                            <p className="text-xs text-center text-[#475569] dark:text-slate-400 leading-relaxed">
                              Личный пароль открывает отправку сообщений, фото, голосовых и личный чат с устазами.
                            </p>
                          </form>
                        </section>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start">
                        {/* Left Column: Staff Picker */}
                        <section
                          className={`md:col-span-7 space-y-3.5 ${
                            mobileAuthStep === 'password' ? 'hidden md:block' : 'block'
                          }`}
                        >
                          <div className="space-y-1">
                            <h3 className="font-display text-lg sm:text-xl font-black text-[#0E2954] dark:text-white">
                              Вход для устаза и сотрудников
                            </h3>
                            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400">
                              Выберите имя из списка класса {className} или введите вручную
                            </p>
                          </div>

                          {/* Search Staff */}
                          <div className="relative">
                            <Search className="w-4 h-4 text-[#1D4ED8] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={ustazSearchQuery}
                              onChange={(e) =>
                                setUstazSearchQuery(e.target.value)
                              }
                              placeholder="Поиск преподавателя или предмета..."
                              className="w-full h-11 pl-10 pr-10 text-sm font-semibold rounded-2xl bg-white dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                            />
                            {ustazSearchQuery && (
                              <button
                                type="button"
                                aria-label="Очистить поиск"
                                onClick={() => setUstazSearchQuery('')}
                                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#0E2954] dark:hover:text-white absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* Staff Cards Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {mergedUstazList
                              .filter((uName) => {
                                const q = ustazSearchQuery.trim().toLowerCase();
                                return !q || uName.toLowerCase().includes(q);
                              })
                              .map((uName) => {
                                const selected = ustazNameInput === uName;
                                const meta = getStaffProfileMeta(uName);
                                const primaryLabel = meta.shortDisplayName;
                                const subjectLabel = meta.subject
                                  ? `${meta.roleLabel} · ${meta.subject}`
                                  : meta.roleLabel;

                                return (
                                  <motion.button
                                    key={uName}
                                    type="button"
                                    whileTap={
                                      shouldAnimate ? { scale: 0.98 } : undefined
                                    }
                                    onClick={() => {
                                      setUstazNameInput(uName);
                                      setUstazAuthError(null);
                                      setShowCustomUstazInput(false);
                                      setMobileAuthStep('password');
                                      window.setTimeout(
                                        () =>
                                          ustazPasswordInputRef.current?.focus(),
                                        120
                                      );
                                    }}
                                    className={`min-h-[56px] w-full text-left px-3 py-2 rounded-2xl border-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                      selected
                                        ? 'bg-[#E5F6FE] dark:bg-slate-800 border-[#0E2954] dark:border-sky-400 text-[#0E2954] dark:text-white shadow-xs'
                                        : 'bg-white dark:bg-slate-800/75 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 hover:border-[#1D4ED8]/50 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`w-8 h-8 rounded-full border border-[#0E2954]/40 text-[10px] font-black flex items-center justify-center shrink-0 ${getAvatarBg(
                                          uName,
                                          true,
                                          meta.role
                                        )}`}
                                      >
                                        {getInitials(uName)}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="text-sm font-bold leading-snug truncate">
                                          {primaryLabel}
                                        </div>
                                        <div className="text-[11px] font-medium text-[#475569] dark:text-slate-400 truncate">
                                          {subjectLabel}
                                        </div>
                                      </div>
                                    </div>
                                    {selected ? (
                                      <Check className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                                    ) : (
                                      <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-500 md:hidden shrink-0" />
                                    )}
                                  </motion.button>
                                );
                              })}
                          </div>

                          {/* Custom Name Option */}
                          <div className="pt-1">
                            {!showCustomUstazInput ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCustomUstazInput(true);
                                  setUstazNameInput('');
                                }}
                                className="min-h-[44px] px-4 py-2 rounded-2xl border border-dashed border-[#0E2954]/30 dark:border-slate-600 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer transition-colors"
                              >
                                + Ввести другое имя вручную
                              </button>
                            ) : (
                              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={ustazNameInput}
                                  onChange={(e) =>
                                    setUstazNameInput(e.target.value)
                                  }
                                  placeholder="Например: Устаз Ахмад"
                                  maxLength={MAX_CHAT_NAME_LENGTH}
                                  className="flex-1 h-11 px-3.5 text-sm font-semibold rounded-xl bg-[#FFFDF5] dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                                />
                                <button
                                  type="button"
                                  disabled={!ustazNameInput.trim()}
                                  onClick={() => {
                                    setMobileAuthStep('password');
                                    window.setTimeout(
                                      () =>
                                        ustazPasswordInputRef.current?.focus(),
                                      120
                                    );
                                  }}
                                  style={{ backgroundColor: accentHex }}
                                  className="h-11 px-4 rounded-xl border-2 border-[#0E2954] text-xs font-black text-[#0E2954] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                >
                                  Далее →
                                </button>
                              </div>
                            )}
                          </div>
                        </section>

                        {/* Right Column: Ustaz Password Form */}
                        <section
                          className={`md:col-span-5 md:sticky md:top-6 ${
                            mobileAuthStep === 'pick' ? 'hidden md:block' : 'block'
                          }`}
                        >
                          <form
                            onSubmit={handleUstazAuthSubmit}
                            className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border-[3px] border-[#0E2954] dark:border-slate-600 shadow-lg space-y-5"
                          >
                            <div className="flex items-center justify-between gap-2 md:hidden">
                              <button
                                type="button"
                                onClick={() => setMobileAuthStep('pick')}
                                className="min-h-[40px] px-3 rounded-xl bg-[#F0F7FF] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                Сменить имя
                              </button>
                            </div>

                            {/* Selected Ustaz Card */}
                            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#F0F7FF] dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700">
                              <div
                                style={{ backgroundColor: accentHex }}
                                className="w-14 h-14 rounded-2xl border-2 border-[#0E2954] text-[#0E2954] text-base font-black flex items-center justify-center shrink-0"
                              >
                                <ShieldCheck className="w-7 h-7" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm sm:text-base font-black text-[#0E2954] dark:text-white leading-snug break-words">
                                  {ustazNameInput.trim() || 'Выберите сотрудника'}
                                </div>
                                <div className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-300 mt-0.5">
                                  Устаз / Сотрудник · {className}
                                </div>
                              </div>
                            </div>

                            <motion.div
                              key={ustazShakeKey}
                              animate={
                                shouldAnimate && ustazShakeKey > 0
                                  ? { x: [0, -7, 7, -5, 5, 0] }
                                  : undefined
                              }
                              transition={{ duration: 0.32 }}
                              className="space-y-2"
                            >
                              <label
                                htmlFor="tg-ustaz-password"
                                className="block text-sm font-extrabold text-[#0E2954] dark:text-slate-200"
                              >
                                Пароль устаза
                              </label>
                              <div className="relative">
                                <input
                                  id="tg-ustaz-password"
                                  ref={ustazPasswordInputRef}
                                  type={showUstazPassword ? 'text' : 'password'}
                                  value={ustazCodeInput}
                                  onChange={(e) => {
                                    setUstazCodeInput(e.target.value);
                                    if (ustazAuthError) {
                                      setUstazAuthError(null);
                                    }
                                  }}
                                  placeholder="Введите пароль устаза..."
                                  minLength={4}
                                  maxLength={64}
                                  autoComplete="current-password"
                                  required
                                  className="w-full h-12 pl-4 pr-12 text-base rounded-2xl bg-[#FFFDF5] dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                                />
                                <button
                                  type="button"
                                  aria-label={
                                    showUstazPassword
                                      ? 'Скрыть пароль'
                                      : 'Показать пароль'
                                  }
                                  onClick={() =>
                                    setShowUstazPassword((prev) => !prev)
                                  }
                                  className="w-11 h-11 rounded-xl flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E2954] dark:hover:text-white cursor-pointer"
                                >
                                  {showUstazPassword ? (
                                    <EyeOff className="w-5 h-5" />
                                  ) : (
                                    <Eye className="w-5 h-5" />
                                  )}
                                </button>
                              </div>
                            </motion.div>

                            {ustazAuthError && (
                              <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-700 dark:text-rose-200 text-xs sm:text-sm font-semibold">
                                {ustazAuthError}
                              </div>
                            )}

                            <motion.button
                              type="submit"
                              disabled={
                                isSubmittingUstazAuth || !ustazNameInput.trim()
                              }
                              whileHover={
                                shouldAnimate ? { scale: 1.01 } : undefined
                              }
                              whileTap={
                                shouldAnimate ? { scale: 0.98 } : undefined
                              }
                              style={{ backgroundColor: accentHex }}
                              className="w-full h-12 rounded-2xl border-2 border-[#0E2954] text-[#0E2954] text-base font-black cursor-pointer hover:brightness-95 disabled:opacity-60 transition-all shadow-sm"
                            >
                              {isSubmittingUstazAuth ? 'Проверка...' : 'Войти'}
                            </motion.button>

                            <p className="text-xs text-center text-[#475569] dark:text-slate-400 leading-relaxed">
                              Открывает публикацию объявлений и личные диалоги со всеми учениками.
                            </p>
                          </form>
                        </section>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Photo Lightbox Preview Modal */}
      <AnimatePresence>
        {lightboxImageUrl && (
          <motion.div
            initial={shouldAnimate ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={shouldAnimate ? { opacity: 0 } : undefined}
            transition={{ duration: 0.16 }}
            onClick={() => setLightboxImageUrl(null)}
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl flex items-center justify-end gap-2 mb-3"
            >
              <a
                href={lightboxImageUrl}
                download="atfal-5m-photo.jpg"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFE135] border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] shadow-md hover:brightness-95"
              >
                <Download className="w-4 h-4" />
                <span>Скачать</span>
              </a>
              <button
                type="button"
                aria-label="Закрыть просмотр фото"
                onClick={() => setLightboxImageUrl(null)}
                className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 border-2 border-[#0E2954] text-[#0E2954] dark:text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-rose-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <motion.img
              initial={shouldAnimate ? { scale: 0.92, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              exit={shouldAnimate ? { scale: 0.94, opacity: 0 } : undefined}
              transition={SPRING_UI}
              onClick={(e) => e.stopPropagation()}
              src={lightboxImageUrl}
              alt="Просмотр фото в чате"
              className="max-h-[82dvh] max-w-full rounded-2xl border-[3px] border-white/25 object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
      {/* Telegram-style Message Evaporation Dust Particles */}
      <MessageEvaporationOverlay
        bursts={evaporationBursts}
        onBurstComplete={handleEvaporationComplete}
      />
      {/* Telegram-style Long-Press / Right-Click Context Menu */}
      <TelegramContextMenu
        msg={ctxMenuMsg}
        reactionEmoji={ctxMenuMsg ? localReactions[ctxMenuMsg.id] : undefined}
        isBookmarked={ctxMenuMsg ? Boolean(bookmarksMap[ctxMenuMsg.id]) : false}
        isPinned={ctxMenuMsg ? activePinned?.id === ctxMenuMsg.id : false}
        canReply={isLoggedIn && activeChannelTab !== 'broadcast'}
        onClose={() => setCtxMenuMsg(null)}
        onReact={(em) => {
          if (ctxMenuMsg) toggleReaction(ctxMenuMsg.id, em);
        }}
        onReply={(customSnippet) => {
          if (!ctxMenuMsg) return;
          handleStartReply(
            ctxMenuMsg.id,
            ctxMenuMsg.senderName,
            ctxMenuMsg.text,
            Boolean(ctxMenuMsg.audioDataUrl),
            Boolean(ctxMenuMsg.imageDataUrl),
            customSnippet
          );
        }}
        onQuoteInsert={(quotedText, author) => {
          handleQuoteInsert(quotedText, author);
        }}
        onInsertDraft={(text) => {
          handleInsertDraft(text);
        }}
        onCopyQuote={(text, author, dateLabel) => {
          void handleCopyQuote(text, author, dateLabel);
        }}
        onShare={(text, author) => {
          void handleShareMessage(text, author);
        }}
        onSearchSimilar={(query) => {
          handleSearchSimilar(query);
        }}
        onEdit={() => {
          if (!ctxMenuMsg) return;
          handleStartEdit(
            ctxMenuMsg.id,
            ctxMenuMsg.senderName,
            ctxMenuMsg.text,
            Boolean(ctxMenuMsg.audioDataUrl || ctxMenuMsg.imageDataUrl),
            ctxMenuMsg.threadId
          );
        }}
        onForward={() => {
          if (ctxMenuMsg) setForwardQueue([ctxMenuMsg]);
        }}
        onSelect={() => {
          if (!ctxMenuMsg) return;
          setSelectionMode(true);
          setSelectedMsgIds(new Set([ctxMenuMsg.id]));
        }}
        onTogglePin={() => {
          if (!ctxMenuMsg) return;
          toggleLocalPin(
            ctxMenuMsg.id,
            ctxMenuMsg.senderName,
            ctxMenuMsg.text,
            Boolean(ctxMenuMsg.audioDataUrl),
            Boolean(ctxMenuMsg.imageDataUrl)
          );
        }}
        onToggleBookmark={() => {
          if (ctxMenuMsg) toggleBookmark(ctxMenuMsg.id);
        }}
        onCopy={(customText) => {
          if (ctxMenuMsg) {
            void handleCopyText(ctxMenuMsg.id, ctxMenuMsg.text, customText);
          }
        }}
        onSpeak={() => {
          if (ctxMenuMsg) speakMessageText(ctxMenuMsg.text);
        }}
        onMarkUnread={() => {
          if (ctxMenuMsg) markUnreadFromMsg(ctxMenuMsg);
        }}
        onDelete={() => {
          if (!ctxMenuMsg) return;
          handleDeleteMessage(
            ctxMenuMsg.id,
            ctxMenuMsg.threadId,
            ctxMenuMsg.isMine
          );
        }}
      />
      {/* Subtle Copy / Quote Confirmation Toast */}
      <AnimatePresence>
        {chatToast && (
          <motion.div
            key="chat-toast"
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-[150] px-4 py-2 rounded-full bg-[#0E2954] dark:bg-slate-800 text-[#FFE135] border-2 border-[#FFE135]/70 shadow-2xl text-xs font-extrabold whitespace-nowrap"
          >
            {chatToast}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Forward Message Picker Modal */}
      <ForwardMessageModal
        messagesCount={forwardQueue.length}
        isOpen={forwardQueue.length > 0}
        targets={forwardTargets}
        isSending={isForwarding}
        onClose={() => setForwardQueue([])}
        onSelectTarget={handleForwardToTarget}
      />
      {/* User / Staff Profile Card Modal */}
      <UserProfileCardModal
        profile={activeProfileCard}
        onClose={() => setActiveProfileCard(null)}
        shouldAnimate={shouldAnimate}
      />
    </motion.div>
  );
};

export const ChatView: React.FC<ChatViewProps> = (props) => (
  <ChatErrorBoundary onCloseChat={props.onCloseChat}>
    <ChatViewInner {...props} />
  </ChatErrorBoundary>
);
