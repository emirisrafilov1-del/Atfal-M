import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Forward,
  Heart,
  Info,
  Megaphone,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Quote,
  Reply,
  Search,
  Send,
  Share2,
  TextCursorInput,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';

export const TELEGRAM_REACTIONS = ['👍', '❤️', '😂', '😮', '🤲', '🌟'];

export interface TelegramActionPayload {
  id: string;
  senderName: string;
  senderRole: 'student' | 'ustaz';
  senderAccountId: string;
  senderUid: string;
  createdAtMs: number;
  text: string;
  previewText: string;
  audioDataUrl?: string;
  imageDataUrl?: string;
  canEdit: boolean;
  canDelete: boolean;
  isMine: boolean;
  threadId?: string;
}

interface SwipeGestureRowProps {
  children: React.ReactNode;
  isMine: boolean;
  canReply: boolean;
  quickReactEmoji: string;
  selectionMode: boolean;
  isSelected: boolean;
  disabled?: boolean;
  onToggleSelect: () => void;
  onSwipeReply: () => void;
  onSwipeReact: () => void;
  onLongPress: () => void;
  onContextMenuOpen: () => void;
}

const SWIPE_TRIGGER_PX = 54;
const SWIPE_MAX_PX = 76;
const LONG_PRESS_MS = 420;

