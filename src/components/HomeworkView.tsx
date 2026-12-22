import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { sendAppNotification } from '../utils/notifications';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Copy,
  HelpCircle,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AnimationIntensity,
  BorderStyle,
  getSubjectStyle,
  HOMEWORK_TEMPLATES,
  HomeworkItem,
  HomeworkPriority,
  KNOWN_SUBJECTS,
  playChimeSound,
  SubjectColorKey,
} from '../data/schoolData';
import { AppHelpModal } from './AppHelpModal';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import { TelegramImportModal } from './TelegramImportModal';
import { copyTextSafely } from '../utils/clipboard';

interface HomeworkViewProps {
  homework: HomeworkItem[];
  onAddHomework: (item: Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>) => void;
  onAddHomeworkBatch?: (
    items: Array<Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>>
  ) => void;
  onApplySubjectLink?: (subjectName: string, url: string) => void;
  onAddCustomLink?: (title: string, url: string) => void;
  onEditHomework: (
    id: string,
    patch: Partial<Omit<HomeworkItem, 'id' | 'createdAt'>>
  ) => void;
  onToggleHomework: (id: string) => void;
  onDeleteHomework: (id: string) => void;
  onClearCompletedHomework: () => void;
  availableSubjects: string[];
  enableAnimations: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
  defaultTimerMins?: number;
  enableSound: boolean;
  subjectColors: Record<string, SubjectColorKey>;
  frameColorHex: string;
}

const PRIORITY_LABELS: Record<HomeworkPriority, { text: string; cls: string }> = {
  normal: { text: 'Обычное', cls: 'text-[#475569] dark:text-slate-400' },
  important: { text: 'Важное', cls: 'text-[#D97706] dark:text-amber-400 font-bold' },
  urgent: { text: 'Срочно!', cls: 'text-[#DC2626] dark:text-red-400 font-bold' },
};

