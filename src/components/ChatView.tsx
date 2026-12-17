import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Mic,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import {
  AnonymousAuthDisabledError,
  BroadcastMessageItem,
  CLASS_5M_DEFAULT_USTAZ_ROSTER,
  CLASS_5M_STUDENT_ACCOUNTS,
  DEFAULT_USTAZ_NAME,
  deleteBroadcastMessage,
  deleteDirectMessage,
  deleteGeneralMessage,
  DirectMessageItem,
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
  getUstazRoster,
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
  MAX_VOICE_SECONDS,
  sendBroadcastMessage,
  sendDirectMessage,
  sendGeneralMessage,
  StudentSessionProfile,
  StudentThreadSummary,
  subscribeAllStudentThreads,
  subscribeBroadcasts,
  subscribeGeneralMessages,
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
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import {
  blobToDataUrl,
  pickSupportedAudioMimeType,
  VoiceBubblePlayer,
} from './VoiceChatControls';

interface ChatViewProps {
  hasToken: boolean;
  frameColorHex: string;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
}

class ChatErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Непредвиденная ошибка' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-2xl bg-[#FEF2F2] border-2 border-[#FCA5A5] text-[#991B1B] space-y-3">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Не удалось открыть вкладку «Чат»</span>
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            Проверьте подключение к интернету и настройки Firebase, затем попробуйте снова.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-white border border-[#FCA5A5] text-[#991B1B] cursor-pointer hover:bg-rose-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Попробовать снова
          </button>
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
    .replace(/^(Устаз[а]?|Классная руководительница|Модератор)\s+/i, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || '5М';
}

const AVATAR_TONES = [
  'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-700',
  'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700',
  'bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-900/50 dark:text-violet-200 dark:border-violet-700',
  'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-900/50 dark:text-rose-200 dark:border-rose-700',
  'bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-900/50 dark:text-indigo-200 dark:border-indigo-700',
  'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-900/50 dark:text-teal-200 dark:border-teal-700',
];

function getStudentAvatarTone(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function getStaffBadgeLabel(displayName: string): string {
  const lower = displayName.toLowerCase();
  if (lower.startsWith('классная руководительница')) return 'Классная рук.';
  if (lower.startsWith('модератор')) return 'Модератор';
  if (lower.startsWith('устаз ')) return 'Устаз';
  return 'Устаза';
}

const ChatViewInner: React.FC<ChatViewProps> = ({
  hasToken,
  frameColorHex,
  animationIntensity = 'playful',
  borderStyle = 'poster',
}) => {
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

  // Ustaz login form state
  const [showUstazLoginForm, setShowUstazLoginForm] = useState(false);
  const [ustazCodeInput, setUstazCodeInput] = useState('');
  const [showUstazPassword, setShowUstazPassword] = useState(false);
  const [ustazNameInput, setUstazNameInput] = useState('');
  const [isSubmittingUstazAuth, setIsSubmittingUstazAuth] = useState(false);
  const [ustazAuthError, setUstazAuthError] = useState<string | null>(null);
  const [ustazFailedAttempts, setUstazFailedAttempts] = useState(0);
  const [ustazCooldownUntilMs, setUstazCooldownUntilMs] = useState(0);

  // Student login form state (individual account + easy password)
  const [showStudentLoginPanel, setShowStudentLoginPanel] = useState(true);
  const [selectedStudentAccountId, setSelectedStudentAccountId] =
    useState<string>(() => {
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
  const studentLoginCardRef = useRef<HTMLDivElement | null>(null);
  const studentPasswordInputRef = useRef<HTMLInputElement | null>(null);

  // Staff roster
  const [sheetUstazRoster, setSheetUstazRoster] = useState<string[]>(
    CLASS_5M_DEFAULT_USTAZ_ROSTER
  );
  const [ustazNamesRoster, setUstazNamesRoster] = useState<string[]>(
    CLASS_5M_DEFAULT_USTAZ_ROSTER
  );
  const [selectedUstazRecipient, setSelectedUstazRecipient] =
    useState<string>(DEFAULT_USTAZ_NAME);

  // Channel tabs: General (default), Direct, Broadcast
  const [activeChannelTab, setActiveChannelTab] = useState<
    'general' | 'direct' | 'broadcast'
  >('general');

  // Message streams
  const [generalMessages, setGeneralMessages] = useState<GeneralMessageItem[]>(
    []
  );
  const [broadcasts, setBroadcasts] = useState<BroadcastMessageItem[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessageItem[]>([]);
  const [studentThreads, setStudentThreads] = useState<StudentThreadSummary[]>(
    []
  );
  const [selectedThreadAccountId, setSelectedThreadAccountId] = useState<
    string | null
  >(CLASS_5M_STUDENT_ACCOUNTS[0].id);
  const [threadSearch, setThreadSearch] = useState('');

  // Composer & Voice Recording
  const [draftText, setDraftText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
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

  // Feed scroll tracking
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const forceScrollBottomRef = useRef<boolean>(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const consoleLinks = useMemo(() => getFirebaseConsoleLinks(), []);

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

  // Subscribe to General Chat & Broadcasts immediately on authReady so ALL prior messages load cleanly
  useEffect(() => {
    if (!authReady) return;
    const unsubGeneral = subscribeGeneralMessages(
      setGeneralMessages,
      handleSubscribeError
    );
    const unsubBroadcast = subscribeBroadcasts(
      setBroadcasts,
      handleSubscribeError
    );
    return () => {
      unsubGeneral();
      unsubBroadcast();
    };
  }, [authReady, handleSubscribeError]);

  // Subscribe to all student threads if logged in as Ustaz
  useEffect(() => {
    if (!authReady || !ustazProfile) {
      setStudentThreads([]);
      return;
    }
    const unsub = subscribeAllStudentThreads((threads) => {
      setStudentThreads(threads);
      setSelectedThreadAccountId((prev) => {
        if (prev) return prev;
        return threads[0]?.studentUid ?? CLASS_5M_STUDENT_ACCOUNTS[0].id;
      });
    }, handleSubscribeError);
    return () => unsub();
  }, [authReady, ustazProfile, handleSubscribeError]);

  // Determine active private thread accountId
  const activeDmAccountId = ustazProfile
    ? selectedThreadAccountId
    : studentSession
      ? studentSession.accountId
      : null;

  // Subscribe to active private DM thread messages
  useEffect(() => {
    if (!authReady || !activeDmAccountId) {
      setDirectMessages([]);
      return;
    }
    const unsub = subscribeStudentThreadMessages(
      activeDmAccountId,
      setDirectMessages,
      handleSubscribeError
    );
    return () => unsub();
  }, [authReady, activeDmAccountId, handleSubscribeError]);

  // Mark DM thread read when viewing DMs
  useEffect(() => {
    if (!authReady || activeChannelTab !== 'direct' || !activeDmAccountId) {
      return;
    }
    if (ustazProfile) {
      const th = studentThreads.find((t) => t.studentUid === activeDmAccountId);
      if (th?.unreadForUstaz) {
        markThreadRead(activeDmAccountId, 'ustaz');
      }
    } else if (studentSession && directMessages.length > 0) {
      const last = directMessages[directMessages.length - 1];
      if (last?.senderRole === 'ustaz') {
        markThreadRead(activeDmAccountId, 'student');
      }
    }
  }, [
    authReady,
    activeChannelTab,
    activeDmAccountId,
    ustazProfile,
    studentThreads,
    studentSession,
    directMessages,
  ]);

  // Smart scroll handling for active feed
  const scrollFeedToBottom = useCallback((smooth = true) => {
    const el = feedScrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    setShowScrollBottomBtn(false);
  }, []);

  useEffect(() => {
    forceScrollBottomRef.current = true;
  }, [activeChannelTab, selectedThreadAccountId]);

  useEffect(() => {
    const el = feedScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (forceScrollBottomRef.current || distanceFromBottom < 140) {
      forceScrollBottomRef.current = false;
      window.requestAnimationFrame(() => scrollFeedToBottom(false));
    }
  }, [
    generalMessages.length,
    directMessages.length,
    broadcasts.length,
    activeChannelTab,
    selectedThreadAccountId,
    scrollFeedToBottom,
  ]);

  const handleFeedScroll = () => {
    const el = feedScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottomBtn(distanceFromBottom > 160);
  };

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(112, Math.max(40, ta.scrollHeight))}px`;
  }, [draftText]);

  const isLoggedIn = Boolean(ustazProfile || studentSession);

  const selectedStudentAccount = useMemo(
    () =>
      CLASS_5M_STUDENT_ACCOUNTS.find((a) => a.id === selectedStudentAccountId) ||
      CLASS_5M_STUDENT_ACCOUNTS[0],
    [selectedStudentAccountId]
  );

  const handleStudentAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (studentCooldownUntilMs > now) {
      const secs = Math.ceil((studentCooldownUntilMs - now) / 1000);
      setStudentAuthError(
        `Слишком много неверных попыток. Подождите ${secs} сек.`
      );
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
      setStudentPasswordInput('');
      setShowStudentPassword(false);
      setShowStudentLoginPanel(false);
      setStudentFailedAttempts(0);
      setStudentCooldownUntilMs(0);
    } catch (err) {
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
      setShowStudentLoginPanel(true);
      setPendingVoice(null);
      setDraftText('');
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
      setShowUstazLoginForm(false);
      setUstazCodeInput('');
      setShowUstazPassword(false);
      setUstazFailedAttempts(0);
      setUstazCooldownUntilMs(0);
      const freshRoster = await getUstazRoster();
      setUstazNamesRoster(freshRoster);
    } catch (err) {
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
      setSelectedThreadAccountId(CLASS_5M_STUDENT_ACCOUNTS[0].id);
      setPendingVoice(null);
      setDraftText('');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Не удалось выйти из режима устаза.'
      );
    }
  };

  const sendPayload = useCallback(
    async (textValue: string, voicePayload?: VoiceAttachment) => {
      if (!isLoggedIn) {
        setActionError('Войдите в свой аккаунт, чтобы отправлять сообщения.');
        return;
      }
      const cleanText = textValue.trim().slice(0, MAX_CHAT_TEXT_LENGTH);
      if (!cleanText && !voicePayload) return;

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
              text: cleanText,
              voice: voicePayload,
            });
          } else if (studentSession) {
            await sendGeneralMessage({
              senderRole: 'student',
              senderAccountId: studentSession.accountId,
              senderName: studentSession.studentName,
              text: cleanText,
              voice: voicePayload,
            });
          }
        } else if (activeChannelTab === 'broadcast') {
          if (!ustazProfile) return;
          await sendBroadcastMessage(
            ustazProfile.displayName,
            cleanText,
            voicePayload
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
              text: cleanText,
              voice: voicePayload,
            });
          } else if (studentSession) {
            await sendDirectMessage({
              targetStudentUid: studentSession.accountId,
              targetStudentName: studentSession.studentName,
              ustazName: selectedUstazRecipient || DEFAULT_USTAZ_NAME,
              senderRole: 'student',
              senderName: studentSession.studentName,
              text: cleanText,
              voice: voicePayload,
            });
          }
        }

        setDraftText('');
        setPendingVoice(null);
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
      activeChannelTab,
      ustazProfile,
      studentSession,
      selectedThreadAccountId,
      studentThreads,
      selectedUstazRecipient,
    ]
  );

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending) return;
    await sendPayload(draftText, pendingVoice || undefined);
  };

  // Voice recording controls
  const startVoiceRecording = async () => {
    if (!isLoggedIn) {
      scrollToStudentLogin();
      return;
    }
    if (isRecording || isSending) return;
    setVoiceError(null);
    setActionError(null);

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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const options: MediaRecorderOptions = {
        audioBitsPerSecond: 16000,
        ...(mimeType ? { mimeType } : {}),
      };
      const recorder = new MediaRecorder(stream, options);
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
        const finalMime =
          recorder.mimeType || mimeType || 'audio/webm';
        stopRecordingResources();

        if (shouldDiscard || chunks.length === 0) return;

        try {
          const blob = new Blob(chunks, { type: finalMime });
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
            setVoiceError(
              'Запись получилась слишком длинной. Попробуйте записать чуть короче (до 45–60 сек).'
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
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordingSeconds(Math.min(MAX_VOICE_SECONDS, secs));
        if (secs >= MAX_VOICE_SECONDS && mediaRecorderRef.current?.state === 'recording') {
          sendAfterStopRef.current = false;
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch {
      stopRecordingResources();
      setVoiceError(
        'Нет доступа к микрофону. Разрешите микрофон в настройках браузера и попробуйте снова.'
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

  const scrollToStudentLogin = () => {
    setShowStudentLoginPanel(true);
    setShowUstazLoginForm(false);
    window.requestAnimationFrame(() => {
      studentLoginCardRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      studentPasswordInputRef.current?.focus();
    });
  };

  // Merge existing Firestore threads + all 14 Class 5M accounts for Ustaz DM sidebar
  const combinedUstazStudentList = useMemo(() => {
    const threadByAccount = new Map(
      studentThreads.map((t) => [t.studentUid, t])
    );
    const items: StudentThreadSummary[] = CLASS_5M_STUDENT_ACCOUNTS.map(
      (stu) => {
        const existing = threadByAccount.get(stu.id);
        return (
          existing || {
            studentUid: stu.id,
            studentName: stu.name,
            lastMessagePreview: '',
            lastSenderRole: 'student',
            unreadForUstaz: false,
            unreadForStudent: false,
            updatedAtMs: 0,
          }
        );
      }
    );
    items.sort((a, b) => {
      if (a.unreadForUstaz !== b.unreadForUstaz) {
        return a.unreadForUstaz ? -1 : 1;
      }
      if (a.updatedAtMs !== b.updatedAtMs) {
        return b.updatedAtMs - a.updatedAtMs;
      }
      return a.studentName.localeCompare(b.studentName, 'ru');
    });
    const q = threadSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter((t) => t.studentName.toLowerCase().includes(q));
  }, [studentThreads, threadSearch]);

  const unreadUstazTotal = useMemo(
    () => studentThreads.filter((t) => t.unreadForUstaz).length,
    [studentThreads]
  );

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
      const base = clean.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
      if (!seenBase.has(base)) {
        seenBase.add(base);
        result.push(clean);
      }
    }
    return result.length > 0 ? result : CLASS_5M_DEFAULT_USTAZ_ROSTER;
  }, [sheetUstazRoster, ustazNamesRoster]);

  const canComposeInCurrentTab =
    activeChannelTab === 'general'
      ? isLoggedIn
      : activeChannelTab === 'direct'
        ? Boolean(ustazProfile ? selectedThreadAccountId : studentSession)
        : Boolean(ustazProfile);

  const renderComposerArea = (placeholderText: string) => {
    if (!isLoggedIn) {
      return (
        <div className="px-4 py-3 border-t border-[#DCE8F5] dark:border-slate-700 bg-[#FFFBEB] dark:bg-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0E2954] dark:text-amber-100">
          <span className="flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4 text-[#D97706] shrink-0" />
            Вы ещё не вошли в аккаунт ученика — писать и отправлять голосовые нельзя.
          </span>
          <button
            type="button"
            onClick={scrollToStudentLogin}
            className="px-3.5 py-1.5 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] font-extrabold text-xs cursor-pointer hover:brightness-95"
          >
            Войти в аккаунт
          </button>
        </div>
      );
    }

    if (activeChannelTab === 'broadcast' && !ustazProfile) {
      return (
        <div className="px-4 py-3 border-t border-[#DCE8F5] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            В «Объявлениях» пишут только устазы, классная руководительница и модератор.
          </span>
          <button
            type="button"
            onClick={() => setActiveChannelTab('general')}
            className="font-extrabold text-[#1D4ED8] dark:text-amber-300 underline cursor-pointer"
          >
            Перейти в Общий чат
          </button>
        </div>
      );
    }

    if (activeChannelTab === 'direct' && ustazProfile && !selectedThreadAccountId) {
      return (
        <div className="px-4 py-3 border-t border-[#DCE8F5] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 text-xs text-[#64748B] dark:text-slate-400 text-center font-semibold">
          Выберите ученика слева, чтобы написать или отправить голосовое сообщение.
        </div>
      );
    }

    return (
      <div className="border-t border-[#DCE8F5] dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 sm:p-3 space-y-2">
        {voiceError && (
          <div className="px-3 py-2 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center justify-between gap-2">
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={() => setVoiceError(null)}
              className="underline cursor-pointer shrink-0"
            >
              Скрыть
            </button>
          </div>
        )}

        {/* Recorded voice draft preview before sending */}
        {pendingVoice && !isRecording && (
          <div className="p-2 rounded-xl bg-[#F0F9FF] dark:bg-slate-800 border border-[#BAE6FD] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1 min-w-[200px]">
              <VoiceBubblePlayer
                audioDataUrl={pendingVoice.audioDataUrl}
                durationSec={pendingVoice.audioDurationSec}
                isMine
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPendingVoice(null)}
                aria-label="Удалить запись"
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-600 text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => handleSendMessage()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer hover:brightness-95 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Отправить голосовое
              </button>
            </div>
          </div>
        )}

        {/* Live Recording Bar */}
        {isRecording ? (
          <div className="p-2.5 rounded-2xl bg-[#FEF2F2] dark:bg-rose-950/40 border-2 border-[#F87171] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-red-600 animate-pulse shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-[#991B1B] dark:text-rose-200 tabular-nums">
                Идёт запись · {formatVoiceDuration(recordingSeconds)} /{' '}
                {formatVoiceDuration(MAX_VOICE_SECONDS)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelVoiceRecording}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-600 text-xs font-bold text-[#475569] dark:text-slate-300 cursor-pointer hover:bg-slate-50"
              >
                <X className="w-3.5 h-3.5" />
                Отмена
              </button>
              <button
                type="button"
                onClick={stopAndPreviewVoice}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] dark:text-white cursor-pointer hover:bg-slate-50"
              >
                <Square className="w-3 h-3 fill-current" />
                Стоп
              </button>
              <button
                type="button"
                onClick={stopAndSendVoice}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] cursor-pointer hover:brightness-95"
              >
                <Send className="w-3.5 h-3.5" />
                Отправить
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSendMessage} className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={1}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              disabled={!canComposeInCurrentTab}
              maxLength={MAX_CHAT_TEXT_LENGTH}
              placeholder={placeholderText}
              className="flex-1 min-h-[42px] max-h-[112px] px-3.5 py-2.5 text-sm rounded-2xl border border-[#CBD5E1] dark:border-slate-600 bg-[#FFFDF8] dark:bg-slate-800 text-[#0E2954] dark:text-white resize-none focus:outline-none focus:border-[#1D4ED8] dark:focus:border-amber-400"
            />
            <button
              type="button"
              onClick={startVoiceRecording}
              disabled={!canComposeInCurrentTab || isSending}
              title="Записать голосовое сообщение"
              aria-label="Записать голосовое сообщение"
              className="w-[42px] h-[42px] rounded-2xl bg-[#E5F6FE] dark:bg-slate-800 border-2 border-[#1D4ED8]/45 dark:border-sky-500/50 text-[#1D4ED8] dark:text-sky-300 flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#BAE6FD]/60 disabled:opacity-50"
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={
                !canComposeInCurrentTab ||
                isSending ||
                (!draftText.trim() && !pendingVoice)
              }
              aria-label="Отправить сообщение"
              className="h-[42px] px-4 rounded-2xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:brightness-95 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Отправить</span>
            </button>
          </form>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PosterHeroHeader
        title="Чат класса 5М"
        badgeText="5М"
        subtitle="Общий чат, личка с устазами, объявления и голосовые сообщения — без почты"
        frameColorHex={frameColorHex}
        animationIntensity={animationIntensity}
        compact
      />

      <PosterFrame frameColorHex={frameColorHex} borderStyle={borderStyle}>
        <div className="p-3.5 sm:p-6 space-y-4">
          {/* Setup Required: Anonymous Auth disabled in Firebase Console */}
          {anonymousDisabled && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/30 border-2 border-[#F59E0B] text-[#0E2954] dark:text-amber-100 space-y-3">
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold">
                    Остался 1 шаг в Firebase Console: включить вход без почты
                  </h3>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-amber-200/80">
                    Чтобы ученики заходили в чат без email и номера телефона, включите провайдер «Anonymous» в проекте Firebase:
                  </p>
                </div>
              </div>
              <ol className="list-decimal list-inside text-xs space-y-1 pl-1 font-medium">
                <li>Откройте настройки Authentication → Sign-in method в Firebase Console.</li>
                <li>Нажмите «Add new provider» и выберите <strong>Anonymous</strong>.</li>
                <li>Включите переключатель <strong>Enable</strong>, нажмите Save и вернитесь сюда.</li>
              </ol>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={consoleLinks.authProvidersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] hover:brightness-95"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Открыть Firebase Authentication
                </a>
                <button
                  type="button"
                  onClick={bootstrapChat}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 text-[#0E2954] dark:text-white cursor-pointer hover:bg-slate-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Проверить подключение
                </button>
              </div>
            </div>
          )}

          {/* Quota exceeded banner */}
          {quotaBlocked && (
            <div className="p-4 rounded-2xl bg-[#FEF2F2] border-2 border-[#EF4444] text-[#991B1B] space-y-2">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Достигнут дневной лимит Firebase Firestore</span>
              </div>
              <p className="text-xs leading-relaxed">
                Бесплатный дневной лимит чтения/записи сбросится завтра (после полуночи по тихоокеанскому времени).
              </p>
              <a
                href={consoleLinks.firestoreUpgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold underline"
              >
                Открыть квоты базы в Firebase Console
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Generic connection error */}
          {initError && !anonymousDisabled && (
            <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold">{initError}</span>
              <button
                type="button"
                onClick={bootstrapChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-[#FCA5A5] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Повторить
              </button>
            </div>
          )}

          {/* Top Identity Bar */}
          {!anonymousDisabled && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#DCE8F5] dark:border-slate-700">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2 ${
                    ustazProfile
                      ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                      : studentSession
                        ? 'bg-[#DCFCE7] border-[#16A34A] text-[#166534] dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-[#F1F5F9] dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-600 text-[#64748B]'
                  }`}
                >
                  {ustazProfile ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : studentSession ? (
                    <UserCheck className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                    {ustazProfile
                      ? 'Режим устаза / сотрудника 5М'
                      : studentSession
                        ? 'Аккаунт ученика 5М'
                        : 'Вход ещё не выполнен'}
                  </div>
                  <div className="text-sm font-extrabold text-[#0E2954] dark:text-white truncate">
                    {ustazProfile
                      ? ustazProfile.displayName
                      : studentSession
                        ? studentSession.studentName
                        : 'Выберите свой аккаунт и введите пароль ниже'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {ustazProfile ? (
                  <button
                    type="button"
                    onClick={handleExitUstazMode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-600 cursor-pointer hover:bg-slate-200"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Выйти из режима устаза
                  </button>
                ) : studentSession ? (
                  <>
                    <button
                      type="button"
                      onClick={handleExitStudentMode}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#0E2954] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-600 cursor-pointer hover:bg-slate-200"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Выйти
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUstazAuthError(null);
                        setShowUstazLoginForm((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl bg-[#FFFBEB] dark:bg-slate-800 border border-[#0E2954]/60 dark:border-amber-400/60 text-[#0E2954] dark:text-amber-300 cursor-pointer hover:brightness-95"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Устаз
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUstazLoginForm(false);
                        setShowStudentLoginPanel((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer hover:brightness-95"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {showStudentLoginPanel ? 'Скрыть вход' : 'Войти ученику'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUstazAuthError(null);
                        setShowUstazLoginForm((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl bg-[#FFFBEB] dark:bg-slate-800 border-2 border-[#0E2954]/70 dark:border-amber-400/60 text-[#0E2954] dark:text-amber-300 cursor-pointer hover:brightness-95"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {showUstazLoginForm ? 'Скрыть вход устаза' : 'Я устаз / устаза'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Inline Ustaz Password Login */}
          {showUstazLoginForm && !ustazProfile && authReady && (
            <form
              onSubmit={handleUstazAuthSubmit}
              className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800/80 border-2 border-[#1D4ED8]/40 dark:border-amber-400/40 space-y-3"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#0E2954] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-amber-400" />
                  Вход для устаза / сотрудника класса 5М
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  Выберите своё имя из журнала 5М и введите надёжный пароль устазов.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#475569] dark:text-slate-300">
                  Устазы, классная руководительница и модератор 5М:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mergedUstazList.map((uName) => (
                    <button
                      key={uName}
                      type="button"
                      onClick={() => setUstazNameInput(uName)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                        ustazNameInput === uName
                          ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                          : 'bg-white dark:bg-slate-900 border-[#CBD5E1] dark:border-slate-600 text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F6FE] dark:hover:bg-slate-700'
                      }`}
                    >
                      {uName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#0E2954] dark:text-slate-200">
                    Имя устаза / сотрудника
                  </span>
                  <input
                    type="text"
                    value={ustazNameInput}
                    onChange={(e) => setUstazNameInput(e.target.value)}
                    placeholder="Выберите выше или введите..."
                    maxLength={MAX_CHAT_NAME_LENGTH}
                    required
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white"
                  />
                </label>
                <div className="space-y-1">
                  <label
                    htmlFor="ustaz-password-input"
                    className="block text-xs font-bold text-[#0E2954] dark:text-slate-200"
                  >
                    Пароль устаза / устазы
                  </label>
                  <div className="relative">
                    <input
                      id="ustaz-password-input"
                      type={showUstazPassword ? 'text' : 'password'}
                      value={ustazCodeInput}
                      onChange={(e) => setUstazCodeInput(e.target.value)}
                      placeholder="Введите пароль устаза"
                      minLength={4}
                      maxLength={64}
                      autoComplete="off"
                      required
                      className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={
                        showUstazPassword ? 'Скрыть пароль' : 'Показать пароль'
                      }
                      onClick={() => setShowUstazPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E2954] dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      {showUstazPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {ustazAuthError && (
                <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold">
                  {ustazAuthError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={isSubmittingUstazAuth}
                  className="px-4 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer hover:brightness-95 disabled:opacity-60"
                >
                  {isSubmittingUstazAuth ? 'Проверка...' : 'Войти'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowUstazLoginForm(false)}
                  className="px-3 py-2 text-xs font-bold text-[#475569] dark:text-slate-300 cursor-pointer"
                >
                  Отмена
                </button>
              </div>
            </form>
          )}

          {/* Student Account Password Login Card */}
          {!isInitializing &&
            authReady &&
            !ustazProfile &&
            !studentSession &&
            showStudentLoginPanel && (
              <div
                ref={studentLoginCardRef}
                className="p-4 sm:p-5 rounded-2xl bg-[#F0F9FF] dark:bg-slate-800/80 border-2 border-[#7DD3FC] dark:border-slate-600 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0E2954] dark:text-white flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                      Вход в свой аккаунт ученика 5М
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      Выберите своё имя и введите свой личный пароль, чтобы писать в общий чат, отправлять голосовые и общаться лично с устазами.
                    </p>
                  </div>
                </div>

                {/* Quick student account selector pills */}
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {CLASS_5M_STUDENT_ACCOUNTS.map((stu) => {
                    const selected = stu.id === selectedStudentAccountId;
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => {
                          setSelectedStudentAccountId(stu.id);
                          setStudentAuthError(null);
                          studentPasswordInputRef.current?.focus();
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954] shadow-2xs'
                            : 'bg-white dark:bg-slate-900 border-[#CBD5E1] dark:border-slate-600 text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F6FE] dark:hover:bg-slate-700'
                        }`}
                      >
                        {stu.name}
                      </button>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleStudentAuthSubmit}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <label className="sm:col-span-5 block space-y-1">
                    <span className="text-[11px] font-bold text-[#0E2954] dark:text-slate-200">
                      Выбранный аккаунт
                    </span>
                    <select
                      value={selectedStudentAccountId}
                      onChange={(e) => {
                        setSelectedStudentAccountId(e.target.value);
                        setStudentAuthError(null);
                      }}
                      className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white"
                    >
                      {CLASS_5M_STUDENT_ACCOUNTS.map((stu) => (
                        <option key={stu.id} value={stu.id}>
                          {stu.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="sm:col-span-4 space-y-1">
                    <label
                      htmlFor="student-password-input"
                      className="block text-[11px] font-bold text-[#0E2954] dark:text-slate-200"
                    >
                      Пароль для «{selectedStudentAccount.name}»
                    </label>
                    <div className="relative">
                      <input
                        id="student-password-input"
                        ref={studentPasswordInputRef}
                        type={showStudentPassword ? 'text' : 'password'}
                        value={studentPasswordInput}
                        onChange={(e) =>
                          setStudentPasswordInput(e.target.value)
                        }
                        placeholder="Введите свой пароль..."
                        minLength={3}
                        maxLength={32}
                        autoComplete="off"
                        required
                        className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white"
                      />
                      <button
                        type="button"
                        aria-label={
                          showStudentPassword
                            ? 'Скрыть пароль'
                            : 'Показать пароль'
                        }
                        onClick={() => setShowStudentPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0E2954] dark:text-slate-400 dark:hover:text-white cursor-pointer"
                      >
                        {showStudentPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={isSubmittingStudentAuth}
                      className="w-full px-4 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer hover:brightness-95 disabled:opacity-60 h-[38px]"
                    >
                      {isSubmittingStudentAuth ? 'Вход...' : 'Войти в аккаунт'}
                    </button>
                  </div>
                </form>

                {studentAuthError && (
                  <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold">
                    {studentAuthError}
                  </div>
                )}
              </div>
            )}

          {/* Loading State */}
          {isInitializing && (
            <div className="py-10 text-center text-sm font-bold text-[#475569] dark:text-slate-400">
              Подключаем чат класса 5М...
            </div>
          )}

          {/* Main Chat Workspace (ALWAYS shows General + Broadcast history even before login; locks writing until logged in!) */}
          {!isInitializing && authReady && (
            <div className="space-y-3.5">
              {/* 3 Channel Switcher Tabs */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setActiveChannelTab('general')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-extrabold transition-all cursor-pointer ${
                    activeChannelTab === 'general'
                      ? 'bg-[#FFE135] border border-[#0E2954] text-[#0E2954] shadow-2xs'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  <MessagesSquare className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Общий чат ({generalMessages.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveChannelTab('direct')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-extrabold transition-all cursor-pointer ${
                    activeChannelTab === 'direct'
                      ? 'bg-[#FFE135] border border-[#0E2954] text-[#0E2954] shadow-2xs'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {ustazProfile
                      ? `Личка${unreadUstazTotal > 0 ? ` (${unreadUstazTotal})` : ''}`
                      : 'Личка с устазом'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveChannelTab('broadcast')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-extrabold transition-all cursor-pointer ${
                    activeChannelTab === 'broadcast'
                      ? 'bg-[#FFE135] border border-[#0E2954] text-[#0E2954] shadow-2xs'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Объявления ({broadcasts.length})
                  </span>
                </button>
              </div>

              {actionError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center justify-between gap-2">
                  <span>{actionError}</span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="underline cursor-pointer shrink-0"
                  >
                    Скрыть
                  </button>
                </div>
              )}

              {/* 1. GENERAL CLASS CHAT (Students + Ustazs together; full prior history loaded immediately) */}
              {activeChannelTab === 'general' && (
                <div className="rounded-2xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-slate-900/60 overflow-hidden flex flex-col">
                  <div className="px-4 py-2.5 bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#DCE8F5] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0E2954] dark:text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                      Общий чат класса 5М (ученики и устазы)
                    </span>
                    <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                      {isLoggedIn
                        ? 'Видна вся переписка класса · можно текст и голосовые'
                        : 'Только чтение до входа в аккаунт'}
                    </span>
                  </div>

                  <div className="relative">
                    <div
                      ref={feedScrollRef}
                      onScroll={handleFeedScroll}
                      className="p-3.5 sm:p-4 h-[430px] sm:h-[470px] overflow-y-auto space-y-1.5"
                    >
                      {generalMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#64748B] dark:text-slate-400 space-y-1.5 px-4">
                          <MessagesSquare className="w-8 h-8 opacity-40" />
                          <span className="font-bold">
                            В общем чате пока нет сообщений
                          </span>
                          <span>
                            Войдите в свой аккаунт и напишите или запишите первое голосовое сообщение для 5М!
                          </span>
                        </div>
                      ) : (
                        generalMessages.map((msg, idx) => {
                          const prev = idx > 0 ? generalMessages[idx - 1] : null;
                          const showDayDivider =
                            !prev ||
                            getDayKey(prev.createdAtMs) !==
                              getDayKey(msg.createdAtMs);
                          const isGroupedWithPrev =
                            Boolean(prev) &&
                            !showDayDivider &&
                            prev!.senderAccountId === msg.senderAccountId &&
                            prev!.senderName === msg.senderName &&
                            msg.createdAtMs - prev!.createdAtMs < 180000;

                          const isMine =
                            (ustazProfile &&
                              msg.senderRole === 'ustaz' &&
                              msg.senderName === ustazProfile.displayName) ||
                            (studentSession &&
                              msg.senderRole === 'student' &&
                              msg.senderAccountId === studentSession.accountId);

                          const canDelete = Boolean(
                            ustazProfile ||
                              (studentSession &&
                                msg.senderRole === 'student' &&
                                (msg.senderAccountId ===
                                  studentSession.accountId ||
                                  msg.senderUid === currentUid))
                          );

                          const isStaff = msg.senderRole === 'ustaz';

                          return (
                            <React.Fragment key={msg.id}>
                              {showDayDivider && (
                                <div className="py-2 flex justify-center">
                                  <span className="px-3 py-0.5 rounded-full bg-[#E2E8F0]/80 dark:bg-slate-800 text-[10.5px] font-bold text-[#475569] dark:text-slate-300">
                                    {formatDayDivider(msg.createdAtMs)}
                                  </span>
                                </div>
                              )}

                              <div
                                className={`flex items-end gap-2 ${
                                  isMine ? 'justify-end' : 'justify-start'
                                } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-2.5'}`}
                              >
                                {!isMine && (
                                  <div className="w-7 shrink-0">
                                    {!isGroupedWithPrev && (
                                      <div
                                        className={`w-7 h-7 rounded-full border text-[10px] font-extrabold flex items-center justify-center ${
                                          isStaff
                                            ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                                            : getStudentAvatarTone(
                                                msg.senderAccountId ||
                                                  msg.senderName
                                              )
                                        }`}
                                      >
                                        {getInitials(msg.senderName)}
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div
                                  className={`group max-w-[84%] sm:max-w-[74%] rounded-2xl px-3.5 py-2 border shadow-2xs space-y-1.5 ${
                                    isMine
                                      ? 'bg-[#FEF9C3] dark:bg-amber-900/40 border-[#FACC15] dark:border-amber-700 text-[#0E2954] dark:text-amber-50 rounded-br-sm'
                                      : isStaff
                                        ? 'bg-[#EFF6FF] dark:bg-slate-800 border-[#93C5FD] dark:border-sky-700 text-[#0E2954] dark:text-slate-100 rounded-bl-sm'
                                        : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700 text-[#0E2954] dark:text-slate-100 rounded-bl-sm'
                                  }`}
                                >
                                  {!isGroupedWithPrev && (
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                          className={`font-extrabold truncate ${
                                            isStaff
                                              ? 'text-[#1D4ED8] dark:text-amber-300'
                                              : 'text-[#0E2954] dark:text-sky-200'
                                          }`}
                                        >
                                          {msg.senderName}
                                        </span>
                                        {isStaff && (
                                          <span className="px-1.5 py-0.5 rounded-md bg-[#FFE135] text-[#0E2954] text-[9.5px] font-black shrink-0">
                                            {getStaffBadgeLabel(msg.senderName)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {msg.audioDataUrl && (
                                    <VoiceBubblePlayer
                                      audioDataUrl={msg.audioDataUrl}
                                      durationSec={msg.audioDurationSec}
                                      isMine={Boolean(isMine)}
                                      isUstaz={isStaff}
                                    />
                                  )}

                                  {msg.text && (
                                    <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                                      {msg.text}
                                    </p>
                                  )}

                                  <div className="flex items-center justify-end gap-2 text-[10px] font-semibold opacity-70">
                                    <span>
                                      {formatMessageClock(msg.createdAtMs)}
                                    </span>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        aria-label="Удалить сообщение"
                                        onClick={() =>
                                          deleteGeneralMessage(msg.id)
                                        }
                                        className="hover:text-red-600 cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </React.Fragment>
                          );
                        })
                      )}
                    </div>

                    {showScrollBottomBtn && (
                      <button
                        type="button"
                        onClick={() => scrollFeedToBottom(true)}
                        className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold shadow-md inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        К новым
                      </button>
                    )}
                  </div>

                  {renderComposerArea(
                    ustazProfile
                      ? 'Написать в общий чат класса 5М...'
                      : 'Написать сообщение классу и устазам...'
                  )}
                </div>
              )}

              {/* 2. PRIVATE 1-ON-1 CHAT (Student <-> Ustaz) */}
              {activeChannelTab === 'direct' && (
                <>
                  {!isLoggedIn ? (
                    <div className="rounded-2xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-slate-900/60 p-8 text-center space-y-3">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFFBEB] border-2 border-[#F59E0B] text-[#D97706] flex items-center justify-center">
                        <Lock className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm sm:text-base font-extrabold text-[#0E2954] dark:text-white">
                        Личная переписка закрыта до входа в аккаунт
                      </h4>
                      <p className="text-xs text-[#475569] dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                        Чтобы другие ученики не могли зайти под вашим именем, сначала выберите своё имя и введите пароль ученика (или войдите как устаз).
                      </p>
                      <button
                        type="button"
                        onClick={scrollToStudentLogin}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] cursor-pointer hover:brightness-95"
                      >
                        Войти в аккаунт ученика
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      {/* Left sidebar for Ustaz: all 14 Class 5M student dialogs */}
                      {ustazProfile && (
                        <div className="lg:col-span-4 rounded-2xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-slate-900/60 overflow-hidden flex flex-col max-h-[540px]">
                          <div className="p-3 border-b border-[#DCE8F5] dark:border-slate-700 bg-[#E5F6FE] dark:bg-slate-800 space-y-2">
                            <div className="text-xs font-extrabold text-[#0E2954] dark:text-white">
                              Ученики 5М ({CLASS_5M_STUDENT_ACCOUNTS.length})
                            </div>
                            <input
                              type="text"
                              value={threadSearch}
                              onChange={(e) => setThreadSearch(e.target.value)}
                              placeholder="Поиск ученика..."
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white"
                            />
                          </div>

                          <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800">
                            {combinedUstazStudentList.map((th) => {
                              const isSelected =
                                th.studentUid === selectedThreadAccountId;
                              return (
                                <button
                                  key={th.studentUid}
                                  type="button"
                                  onClick={() =>
                                    setSelectedThreadAccountId(th.studentUid)
                                  }
                                  className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer space-y-0.5 ${
                                    isSelected
                                      ? 'bg-[#FEF9C3] dark:bg-slate-800 border-l-4 border-[#1D4ED8] dark:border-amber-400'
                                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                                      {th.studentName}
                                    </span>
                                    {th.unreadForUstaz && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-[#EF4444] text-white shrink-0">
                                        Новое
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                                    {th.lastMessagePreview ||
                                      'Нажмите, чтобы написать лично'}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Private Chat Conversation Pane */}
                      <div
                        className={`${
                          ustazProfile ? 'lg:col-span-8' : 'lg:col-span-12'
                        } rounded-2xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-slate-900/60 overflow-hidden flex flex-col`}
                      >
                        <div className="px-4 py-2.5 bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#DCE8F5] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E2954] dark:text-white">
                            <Lock className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                            {ustazProfile ? (
                              selectedDmStudentName ? (
                                <span>
                                  Личный чат с учеником: {selectedDmStudentName}
                                </span>
                              ) : (
                                <span>
                                  Выберите ученика для личной переписки
                                </span>
                              )
                            ) : (
                              <span>
                                Личный чат с устазом (другие ученики не видят)
                              </span>
                            )}
                          </div>

                          {!ustazProfile && mergedUstazList.length > 0 && (
                            <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#475569] dark:text-slate-300 max-w-full">
                              <span className="shrink-0">Кому:</span>
                              <select
                                value={
                                  mergedUstazList.includes(
                                    selectedUstazRecipient
                                  )
                                    ? selectedUstazRecipient
                                    : mergedUstazList[0]
                                }
                                onChange={(e) =>
                                  setSelectedUstazRecipient(e.target.value)
                                }
                                className="max-w-[260px] sm:max-w-xs truncate px-2 py-1 rounded-lg border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white text-xs font-bold"
                              >
                                {mergedUstazList.map((uName) => (
                                  <option key={uName} value={uName}>
                                    {uName}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>

                        <div className="relative">
                          <div
                            ref={feedScrollRef}
                            onScroll={handleFeedScroll}
                            className="p-3.5 sm:p-4 space-y-2 h-[390px] sm:h-[430px] overflow-y-auto"
                          >
                            {ustazProfile && !selectedThreadAccountId ? (
                              <div className="h-full flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400 text-center px-4">
                                Выберите ученика слева, чтобы прочитать сообщения и ответить ему лично.
                              </div>
                            ) : directMessages.length === 0 ? (
                              <div className="h-full flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400 text-center px-4">
                                {ustazProfile
                                  ? 'Сообщений с этим учеником пока нет. Напишите или запишите голосовое!'
                                  : 'Выберите устаза или устазу выше и задайте вопрос текстом или голосом.'}
                              </div>
                            ) : (
                              directMessages.map((msg, idx) => {
                                const prev =
                                  idx > 0 ? directMessages[idx - 1] : null;
                                const showDayDivider =
                                  !prev ||
                                  getDayKey(prev.createdAtMs) !==
                                    getDayKey(msg.createdAtMs);
                                const isMine =
                                  (ustazProfile &&
                                    msg.senderRole === 'ustaz') ||
                                  (!ustazProfile &&
                                    msg.senderRole === 'student');

                                return (
                                  <React.Fragment key={msg.id}>
                                    {showDayDivider && (
                                      <div className="py-2 flex justify-center">
                                        <span className="px-3 py-0.5 rounded-full bg-[#E2E8F0]/80 dark:bg-slate-800 text-[10.5px] font-bold text-[#475569] dark:text-slate-300">
                                          {formatDayDivider(msg.createdAtMs)}
                                        </span>
                                      </div>
                                    )}

                                    <div
                                      className={`flex flex-col ${
                                        isMine ? 'items-end' : 'items-start'
                                      }`}
                                    >
                                      <div
                                        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 border shadow-2xs space-y-1.5 ${
                                          isMine
                                            ? 'bg-[#FEF9C3] dark:bg-amber-900/40 border-[#FACC15] dark:border-amber-700 text-[#0E2954] dark:text-amber-50 rounded-br-sm'
                                            : 'bg-white dark:bg-slate-800 border-[#CBD5E1] dark:border-slate-700 text-[#0E2954] dark:text-slate-100 rounded-bl-sm'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-3 text-[10.5px] font-bold opacity-75">
                                          <span>
                                            {msg.senderRole === 'ustaz'
                                              ? msg.senderName
                                              : `${msg.studentName} → ${msg.ustazName}`}
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            <span>
                                              {formatMessageClock(
                                                msg.createdAtMs
                                              )}
                                            </span>
                                            {(ustazProfile ||
                                              msg.senderUid === currentUid) && (
                                              <button
                                                type="button"
                                                aria-label="Удалить сообщение"
                                                onClick={() =>
                                                  deleteDirectMessage(
                                                    msg.studentUid,
                                                    msg.id
                                                  )
                                                }
                                                className="hover:text-red-500 cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        {msg.audioDataUrl && (
                                          <VoiceBubblePlayer
                                            audioDataUrl={msg.audioDataUrl}
                                            durationSec={msg.audioDurationSec}
                                            isMine={isMine}
                                            isUstaz={msg.senderRole === 'ustaz'}
                                          />
                                        )}

                                        {msg.text && (
                                          <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                                            {msg.text}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  </React.Fragment>
                                );
                              })
                            )}
                          </div>

                          {showScrollBottomBtn && (
                            <button
                              type="button"
                              onClick={() => scrollFeedToBottom(true)}
                              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold shadow-md inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                              К новым
                            </button>
                          )}
                        </div>

                        {renderComposerArea(
                          ustazProfile
                            ? selectedDmStudentName
                              ? `Ответить лично (${selectedDmStudentName})...`
                              : 'Сначала выберите ученика слева'
                            : `Написать лично (${
                                selectedUstazRecipient || DEFAULT_USTAZ_NAME
                              })...`
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 3. BROADCAST FEED (Read-only for students, Write for Ustazs) */}
              {activeChannelTab === 'broadcast' && (
                <div className="rounded-2xl border-2 border-[#DCE8F5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-slate-900/60 overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#DCE8F5] dark:border-slate-700 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0E2954] dark:text-white flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                      Канал объявлений для всего класса 5М
                    </span>
                    <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                      {ustazProfile
                        ? 'Видно всем ученикам 5М'
                        : 'Публикуют только устазы'}
                    </span>
                  </div>

                  <div className="relative">
                    <div
                      ref={feedScrollRef}
                      onScroll={handleFeedScroll}
                      className="p-3.5 sm:p-4 space-y-2.5 h-[410px] sm:h-[450px] overflow-y-auto"
                    >
                      {broadcasts.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400">
                          Пока объявлений нет.
                        </div>
                      ) : (
                        broadcasts.map((msg, idx) => {
                          const prev = idx > 0 ? broadcasts[idx - 1] : null;
                          const showDayDivider =
                            !prev ||
                            getDayKey(prev.createdAtMs) !==
                              getDayKey(msg.createdAtMs);
                          return (
                            <React.Fragment key={msg.id}>
                              {showDayDivider && (
                                <div className="py-2 flex justify-center">
                                  <span className="px-3 py-0.5 rounded-full bg-[#E2E8F0]/80 dark:bg-slate-800 text-[10.5px] font-bold text-[#475569] dark:text-slate-300">
                                    {formatDayDivider(msg.createdAtMs)}
                                  </span>
                                </div>
                              )}
                              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 shadow-2xs space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-[#1D4ED8] dark:text-amber-300">
                                    {msg.senderName} · Всем 5М
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                                      {formatMessageClock(msg.createdAtMs)}
                                    </span>
                                    {ustazProfile && (
                                      <button
                                        type="button"
                                        aria-label="Удалить объявление"
                                        onClick={() =>
                                          deleteBroadcastMessage(msg.id)
                                        }
                                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {msg.audioDataUrl && (
                                  <VoiceBubblePlayer
                                    audioDataUrl={msg.audioDataUrl}
                                    durationSec={msg.audioDurationSec}
                                    isUstaz
                                  />
                                )}
                                {msg.text && (
                                  <p className="text-sm text-[#0E2954] dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                                    {msg.text}
                                  </p>
                                )}
                              </div>
                            </React.Fragment>
                          );
                        })
                      )}
                    </div>

                    {showScrollBottomBtn && (
                      <button
                        type="button"
                        onClick={() => scrollFeedToBottom(true)}
                        className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] text-xs font-extrabold shadow-md inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        К новым
                      </button>
                    )}
                  </div>

                  {renderComposerArea(
                    'Написать или записать объявление для всего класса 5М...'
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </PosterFrame>
    </div>
  );
};

export const ChatView: React.FC<ChatViewProps> = (props) => (
  <ChatErrorBoundary>
    <ChatViewInner {...props} />
  </ChatErrorBoundary>
);
