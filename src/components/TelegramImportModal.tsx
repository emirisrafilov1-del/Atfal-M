import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Link2,
  Loader2,
  Megaphone,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  getSubjectStyle,
  HomeworkItem,
  HomeworkPriority,
  KNOWN_SUBJECTS,
  SubjectColorKey,
} from '../data/schoolData';
import { copyTextSafely } from '../utils/clipboard';

interface AnalyzedHomework {
  subject: string;
  title: string;
  dueDate: string;
  priority: HomeworkPriority;
  category: string;
}

interface AnalyzedLink {
  subject: string;
  title: string;
  url: string;
}

interface AnalyzedNote {
  kind: 'schedule' | 'exam' | 'announcement';
  title: string;
  detail: string;
}

interface AnalysisResult {
  summary: string;
  homework: AnalyzedHomework[];
  links: AnalyzedLink[];
  notes: AnalyzedNote[];
}

interface BotStatus {
  configured: boolean;
  connected?: boolean;
  botUsername?: string;
  botName?: string;
  error?: string;
}

interface SyncMeta {
  messageCount: number;
  chatTitles: string[];
  combinedText: string;
}

interface TelegramImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddHomeworkBatch: (
    items: Array<Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>>
  ) => void;
  onApplySubjectLink?: (subjectName: string, url: string) => void;
  onAddCustomLink?: (title: string, url: string) => void;
  subjectColors: Record<string, SubjectColorKey>;
  frameColorHex: string;
}

