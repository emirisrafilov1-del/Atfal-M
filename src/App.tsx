import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  CalendarDays,
  Lock,
  NotebookPen,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import { GradebookView } from './components/GradebookView';
import { HomeworkView } from './components/HomeworkView';
import { LeaderboardPage } from './components/LeaderboardPage';
import {
  OfflineIndicator,
  PWAInstallBanner,
} from './components/PWAInstallBanner';
import { ScheduleView } from './components/ScheduleView';
import { SchoolBackdrop } from './components/SchoolBackdrop';
import { SettingsShelf, SettingsView } from './components/SettingsView';
import {
  AnimationIntensity,
  APP_THEMES,
  AppSettings,
  DailyHabitItem,
  DEFAULT_SETTINGS,
  getDaysForPreset,
  getSubjectStats,
  HomeworkItem,
  INITIAL_SCHEDULE_5M,
  SUBJECT_COLOR_PRESETS,
} from './data/schoolData';
import {
  getAccessToken,
  getAuthErrorMessage,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleSheets';
import {
  MY_NAME_SYNC_EVENT,
  setActiveStudentAccountScope,
} from './services/gradebookCache';
import {
  clearAutoUnlockOnDevice,
  getAutoUnlockAccount,
  loadAccountHomework,
  loadAccountSettings,
  loadGuestHomework,
  loadGuestSettings,
  resetProfileData,
  saveAccountHomework,
  saveAccountSettings,
  saveDefaultLinks,
  SavedDefaultLinks,
  saveGuestHomework,
  saveGuestSettings,
  StudentAccount,
  updateStudentAccountProfile,
} from './services/studentAccounts';

type AppTab = 'schedule' | 'homework' | 'gradebook' | 'leaderboard' | 'settings';

function initInitialProfileState(): {
  account: StudentAccount | null;
  settings: AppSettings;
  homework: HomeworkItem[];
} {
  const autoAcc = getAutoUnlockAccount();
  if (autoAcc) {
    setActiveStudentAccountScope(autoAcc.id, autoAcc.studentName);
    return {
      account: autoAcc,
      settings: loadAccountSettings(autoAcc.id),
      homework: loadAccountHomework(autoAcc.id),
    };
  }
  setActiveStudentAccountScope(null);
  return {
    account: null,
    settings: loadGuestSettings(),
    homework: loadGuestHomework(),
  };
}

export default function App() {
  const prefersReduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [subjectHint, setSubjectHint] = useState<string | null>(null);

  const [initialBoot] = useState(initInitialProfileState);
  const [activeAccount, setActiveAccount] = useState<StudentAccount | null>(
    initialBoot.account
  );
  const [requestedSettingsShelf, setRequestedSettingsShelf] =
    useState<SettingsShelf | null>(null);

  const schedule = INITIAL_SCHEDULE_5M;
  const [settings, setSettings] = useState<AppSettings>(initialBoot.settings);
  const [homework, setHomework] = useState<HomeworkItem[]>(
    initialBoot.homework
  );

  const [user, setUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(() =>
    Boolean(getAccessToken())
  );
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [headerClock, setHeaderClock] = useState<string>(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  );

  const activeTheme = APP_THEMES[settings.theme] || APP_THEMES.sunny;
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

  // Keep active account's bound student name in sync if changed in Журнал / Топ класса
  useEffect(() => {
    if (!activeAccount) return;
    const onNameSync = (e: Event) => {
      const nextName = ((e as CustomEvent<{ name?: string }>).detail?.name || '').trim();
      if (nextName && nextName !== activeAccount.studentName) {
        const updated = updateStudentAccountProfile(activeAccount.id, {
          studentName: nextName,
        });
        if (updated) {
          setActiveAccount(updated);
        }
      }
    };
    window.addEventListener(MY_NAME_SYNC_EVENT, onNameSync);
    return () => window.removeEventListener(MY_NAME_SYNC_EVENT, onNameSync);
  }, [activeAccount]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          ...patch,
          className: DEFAULT_SETTINGS.className,
          weekPreset: DEFAULT_SETTINGS.weekPreset,
          timeSlots: DEFAULT_SETTINGS.timeSlots,
        };
        if (activeAccount) {
          saveAccountSettings(activeAccount.id, next);
        } else {
          saveGuestSettings(next);
        }
        if (
          'defaultMeetingUrl' in patch ||
          'subjectLinks' in patch ||
          'customLinks' in patch
        ) {
          const linksPayload: SavedDefaultLinks = {
            defaultMeetingUrl: next.defaultMeetingUrl,
            subjectLinks: next.subjectLinks,
            customLinks: next.customLinks || [],
          };
          saveDefaultLinks(linksPayload);
        }
        return next;
      });
    },
    [activeAccount]
  );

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

  const saveHomework = useCallback(
    (next: HomeworkItem[]) => {
      setHomework(next);
      if (activeAccount) {
        saveAccountHomework(activeAccount.id, next);
      } else {
        saveGuestHomework(next);
      }
    },
    [activeAccount]
  );

  const handleResetAll = useCallback(() => {
    const res = resetProfileData(activeAccount?.id || null, settings);
    setSettings(res.settings);
    setHomework(res.homework);
  }, [activeAccount, settings]);

  const handleAccountUnlocked = useCallback((account: StudentAccount) => {
    setActiveStudentAccountScope(account.id, account.studentName);
    setActiveAccount(account);
    setSettings(loadAccountSettings(account.id));
    setHomework(loadAccountHomework(account.id));
  }, []);

  const handleAccountUpdated = useCallback((updated: StudentAccount) => {
    setActiveAccount(updated);
  }, []);

  const handleLockAccount = useCallback(() => {
    clearAutoUnlockOnDevice();
    setActiveStudentAccountScope(null);
    setActiveAccount(null);
    setSettings(loadGuestSettings());
    setHomework(loadGuestHomework());
  }, []);

  const handleAccountDeleted = useCallback(() => {
    clearAutoUnlockOnDevice();
    setActiveStudentAccountScope(null);
    setActiveAccount(null);
    setSettings(loadGuestSettings());
    setHomework(loadGuestHomework());
  }, []);

  const handleAddHomework = useCallback(
    (item: Omit<HomeworkItem, 'id' | 'createdAt' | 'completed'>) => {
      const newItem: HomeworkItem = {
        ...item,
        id: `hw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      saveHomework([newItem, ...homework]);
    },
    [homework, saveHomework]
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen relative flex flex-col overflow-x-clip text-[#0E2954] dark:text-slate-100">
      <SchoolBackdrop
        theme={activeTheme}
        showDecorations={settings.showDecorations}
        enableAnimations={settings.enableAnimations}
        animationIntensity={effectiveIntensity}
      />

      {/* Sticky Top Navigation Bar (Poster-matched blue-gold trim, stays at top on desktop while scrolling) */}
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
                { id: 'leaderboard', label: 'Топ класса' },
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

      {/* Main Content */}
      <main
        id="top"
        className="relative z-10 flex-1 min-w-0 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8"
      >
        <PWAInstallBanner hidden={activeTab === 'schedule'} />

        {activeAccount && (
          <div className="no-print mb-4 px-3.5 py-2 rounded-2xl bg-[#FFFDF5]/95 dark:bg-slate-900/95 border-2 border-[#1D4ED8]/35 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-[#0E2954]/20"
                style={{
                  backgroundColor:
                    SUBJECT_COLOR_PRESETS[activeAccount.avatarColor]
                      ?.accentHex || '#EAB308',
                }}
              />
              <span className="text-xs font-extrabold text-[#0E2954] dark:text-white truncate">
                Личный профиль: {activeAccount.displayName}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setRequestedSettingsShelf('account');
                  handleSelectTab('settings');
                }}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#E5F6FE] dark:bg-slate-800 text-[#1D4ED8] dark:text-sky-300 border border-[#1D4ED8]/30 cursor-pointer hover:brightness-95"
              >
                Мой аккаунт
              </button>
              <button
                type="button"
                onClick={handleLockAccount}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold rounded-lg bg-[#FFE135] border border-[#0E2954]/40 text-[#0E2954] hover:brightness-95 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                Выйти
              </button>
            </div>
          </div>
        )}

        {authNotice && activeTab !== 'gradebook' && (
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

          {activeTab === 'leaderboard' && (
            <LeaderboardPage
              hasToken={hasToken}
              frameColorHex={activeTheme.frameOuterHex}
              enableAnimations={settings.enableAnimations}
              animationIntensity={effectiveIntensity}
              borderStyle={settings.borderStyle}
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
              activeAccount={activeAccount}
              onAccountUnlocked={handleAccountUnlocked}
              onAccountUpdated={handleAccountUpdated}
              onLockAccount={handleLockAccount}
              onAccountDeleted={handleAccountDeleted}
              requestedShelf={requestedSettingsShelf}
              onClearRequestedShelf={() => setRequestedSettingsShelf(null)}
            />
          )}
        </motion.div>
      </main>

      {/* Clean Footer with safe bottom spacing above mobile/tablet dock */}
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

      {/* Fixed Bottom Dock Panel on Mobile & Tablet (< lg) in Poster Style */}
      <nav
        aria-label="Нижняя док-панель"
        className="lg:hidden no-print fixed bottom-2.5 inset-x-2 sm:inset-x-4 z-40 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className="pointer-events-auto w-full max-w-lg p-1 rounded-[1.4rem] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 shadow-[0_10px_28px_rgba(14,41,84,0.22)]"
          style={{ backgroundColor: activeTheme.frameOuterHex }}
        >
          <div className="grid grid-cols-5 gap-0.5 sm:gap-1 p-1 rounded-[1.1rem] bg-[#FFFDF5]/95 dark:bg-slate-900/95 border-2 border-[#0E2954]/85 dark:border-slate-700 backdrop-blur-md">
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
                  id: 'leaderboard' as const,
                  label: 'Топ',
                  shortLabel: 'Топ',
                  Icon: Trophy,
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
      <OfflineIndicator />
    </div>
  );
}
