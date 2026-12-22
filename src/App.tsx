import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  MessageSquare,
  NotebookPen,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import { ChatView } from './components/ChatView';
import { GradebookView } from './components/GradebookView';
import { HomeworkView } from './components/HomeworkView';
import { LeaderboardPage } from './components/LeaderboardPage';
import { OfflineIndicator } from './components/PWAInstallBanner';
import { ScheduleView } from './components/ScheduleView';
import { SchoolBackdrop } from './components/SchoolBackdrop';
import { SettingsView } from './components/SettingsView';
import { StudyHubView } from './components/StudyHubView';
import { NotificationToastHost } from './components/NotificationCenterUI';
import {
  sendAppNotification,
  syncWebpushrAttributes,
} from './utils/notifications';
import {
  ALL_DAYS,
  AnimationIntensity,
  APP_THEMES,
  AppSettings,
  DailyHabitItem,
  DEFAULT_CHAT_SETTINGS,
  DEFAULT_SETTINGS,
  getDaysForPreset,
  getSubjectStats,
  HomeworkItem,
  INITIAL_SCHEDULE_5M,
} from './data/schoolData';
import {
  getAccessToken,
  getAuthErrorMessage,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleSheets';

type AppTab =
  | 'schedule'
  | 'homework'
  | 'gradebook'
  | 'study'
  | 'leaderboard'
  | 'chat'
  | 'settings';

const SETTINGS_STORAGE_KEY = 'atfal_5m_settings_v1';
const HOMEWORK_STORAGE_KEY = 'atfal_5m_homework_v1';
const DEFAULT_LINKS_STORAGE_KEY = 'atfal_5m_default_links_v1';

interface SavedDefaultLinks {
  defaultMeetingUrl: string;
  subjectLinks: Record<string, string>;
  customLinks: Array<{ id: string; title: string; url: string }>;
}

function loadDefaultLinks(): Partial<SavedDefaultLinks> {
  try {
    const raw = localStorage.getItem(DEFAULT_LINKS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SavedDefaultLinks>;
  } catch {
    return {};
  }
}

function saveDefaultLinks(links: SavedDefaultLinks): void {
  try {
    localStorage.setItem(DEFAULT_LINKS_STORAGE_KEY, JSON.stringify(links));
  } catch {
    // Ignore storage errors
  }
}

function loadSettings(): AppSettings {
  const savedLinks = loadDefaultLinks();
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        ...(savedLinks.defaultMeetingUrl !== undefined
          ? { defaultMeetingUrl: savedLinks.defaultMeetingUrl }
          : {}),
        ...(savedLinks.subjectLinks
          ? { subjectLinks: savedLinks.subjectLinks }
          : {}),
        ...(Array.isArray(savedLinks.customLinks)
          ? { customLinks: savedLinks.customLinks }
          : {}),
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      className: DEFAULT_SETTINGS.className,
      weekPreset: DEFAULT_SETTINGS.weekPreset,
      timeSlots: DEFAULT_SETTINGS.timeSlots,
      subjectLinks: {
        ...(savedLinks.subjectLinks || {}),
        ...(parsed.subjectLinks || {}),
      },
      customLinks:
        Array.isArray(parsed.customLinks) && parsed.customLinks.length > 0
          ? parsed.customLinks
          : savedLinks.customLinks || [],
      defaultMeetingUrl:
        parsed.defaultMeetingUrl || savedLinks.defaultMeetingUrl || '',
      chatSettings: {
        ...DEFAULT_CHAT_SETTINGS,
        ...(parsed.chatSettings || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadHomework(): HomeworkItem[] {
  try {
    const raw = localStorage.getItem(HOMEWORK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const prefersReduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [isInsideOpenChat, setIsInsideOpenChat] = useState(false);
  const [isInsideBookReader, setIsInsideBookReader] = useState(false);
  const [subjectHint, setSubjectHint] = useState<string | null>(null);

  const schedule = INITIAL_SCHEDULE_5M;
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [homework, setHomework] = useState<HomeworkItem[]>(loadHomework);

  const [user, setUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(() =>
    Boolean(getAccessToken())
  );
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [headerClock, setHeaderClock] = useState<string>(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  );

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveThemeMode =
    settings.themeMode || (settings.theme === 'night' ? 'dark' : 'light');
  const resolvedThemeId =
    effectiveThemeMode === 'dark'
      ? 'night'
      : effectiveThemeMode === 'system'
        ? systemPrefersDark
          ? 'night'
          : 'sunny'
        : 'sunny';
  const activeTheme = APP_THEMES[resolvedThemeId] || APP_THEMES.sunny;
  const effectiveIntensity: AnimationIntensity =
    !settings.enableAnimations || prefersReduced
      ? 'off'
      : settings.animationIntensity || 'playful';
  const shouldAnimate = effectiveIntensity !== 'off';
  const isPlayful = effectiveIntensity === 'playful';

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeaderClock(
        new Date().toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Live lesson notifications: 5 minutes before lesson & exact lesson start
  useEffect(() => {
    const checkLessonSchedule = () => {
      const now = new Date();
      const jsDay = now.getDay();
      const dayCol = ALL_DAYS.find((d) => d.jsDayIndex === jsDay);
      if (!dayCol) return;
      const curMin = now.getHours() * 60 + now.getMinutes();
      const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

      for (const slot of settings.timeSlots) {
        const subj = schedule[slot.id]?.[dayCol.key]?.trim();
        if (!subj) continue;
        const minsUntil = slot.startMinutes - curMin;

        if (minsUntil === 5) {
          sendAppNotification({
            category: 'lessonSoon',
            title: `Скоро урок: ${subj}`,
            body: `Начало через 5 мин (${slot.label}). Подготовь тетрадь и открой ссылку.`,
            targetTab: 'schedule',
            persistentOnceKey: `lesson-soon:${dateKey}:${slot.id}`,
          });
        } else if (curMin >= slot.startMinutes && curMin <= slot.startMinutes + 1) {
          sendAppNotification({
            category: 'lessonStart',
            title: `Урок начался: ${subj}`,
            body: `Время ${slot.label}. Нажми, чтобы перейти к расписанию и войти на урок.`,
            targetTab: 'schedule',
            persistentOnceKey: `lesson-start:${dateKey}:${slot.id}`,
          });
        }
      }
    };

    checkLessonSchedule();
    const id = window.setInterval(checkLessonSchedule, 20000);
    return () => window.clearInterval(id);
  }, [schedule, settings.timeSlots]);

  // Daily homework due reminder (once per day if tasks are due today or tomorrow)
  useEffect(() => {
    if (homework.length === 0) return;
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const tomorrowIso = tomorrow.toISOString().slice(0, 10);

    const dueSoon = homework.filter(
      (h) => !h.completed && (h.dueDate === todayIso || h.dueDate === tomorrowIso)
    );
    if (dueSoon.length === 0) return;

    const first = dueSoon[0];
    sendAppNotification({
      category: 'homeworkDeadlines',
      title: `Не забудь ДЗ (${dueSoon.length} шт.)`,
      body:
        dueSoon.length === 1
          ? `${first.subject}: ${first.title}`
          : `${first.subject}: ${first.title} и ещё ${dueSoon.length - 1} задан.`,
      targetTab: 'homework',
      persistentOnceKey: `hw-due:${todayIso}`,
    });
  }, [homework]);

  // Sync student identity with Webpushr subscriber attributes when available
  useEffect(() => {
    syncWebpushrAttributes({
      app: 'Atfal School',
      class: '5M',
      theme: settings.theme || 'sunny',
    });
  }, [settings.theme]);

  // Sync dark mode class and immediate canvas background on <html> and <body>
  useEffect(() => {
    const root = document.documentElement;
    if (activeTheme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.backgroundColor = activeTheme.canvasBg;
    document.body.style.backgroundColor = activeTheme.canvasBg;
  }, [activeTheme.isDark, activeTheme.canvasBg]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setHasToken(true);
        setAuthNotice(null);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setHasToken(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = useCallback(async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasToken(true);
    } catch (err) {
      const { message } = getAuthErrorMessage(err);
      setAuthNotice(message);
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await logout();
    setUser(null);
    setHasToken(false);
  }, []);

  const handleAuthExpired = useCallback(() => {
    setHasToken(false);
    setAuthNotice('Срок действия сессии Google истёк. Войдите снова.');
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        ...patch,
        className: DEFAULT_SETTINGS.className,
        weekPreset: DEFAULT_SETTINGS.weekPreset,
        timeSlots: DEFAULT_SETTINGS.timeSlots,
      };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      if (
        'defaultMeetingUrl' in patch ||
        'subjectLinks' in patch ||
        'customLinks' in patch
      ) {
        saveDefaultLinks({
          defaultMeetingUrl: next.defaultMeetingUrl,
          subjectLinks: next.subjectLinks,
          customLinks: next.customLinks || [],
        });
      }
      return next;
    });
  }, []);

  const handleSaveLinksAsDefault = useCallback(() => {
    setSettings((latest) => {
      saveDefaultLinks({
        defaultMeetingUrl: latest.defaultMeetingUrl,
        subjectLinks: latest.subjectLinks,
        customLinks: latest.customLinks || [],
      });
      return latest;
    });
  }, []);

  const handleUpdateChecklist = useCallback(
    (items: DailyHabitItem[]) => {
      handleUpdateSettings({ checklistItems: items });
    },
    [handleUpdateSettings]
  );

  const saveHomework = useCallback((next: HomeworkItem[]) => {
    setHomework(next);
    try {
      localStorage.setItem(HOMEWORK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleResetAll = useCallback(() => {
    const savedLinks = loadDefaultLinks();
    const nextSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      defaultMeetingUrl:
        savedLinks.defaultMeetingUrl ?? settings.defaultMeetingUrl,
      subjectLinks: savedLinks.subjectLinks ?? settings.subjectLinks,
      customLinks: savedLinks.customLinks ?? settings.customLinks,
    };
    setSettings(nextSettings);
    setHomework([]);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
      localStorage.removeItem(HOMEWORK_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const handleAddHomework = useCallback(
    (item: Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>) => {
      const newItem: HomeworkItem = {
        ...item,
        id: `hw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setHomework((prev) => {
        const next = [newItem, ...prev];
        try {
          localStorage.setItem(HOMEWORK_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const handleAddHomeworkBatch = useCallback(
    (items: Array<Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>>) => {
      if (items.length === 0) return;
      const nowIso = new Date().toISOString();
      const baseTs = Date.now();
      const created: HomeworkItem[] = items.map((item, idx) => ({
        ...item,
        id: `hw-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        completed: false,
        createdAt: nowIso,
      }));
      setHomework((prev) => {
        const next = [...created, ...prev];
        try {
          localStorage.setItem(HOMEWORK_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
      sendAppNotification({
        category: 'telegramSync',
        title: `Добавлено ДЗ из Telegram: ${created.length} шт.`,
        body: created
          .slice(0, 2)
          .map((item) => `${item.subject}: ${item.title}`)
          .join(' · '),
        targetTab: 'homework',
        dedupeKey: `tg-hw-${baseTs}`,
      });
    },
    []
  );

  const handleEditHomework = useCallback(
    (id: string, patch: Partial<Omit<HomeworkItem, 'id' | 'createdAt'>>) => {
      saveHomework(
        homework.map((h) => (h.id === id ? { ...h, ...patch } : h))
      );
    },
    [homework, saveHomework]
  );

  const handleQuickAddHomework = useCallback(
    (subjectName: string, title: string) => {
      handleAddHomework({
        subject: subjectName,
        title,
        dueDate: '',
      });
    },
    [handleAddHomework]
  );

  const handleToggleHomework = useCallback(
    (id: string) => {
      saveHomework(
        homework.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h))
      );
    },
    [homework, saveHomework]
  );

  const handleDeleteHomework = useCallback(
    (id: string) => {
      saveHomework(homework.filter((h) => h.id !== id));
    },
    [homework, saveHomework]
  );

  const handleClearCompletedHomework = useCallback(() => {
    saveHomework(homework.filter((h) => !h.completed));
  }, [homework, saveHomework]);

  const handleExportBackup = useCallback(() => {
    const payload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      settings,
      homework,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atfal-5m-backup.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [settings, homework]);

  const handleImportBackup = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as {
          settings?: Partial<AppSettings>;
          homework?: HomeworkItem[];
        };
        if (parsed.settings) {
          handleUpdateSettings(parsed.settings);
        }
        if (Array.isArray(parsed.homework)) {
          saveHomework(parsed.homework);
        }
        return true;
      } catch {
        return false;
      }
    },
    [handleUpdateSettings, saveHomework]
  );

  const handleOpenGradebookForSubject = useCallback((subjectName: string) => {
    setSubjectHint(subjectName);
    setActiveTab('gradebook');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLeaderboard = useCallback(() => {
    setActiveTab('leaderboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleHeaderPrimaryAction = () => {
    if (activeTab === 'gradebook') {
      setActiveTab('schedule');
    } else {
      setActiveTab('gradebook');
    }
  };

  const availableSubjects = useMemo(() => {
    const days = getDaysForPreset(settings.weekPreset);
    return getSubjectStats(
      schedule,
      settings.timeSlots,
      days,
      settings.subjectColors
    ).subjects.map((s) => s.name);
  }, [schedule, settings.weekPreset, settings.timeSlots, settings.subjectColors]);

  const activeHomeworkCount = useMemo(
    () => homework.filter((h) => !h.completed).length,
    [homework]
  );

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (tab !== 'chat') {
      setIsInsideOpenChat(false);
    }
    if (tab !== 'study') {
      setIsInsideBookReader(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isChatTab = activeTab === 'chat';

  return (
    <div
      className={
        isChatTab
          ? 'h-[100dvh] relative flex flex-col overflow-hidden text-[#0E2954] dark:text-slate-100'
          : 'min-h-screen relative flex flex-col overflow-x-clip text-[#0E2954] dark:text-slate-100'
      }
    >
      <SchoolBackdrop
        theme={activeTheme}
        showDecorations={settings.showDecorations}
        enableAnimations={settings.enableAnimations}
        animationIntensity={effectiveIntensity}
      />

      {/* Sticky Top Navigation Bar (hidden on full-screen Chat tab or inside open book reader) */}
      {!isChatTab && !(activeTab === 'study' && isInsideBookReader) && (
      <header className="sticky top-0 z-30 border-b-[2.5px] border-[#1D4ED8]/75 dark:border-slate-700 bg-[#FFFDF5]/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-2 lg:gap-4">
          {/* Zone 1: Brand Wordmark + golden 5М poster pill + subtle live clock */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                handleSelectTab('schedule');
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
            >
              <span className="font-display font-black text-base sm:text-lg lg:text-xl tracking-tight text-[#0E2954] dark:text-white">
                {settings.schoolName}
              </span>
              <span
                className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full border-2 border-[#0E2954] dark:border-amber-300 font-display font-black text-[11px] sm:text-xs text-[#0E2954] shadow-2xs"
                style={{ backgroundColor: activeTheme.frameOuterHex }}
              >
                5М
              </span>
            </a>
            {settings.showLiveClock && (
              <span className="hidden sm:inline font-mono-tabular text-xs font-bold text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0">
                · {headerClock}
              </span>
            )}
          </div>

          {/* Zone 2: Desktop top navigation links (1024px+ so tablets never collide with brand/action) */}
          <nav
            aria-label="Основная навигация"
            className="hidden lg:flex items-center gap-4 xl:gap-6 min-w-0"
          >
            {(
              [
                { id: 'schedule', label: 'Расписание' },
                {
                  id: 'homework',
                  label:
                    activeHomeworkCount > 0
                      ? `Дневник ДЗ (${activeHomeworkCount})`
                      : 'Дневник ДЗ',
                },
                { id: 'gradebook', label: 'Журнал' },
                { id: 'study', label: 'Темы' },
                { id: 'leaderboard', label: 'Топ класса' },
                { id: 'chat', label: 'Чат' },
                { id: 'settings', label: 'Настройки' },
              ] as const
            ).map((navItem) => {
              const isActive = activeTab === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => handleSelectTab(navItem.id)}
                  className={`relative py-1.5 px-1 text-xs lg:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#0E2954] dark:text-white'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-white'
                  }`}
                >
                  {navItem.label}
                  {isActive && (
                    <motion.span
                      layoutId={shouldAnimate ? 'desktop-nav-underline' : undefined}
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      className="absolute left-0 right-0 -bottom-0.5 h-[3px] rounded-full bg-[#1D4ED8] dark:bg-[#FFD43B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.04 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
              onClick={handleHeaderPrimaryAction}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-full hover:brightness-95 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">
                {activeTab === 'gradebook' ? 'Уроки' : 'Журнал'}
              </span>
              <span className="hidden sm:inline">
                {activeTab === 'gradebook' ? 'К расписанию' : 'Открыть журнал'}
              </span>
            </motion.button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main
        id="top"
        className={
          isChatTab
            ? 'relative z-10 flex-1 min-h-0 min-w-0 w-full flex flex-col overflow-hidden'
            : 'relative z-10 flex-1 min-w-0 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8'
        }
      >
        {authNotice && activeTab !== 'gradebook' && !isChatTab && (
          <div className="mb-6 p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm flex items-center justify-between gap-3">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Скрыть
            </button>
          </div>
        )}

        <motion.div
          key={activeTab}
          initial={
            shouldAnimate
              ? isPlayful
                ? { opacity: 0, y: 12, scale: 0.99 }
                : { opacity: 0, y: 6 }
              : false
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: isPlayful ? 0.22 : 0.14 }}
          className={
            isChatTab
              ? 'flex-1 min-h-0 w-full flex flex-col overflow-hidden'
              : undefined
          }
        >
          {activeTab === 'schedule' && (
            <ScheduleView
              schedule={schedule}
              settings={settings}
              frameColorHex={activeTheme.frameOuterHex}
              homework={homework}
              onOpenGradebookForSubject={handleOpenGradebookForSubject}
              onOpenLeaderboard={handleOpenLeaderboard}
              onQuickAddHomework={handleQuickAddHomework}
              onOpenHomeworkTab={() => setActiveTab('homework')}
              onUpdateChecklist={handleUpdateChecklist}
              onUpdateSubjectLink={(subjectName, url) =>
                handleUpdateSettings({
                  subjectLinks: {
                    ...settings.subjectLinks,
                    [subjectName]: url,
                  },
                })
              }
            />
          )}

          {activeTab === 'homework' && (
            <HomeworkView
              homework={homework}
              onAddHomework={handleAddHomework}
              onAddHomeworkBatch={handleAddHomeworkBatch}
              onApplySubjectLink={(subjectName, url) =>
                handleUpdateSettings({
                  subjectLinks: {
                    ...settings.subjectLinks,
                    [subjectName]: url,
                  },
                })
              }
              onAddCustomLink={(title, url) =>
                handleUpdateSettings({
                  customLinks: [
                    ...(settings.customLinks || []),
                    {
                      id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      title,
                      url,
                    },
                  ],
                })
              }
              onEditHomework={handleEditHomework}
              onToggleHomework={handleToggleHomework}
              onDeleteHomework={handleDeleteHomework}
              onClearCompletedHomework={handleClearCompletedHomework}
              availableSubjects={availableSubjects}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
              defaultTimerMins={settings.pomodoroWorkMins || 25}
              enableSound={settings.enableSound}
              subjectColors={settings.subjectColors}
              frameColorHex={activeTheme.frameOuterHex}
            />
          )}

          {activeTab === 'gradebook' && (
            <GradebookView
              user={user}
              hasToken={hasToken}
              isLoggingIn={isLoggingIn}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onAuthExpired={handleAuthExpired}
              authNotice={authNotice}
              subjectHint={subjectHint}
              onClearSubjectHint={() => setSubjectHint(null)}
              onOpenLeaderboard={handleOpenLeaderboard}
              frameColorHex={activeTheme.frameOuterHex}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
            />
          )}

          {activeTab === 'study' && (
            <StudyHubView
              frameColorHex={activeTheme.frameOuterHex}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
              onReaderOpenChange={setIsInsideBookReader}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardPage
              hasToken={hasToken}
              frameColorHex={activeTheme.frameOuterHex}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              hasToken={hasToken}
              frameColorHex={activeTheme.frameOuterHex}
              theme={activeTheme}
              schoolName={settings.schoolName}
              className={settings.className}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
              enableSound={settings.enableSound}
              onToggleSound={() =>
                handleUpdateSettings({ enableSound: !settings.enableSound })
              }
              chatSettings={settings.chatSettings}
              onOpenChatChange={setIsInsideOpenChat}
              onNavigateTab={handleSelectTab}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetAll={handleResetAll}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onSaveLinksAsDefault={handleSaveLinksAsDefault}
              onNavigateTab={(tab) => handleSelectTab(tab)}
            />
          )}
        </motion.div>
      </main>

      {/* Clean Footer with safe bottom spacing above mobile/tablet dock */}
      {!isChatTab && !(activeTab === 'study' && isInsideBookReader) && (
        <footer className="relative z-10 border-t border-[#DCE8F5] dark:border-slate-800 bg-[#FFFDF5]/85 dark:bg-slate-900/85 pt-4 pb-24 lg:pb-4 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-[#475569] dark:text-slate-400">
            <span>
              Онлайн-школа {settings.schoolName} · {settings.className}
            </span>
            <span>
              Расписание онлайн-уроков, дневник ДЗ и журнал с Google Таблицами
            </span>
          </div>
        </footer>
      )}

      {/* Bottom Dock Tabs (hidden inside an open chat or inside an open book reader so reading fills 100% of the screen) */}
      {(!isChatTab || !isInsideOpenChat) && !(activeTab === 'study' && isInsideBookReader) && (
      <nav
        aria-label="Нижняя док-панель"
        className={
          isChatTab
            ? 'no-print shrink-0 relative z-40 px-3 sm:px-6 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] bg-[#FFFDF5]/95 dark:bg-slate-900/95 border-t border-[#0E2954]/15 dark:border-slate-800 backdrop-blur-md flex justify-center'
            : 'lg:hidden no-print fixed bottom-2.5 inset-x-2 sm:inset-x-4 z-40 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]'
        }
      >
        <div
          className={
            isChatTab
              ? 'w-full max-w-2xl'
              : 'pointer-events-auto w-full max-w-xl p-1 rounded-[1.4rem] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 shadow-[0_10px_28px_rgba(14,41,84,0.22)]'
          }
          style={isChatTab ? undefined : { backgroundColor: activeTheme.frameOuterHex }}
        >
          <div
            className={
              isChatTab
                ? 'grid grid-cols-7 gap-1 sm:gap-2'
                : 'grid grid-cols-7 gap-0.5 sm:gap-1 p-1 rounded-[1.1rem] bg-[#FFFDF5]/95 dark:bg-slate-900/95 border-2 border-[#0E2954]/85 dark:border-slate-700 backdrop-blur-md'
            }
          >
            {(
              [
                {
                  id: 'schedule' as const,
                  label: 'Расписание',
                  shortLabel: 'Уроки',
                  Icon: CalendarDays,
                },
                {
                  id: 'homework' as const,
                  label: 'ДЗ',
                  shortLabel: 'ДЗ',
                  Icon: NotebookPen,
                  badge: activeHomeworkCount,
                },
                {
                  id: 'gradebook' as const,
                  label: 'Журнал',
                  shortLabel: 'Журнал',
                  Icon: BookOpen,
                },
                {
                  id: 'study' as const,
                  label: 'Темы',
                  shortLabel: 'Темы',
                  Icon: GraduationCap,
                },
                {
                  id: 'leaderboard' as const,
                  label: 'Топ',
                  shortLabel: 'Топ',
                  Icon: Trophy,
                },
                {
                  id: 'chat' as const,
                  label: 'Чат',
                  shortLabel: 'Чат',
                  Icon: MessageSquare,
                },
                {
                  id: 'settings' as const,
                  label: 'Настройки',
                  shortLabel: 'Опции',
                  Icon: SlidersHorizontal,
                },
              ] as Array<{
                id: AppTab;
                label: string;
                shortLabel: string;
                Icon: typeof CalendarDays;
                badge?: number;
              }>
            ).map(({ id, label, shortLabel, Icon, badge }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTab(id)}
                  className={`relative min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 sm:py-2 px-0.5 sm:px-1 rounded-xl transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#0E2954]'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-[#E5F6FE] dark:hover:bg-slate-800'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldAnimate ? 'dock-active-pill' : undefined}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-[#FFE135] border border-[#0E2954] shadow-xs"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center">
                    <Icon className="w-4 h-4 shrink-0" />
                    {badge !== undefined && badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#EF4444] text-white font-mono-tabular text-[9px] font-bold flex items-center justify-center">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    )}
                  </span>
                  <span className="relative z-10 w-full text-center text-[9.5px] sm:text-[10.5px] font-extrabold leading-tight truncate">
                    <span className="min-[390px]:hidden">{shortLabel}</span>
                    <span className="hidden min-[390px]:inline">{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
      )}
      <OfflineIndicator />
      <NotificationToastHost onNavigateTab={handleSelectTab} />
    </div>
  );
}
