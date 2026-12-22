import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ListChecks,
  Plus,
  RotateCcw,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import {
  BookCoverInfo,
  BUILTIN_STUDY_TOPICS,
  getTopicsBySubject,
  groupTopicsByChapter,
  STUDY_SUBJECT_MAP,
  STUDY_SUBJECTS,
  StudyQuizQuestion,
  StudySubjectKey,
  StudyTopic,
} from '../data/studyBooks';
import { PosterFrame } from './PosterHeader';
import { copyTextSafely } from '../utils/clipboard';
import { sendAppNotification } from '../utils/notifications';

interface StudyHubViewProps {
  frameColorHex: string;
  enableAnimations: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
  onReaderOpenChange?: (isOpen: boolean) => void;
}

interface TopicProgress {
  mastered?: boolean;
  needsReview?: boolean;
  bestQuizPct?: number;
}

interface StudyProgressStore {
  topics: Record<string, TopicProgress>;
  bookBestTestPct: Record<string, number>;
}

const PROGRESS_KEY = 'atfal_5m_study_progress_v2';
const CUSTOM_TOPICS_KEY = 'atfal_5m_custom_topics_v2';
const FONT_SIZE_KEY = 'atfal_5m_reader_font_size';

function migrateSubjectKey(raw: unknown): StudySubjectKey {
  if (raw === 'russian') return 'russian-1';
  if (raw === 'math') return 'math-1';
  if (raw === 'literature') return 'literature-1';
  const str = String(raw || '');
  if (STUDY_SUBJECT_MAP.has(str as StudySubjectKey)) {
    return str as StudySubjectKey;
  }
  return 'russian-1';
}

function loadProgress(): StudyProgressStore {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { topics: {}, bookBestTestPct: {} };
    const parsed = JSON.parse(raw) as Partial<StudyProgressStore>;
    return {
      topics: parsed.topics && typeof parsed.topics === 'object' ? parsed.topics : {},
      bookBestTestPct:
        parsed.bookBestTestPct && typeof parsed.bookBestTestPct === 'object'
          ? parsed.bookBestTestPct
          : {},
    };
  } catch {
    return { topics: {}, bookBestTestPct: {} };
  }
}

function loadCustomTopics(): StudyTopic[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TOPICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item: Record<string, unknown>) => ({
      id: String(item.id || `custom-${Date.now()}`),
      subject: migrateSubjectKey(item.subject),
      chapter: String(item.chapter || item.partLabel || 'Мои заметки'),
      ref: String(item.ref || 'Заметка'),
      title: String(item.title || 'Без названия'),
      minutes: typeof item.minutes === 'number' ? item.minutes : 3,
      summary: String(item.summary || 'Личная заметка по учебнику.'),
      rules: Array.isArray(item.rules) ? item.rules : [],
      examples: Array.isArray(item.examples) ? item.examples : [],
      tip: String(item.tip || item.examTip || 'Повтори перед уроком.'),
      flashcards: [],
      quiz: Array.isArray(item.quiz) ? item.quiz : [],
      pairs: [],
      fillBlanks: [],
      isCustom: true,
    })) as StudyTopic[];
  } catch {
    return [];
  }
}