export const HomeworkView: React.FC<HomeworkViewProps> = ({
  homework,
  onAddHomework,
  onAddHomeworkBatch,
  onApplySubjectLink,
  onAddCustomLink,
  onEditHomework,
  onToggleHomework,
  onDeleteHomework,
  onClearCompletedHomework,
  availableSubjects,
  enableAnimations,
  animationIntensity = 'playful',
  borderStyle = 'poster',
  defaultTimerMins = 25,
  enableSound,
  subjectColors,
  frameColorHex,
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !enableAnimations || prefersReduced ? 'off' : animationIntensity;
  const shouldAnimate = effectiveIntensity !== 'off';
  const isPlayful = effectiveIntensity === 'playful';

  const subjectsList = useMemo(() => {
    const merged = new Set([...availableSubjects, ...KNOWN_SUBJECTS]);
    return Array.from(merged);
  }, [availableSubjects]);

  const [subject, setSubject] = useState(subjectsList[0] || 'Математика');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<HomeworkPriority>('normal');
  const [category, setCategory] = useState('Упражнение');
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showTelegramImport, setShowTelegramImport] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editPriority, setEditPriority] = useState<HomeworkPriority>('normal');
  const [editDueDate, setEditDueDate] = useState('');
  const [copiedHwId, setCopiedHwId] = useState<string | null>(null);

  const handleCopyHomework = async (item: HomeworkItem) => {
    const due = item.dueDate ? ` (до ${item.dueDate})` : '';
    const formatted = `${item.subject}${due}: ${item.title}`;
    const ok = await copyTextSafely(formatted);
    if (ok) {
      setCopiedHwId(item.id);
      window.setTimeout(() => {
        setCopiedHwId((prev) => (prev === item.id ? null : prev));
      }, 1500);
    }
  };

  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'done'>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [showCompletedShelf, setShowCompletedShelf] = useState(true);

  // Study Focus Timer state
  const [timerMode, setTimerMode] = useState<'study' | 'break'>('study');
  const [timerMinutesPreset, setTimerMinutesPreset] = useState(defaultTimerMins);
  const [secondsLeft, setSecondsLeft] = useState(defaultTimerMins * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const wasTimerRunningRef = useRef(false);

  useEffect(() => {
    if (!isTimerRunning && timerMode === 'study') {
      setTimerMinutesPreset(defaultTimerMins);
      setSecondsLeft(defaultTimerMins * 60);
    }
  }, [defaultTimerMins, isTimerRunning, timerMode]);

  useEffect(() => {
    if (isTimerRunning) {
      wasTimerRunningRef.current = true;
    } else if (wasTimerRunningRef.current && secondsLeft === 0) {
      wasTimerRunningRef.current = false;
      sendAppNotification({
        category: 'homeworkTimer',
        title:
          timerMode === 'study'
            ? 'Время учёбы вышло — пора на перемену!'
            : 'Перемена окончена — возвращаемся к урокам!',
        body:
          timerMode === 'study'
            ? 'Отличная работа! Сделай небольшой перерыв и отдохни.'
            : 'Отдохнул? Продолжаем выполнять задания с новыми силами.',
        targetTab: 'homework',
        dedupeKey: `timer-done-${timerMode}`,
        dedupeWindowMs: 5000,
      });
    } else if (!isTimerRunning) {
      wasTimerRunningRef.current = false;
    }
  }, [isTimerRunning, secondsLeft, timerMode]);

  useEffect(() => {
    if (!isTimerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          if (enableSound) playChimeSound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, enableSound]);

  const selectPreset = (mins: number, mode?: 'study' | 'break') => {
    setIsTimerRunning(false);
    if (mode) setTimerMode(mode);
    const clamped = Math.max(1, Math.min(90, mins));
    setTimerMinutesPreset(clamped);
    setSecondsLeft(clamped * 60);
  };

  const resetTimer = () => {
    setIsTimerRunning(false);
    setSecondsLeft(timerMinutesPreset * 60);
  };

  const totalPresetSeconds = timerMinutesPreset * 60;
  const progressPercent =
    totalPresetSeconds > 0
      ? Math.round(((totalPresetSeconds - secondsLeft) / totalPresetSeconds) * 100)
      : 0;

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(secondsLeft % 60).padStart(2, '0')}`;

  const filteredBySubject = useMemo(() => {
    return homework.filter((item) =>
      filterSubject === 'all' ? true : item.subject === filterSubject
    );
  }, [homework, filterSubject]);

  const activeItems = useMemo(
    () => filteredBySubject.filter((i) => !i.completed),
    [filteredBySubject]
  );
  const completedItems = useMemo(
    () => filteredBySubject.filter((i) => i.completed),
    [filteredBySubject]
  );

  const activeBySubjectCount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of homework) {
      if (!item.completed) {
        counts[item.subject] = (counts[item.subject] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [homework]);

  const activeCount = useMemo(
    () => homework.filter((h) => !h.completed).length,
    [homework]
  );
  const completedCount = homework.length - activeCount;
  const hwProgressPct =
    homework.length > 0 ? Math.round((completedCount / homework.length) * 100) : 0;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddHomework({
      subject: subject.trim() || 'Предмет',
      title: title.trim(),
      dueDate: dueDate.trim(),
      priority,
      category,
    });
    setTitle('');
    setDueDate('');
    setPriority('normal');
  };

  const startEditing = (item: HomeworkItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditSubject(item.subject);
    setEditPriority(item.priority || 'normal');
    setEditDueDate(item.dueDate || '');
  };

  const saveEditing = (id: string) => {
    if (!editTitle.trim()) return;
    onEditHomework(id, {
      title: editTitle.trim(),
      subject: editSubject,
      priority: editPriority,
      dueDate: editDueDate.trim(),
    });
    setEditingId(null);
  };

  const renderHomeworkCard = (item: HomeworkItem) => {
    const style = getSubjectStyle(item.subject, subjectColors);
    const prio = PRIORITY_LABELS[item.priority || 'normal'];
    const isEditing = editingId === item.id;

    return (
      <motion.div
        key={item.id}
        layout={shouldAnimate}
        initial={shouldAnimate ? { opacity: 0, y: 8, scale: 0.98 } : false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={shouldAnimate ? { opacity: 0, scale: 0.94, y: -6 } : undefined}
        whileHover={
          shouldAnimate && !isEditing
            ? isPlayful
              ? { y: -2, scale: 1.005 }
              : { y: -1 }
            : undefined
        }
        transition={{ duration: 0.2 }}
        className={`p-3.5 rounded-2xl border-2 transition-colors ${
          item.completed
            ? 'bg-[#F8FAFC] dark:bg-slate-800/40 border-[#E2E8F0] dark:border-slate-800 opacity-80'
            : 'bg-white dark:bg-slate-800/80 border-[#DCE8F5] dark:border-slate-700 hover:border-[#1D4ED8]/50'
        }`}
      >
        {isEditing ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={editSubject}
                onChange={(e) => setEditSubject(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-bold text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
              >
                {subjectsList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={editPriority}
                onChange={(e) =>
                  setEditPriority(e.target.value as HomeworkPriority)
                }
                className="px-2.5 py-1.5 text-xs font-semibold text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
              >
                <option value="normal">Обычное</option>
                <option value="important">Важное</option>
                <option value="urgent">Срочно</option>
              </select>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="flex-1 px-3 py-1.5 text-sm text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-900 border border-[#1D4ED8] rounded-xl focus:outline-none"
              />
              <button
                type="button"
                onClick={() => saveEditing(item.id)}
                className="px-3 py-1.5 text-xs font-bold bg-[#2BB656] text-white rounded-xl cursor-pointer"
              >
                Сохранить
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0E2954] cursor-pointer"
                aria-label="Отменить"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <motion.button
                type="button"
                whileTap={shouldAnimate ? { scale: 0.84 } : undefined}
                onClick={() => onToggleHomework(item.id)}
                aria-label={
                  item.completed
                    ? 'Отметить как невыполненное'
                    : 'Отметить как выполненное'
                }
                className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  item.completed
                    ? 'bg-[#2BB656] border-[#2BB656] text-white'
                    : 'border-[#94A3B8] hover:border-[#1D4ED8] dark:hover:border-white'
                }`}
              >
                {item.completed && (
                  <motion.span
                    initial={shouldAnimate ? { scale: 0 } : false}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                  >
                    <Check className="w-4 h-4" />
                  </motion.span>
                )}
              </motion.button>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-slate-400">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-extrabold ${style.bg} ${style.text}`}
                  >
                    {item.subject}
                  </span>
                  {item.category && <span>{item.category}</span>}
                  {item.priority && item.priority !== 'normal' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={prio.cls}>{prio.text}</span>
                    </>
                  )}
                  {item.dueDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">до {item.dueDate}</span>
                    </>
                  )}
                </div>
                <p
                  className={`allow-select mt-1.5 text-sm font-medium break-words ${
                    item.completed
                      ? 'line-through text-[#64748B] dark:text-slate-500'
                      : 'text-[#0E2954] dark:text-white'
                  }`}
                >
                  {item.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.08 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                onClick={() => void handleCopyHomework(item)}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  copiedHwId === item.id
                    ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'text-[#94A3B8] hover:text-[#1D4ED8] hover:bg-[#E5F6FE] dark:hover:bg-slate-800'
                }`}
                aria-label="Скопировать задание"
                title={copiedHwId === item.id ? 'Скопировано!' : 'Скопировать'}
              >
                {copiedHwId === item.id ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </motion.button>
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.08 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                onClick={() => startEditing(item)}
                className="p-2 rounded-xl text-[#94A3B8] hover:text-[#1D4ED8] hover:bg-[#E5F6FE] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Редактировать задание"
                title="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.08 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.9 } : undefined}
                onClick={() => onDeleteHomework(item.id)}
                className="p-2 rounded-xl text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                aria-label="Удалить задание"
                title="Удалить"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>
            </div>
          </div>
        )}
      </motion.div>
    );
  };

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      <PosterHeroHeader
        title="Дневник ДЗ"
        badgeText="5М"
        frameColorHex={frameColorHex}
        animationIntensity={effectiveIntensity}
        compact
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Homework Shelves */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <PosterFrame
            frameColorHex={frameColorHex}
            borderStyle={borderStyle}
            innerClassName="p-4 sm:p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 className="font-display font-black text-xl sm:text-2xl text-[#0E2954] dark:text-white">
                  Список заданий по полкам
                </h2>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400 mt-0.5">
                  Осталось выполнить:{' '}
                  <span className="font-mono-tabular font-bold text-[#0E2954] dark:text-white">
                    {activeCount}
                  </span>{' '}
                  · Выполнено:{' '}
                  <span className="font-mono-tabular">
                    {completedCount}/{homework.length}
                  </span>
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                  Подсказка: нажми на квадратик слева от задания, чтобы зачеркнуть его. Всё сохраняется на твоём устройстве.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => setShowTelegramImport(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-white bg-[#0088CC] border-2 border-[#0E2954] rounded-xl hover:brightness-105 cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  Из Telegram
                </button>
                <button
                  type="button"
                  onClick={() => setShowHelpModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#E5F6FE] dark:bg-sky-950/60 border border-[#1D4ED8]/35 dark:border-sky-700 rounded-xl hover:bg-[#D5EFFC] cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Подсказки
                </button>
                {completedCount > 0 && (
                  <motion.button
                    type="button"
                    whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                    onClick={onClearCompletedHomework}
                    className="px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl hover:bg-[#E2E8F0] cursor-pointer whitespace-nowrap"
                  >
                    Удалить выполненные
                  </motion.button>
                )}
              </div>
            </div>

            {homework.length > 0 && (
              <div className="mb-4 space-y-2">
                <div className="w-full h-3 bg-[#E2E8F0] dark:bg-slate-800 rounded-full overflow-hidden border border-[#CBD8E6]/50">
                  <motion.div
                    initial={false}
                    animate={{ width: `${hwProgressPct}%` }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    className="h-full bg-[#2BB656]"
                  />
                </div>
                {activeBySubjectCount.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeBySubjectCount.map(([subjName, count]) => {
                      const st = getSubjectStyle(subjName, subjectColors);
                      return (
                        <button
                          key={subjName}
                          type="button"
                          onClick={() =>
                            setFilterSubject((prev) =>
                              prev === subjName ? 'all' : subjName
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-transform cursor-pointer ${
                            filterSubject === subjName
                              ? 'ring-2 ring-[#0E2954] scale-105'
                              : ''
                          } ${st.bg} ${st.text} ${st.border}`}
                        >
                          <span>{subjName}</span>
                          <span className="font-mono-tabular opacity-85">
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Quick Add Form + Templates + Expandable Details */}
            <form
              onSubmit={handleCreate}
              className="p-4 rounded-2xl bg-gradient-to-b from-[#E5F6FE]/70 to-[#F8FBFE] dark:from-slate-800/80 dark:to-slate-800/60 border-2 border-[#1D4ED8]/25 dark:border-slate-700 space-y-3"
            >
              {/* Quick Template Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#D97706]" />
                  Быстрая вставка:
                </span>
                {HOMEWORK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() =>
                      setTitle((prev) =>
                        prev.trim() ? `${prev.trim()}, ${tpl.toLowerCase()}` : `${tpl} `
                      )
                    }
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-full text-[#0E2954] dark:text-slate-200 hover:bg-[#FFE135] hover:text-[#0E2954] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + {tpl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    1. Выберите предмет
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {subjectsList.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-7">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    2. Что задали?
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Например: стр. 38, упр. 145"
                    className="w-full px-3.5 py-2 text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-0.5">
                  <motion.button
                    type="submit"
                    whileHover={shouldAnimate ? { scale: 1.02 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                    disabled={!title.trim()}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-45 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Добавить задание
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => setShowExtraFields((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border-2 transition-colors whitespace-nowrap cursor-pointer ${
                      showExtraFields
                        ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#1D4ED8] text-[#1D4ED8] dark:text-sky-300'
                        : 'bg-white dark:bg-slate-900 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-200 hover:border-[#1D4ED8]/50'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>Срок и важность</span>
                    {showExtraFields ? (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {showExtraFields && (
                  <motion.div
                    initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-2 border-t border-[#DCE8F5] dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1">
                          Тип
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
                        >
                          <option value="Упражнение">Упражнение</option>
                          <option value="Чтение">Чтение</option>
                          <option value="Тест">Тест / Зачёт</option>
                          <option value="Проект">Проект</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1">
                          Приоритет
                        </label>
                        <select
                          value={priority}
                          onChange={(e) =>
                            setPriority(e.target.value as HomeworkPriority)
                          }
                          className="w-full px-3 py-1.5 text-xs font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
                        >
                          <option value="normal">Обычное</option>
                          <option value="important">Важное</option>
                          <option value="urgent">Срочно</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1">
                          Срок сдачи
                        </label>
                        <input
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-medium text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            {/* Filters */}
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl w-full sm:w-auto max-w-full">
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'active', label: `Сделать (${activeItems.length})` },
                    { id: 'done', label: `Готово (${completedItems.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterStatus(tab.id)}
                    className={`px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-colors text-center truncate cursor-pointer ${
                      filterStatus === tab.id
                        ? 'bg-[#FFE135] text-[#0E2954] shadow-xs'
                        : 'text-[#475569] dark:text-slate-400 hover:text-[#0E2954]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                aria-label="Фильтр по предмету"
                className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl cursor-pointer"
              >
                <option value="all">Все предметы</option>
                {subjectsList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Homework Shelves */}
            <div className="mt-4 space-y-5">
              {filteredBySubject.length === 0 ? (
                <div className="py-10 text-center border-2 border-dashed border-[#CBD8E6] dark:border-slate-700 rounded-2xl">
                  <BookOpen className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                  <p className="font-display font-bold text-base text-[#0E2954] dark:text-white">
                    Заданий пока нет
                  </p>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
                    Добавьте первое домашнее задание выше или выберите быстрый шаблон.
                  </p>
                </div>
              ) : (
                <>
                  {(filterStatus === 'all' || filterStatus === 'active') && (
                    <div className="space-y-2.5">
                      {filterStatus === 'all' && (
                        <div className="flex items-center justify-between text-xs font-bold text-[#334E7B] dark:text-slate-300 px-1">
                          <span>Надо сделать ({activeItems.length})</span>
                        </div>
                      )}
                      {activeItems.length === 0 ? (
                        <div className="py-6 text-center rounded-2xl bg-[#ECFDF5]/60 dark:bg-emerald-950/20 border border-[#86EFAC]/60 text-xs font-semibold text-[#166534] dark:text-emerald-300">
                          Все текущие задания выполнены!
                        </div>
                      ) : (
                        <AnimatePresence mode="popLayout">
                          {activeItems.map(renderHomeworkCard)}
                        </AnimatePresence>
                      )}
                    </div>
                  )}

                  {(filterStatus === 'all' || filterStatus === 'done') &&
                    completedItems.length > 0 && (
                      <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                        {filterStatus === 'all' ? (
                          <button
                            type="button"
                            onClick={() => setShowCompletedShelf((v) => !v)}
                            className="w-full flex items-center justify-between text-xs font-bold text-[#475569] dark:text-slate-400 hover:text-[#0E2954] px-1 cursor-pointer"
                          >
                            <span>Выполнено ({completedItems.length})</span>
                            {showCompletedShelf ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        ) : null}

                        {(filterStatus === 'done' || showCompletedShelf) && (
                          <AnimatePresence mode="popLayout">
                            {completedItems.map(renderHomeworkCard)}
                          </AnimatePresence>
                        )}
                      </div>
                    )}
                </>
              )}
            </div>
          </PosterFrame>
        </div>

        {/* Right Column: Study / Break Focus Timer */}
        <div className="space-y-5 min-w-0">
          <PosterFrame
            frameColorHex={frameColorHex}
            borderStyle={borderStyle}
            innerClassName="p-4 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => selectPreset(defaultTimerMins, 'study')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    timerMode === 'study'
                      ? 'bg-[#FFE135] text-[#0E2954]'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Учёба
                </button>
                <button
                  type="button"
                  onClick={() => selectPreset(10, 'break')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    timerMode === 'break'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Перемена
                </button>
              </div>
              {enableSound && (
                <button
                  type="button"
                  onClick={playChimeSound}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0E2954] dark:hover:text-white cursor-pointer"
                  title="Проверить звук сигнала"
                  aria-label="Проверить звук сигнала"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <h2 className="mt-3 font-display font-black text-xl text-[#0E2954] dark:text-white">
              {timerMode === 'study'
                ? 'Таймер учёбы (без отвлечений)'
                : 'Перемена и отдых'}
            </h2>
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
              {timerMode === 'study'
                ? 'Совет: выбери 25 минут, делай уроки не отвлекаясь, а после сигнала переключись на «Перемену» (10 мин).'
                : 'Отдохни от экрана, разомнись и попей воды перед следующим заданием.'}
            </p>

            {/* Preset Pills */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {(timerMode === 'study'
                ? [
                    { label: '15 мин', mins: 15 },
                    { label: `${defaultTimerMins} мин`, mins: defaultTimerMins },
                    { label: '40 мин (урок)', mins: 40 },
                  ]
                : [
                    { label: '5 мин', mins: 5 },
                    { label: '10 мин', mins: 10 },
                    { label: '15 мин', mins: 15 },
                  ]
              ).map((p) => (
                <motion.button
                  key={`${p.label}-${p.mins}`}
                  type="button"
                  whileTap={shouldAnimate ? { scale: 0.94 } : undefined}
                  onClick={() => selectPreset(p.mins)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                    timerMinutesPreset === p.mins
                      ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                      : 'bg-[#F8FBFE] dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#DCE8F5] dark:border-slate-700 hover:bg-[#E5F4FC]'
                  }`}
                >
                  {p.label}
                </motion.button>
              ))}
            </div>

            {/* Circular Progress Ring + Tabular Clock */}
            <motion.div
              animate={
                shouldAnimate && isTimerRunning
                  ? {
                      boxShadow: [
                        '0 0 0 0px rgba(43,182,86,0)',
                        '0 0 0 6px rgba(43,182,86,0.16)',
                        '0 0 0 0px rgba(43,182,86,0)',
                      ],
                    }
                  : undefined
              }
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="my-5 py-5 px-4 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800/80 border-2 border-[#FFD43B] flex flex-col items-center"
            >
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 132 132">
                  <circle
                    cx="66"
                    cy="66"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-[#E2E8F0] dark:text-slate-700"
                  />
                  <motion.circle
                    cx="66"
                    cy="66"
                    r={ringRadius}
                    fill="none"
                    stroke={timerMode === 'break' ? '#0EA5E9' : '#2BB656'}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-tabular font-bold text-3xl text-[#0E2954] dark:text-white tracking-tight">
                    {formattedTimer}
                  </span>
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              {/* Custom +/- 5 min adjuster */}
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectPreset(timerMinutesPreset - 5)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[11px] font-bold text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F6FE] cursor-pointer"
                  aria-label="Уменьшить на 5 минут"
                >
                  <Minus className="w-3 h-3" />
                  5 мин
                </button>
                <span className="text-xs font-mono-tabular font-bold text-[#475569] dark:text-slate-300 px-1">
                  {timerMinutesPreset} мин
                </span>
                <button
                  type="button"
                  onClick={() => selectPreset(timerMinutesPreset + 5)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[11px] font-bold text-[#0E2954] dark:text-slate-200 hover:bg-[#E5F6FE] cursor-pointer"
                  aria-label="Увеличить на 5 минут"
                >
                  <Plus className="w-3 h-3" />
                  5 мин
                </button>
              </div>

              {secondsLeft === 0 && (
                <motion.p
                  initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-xs font-bold text-[#166534] dark:text-emerald-400"
                >
                  Время вышло! Отличная работа!
                </motion.p>
              )}
            </motion.div>

            <div className="flex items-center gap-2.5">
              <motion.button
                type="button"
                whileHover={shouldAnimate ? { scale: 1.02 } : undefined}
                whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(timerMinutesPreset * 60);
                  setIsTimerRunning((r) => !r);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold rounded-xl transition-colors cursor-pointer ${
                  isTimerRunning
                    ? 'bg-[#F59E0B] text-[#0E2954] hover:bg-[#D97706]'
                    : 'bg-[#2BB656] text-white hover:bg-[#239C48]'
                }`}
              >
                {isTimerRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    Пауза
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Начать
                  </>
                )}
              </motion.button>
              <motion.button
                type="button"
                whileTap={shouldAnimate ? { rotate: -90, scale: 0.92 } : undefined}
                onClick={resetTimer}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#334E7B] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 cursor-pointer"
                aria-label="Сбросить таймер"
                title="Сбросить таймер"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Заново</span>
              </motion.button>
            </div>
          </PosterFrame>
        </div>
      </div>

      <AppHelpModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        initialSection="homework"
      />
      <TelegramImportModal
        isOpen={showTelegramImport}
        onClose={() => setShowTelegramImport(false)}
        onAddHomeworkBatch={
          onAddHomeworkBatch ||
          ((items) => items.forEach((item) => onAddHomework(item)))
        }
        onApplySubjectLink={onApplySubjectLink}
        onAddCustomLink={onAddCustomLink}
        subjectColors={subjectColors}
        frameColorHex={frameColorHex}
      />
    </div>
  );
};