const PRIORITY_BADGE: Record<HomeworkPriority, { label: string; cls: string }> = {
  normal: { label: 'Обычное', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  important: { label: 'Важное', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  urgent: { label: 'Срочно', cls: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300' },
};

const NOTE_META: Record<
  AnalyzedNote['kind'],
  { label: string; cls: string; Icon: typeof Megaphone }
> = {
  schedule: {
    label: 'Расписание',
    cls: 'border-sky-300 bg-sky-50/80 dark:border-sky-800 dark:bg-sky-950/40',
    Icon: CalendarClock,
  },
  exam: {
    label: 'Контрольная / тест',
    cls: 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/40',
    Icon: AlertTriangle,
  },
  announcement: {
    label: 'Объявление',
    cls: 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40',
    Icon: Megaphone,
  },
};

export const TelegramImportModal: React.FC<TelegramImportModalProps> = ({
  isOpen,
  onClose,
  onAddHomeworkBatch,
  onApplySubjectLink,
  onAddCustomLink,
  subjectColors,
  frameColorHex,
}) => {
  const [rawText, setRawText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCheckingBot, setIsCheckingBot] = useState(false);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncMeta, setSyncMeta] = useState<SyncMeta | null>(null);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [selectedHw, setSelectedHw] = useState<Set<number>>(new Set());
  const [addedHwBanner, setAddedHwBanner] = useState<number | null>(null);
  const [savedLinkKeys, setSavedLinkKeys] = useState<Set<number>>(new Set());
  const [copiedNoteIdx, setCopiedNoteIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsCheckingBot(true);
    setSyncNotice(null);

    fetch('/api/telegram/status')
      .then((res) => res.json())
      .then((data: BotStatus) => {
        if (!cancelled) {
          setBotStatus(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBotStatus(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingBot(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleSyncFromGroup = async () => {
    setIsSyncing(true);
    setErrorMsg(null);
    setSyncNotice(null);
    setAddedHwBanner(null);
    setSavedLinkKeys(new Set());
    setSyncMeta(null);
    setShowRawPreview(false);

    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const response = await fetch('/api/telegram/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ todayIso, analyze: true }),
      });

      const payload = (await response.json()) as {
        error?: string;
        messageCount?: number;
        chats?: Array<{ id: number; title: string }>;
        combinedText?: string;
        analysis?: AnalysisResult | null;
      };

      if (!response.ok) {
        if (payload.combinedText) {
          setRawText(payload.combinedText);
        }
        setErrorMsg(payload.error || 'Не удалось получить сообщения из группы.');
        return;
      }

      const count = payload.messageCount || 0;
      if (count === 0) {
        const handle = botStatus?.botUsername ? `@${botStatus.botUsername}` : 'бот';
        setSyncNotice(
          `Подключён ${handle}, но новых сообщений пока нет. Отправьте любое сообщение с ДЗ или новостью в группу класса (убедитесь, что в @BotFather выполнено /setprivacy → Disable) и нажмите кнопку снова.`
        );
        return;
      }

      const combined = payload.combinedText || '';
      const chatTitles = Array.isArray(payload.chats)
        ? payload.chats.map((c) => c.title).filter(Boolean)
        : [];
      setSyncMeta({ messageCount: count, chatTitles, combinedText: combined });
      setRawText(combined);

      if (payload.analysis) {
        const normalized: AnalysisResult = {
          summary: payload.analysis.summary || 'Сообщения разобраны.',
          homework: Array.isArray(payload.analysis.homework)
            ? payload.analysis.homework
            : [],
          links: Array.isArray(payload.analysis.links)
            ? payload.analysis.links
            : [],
          notes: Array.isArray(payload.analysis.notes)
            ? payload.analysis.notes
            : [],
        };
        setResult(normalized);
        setSelectedHw(new Set(normalized.homework.map((_, i) => i)));
      }
    } catch {
      setErrorMsg('Ошибка соединения с сервером. Проверьте интернет и попробуйте снова.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAnalyze = async () => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setErrorMsg('Вставьте текст сообщений из группы класса.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setAddedHwBanner(null);
    setSavedLinkKeys(new Set());

    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const response = await fetch('/api/telegram/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, todayIso }),
      });

      const payload = (await response.json()) as Partial<AnalysisResult> & {
        error?: string;
      };

      if (!response.ok) {
        setErrorMsg(payload.error || 'Не удалось разобрать сообщения.');
        return;
      }

      const normalized: AnalysisResult = {
        summary: payload.summary || 'Сообщения разобраны.',
        homework: Array.isArray(payload.homework) ? payload.homework : [],
        links: Array.isArray(payload.links) ? payload.links : [],
        notes: Array.isArray(payload.notes) ? payload.notes : [],
      };
      setResult(normalized);
      setSelectedHw(new Set(normalized.homework.map((_, i) => i)));
    } catch {
      setErrorMsg('Ошибка соединения с сервером. Проверьте интернет и попробуйте снова.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleHw = (idx: number) => {
    setSelectedHw((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handleAddSelectedHomework = () => {
    if (!result) return;
    const picked = result.homework.filter((_, idx) => selectedHw.has(idx));
    if (picked.length === 0) return;

    onAddHomeworkBatch(
      picked.map((item) => ({
        subject: item.subject || 'Общее',
        title: item.title,
        dueDate: item.dueDate || '',
        priority: item.priority || 'normal',
        category: item.category || 'Упражнение',
      }))
    );
    setAddedHwBanner(picked.length);
    setSelectedHw(new Set());
  };

  const handleSaveLink = (idx: number, link: AnalyzedLink) => {
    const matchedSubject = KNOWN_SUBJECTS.find(
      (s) => s.toLowerCase() === link.subject.trim().toLowerCase()
    );
    if (matchedSubject && onApplySubjectLink) {
      onApplySubjectLink(matchedSubject, link.url);
    } else if (onAddCustomLink) {
      onAddCustomLink(link.title || link.subject || 'Ссылка из группы', link.url);
    }
    setSavedLinkKeys((prev) => new Set(prev).add(idx));
  };

  const handleCopyNote = async (idx: number, note: AnalyzedNote) => {
    const text = note.title && note.detail ? `${note.title}\n${note.detail}` : note.title || note.detail;
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedNoteIdx(idx);
      window.setTimeout(() => {
        setCopiedNoteIdx((prev) => (prev === idx ? null : prev));
      }, 1500);
    }
  };

  const handleReset = () => {
    setRawText('');
    setResult(null);
    setErrorMsg(null);
    setSyncNotice(null);
    setSyncMeta(null);
    setShowRawPreview(false);
    setSelectedHw(new Set());
    setAddedHwBanner(null);
    setSavedLinkKeys(new Set());
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center p-3 sm:p-5 bg-[#0E2954]/55 backdrop-blur-xs"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Разбор сообщений из Telegram"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] flex flex-col p-1.5 rounded-[1.5rem] border-[2.5px] border-[#1D4ED8] shadow-2xl"
            style={{ backgroundColor: frameColorHex }}
          >
            <div className="flex flex-col max-h-[calc(90dvh-0.75rem)] overflow-hidden rounded-[1.15rem] bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-700">
              {/* Header */}
              <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-[#DCE8F5] dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#0088CC] text-white flex items-center justify-center shrink-0 border-2 border-[#0E2954]">
                    <Send className="w-4 h-4 -ml-0.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display font-black text-base sm:text-lg text-[#0E2954] dark:text-white leading-tight truncate">
                      Разбор из Telegram
                    </h2>
                    <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 truncate">
                      Вставьте сообщения из группы класса — выделим ДЗ, ссылки и объявления
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть"
                  className="p-2 rounded-xl text-[#475569] hover:text-[#0E2954] dark:text-slate-400 dark:hover:text-white hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
                {!result ? (
                  <>
                    {/* Automatic Bot Sync Card */}
                    <div className="p-3.5 rounded-2xl bg-[#E5F6FE]/80 dark:bg-sky-950/40 border-2 border-[#0088CC]/40 dark:border-sky-700/70 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#0E2954] dark:text-white">
                            <Send className="w-3.5 h-3.5 text-[#0088CC] shrink-0" />
                            <span>
                              {isCheckingBot
                                ? 'Проверяю бота класса...'
                                : botStatus?.connected
                                  ? `Бот класса подключён${botStatus.botUsername ? ` (@${botStatus.botUsername})` : ''}`
                                  : 'Автозагрузка из группы'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] sm:text-xs text-[#334E7B] dark:text-slate-300 leading-snug">
                            {botStatus?.connected
                              ? 'Нажмите, чтобы автоматически прочитать свежие сообщения из группы и разобрать ДЗ, ссылки и объявления.'
                              : botStatus?.configured && botStatus.error
                                ? botStatus.error
                                : 'Пока бот не подключён — можно просто вставить скопированные сообщения ниже.'}
                          </p>
                        </div>
                        {botStatus?.connected && (
                          <button
                            type="button"
                            disabled={isSyncing || isLoading}
                            onClick={() => void handleSyncFromGroup()}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-white bg-[#0088CC] border-2 border-[#0E2954] rounded-xl hover:brightness-105 disabled:opacity-55 cursor-pointer shrink-0 shadow-2xs"
                          >
                            {isSyncing ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Читаю группу...
                              </>
                            ) : (
                              <>
                                <RefreshCw className="w-4 h-4" />
                                Загрузить и разобрать
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      {syncNotice && (
                        <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-[#0088CC]/30 text-xs text-[#0E2954] dark:text-slate-200 leading-relaxed">
                          {syncNotice}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                      <span className="flex-1 h-px bg-[#DCE8F5] dark:bg-slate-700" />
                      <span>или вставьте сообщения вручную</span>
                      <span className="flex-1 h-px bg-[#DCE8F5] dark:bg-slate-700" />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="tg-import-textarea"
                        className="block text-xs font-bold text-[#0E2954] dark:text-slate-200"
                      >
                        Скопированные сообщения из группы
                      </label>
                      <textarea
                        id="tg-import-textarea"
                        value={rawText}
                        onChange={(e) => {
                          setRawText(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        maxLength={12000}
                        rows={6}
                        placeholder={
                          'Например:\n«Завтра по математике стр. 42, №125 и 126. По русскому повторить § 14, будет проверочная.\nУрок английского в 9:40 по ссылке https://zoom.us/j/...»'
                        }
                        className="w-full px-3.5 py-3 text-sm leading-relaxed text-[#0E2954] dark:text-white bg-white dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#1D4ED8] resize-y"
                      />
                      <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
                        <span>Можно вставить сразу несколько сообщений подряд</span>
                        <span className="font-mono-tabular">
                          {rawText.length}/12 000
                        </span>
                      </div>
                    </div>

                    {errorMsg && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300">
                        {errorMsg}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-4">
                    {/* Source Meta from Telegram Bot */}
                    {syncMeta && (
                      <div className="rounded-2xl border border-[#CBD8E6] dark:border-slate-700 bg-white dark:bg-slate-800/70 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setShowRawPreview((v) => !v)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#334E7B] dark:text-slate-200 hover:bg-[#F8FBFE] dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="truncate">
                            Получено из Telegram: {syncMeta.messageCount} сообщ.
                            {syncMeta.chatTitles.length > 0
                              ? ` · ${syncMeta.chatTitles.join(', ')}`
                              : ''}
                          </span>
                          {showRawPreview ? (
                            <ChevronUp className="w-4 h-4 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" />
                          )}
                        </button>
                        {showRawPreview && (
                          <pre className="px-3.5 pb-3 pt-1 max-h-44 overflow-y-auto whitespace-pre-wrap break-words font-sans text-[11.5px] leading-relaxed text-[#475569] dark:text-slate-300 border-t border-[#E2E8F0] dark:border-slate-700">
                            {syncMeta.combinedText}
                          </pre>
                        )}
                      </div>
                    )}

                    {/* Summary */}
                    <div className="p-3.5 rounded-2xl bg-[#E5F6FE]/80 dark:bg-sky-950/40 border-2 border-[#1D4ED8]/25 dark:border-sky-800 flex items-start gap-2.5">
                      <MessageSquareText className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300 shrink-0 mt-0.5" />
                      <p className="text-xs sm:text-sm font-medium text-[#0E2954] dark:text-slate-100 leading-relaxed">
                        {result.summary}
                      </p>
                    </div>

                    {addedHwBanner !== null && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          Добавлено заданий в «Дневник ДЗ»: {addedHwBanner}
                        </span>
                      </div>
                    )}

                    {/* Homework section */}
                    {result.homework.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display font-black text-sm text-[#0E2954] dark:text-white">
                            Домашние задания ({result.homework.length})
                          </h3>
                          {selectedHw.size > 0 && (
                            <button
                              type="button"
                              onClick={handleAddSelectedHomework}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Добавить выбранные ({selectedHw.size})
                            </button>
                          )}
                        </div>
                        <div className="space-y-2">
                          {result.homework.map((hw, idx) => {
                            const st = getSubjectStyle(hw.subject, subjectColors);
                            const prio = PRIORITY_BADGE[hw.priority] || PRIORITY_BADGE.normal;
                            const isChecked = selectedHw.has(idx);
                            return (
                              <label
                                key={`${hw.subject}-${idx}`}
                                className={`flex items-start gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-white dark:bg-slate-800 border-[#1D4ED8]/60 dark:border-sky-500/60'
                                    : 'bg-[#F8FAFC] dark:bg-slate-800/40 border-[#E2E8F0] dark:border-slate-700 opacity-75'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleHw(idx)}
                                  className="mt-1 w-4 h-4 accent-[#1D4ED8] rounded shrink-0"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span
                                      className={`px-2 py-0.5 rounded-full font-extrabold ${st.bg} ${st.text}`}
                                    >
                                      {hw.subject}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold">
                                      {hw.category}
                                    </span>
                                    {hw.priority !== 'normal' && (
                                      <span className={`px-2 py-0.5 rounded-full font-bold ${prio.cls}`}>
                                        {prio.label}
                                      </span>
                                    )}
                                    {hw.dueDate && (
                                      <span className="font-mono-tabular font-semibold text-[#475569] dark:text-slate-400">
                                        до {hw.dueDate}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm font-medium text-[#0E2954] dark:text-white break-words">
                                    {hw.title}
                                  </p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Links section */}
                    {result.links.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="font-display font-black text-sm text-[#0E2954] dark:text-white">
                          Ссылки из сообщений ({result.links.length})
                        </h3>
                        <div className="space-y-2">
                          {result.links.map((lnk, idx) => {
                            const isSaved = savedLinkKeys.has(idx);
                            const matchedSubj = KNOWN_SUBJECTS.find(
                              (s) => s.toLowerCase() === lnk.subject.trim().toLowerCase()
                            );
                            return (
                              <div
                                key={`${lnk.url}-${idx}`}
                                className="p-3 rounded-2xl bg-white dark:bg-slate-800 border-2 border-[#DCE8F5] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="min-w-0 flex items-start gap-2">
                                  <Link2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0 mt-0.5" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#0E2954] dark:text-white">
                                      {lnk.title}
                                      {matchedSubj ? ` · ${matchedSubj}` : ''}
                                    </div>
                                    <div className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                                      {lnk.url}
                                    </div>
                                  </div>
                                </div>
                                {(onApplySubjectLink || onAddCustomLink) && (
                                  <button
                                    type="button"
                                    disabled={isSaved}
                                    onClick={() => handleSaveLink(idx, lnk)}
                                    className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl shrink-0 cursor-pointer disabled:cursor-default ${
                                      isSaved
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-[#E5F6FE] text-[#1D4ED8] hover:bg-[#D5EFFC] dark:bg-sky-950/60 dark:text-sky-300'
                                    }`}
                                  >
                                    {isSaved ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        Сохранено
                                      </>
                                    ) : matchedSubj ? (
                                      'К предмету'
                                    ) : (
                                      'В ссылки'
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Notes section */}
                    {result.notes.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="font-display font-black text-sm text-[#0E2954] dark:text-white">
                          Изменения и объявления ({result.notes.length})
                        </h3>
                        <div className="space-y-2">
                          {result.notes.map((note, idx) => {
                            const meta = NOTE_META[note.kind] || NOTE_META.announcement;
                            const NoteIcon = meta.Icon;
                            return (
                              <div
                                key={`${note.kind}-${idx}`}
                                className={`p-3 rounded-2xl border-2 flex items-start justify-between gap-2.5 ${meta.cls}`}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <NoteIcon className="w-4 h-4 text-[#0E2954] dark:text-white shrink-0 mt-0.5" />
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#475569] dark:text-slate-300">
                                      {meta.label}
                                    </div>
                                    {note.title && (
                                      <div className="text-sm font-bold text-[#0E2954] dark:text-white">
                                        {note.title}
                                      </div>
                                    )}
                                    {note.detail && (
                                      <p className="text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed">
                                        {note.detail}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyNote(idx, note)}
                                  aria-label="Скопировать объявление"
                                  className="p-1.5 rounded-lg text-[#475569] hover:text-[#0E2954] dark:text-slate-300 dark:hover:text-white bg-white/70 dark:bg-slate-900/50 cursor-pointer shrink-0"
                                >
                                  {copiedNoteIdx === idx ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {result.homework.length === 0 &&
                      result.links.length === 0 &&
                      result.notes.length === 0 && (
                        <div className="py-8 text-center rounded-2xl border-2 border-dashed border-[#CBD8E6] dark:border-slate-700 text-xs sm:text-sm text-[#475569] dark:text-slate-400">
                          В этом тексте не найдено домашних заданий, ссылок или важных объявлений.
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-[#DCE8F5] dark:border-slate-800 bg-[#F8FBFE] dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
                {result ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#334E7B] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#E5F6FE] dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Новый текст
                      </button>
                      {botStatus?.connected && (
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => void handleSyncFromGroup()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#0088CC] border border-[#0E2954] rounded-xl hover:brightness-105 disabled:opacity-55 cursor-pointer"
                        >
                          {isSyncing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          Обновить из группы
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-xs font-extrabold bg-[#0E2954] dark:bg-[#FFE135] text-white dark:text-[#0E2954] rounded-xl cursor-pointer"
                    >
                      Готово
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-3.5 py-2 text-xs font-bold text-[#475569] dark:text-slate-300 hover:text-[#0E2954] dark:hover:text-white cursor-pointer"
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      disabled={isLoading || !rawText.trim()}
                      onClick={() => void handleAnalyze()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-50 cursor-pointer"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Разбираю...
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          Разобрать сообщения
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