function loadFontSize(): number {
  try {
    const n = Number(localStorage.getItem(FONT_SIZE_KEY));
    return n >= 14 && n <= 22 ? n : 17;
  } catch {
    return 17;
  }
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type ReaderScreen = 'closed' | 'toc' | 'read' | 'big-test';
type TocFilter = 'all' | 'review' | 'done';

interface QuizItemWithMeta extends StudyQuizQuestion {
  topicRef?: string;
}

export const StudyHubView: React.FC<StudyHubViewProps> = ({
  frameColorHex,
  enableAnimations,
  animationIntensity = 'playful',
  borderStyle = 'poster',
  onReaderOpenChange,
}) => {
  const shouldAnimate = enableAnimations && animationIntensity !== 'off';
  const readerScrollRef = useRef<HTMLDivElement>(null);

  const [progress, setProgress] = useState<StudyProgressStore>(loadProgress);
  const [customTopics, setCustomTopics] = useState<StudyTopic[]>(loadCustomTopics);
  const [fontSize, setFontSize] = useState<number>(loadFontSize);

  const [shelfSearch, setShelfSearch] = useState('');

  // Fullscreen book reader state
  const [readerScreen, setReaderScreen] = useState<ReaderScreen>('closed');
  const [activeBookKey, setActiveBookKey] = useState<StudySubjectKey>('russian-1');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [tocFilter, setTocFilter] = useState<TocFilter>('all');
  const [showCoversStrip, setShowCoversStrip] = useState(false);
  const [lightboxCover, setLightboxCover] = useState<BookCoverInfo | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Inline end-of-chapter mini-test answers
  const [inlineAnswers, setInlineAnswers] = useState<Record<number, number>>({});

  // Full-book big test state
  const [quizQuestions, setQuizQuestions] = useState<QuizItemWithMeta[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizWrong, setQuizWrong] = useState<Array<{ q: QuizItemWithMeta; chosen: number }>>([]);
  const [quizDone, setQuizDone] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');

  // Custom note modal
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteBook, setNoteBook] = useState<StudySubjectKey>('russian-1');
  const [noteChapter, setNoteChapter] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  useEffect(() => {
    onReaderOpenChange?.(readerScreen !== 'closed');
  }, [readerScreen, onReaderOpenChange]);

  useEffect(() => {
    return () => {
      onReaderOpenChange?.(false);
    };
  }, [onReaderOpenChange]);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage error
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TOPICS_KEY, JSON.stringify(customTopics));
    } catch {
      // Ignore storage error
    }
  }, [customTopics]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(fontSize));
    } catch {
      // Ignore storage error
    }
  }, [fontSize]);

  // Lock page scroll while fullscreen book reader is open
  useEffect(() => {
    if (readerScreen === 'closed') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxCover) {
          setLightboxCover(null);
        } else if (showNoteModal) {
          setShowNoteModal(false);
        } else if (readerScreen === 'read' || readerScreen === 'big-test') {
          setReaderScreen('toc');
        } else {
          setReaderScreen('closed');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [readerScreen, lightboxCover, showNoteModal]);

  const scrollReaderTop = () => {
    readerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const allTopics = useMemo(
    () => [...BUILTIN_STUDY_TOPICS, ...customTopics],
    [customTopics]
  );

  const activeBook = STUDY_SUBJECT_MAP.get(activeBookKey) || STUDY_SUBJECTS[0];

  const bookTopics = useMemo(
    () => getTopicsBySubject(activeBookKey, customTopics),
    [activeBookKey, customTopics]
  );

  const visibleBookTopics = useMemo(() => {
    if (tocFilter === 'review') {
      return bookTopics.filter((t) => progress.topics[t.id]?.needsReview);
    }
    if (tocFilter === 'done') {
      return bookTopics.filter((t) => progress.topics[t.id]?.mastered);
    }
    return bookTopics;
  }, [bookTopics, tocFilter, progress.topics]);

  const groupedChapters = useMemo(
    () => groupTopicsByChapter(visibleBookTopics),
    [visibleBookTopics]
  );

  const activeTopicIndex = useMemo(
    () => bookTopics.findIndex((t) => t.id === activeTopicId),
    [bookTopics, activeTopicId]
  );

  const activeTopic = activeTopicIndex >= 0 ? bookTopics[activeTopicIndex] : null;
  const prevTopic = activeTopicIndex > 0 ? bookTopics[activeTopicIndex - 1] : null;
  const nextTopic =
    activeTopicIndex >= 0 && activeTopicIndex < bookTopics.length - 1
      ? bookTopics[activeTopicIndex + 1]
      : null;

  const bookQuestionCount = useMemo(
    () => bookTopics.reduce((sum, t) => sum + t.quiz.length, 0),
    [bookTopics]
  );

  const shelfSearchResults = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    if (!q) return [];
    return allTopics.filter((t) => {
      const book = STUDY_SUBJECT_MAP.get(t.subject);
      return (
        t.title.toLowerCase().includes(q) ||
        t.ref.toLowerCase().includes(q) ||
        t.chapter.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        (book?.title.toLowerCase().includes(q) ?? false) ||
        t.rules.some(
          (r) =>
            r.heading.toLowerCase().includes(q) || r.text.toLowerCase().includes(q)
        )
      );
    });
  }, [allTopics, shelfSearch]);

  const updateTopicProgress = (topicId: string, patch: Partial<TopicProgress>) => {
    setProgress((prev) => ({
      ...prev,
      topics: {
        ...prev.topics,
        [topicId]: { ...(prev.topics[topicId] || {}), ...patch },
      },
    }));
  };

  const initBigQuiz = (title: string, items: QuizItemWithMeta[]) => {
    setQuizTitle(title);
    setQuizQuestions(shuffleArr(items));
    setQuizIdx(0);
    setQuizSelected(null);
    setQuizCorrect(0);
    setQuizWrong([]);
    setQuizDone(false);
  };

  const openBook = (key: StudySubjectKey) => {
    setActiveBookKey(key);
    setTocFilter('all');
    setShowCoversStrip(false);
    setReaderScreen('toc');
    scrollReaderTop();
  };

  const openChapter = (topic: StudyTopic) => {
    setActiveBookKey(topic.subject);
    setActiveTopicId(topic.id);
    setInlineAnswers({});
    setReaderScreen('read');
    scrollReaderTop();
  };

  const openBigBookTest = (subjectKey?: StudySubjectKey) => {
    const key = subjectKey || activeBookKey;
    const meta = STUDY_SUBJECT_MAP.get(key) || activeBook;
    const topics = getTopicsBySubject(key, customTopics);
    const items: QuizItemWithMeta[] = topics.flatMap((t) =>
      t.quiz.map((q) => ({ ...q, topicRef: `${t.ref}` }))
    );
    if (items.length === 0) return;
    setActiveBookKey(key);
    initBigQuiz(`Большой тест: ${meta.title}`, items);
    setReaderScreen('big-test');
    scrollReaderTop();
  };

  const handleBigAnswer = (optIdx: number) => {
    if (quizSelected !== null || quizDone) return;
    const current = quizQuestions[quizIdx];
    const ok = optIdx === current.correctIndex;
    setQuizSelected(optIdx);
    if (ok) {
      setQuizCorrect((c) => c + 1);
    } else {
      setQuizWrong((prev) => [...prev, { q: current, chosen: optIdx }]);
    }
  };

  const handleNextBigQuestion = () => {
    if (quizIdx + 1 >= quizQuestions.length) {
      setQuizDone(true);
      const pct = Math.round((quizCorrect / quizQuestions.length) * 100);
      const prev = progress.bookBestTestPct[activeBookKey] ?? 0;
      if (pct > prev) {
        setProgress((p) => ({
          ...p,
          bookBestTestPct: { ...p.bookBestTestPct, [activeBookKey]: pct },
        }));
      }
      sendAppNotification({
        category: 'studyQuiz',
        title: `Тест завершён: ${pct}%`,
        body:
          pct >= 80
            ? `МашаЛлах! Отличный результат: ${quizCorrect} из ${quizQuestions.length} правильных.`
            : `Хорошая попытка: ${quizCorrect} из ${quizQuestions.length}. Можно повторить ошибки!`,
        targetTab: 'study',
        dedupeKey: `study-quiz-${activeBookKey}-${quizCorrect}-${quizQuestions.length}`,
        dedupeWindowMs: 5000,
      });
      scrollReaderTop();
      return;
    }
    setQuizIdx((i) => i + 1);
    setQuizSelected(null);
  };

  const handleCopyRule = async (key: string, text: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1400);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const topic: StudyTopic = {
      id: `custom-${Date.now()}`,
      subject: noteBook,
      chapter: 'Мои заметки',
      ref: noteChapter.trim() || 'Заметка',
      title: noteTitle.trim(),
      minutes: 3,
      summary: 'Личная заметка, добавленная вами.',
      rules: [{ heading: noteTitle.trim(), text: noteBody.trim() }],
      examples: [],
      tip: 'Эту заметку можно открыть и повторить в любое время.',
      flashcards: [],
      quiz: [],
      pairs: [],
      fillBlanks: [],
      isCustom: true,
    };
    setCustomTopics((prev) => [topic, ...prev]);
    setShowNoteModal(false);
    setNoteChapter('');
    setNoteTitle('');
    setNoteBody('');
    openChapter(topic);
  };

  const readerOverlay = (
    <AnimatePresence>
      {readerScreen !== 'closed' && (
        <motion.div
          initial={shouldAnimate ? { opacity: 0 } : undefined}
          animate={{ opacity: 1 }}
          exit={shouldAnimate ? { opacity: 0 } : undefined}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[9999] bg-[#FAF8F3] dark:bg-[#0F172A] text-[#0E2954] dark:text-slate-100 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={activeBook.title}
        >
          {/* Sticky calm top bar — dock panel is completely hidden while reading */}
          <header className="shrink-0 bg-[#FAF8F3]/95 dark:bg-[#0F172A]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-slate-800 pt-[env(safe-area-inset-top)]">
            <div className="max-w-3xl mx-auto min-h-[56px] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setReaderScreen('closed')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300/90 dark:border-slate-700 text-xs sm:text-sm font-bold text-[#0E2954] dark:text-white hover:border-[#1D4ED8] dark:hover:border-sky-400 cursor-pointer whitespace-nowrap shrink-0 transition"
                >
                  <ArrowLeft className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                  <span>К выбору книги</span>
                </button>

                {(readerScreen === 'read' || readerScreen === 'big-test') && (
                  <button
                    type="button"
                    onClick={() => {
                      setReaderScreen('toc');
                      scrollReaderTop();
                    }}
                    className="inline-flex items-center px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-sky-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 transition"
                  >
                    Главы
                  </button>
                )}
              </div>

              <div className="hidden sm:block text-xs sm:text-sm font-bold text-[#0E2954] dark:text-white truncate text-center px-2">
                {readerScreen === 'big-test'
                  ? `Большой тест · ${activeBook.shortTitle}`
                  : activeBook.shortTitle}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {readerScreen === 'read' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => Math.max(14, s - 1))}
                      className="w-8 h-8 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                      title="Уменьшить шрифт"
                    >
                      А−
                    </button>
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => Math.min(22, s + 1))}
                      className="w-8 h-8 rounded-lg text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                      title="Увеличить шрифт"
                    >
                      А+
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setReaderScreen('closed')}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  title="Закрыть книгу"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Fullscreen scrollable content area */}
          <div
            ref={readerScrollRef}
            className="flex-1 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+3rem)]"
          >
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
              {/* ==================== 1. ALL CHAPTERS (TOC) ==================== */}
              {readerScreen === 'toc' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    <button
                      type="button"
                      onClick={() => setShowCoversStrip((v) => !v)}
                      className="w-24 sm:w-28 shrink-0 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-sm cursor-pointer hover:opacity-95 transition"
                      title="Посмотреть обложку"
                    >
                      <img
                        src={activeBook.covers[0].src}
                        alt={activeBook.covers[0].title}
                        className="w-full h-auto aspect-[3/4] object-cover"
                      />
                    </button>

                    <div className="space-y-2 min-w-0 flex-1">
                      <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0E2954] dark:text-white tracking-tight text-balance">
                        {activeBook.title}
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {activeBook.authors}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{activeBook.editionNote}</span>
                        {activeBook.covers.length > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => setShowCoversStrip((v) => !v)}
                              className="text-[#1D4ED8] dark:text-sky-300 font-semibold hover:underline cursor-pointer"
                            >
                              {showCoversStrip
                                ? 'Скрыть обложки'
                                : `Обложки комплекта (${activeBook.covers.length})`}
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (bookTopics.length > 0) {
                              openChapter(bookTopics[0]);
                            }
                          }}
                          className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold cursor-pointer hover:brightness-110 transition inline-flex items-center gap-2"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>Читать сначала</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBigBookTest(activeBookKey)}
                          className="px-4 py-2.5 rounded-xl bg-[#FFE135] text-[#0E2954] text-sm font-bold cursor-pointer hover:brightness-95 transition inline-flex items-center gap-2"
                        >
                          <ListChecks className="w-4 h-4" />
                          <span>Большой тест ({bookQuestionCount})</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {showCoversStrip && (
                    <div className="flex gap-3 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
                      {activeBook.covers.map((c) => (
                        <button
                          key={c.src}
                          type="button"
                          onClick={() => setLightboxCover(c)}
                          className="shrink-0 text-left space-y-1.5 cursor-pointer group"
                        >
                          <img
                            src={c.src}
                            alt={c.title}
                            className="w-24 h-32 object-cover rounded-lg border border-slate-300 dark:border-slate-700 group-hover:scale-[1.03] transition-transform"
                          />
                          <div className="text-xs text-slate-600 dark:text-slate-300 text-center">
                            {c.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
                      {(
                        [
                          { id: 'all', label: `Все (${bookTopics.length})` },
                          {
                            id: 'review',
                            label: `Повторить (${bookTopics.filter((t) => progress.topics[t.id]?.needsReview).length})`,
                          },
                          {
                            id: 'done',
                            label: `Выучено (${bookTopics.filter((t) => progress.topics[t.id]?.mastered).length})`,
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTocFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                            tocFilter === tab.id
                              ? 'bg-white dark:bg-slate-900 text-[#0E2954] dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-[#0E2954] dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setNoteBook(activeBookKey);
                        setShowNoteModal(true);
                      }}
                      className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Добавить свою главу
                    </button>
                  </div>

                  {groupedChapters.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500">
                      В этом фильтре пока нет глав.
                    </div>
                  ) : (
                    <div className="space-y-8">
                      {groupedChapters.map((group) => (
                        <section key={group.chapter} className="space-y-2">
                          <h2 className="font-display font-bold text-sm text-slate-500 dark:text-slate-400 pb-1">
                            {group.chapter}
                          </h2>
                          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/55 rounded-xl overflow-hidden">
                            {group.items.map((topic) => {
                              const tp = progress.topics[topic.id] || {};
                              return (
                                <button
                                  key={topic.id}
                                  type="button"
                                  onClick={() => openChapter(topic)}
                                  className="w-full text-left px-4 py-4 flex items-center justify-between gap-4 hover:bg-white dark:hover:bg-slate-800/80 transition cursor-pointer"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                      {topic.ref} · ~{topic.minutes} мин
                                      {tp.mastered && (
                                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                          {' '}· Выучено
                                        </span>
                                      )}
                                      {tp.needsReview && (
                                        <span className="text-rose-700 dark:text-rose-400 font-semibold">
                                          {' '}· Повторить
                                        </span>
                                      )}
                                      {tp.bestQuizPct !== undefined && (
                                        <span> · тест {tp.bestQuizPct}%</span>
                                      )}
                                    </div>
                                    <div className="font-semibold text-[15px] text-[#0E2954] dark:text-white leading-snug">
                                      {topic.title}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                      {topic.summary}
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}

                  {/* Final Big Test Banner at the End of the Book */}
                  <section className="pt-6 border-t border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-xl text-[#0E2954] dark:text-white">
                        Большой тест по всей книге
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                        Все {bookQuestionCount} вопросов по главам «{activeBook.shortTitle}» вперемешку с разбором ошибок.
                        {progress.bookBestTestPct[activeBookKey] !== undefined && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {' '}Лучший результат: {progress.bookBestTestPct[activeBookKey]}%.
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBigBookTest(activeBookKey)}
                      className="px-5 py-3 rounded-xl bg-[#FFE135] text-[#0E2954] text-sm font-bold cursor-pointer hover:brightness-95 transition whitespace-nowrap shrink-0"
                    >
                      Начать большой тест
                    </button>
                  </section>
                </div>
              )}

              {/* ==================== 2. CALM CHAPTER READER ==================== */}
              {readerScreen === 'read' && activeTopic && (
                <article className="max-w-2xl mx-auto space-y-8">
                  <header className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeTopic.chapter} · {activeTopic.ref}
                    </div>
                    <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0E2954] dark:text-white leading-tight text-balance">
                      {activeTopic.title}
                    </h1>
                    <p
                      className="allow-select text-slate-600 dark:text-slate-300 leading-relaxed"
                      style={{ fontSize: `${Math.max(14, fontSize - 1)}px` }}
                    >
                      {activeTopic.summary}
                    </p>
                  </header>

                  {/* Full Readable Chapter Sections */}
                  <div className="space-y-7">
                    {activeTopic.rules.map((r, idx) => (
                      <section
                        key={idx}
                        className="space-y-2.5 pb-7 border-b border-slate-200/80 dark:border-slate-800/80 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="font-display font-bold text-lg sm:text-xl text-[#0E2954] dark:text-white">
                            {r.heading}
                          </h2>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyRule(`${activeTopic.id}-${idx}`, `${r.heading}: ${r.text}`)
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#1D4ED8] dark:hover:text-sky-300 cursor-pointer shrink-0"
                            title="Скопировать абзац"
                          >
                            {copiedKey === `${activeTopic.id}-${idx}` ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        <p
                          className="allow-select leading-[1.78] text-[#1E293B] dark:text-slate-200 whitespace-pre-line"
                          style={{ fontSize: `${fontSize}px` }}
                        >
                          {r.text}
                        </p>
                      </section>
                    ))}
                  </div>

                  {activeTopic.examples.length > 0 && (
                    <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
                      <h3 className="font-display font-bold text-base text-[#1D4ED8] dark:text-sky-300">
                        Примеры для разбора
                      </h3>
                      <ul
                        className="allow-select space-y-2.5 text-[#1E293B] dark:text-slate-200 list-disc pl-5 leading-relaxed whitespace-pre-line"
                        style={{ fontSize: `${Math.max(14, fontSize - 1)}px` }}
                      >
                        {activeTopic.examples.map((ex, i) => (
                          <li key={i}>{ex}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  <section className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-5 sm:p-6 space-y-1.5">
                    <h3 className="font-display font-bold text-base text-amber-800 dark:text-amber-300">
                      Как легко запомнить
                    </h3>
                    <p
                      className="allow-select leading-relaxed text-amber-950 dark:text-amber-100"
                      style={{ fontSize: `${Math.max(14, fontSize - 1)}px` }}
                    >
                      {activeTopic.tip}
                    </p>
                  </section>

                  {/* ONLY test: small inline check right at the bottom of the chapter */}
                  {activeTopic.quiz.length > 0 && (() => {
                    const totalQ = activeTopic.quiz.length;
                    const answeredCount = Object.keys(inlineAnswers).length;
                    const correctCount = activeTopic.quiz.reduce(
                      (sum, q, i) => sum + (inlineAnswers[i] === q.correctIndex ? 1 : 0),
                      0
                    );
                    const allAnswered = answeredCount === totalQ;
                    const scorePct = Math.round((correctCount / totalQ) * 100);

                    const handlePickInline = (qIdx: number, optIdx: number) => {
                      if (inlineAnswers[qIdx] !== undefined) return;
                      const next = { ...inlineAnswers, [qIdx]: optIdx };
                      setInlineAnswers(next);
                      if (Object.keys(next).length === totalQ) {
                        const right = activeTopic.quiz.reduce(
                          (sum, qq, ii) => sum + (next[ii] === qq.correctIndex ? 1 : 0),
                          0
                        );
                        const pct = Math.round((right / totalQ) * 100);
                        const prevBest = progress.topics[activeTopic.id]?.bestQuizPct ?? 0;
                        if (pct > prevBest) {
                          updateTopicProgress(activeTopic.id, { bestQuizPct: pct });
                        }
                      }
                    };

                    return (
                      <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-5">
                        <div className="flex items-end justify-between gap-3">
                          <div className="space-y-0.5">
                            <h3 className="font-display font-bold text-xl text-[#0E2954] dark:text-white">
                              Небольшой тест по главе
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              Отвечено: {answeredCount} из {totalQ}
                              {allAnswered && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {' '}· Результат: {correctCount}/{totalQ} ({scorePct}%)
                                </span>
                              )}
                            </p>
                          </div>
                          {answeredCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setInlineAnswers({})}
                              className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer shrink-0"
                            >
                              Пройти снова
                            </button>
                          )}
                        </div>

                        <div className="space-y-6">
                          {activeTopic.quiz.map((q, qIdx) => {
                            const picked = inlineAnswers[qIdx];
                            const answered = picked !== undefined;
                            return (
                              <div
                                key={qIdx}
                                className="space-y-3 pb-6 border-b border-slate-200/70 dark:border-slate-800/70 last:border-b-0 last:pb-0"
                              >
                                <div
                                  className="font-semibold text-[#0E2954] dark:text-white leading-snug"
                                  style={{ fontSize: `${Math.max(15, fontSize)}px` }}
                                >
                                  {qIdx + 1}. {q.question}
                                </div>
                                <div className="space-y-2">
                                  {q.options.map((opt, optIdx) => {
                                    const isChosen = picked === optIdx;
                                    const isCorrect = optIdx === q.correctIndex;
                                    let cls =
                                      'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#0E2954] dark:text-slate-100 hover:border-[#1D4ED8] dark:hover:border-sky-400';
                                    if (answered) {
                                      if (isCorrect) {
                                        cls =
                                          'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                                      } else if (isChosen) {
                                        cls =
                                          'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-200';
                                      } else {
                                        cls =
                                          'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400';
                                      }
                                    }
                                    return (
                                      <button
                                        key={optIdx}
                                        type="button"
                                        disabled={answered}
                                        onClick={() => handlePickInline(qIdx, optIdx)}
                                        className={`w-full min-h-[46px] text-left px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                                {answered && (
                                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                    <span
                                      className={
                                        picked === q.correctIndex
                                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                          : 'font-semibold text-rose-700 dark:text-rose-400'
                                      }
                                    >
                                      {picked === q.correctIndex ? 'Верно. ' : 'Не совсем. '}
                                    </span>
                                    {q.explanation}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })()}

                  {/* Mark as Read / Review */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    {(() => {
                      const tp = progress.topics[activeTopic.id] || {};
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateTopicProgress(activeTopic.id, {
                                mastered: !tp.mastered,
                                needsReview: tp.mastered ? tp.needsReview : false,
                              })
                            }
                            className={`px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-2 transition ${
                              tp.mastered
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-300 dark:border-slate-700 text-[#0E2954] dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{tp.mastered ? 'Глава выучена' : 'Отметить как выученную'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTopicProgress(activeTopic.id, {
                                needsReview: !tp.needsReview,
                              })
                            }
                            className={`px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2 transition ${
                              tp.needsReview
                                ? 'bg-rose-600 text-white'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>{tp.needsReview ? 'В списке повторения' : 'Повторить позже'}</span>
                          </button>
                        </>
                      );
                    })()}
                  </div>

                  {/* Previous / Next Chapter Navigation */}
                  <nav className="pt-8 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-2 gap-3">
                    {prevTopic ? (
                      <button
                        type="button"
                        onClick={() => openChapter(prevTopic)}
                        className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900 transition cursor-pointer space-y-0.5"
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Предыдущая глава</span>
                        </div>
                        <div className="text-sm font-semibold text-[#0E2954] dark:text-white truncate">
                          {prevTopic.ref} · {prevTopic.title}
                        </div>
                      </button>
                    ) : (
                      <div />
                    )}

                    {nextTopic ? (
                      <button
                        type="button"
                        onClick={() => openChapter(nextTopic)}
                        className="text-left sm:text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900 transition cursor-pointer space-y-0.5"
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 sm:justify-end w-full">
                          <span>Следующая глава</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-sm font-semibold text-[#0E2954] dark:text-white truncate">
                          {nextTopic.ref} · {nextTopic.title}
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openBigBookTest(activeBookKey)}
                        className="text-left sm:text-right p-4 rounded-xl bg-[#FFE135] text-[#0E2954] transition cursor-pointer space-y-0.5 hover:brightness-95"
                      >
                        <div className="text-xs font-medium inline-flex items-center gap-1 sm:justify-end w-full">
                          <span>Вы дочитали книгу</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-sm font-bold">
                          Большой тест по книге ({bookQuestionCount} вопр.)
                        </div>
                      </button>
                    )}
                  </nav>
                </article>
              )}

              {/* ==================== 3. BIG FINAL BOOK TEST ==================== */}
              {readerScreen === 'big-test' && (
                <div className="max-w-2xl mx-auto space-y-6">
                  <header className="space-y-1 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Итоговая проверка · {activeBook.title}
                    </div>
                    <h1 className="font-display font-bold text-2xl text-[#0E2954] dark:text-white">
                      {quizTitle}
                    </h1>
                  </header>

                  {quizQuestions.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500">
                      В этой книге пока нет вопросов.
                    </div>
                  ) : quizDone ? (
                    <div className="space-y-8 py-4">
                      <div className="text-center space-y-3">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFE135] border border-[#0E2954]/20 flex items-center justify-center">
                          <Trophy className="w-7 h-7 text-[#0E2954]" />
                        </div>
                        <h3 className="font-display font-bold text-2xl text-[#0E2954] dark:text-white tabular-nums">
                          {quizCorrect} из {quizQuestions.length} (
                          {Math.round((quizCorrect / quizQuestions.length) * 100)}%)
                        </h3>
                        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                          {quizWrong.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                initBigQuiz(
                                  `Работа над ошибками · ${activeBook.shortTitle}`,
                                  quizWrong.map((w) => w.q)
                                )
                              }
                              className="px-4 py-2.5 rounded-xl bg-[#FFE135] text-[#0E2954] text-sm font-bold cursor-pointer hover:brightness-95 transition"
                            >
                              Повторить ошибки ({quizWrong.length})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openBigBookTest(activeBookKey)}
                            className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 hover:brightness-110 transition"
                          >
                            <RotateCcw className="w-4 h-4" />
                            Пройти заново
                          </button>
                          <button
                            type="button"
                            onClick={() => setReaderScreen('toc')}
                            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            К главам
                          </button>
                        </div>
                      </div>

                      {quizWrong.length > 0 && (
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
                          <h4 className="font-display font-bold text-base text-[#0E2954] dark:text-white">
                            Разбор ошибок
                          </h4>
                          <div className="divide-y divide-slate-200 dark:divide-slate-800">
                            {quizWrong.map((item, idx) => (
                              <div key={idx} className="py-4 space-y-1.5">
                                {item.q.topicRef && (
                                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                    {item.q.topicRef}
                                  </div>
                                )}
                                <div className="text-sm font-semibold text-[#0E2954] dark:text-white">
                                  {item.q.question}
                                </div>
                                <div className="text-sm text-rose-700 dark:text-rose-300">
                                  Ваш ответ: {item.q.options[item.chosen]}
                                </div>
                                <div className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                                  Правильно: {item.q.options[item.q.correctIndex]}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                  {item.q.explanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    (() => {
                      const q = quizQuestions[quizIdx];
                      const pct = Math.round(((quizIdx + 1) / quizQuestions.length) * 100);
                      return (
                        <div className="space-y-6">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                              <span>
                                Вопрос {quizIdx + 1} из {quizQuestions.length}
                                {q.topicRef ? ` · ${q.topicRef}` : ''}
                              </span>
                              <span>Верно: {quizCorrect}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#FFE135] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <h3
                            className="allow-select font-display font-bold text-[#0E2954] dark:text-white leading-snug"
                            style={{ fontSize: `${Math.max(18, fontSize + 2)}px` }}
                          >
                            {q.question}
                          </h3>

                          <div className="space-y-2.5">
                            {q.options.map((opt, idx) => {
                              const isPicked = quizSelected === idx;
                              const isCorrect = idx === q.correctIndex;
                              let cls =
                                'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-[#0E2954] dark:text-slate-100 hover:border-[#1D4ED8] dark:hover:border-sky-400';
                              if (quizSelected !== null) {
                                if (isCorrect) {
                                  cls =
                                    'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                                } else if (isPicked) {
                                  cls =
                                    'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-200';
                                } else {
                                  cls =
                                    'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400';
                                }
                              }
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  disabled={quizSelected !== null}
                                  onClick={() => handleBigAnswer(idx)}
                                  className={`w-full min-h-[48px] text-left px-4 py-3 rounded-xl border text-[15px] font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>

                          {quizSelected !== null && (
                            <div className="pt-2 space-y-4 border-t border-slate-200 dark:border-slate-800">
                              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                                {quizSelected === q.correctIndex ? 'Верно. ' : 'Не совсем. '}
                                {q.explanation}
                              </p>
                              <button
                                type="button"
                                onClick={handleNextBigQuestion}
                                className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold cursor-pointer hover:brightness-110 transition inline-flex items-center gap-2"
                              >
                                <span>
                                  {quizIdx + 1 >= quizQuestions.length
                                    ? 'Показать результат'
                                    : 'Дальше'}
                                </span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* MAIN SHELF INSIDE APP TAB: 10 separate books (Part 1 & Part 2 split cleanly) */}
      <PosterFrame
        frameColorHex={frameColorHex}
        borderStyle={borderStyle}
        innerClassName="p-4 sm:p-6 lg:p-7"
      >
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-700/80 pb-5">
            <div className="space-y-1">
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0E2954] dark:text-white tracking-tight">
                Учебники и темы
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Часть 1 и Часть 2 лежат отдельно. Нажмите на книгу — откроется на весь экран без лишних панелей.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setNoteBook('russian-1');
                setShowNoteModal(true);
              }}
              className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-[#0E2954] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Своя заметка</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={shelfSearch}
              onChange={(e) => setShelfSearch(e.target.value)}
              placeholder="Найти главу, § или правило во всех учебниках..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-[#0E2954] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {shelfSearch.trim() ? (
            <div className="space-y-3">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Найдено глав: {shelfSearchResults.length}
              </div>
              {shelfSearchResults.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Ничего не нашлось. Попробуйте другое слово или номер §.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {shelfSearchResults.map((topic) => {
                    const book = STUDY_SUBJECT_MAP.get(topic.subject);
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => openChapter(topic)}
                        className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {book?.shortTitle} · {topic.ref}
                          </div>
                          <div className="font-semibold text-sm text-[#0E2954] dark:text-white truncate">
                            {topic.title}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {STUDY_SUBJECTS.map((book) => {
                const topics = getTopicsBySubject(book.key, customTopics);
                const doneCount = topics.filter((t) => progress.topics[t.id]?.mastered).length;
                const quizCount = topics.reduce((sum, t) => sum + t.quiz.length, 0);
                const pct = topics.length > 0 ? Math.round((doneCount / topics.length) * 100) : 0;

                return (
                  <button
                    key={book.key}
                    type="button"
                    onClick={() => openBook(book.key)}
                    className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 hover:border-[#1D4ED8] dark:hover:border-sky-400 p-4 flex gap-4 items-stretch transition cursor-pointer"
                  >
                    <div className="w-[74px] sm:w-[82px] shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                      <img
                        src={book.covers[0].src}
                        alt={book.covers[0].title}
                        loading="lazy"
                        className="w-full h-full object-cover aspect-[3/4] group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2 py-0.5">
                      <div className="space-y-1">
                        <h2 className="font-display font-bold text-base text-[#0E2954] dark:text-white leading-snug">
                          {book.title}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {book.authors}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {topics.length} глав · тест {quizCount} вопр.
                          {doneCount > 0 && (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {' '}· выучено {doneCount}
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: book.accentHex }}
                          />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </PosterFrame>

      {/* Portal overlay so dock panel & transforms can never cover the book */}
      {typeof document !== 'undefined' && createPortal(readerOverlay, document.body)}

      {/* Book Cover Lightbox */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxCover && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setLightboxCover(null)}
                className="fixed inset-0 z-[10050] bg-black/80 p-4 flex flex-col items-center justify-center gap-4"
              >
                <img
                  src={lightboxCover.src}
                  alt={lightboxCover.title}
                  className="max-h-[80dvh] max-w-full rounded-xl shadow-2xl object-contain"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="text-sm font-semibold text-white text-center">
                  {lightboxCover.title}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxCover(null)}
                  className="px-5 py-2 rounded-xl bg-[#FFE135] text-[#0E2954] text-sm font-bold cursor-pointer"
                >
                  Закрыть
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Add Custom Note Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showNoteModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowNoteModal(false)}
                className="fixed inset-0 z-[10050] bg-black/60 p-4 flex items-center justify-center"
              >
                <motion.form
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.96, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleAddNote}
                  className="w-full max-w-md rounded-2xl bg-[#FAF8F3] dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-5 space-y-3.5 shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-[#0E2954] dark:text-white">
                      Добавить свою главу или заметку
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNoteModal(false)}
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    <select
                      value={noteBook}
                      onChange={(e) => setNoteBook(e.target.value as StudySubjectKey)}
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-[#0E2954] dark:text-white"
                    >
                      {STUDY_SUBJECTS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={noteChapter}
                      onChange={(e) => setNoteChapter(e.target.value)}
                      placeholder="Номер § или страницы (например, § 14)"
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-[#0E2954] dark:text-white"
                    />
                    <input
                      type="text"
                      required
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Название темы"
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-[#0E2954] dark:text-white"
                    />
                    <textarea
                      required
                      rows={5}
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      placeholder="Текст конспекта или правила из учебника..."
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-[#0E2954] dark:text-white resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowNoteModal(false)}
                      className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Отмена
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold cursor-pointer"
                    >
                      Сохранить
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