export const TelegramSwipeMessageRow: React.FC<SwipeGestureRowProps> = ({
  children,
  canReply,
  quickReactEmoji,
  selectionMode,
  isSelected,
  disabled = false,
  onToggleSelect,
  onSwipeReply,
  onSwipeReact,
  onLongPress,
  onContextMenuOpen,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPressing, setIsPressing] = useState(false);

  const rowRef = useRef<HTMLDivElement | null>(null);
  const dragXRef = useRef(0);
  const startRef = useRef<{
    x: number;
    y: number;
    pointerId: number;
    lockedAxis: 'none' | 'x' | 'y';
    firedHaptic: boolean;
    active: boolean;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setIsPressing(false);
  };

  useEffect(() => () => clearLongPress(), []);

  // Non-passive native touchmove prevents horizontal feed wobbling/scrolling while swiping a message
  useEffect(() => {
    const node = rowRef.current;
    if (!node) return;
    const onNativeMove = (e: TouchEvent) => {
      const st = startRef.current;
      if (!st || !st.active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - st.x;
      const dy = touch.clientY - st.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (st.lockedAxis === 'x' || (st.lockedAxis === 'none' && absX > 8 && absX > absY * 1.15)) {
        if (e.cancelable) e.preventDefault();
      }
    };
    node.addEventListener('touchmove', onNativeMove, { passive: false });
    return () => node.removeEventListener('touchmove', onNativeMove);
  }, []);

  const triggerHaptic = (ms = 12) => {
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Ignore unsupported vibrate
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || selectionMode || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest('button, a, input, textarea, [role="slider"], audio')
    ) {
      return;
    }
    const touch = e.touches[0];
    // Leave left screen edge alone so mobile back-swipe gesture works smoothly
    if (touch.clientX < 20) return;

    startRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      pointerId: 0,
      lockedAxis: 'none',
      firedHaptic: false,
      active: true,
    };
    suppressClickRef.current = false;

    clearLongPress();
    setIsPressing(true);
    longPressTimerRef.current = window.setTimeout(() => {
      if (!startRef.current?.active || startRef.current.lockedAxis !== 'none') {
        return;
      }
      startRef.current.active = false;
      suppressClickRef.current = true;
      setIsPressing(false);
      try {
        window.getSelection()?.removeAllRanges();
      } catch {
        // Ignore selection errors
      }
      triggerHaptic(18);
      onLongPress();
    }, LONG_PRESS_MS);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const st = startRef.current;
    if (!st || !st.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - st.x;
    const dy = touch.clientY - st.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (st.lockedAxis === 'none') {
      if (absX > 8 || absY > 8) {
        clearLongPress();
        if (absX > absY * 1.15) {
          st.lockedAxis = 'x';
          setIsDragging(true);
        } else {
          st.lockedAxis = 'y';
          return;
        }
      } else {
        return;
      }
    }

    if (st.lockedAxis !== 'x') return;

    // Allow swipe left (reply) and swipe right (quick react)
    let clamped = 0;
    if (dx < 0 && canReply) {
      clamped = -Math.min(SWIPE_MAX_PX, Math.abs(dx) * 0.78);
    } else if (dx > 0) {
      clamped = Math.min(SWIPE_MAX_PX, dx * 0.78);
    }
    dragXRef.current = clamped;
    setDragX(clamped);

    const crossed = Math.abs(clamped) >= SWIPE_TRIGGER_PX;
    if (crossed && !st.firedHaptic) {
      st.firedHaptic = true;
      triggerHaptic(14);
    } else if (!crossed && st.firedHaptic) {
      st.firedHaptic = false;
    }
  };

  const finishTouch = () => {
    clearLongPress();
    const st = startRef.current;
    startRef.current = null;
    if (!st) return;

    const finalDrag = dragXRef.current;
    if (st.lockedAxis === 'x') {
      if (finalDrag <= -SWIPE_TRIGGER_PX && canReply) {
        suppressClickRef.current = true;
        onSwipeReply();
      } else if (finalDrag >= SWIPE_TRIGGER_PX) {
        suppressClickRef.current = true;
        onSwipeReact();
      }
    }
    dragXRef.current = 0;
    setIsDragging(false);
    setDragX(0);
  };

  const replyProgress = Math.min(1, Math.max(0, -dragX / SWIPE_TRIGGER_PX));
  const reactProgress = Math.min(1, Math.max(0, dragX / SWIPE_TRIGGER_PX));

  return (
    <div
      ref={rowRef}
      className={`relative flex items-center w-full overflow-x-clip touch-pan-y select-none [-webkit-touch-callout:none] ${
        selectionMode ? 'cursor-pointer rounded-2xl px-1.5 py-0.5 transition-colors' : ''
      } ${
        selectionMode && isSelected
          ? 'bg-[#1D4ED8]/10 dark:bg-sky-500/15'
          : ''
      }`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={finishTouch}
      onTouchCancel={finishTouch}
      onClick={(e) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          e.stopPropagation();
          return;
        }
        if (selectionMode) {
          e.stopPropagation();
          onToggleSelect();
        }
      }}
      onContextMenu={(e) => {
        if (disabled || selectionMode) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('a, input, textarea')) return;
        e.preventDefault();
        e.stopPropagation();
        triggerHaptic(12);
        onContextMenuOpen();
      }}
    >
      {/* Multi-select checkbox */}
      {selectionMode && (
        <div className="shrink-0 mr-2 flex items-center justify-center">
          <span
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
              isSelected
                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white scale-105 shadow-xs'
                : 'bg-white/90 dark:bg-slate-800 border-[#0E2954]/30 dark:border-slate-500'
            }`}
          >
            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </span>
        </div>
      )}

      {/* Left swipe-right indicator: Quick React */}
      {dragX > 6 && (
        <div
          aria-hidden="true"
          style={{
            opacity: reactProgress,
            transform: `translateY(-50%) scale(${0.65 + reactProgress * 0.45})`,
          }}
          className={`pointer-events-none absolute left-2 top-1/2 z-20 w-9 h-9 rounded-full flex items-center justify-center shadow-md border-2 transition-colors ${
            reactProgress >= 1
              ? 'bg-rose-500 border-white text-white'
              : 'bg-white/95 dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-600 text-rose-500'
          }`}
        >
          {quickReactEmoji === '❤️' ? (
            <Heart className="w-4 h-4 fill-current" />
          ) : (
            <span className="text-base leading-none">{quickReactEmoji}</span>
          )}
        </div>
      )}

      {/* Right swipe-left indicator: Reply */}
      {dragX < -6 && (
        <div
          aria-hidden="true"
          style={{
            opacity: replyProgress,
            transform: `translateY(-50%) scale(${0.65 + replyProgress * 0.45})`,
          }}
          className={`pointer-events-none absolute right-2 top-1/2 z-20 w-9 h-9 rounded-full flex items-center justify-center shadow-md border-2 transition-colors ${
            replyProgress >= 1
              ? 'bg-[#1D4ED8] border-white text-white'
              : 'bg-white/95 dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-600 text-[#1D4ED8] dark:text-sky-300'
          }`}
        >
          <Reply className="w-4 h-4" />
        </div>
      )}

      {/* Translated row content */}
      <div
        style={{
          transform: `translate3d(${dragX}px, 0, 0) scale(${
            isPressing ? 0.97 : 1
          })`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`w-full min-w-0 ${isDragging ? 'will-change-transform' : ''}`}
      >
        {children}
      </div>
    </div>
  );
};

interface TelegramContextMenuProps {
  msg: TelegramActionPayload | null;
  reactionEmoji?: string;
  isBookmarked: boolean;
  isPinned: boolean;
  canReply: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: (customSnippet?: string) => void;
  onQuoteInsert: (quotedText: string, author: string) => void;
  onInsertDraft: (text: string) => void;
  onCopyQuote: (text: string, author: string, dateLabel?: string) => void;
  onShare: (text: string, author: string) => void;
  onSearchSimilar: (query: string) => void;
  onEdit: () => void;
  onForward: () => void;
  onSelect: () => void;
  onTogglePin: () => void;
  onToggleBookmark: () => void;
  onCopy: (customText?: string) => void;
  onSpeak: () => void;
  onMarkUnread: () => void;
  onDelete: () => void;
}

function getCleanMessageText(raw: string): string {
  // Strip reply header prefix "> Author: ..." if present so user sees clean body text
  const m = raw.match(/^>\s*[^:\n]+:\s*[^\n]+\n\n([\s\S]*)$/);
  return (m ? m[1] : raw).trim();
}

function formatFullDateTime(ms: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('ru-RU', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const TelegramContextMenu: React.FC<TelegramContextMenuProps> = ({
  msg,
  reactionEmoji,
  isBookmarked,
  isPinned,
  canReply,
  onClose,
  onReact,
  onReply,
  onQuoteInsert,
  onInsertDraft,
  onCopyQuote,
  onShare,
  onSearchSimilar,
  onEdit,
  onForward,
  onSelect,
  onTogglePin,
  onToggleBookmark,
  onCopy,
  onSpeak,
  onMarkUnread,
  onDelete,
}) => {
  const [subView, setSubView] = useState<'menu' | 'select-text' | 'info'>('menu');
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const selectableRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!msg) return;
    setSubView('menu');
    setSelectedSnippet('');
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Ignore selection errors
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subView !== 'menu') setSubView('menu');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [msg, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track highlighted text inside the "Выделить текст" modal box
  useEffect(() => {
    if (subView !== 'select-text') return;
    const updateSelection = () => {
      const sel = window.getSelection();
      const box = selectableRef.current;
      if (!sel || !box || sel.isCollapsed) {
        setSelectedSnippet('');
        return;
      }
      const anchor = sel.anchorNode;
      if (anchor && box.contains(anchor)) {
        setSelectedSnippet(sel.toString().trim());
      }
    };
    document.addEventListener('selectionchange', updateSelection);
    return () => document.removeEventListener('selectionchange', updateSelection);
  }, [subView]);

  const cleanText = msg ? getCleanMessageText(msg.text || '') : '';
  const hasCopyableText = Boolean(cleanText && !cleanText.startsWith('[[STICKER:'));
  const dateLabel = msg ? formatFullDateTime(msg.createdAtMs) : '';
  const activeQuoteText = selectedSnippet || cleanText;
  const wordCount = hasCopyableText
    ? cleanText.split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <AnimatePresence>
      {msg && (
        <motion.div
          key="tg-ctx-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] bg-[#0B1528]/65 flex flex-col items-center justify-center p-4 gap-2.5 select-none [-webkit-touch-callout:none]"
        >
          {/* Floating Reaction Pill */}
          {subView === 'menu' && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 460, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954]/80 dark:border-slate-600 shadow-2xl max-w-full"
            >
              {TELEGRAM_REACTIONS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    onReact(em);
                    onClose();
                  }}
                  className={`w-10 h-10 rounded-full text-xl leading-none flex items-center justify-center cursor-pointer transition-transform active:scale-90 sm:hover:scale-115 ${
                    reactionEmoji === em
                      ? 'bg-[#FFE135] border border-[#0E2954]/40 shadow-xs'
                      : 'hover:bg-[#E5F6FE] dark:hover:bg-slate-800'
                  }`}
                >
                  {em}
                </button>
              ))}
            </motion.div>
          )}

          {/* Elevated Message Preview Snippet (menu view only) */}
          {subView === 'menu' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[320px] px-3.5 py-2.5 rounded-2xl bg-[#E5F6FE] dark:bg-[#173663] border-2 border-[#1D4ED8]/40 dark:border-sky-400/40 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold text-[#1D4ED8] dark:text-sky-300 truncate">
                  {msg.senderName}
                </div>
                {msg.createdAtMs > 0 && (
                  <span className="text-[10px] font-mono-tabular font-bold text-[#0E2954]/60 dark:text-sky-200/70 shrink-0">
                    {new Date(msg.createdAtMs).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-[#0E2954] dark:text-slate-100 line-clamp-2 mt-0.5 break-words">
                {msg.previewText || 'Сообщение'}
              </div>
            </motion.div>
          )}

          {/* Subview 1: Native Selectable Text Modal (partial copy & partial quote!) */}
          {subView === 'select-text' && (
            <motion.div
              key="ctx-select-text"
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-3xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-600 shadow-2xl overflow-hidden flex flex-col max-h-[78dvh]"
            >
              <div className="px-3.5 py-2.5 bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#CBD8E6] dark:border-slate-700 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSubView('menu')}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Назад</span>
                </button>
                <span className="text-xs font-black text-[#0E2954] dark:text-white">
                  Выделить текст
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть"
                  className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-2.5 overflow-y-auto">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Зажми или проведи пальцем по нужному фрагменту — можно скопировать или процитировать именно его.
                </p>
                <div
                  ref={selectableRef}
                  className="allow-select p-3 rounded-2xl bg-white dark:bg-slate-950 border-2 border-[#1D4ED8]/35 dark:border-sky-500/40 text-sm leading-relaxed font-medium text-[#0E2954] dark:text-slate-100 whitespace-pre-wrap break-words cursor-text"
                >
                  {cleanText}
                </div>
                {selectedSnippet && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-[#FFE135]/35 dark:bg-amber-500/20 border border-[#D97706]/30 text-[11px] font-bold text-[#0E2954] dark:text-amber-200 line-clamp-2">
                    Выбрано: «{selectedSnippet}»
                  </div>
                )}
              </div>

              <div className="p-2.5 pt-2 border-t border-[#DCE8F5] dark:border-slate-800 grid grid-cols-2 gap-1.5 bg-[#FFFDF5] dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    onCopy(activeQuoteText);
                    onClose();
                  }}
                  className="px-3 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#1E40AF]"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedSnippet ? 'Копир. выбор' : 'Копировать всё'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCopyQuote(activeQuoteText, msg.senderName, dateLabel);
                    onClose();
                  }}
                  className="px-3 py-2.5 rounded-xl bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/30 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#FACC15]"
                >
                  <Quote className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Как цитату</span>
                </button>
                {canReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuoteInsert(activeQuoteText, msg.senderName);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-[#E5F6FE] dark:bg-slate-800 text-[#0E2954] dark:text-sky-200 border border-[#1D4ED8]/25 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Quote className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">В чат цитатой</span>
                  </button>
                )}
                {canReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onReply(selectedSnippet || undefined);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-[#E5F6FE] dark:bg-slate-800 text-[#0E2954] dark:text-sky-200 border border-[#1D4ED8]/25 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Reply className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Ответить</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* Subview 2: Message Info Card */}
          {subView === 'info' && (
            <motion.div
              key="ctx-info"
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[320px] rounded-3xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-600 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#CBD8E6] dark:border-slate-700 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSubView('menu')}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Назад</span>
                </button>
                <span className="text-xs font-black text-[#0E2954] dark:text-white">
                  О сообщении
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть"
                  className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3.5 space-y-2 text-xs font-semibold text-[#0E2954] dark:text-slate-100">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Автор</span>
                  <span className="font-extrabold text-right">{msg.senderName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Роль</span>
                  <span className="font-bold">
                    {msg.senderRole === 'ustaz' ? 'Устаз / Учитель' : 'Ученик 5М'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Отправлено</span>
                  <span className="font-mono-tabular font-bold text-right">{dateLabel}</span>
                </div>
                {hasCopyableText && (
                  <>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Слов / знаков</span>
                      <span className="font-mono-tabular font-bold">
                        {wordCount} / {cleanText.length}
                      </span>
                    </div>
                  </>
                )}
                {(msg.imageDataUrl || msg.audioDataUrl) && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">Вложения</span>
                    <span className="font-bold">
                      {[msg.imageDataUrl && 'Фото', msg.audioDataUrl && 'Голосовое']
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Full Rich Telegram Action Sheet */}
          {subView === 'menu' && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[320px] rounded-3xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-600 shadow-2xl p-1.5 divide-y divide-[#DCE8F5] dark:divide-slate-800 max-h-[58dvh] overflow-y-auto"
            >
              {/* Quick 4-button action grid */}
              <div className="grid grid-cols-4 gap-1 pb-1.5">
                {canReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onReply();
                      onClose();
                    }}
                    className="py-2 px-1 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex flex-col items-center gap-1 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                  >
                    <Reply className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    <span>Ответить</span>
                  </button>
                )}
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => {
                      onCopy(cleanText);
                      onClose();
                    }}
                    className="py-2 px-1 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex flex-col items-center gap-1 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400" />
                    <span>Копир.</span>
                  </button>
                )}
                {hasCopyableText && canReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuoteInsert(cleanText, msg.senderName);
                      onClose();
                    }}
                    className="py-2 px-1 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex flex-col items-center gap-1 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                  >
                    <Quote className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                    <span>Цитата</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onForward();
                    onClose();
                  }}
                  className="py-2 px-1 rounded-2xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex flex-col items-center gap-1 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-100 cursor-pointer"
                >
                  <Forward className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Пересл.</span>
                </button>
              </div>

              {/* Copy, Quote & Edit actions */}
              <div className="space-y-0.5 py-1">
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => setSubView('select-text')}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <TextCursorInput className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                    <span>Выделить часть текста</span>
                  </button>
                )}
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => {
                      onCopyQuote(cleanText, msg.senderName, dateLabel);
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Quote className="w-4 h-4 text-[#D97706] dark:text-amber-400 shrink-0" />
                    <span>Копировать как цитату</span>
                  </button>
                )}
                {hasCopyableText && canReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertDraft(cleanText);
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Вставить в поле ввода</span>
                  </button>
                )}
                {msg.canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onEdit();
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                    <span>Изменить</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelect();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  <span>Выбрать несколько</span>
                </button>
              </div>

              {/* Extra Tools */}
              <div className="space-y-0.5 py-1">
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => {
                      onShare(cleanText, msg.senderName);
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Поделиться</span>
                  </button>
                )}
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => {
                      const words = cleanText.split(/\s+/).slice(0, 4).join(' ');
                      onSearchSimilar(words);
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
                    <span>Найти в чате</span>
                  </button>
                )}
                {hasCopyableText && (
                  <button
                    type="button"
                    onClick={() => {
                      onSpeak();
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                    <span>Озвучить</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onToggleBookmark();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <Bookmark
                    className={`w-4 h-4 shrink-0 ${
                      isBookmarked
                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  />
                  <span>{isBookmarked ? 'Убрать из закладок' : 'В закладки'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePin();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  {isPinned ? (
                    <PinOff className="w-4 h-4 text-[#D97706] shrink-0" />
                  ) : (
                    <Pin className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
                  )}
                  <span>{isPinned ? 'Открепить' : 'Закрепить в шапке'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMarkUnread();
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                  <span>Отметить непрочитанным</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('info')}
                  className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <Info className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
                  <span>О сообщении</span>
                </button>
              </div>

              {msg.canDelete && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDelete();
                    }}
                    className="w-full px-3 py-2.5 rounded-2xl text-left text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/45 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Удалить</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export interface ForwardTarget {
  key: string;
  label: string;
  subtitle: string;
  channel: 'general' | 'broadcast' | 'direct';
  staffName?: string;
  studentUid?: string;
}

interface ForwardMessageModalProps {
  messagesCount: number;
  isOpen: boolean;
  targets: ForwardTarget[];
  isSending?: boolean;
  onClose: () => void;
  onSelectTarget: (target: ForwardTarget) => void;
}

export const ForwardMessageModal: React.FC<ForwardMessageModalProps> = ({
  messagesCount,
  isOpen,
  targets,
  isSending = false,
  onClose,
  onSelectTarget,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="forward-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-[135] bg-[#0B1528]/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-600 shadow-2xl overflow-hidden flex flex-col max-h-[72dvh]"
          >
            <div className="px-4 py-3 border-b border-[#DCE8F5] dark:border-slate-800 flex items-center justify-between gap-2 bg-[#E5F6FE]/70 dark:bg-slate-800/80">
              <div className="flex items-center gap-2 min-w-0">
                <Forward className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                <span className="font-display font-black text-sm text-[#0E2954] dark:text-white truncate">
                  Переслать ({messagesCount})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="w-8 h-8 rounded-full hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 overflow-y-auto space-y-1">
              {targets.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  disabled={isSending}
                  onClick={() => onSelectTarget(t)}
                  className="w-full px-3 py-2.5 rounded-2xl text-left flex items-center justify-between gap-2.5 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 border border-transparent hover:border-[#1D4ED8]/25 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#E5F6FE] dark:bg-sky-950/70 border border-[#1D4ED8]/30 flex items-center justify-center shrink-0">
                      {t.channel === 'broadcast' ? (
                        <Megaphone className="w-4 h-4 text-[#D97706]" />
                      ) : (
                        <MessageSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                        {t.label}
                      </div>
                      <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {t.subtitle}
                      </div>
                    </div>
                  </div>
                  <Send className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
