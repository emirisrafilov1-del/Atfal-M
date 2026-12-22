import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import {
  ensureWebpushrBackgroundSubscription,
  getBrowserNotificationPermission,
  InAppNotificationToast,
  isBackgroundPushActive,
  loadNotificationPrefs,
  NotificationCategory,
  NotificationPrefs,
  NotificationTargetTab,
  requestAppNotificationPermission,
  saveNotificationPrefs,
  sendAppNotification,
  subscribeNotificationPrefs,
  subscribeNotificationToasts,
  triggerBackgroundChatPushDetailed,
} from '../utils/notifications';

const CATEGORY_ICON: Record<NotificationCategory, typeof Bell> = {
  lessonStart: CalendarClock,
  lessonSoon: Clock,
  chatMessages: MessageSquare,
  broadcasts: Megaphone,
  homeworkTimer: Clock,
  homeworkDeadlines: NotebookPen,
  telegramSync: Send,
  studyQuiz: BookOpen,
};

const CATEGORY_ACCENT: Record<NotificationCategory, string> = {
  lessonStart: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  lessonSoon: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
  chatMessages: 'bg-[#E0F2FE] text-[#075985] border-[#7DD3FC]',
  broadcasts: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  homeworkTimer: 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]',
  homeworkDeadlines: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]',
  telegramSync: 'bg-[#E0F2FE] text-[#0369A1] border-[#7DD3FC]',
  studyQuiz: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
};

interface NotificationToastHostProps {
  onNavigateTab: (tab: NotificationTargetTab) => void;
}

export const NotificationToastHost: React.FC<NotificationToastHostProps> = ({
  onNavigateTab,
}) => {
  const [toasts, setToasts] = useState<InAppNotificationToast[]>([]);

  useEffect(() => {
    return subscribeNotificationToasts((toast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== toast.id));
      }, 6000);
    });
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div
      className="fixed top-3 right-3 left-3 sm:left-auto sm:w-[340px] z-[120] flex flex-col gap-2 pointer-events-none no-print"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = CATEGORY_ICON[toast.category] || Bell;
          const accentCls =
            CATEGORY_ACCENT[toast.category] ||
            'bg-[#E5F6FE] text-[#0E2954] border-[#93C5FD]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-600 shadow-xl p-3 flex items-start gap-2.5"
            >
              <button
                type="button"
                onClick={() => {
                  if (toast.targetTab) {
                    onNavigateTab(toast.targetTab);
                  }
                  dismiss(toast.id);
                }}
                className="flex-1 min-w-0 flex items-start gap-2.5 text-left cursor-pointer"
              >
                <span
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accentCls}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-black text-[#0E2954] dark:text-white leading-tight truncate">
                    {toast.title}
                  </span>
                  <span className="block text-[11px] font-medium text-[#475569] dark:text-slate-300 mt-0.5 leading-snug line-clamp-2">
                    {toast.body}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="p-1 rounded-lg text-[#64748B] hover:text-[#0E2954] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Закрыть уведомление"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

const PREF_TOGGLES: Array<{
  key: keyof NotificationPrefs;
  label: string;
  hint: string;
}> = [
  {
    key: 'lessonStart',
    label: 'Урок начался',
    hint: 'Напоминание в минуту старта урока',
  },
  {
    key: 'lessonSoon',
    label: 'За 5 минут до урока',
    hint: 'Успеешь открыть тетрадь и Zoom',
  },
  {
    key: 'chatMessages',
    label: 'Сообщения из чата',
    hint: 'Новые сообщения в общем чате и ЛС',
  },
  {
    key: 'broadcasts',
    label: 'Объявления устазов',
    hint: 'Важные сообщения для всего класса',
  },
  {
    key: 'homeworkTimer',
    label: 'Таймер учёбы (25/10)',
    hint: 'Когда закончилось время или перемена',
  },
  {
    key: 'homeworkDeadlines',
    label: 'Сроки домашних заданий',
    hint: 'Один раз в день о ДЗ на сегодня/завтра',
  },
  {
    key: 'telegramSync',
    label: 'Импорт из Telegram',
    hint: 'Когда добавлены новые ДЗ из группы',
  },
  {
    key: 'studyQuiz',
    label: 'Итоги тестов по темам',
    hint: 'Результат после большого теста по книге',
  },
];

export const NotificationSettingsCard: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPrefs>(() =>
    loadNotificationPrefs()
  );
  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [justTested, setJustTested] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [bgActive, setBgActive] = useState<boolean | null>(null);
  const [bgBusy, setBgBusy] = useState(false);
  const [bgFeedback, setBgFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void isBackgroundPushActive().then((active) => {
      if (alive) setBgActive(active);
    });
    const unsub = subscribeNotificationPrefs((next) => {
      setPrefs(next);
      setPermission(getBrowserNotificationPermission());
      void isBackgroundPushActive().then((active) => {
        if (alive) setBgActive(active);
      });
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const updatePref = (patch: Partial<NotificationPrefs>) => {
    setPrefs(saveNotificationPrefs(patch));
  };

  const handleRequestPermission = async () => {
    const res = await requestAppNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      updatePref({ enabled: true });
      const active = await isBackgroundPushActive();
      setBgActive(active);
      sendAppNotification({
        category: 'lessonStart',
        title: 'Уведомления включены',
        body: 'Теперь ты не пропустишь уроки, объявления и сообщения класса 5М.',
        targetTab: 'schedule',
        forceShow: true,
      });
    }
  };

  const handleConnectBackground = async () => {
    setBgBusy(true);
    setBgFeedback(null);
    try {
      const ok = await ensureWebpushrBackgroundSubscription();
      const active = await isBackgroundPushActive();
      setBgActive(active);
      setBgFeedback(
        ok && active
          ? { ok: true, text: 'Фоновые уведомления подключены.' }
          : {
              ok: false,
              text: 'Не удалось подключить фон. Открой сайт по HTTPS (atfal-m.pages.dev) и разреши уведомления.',
            }
      );
    } finally {
      setBgBusy(false);
    }
  };

  const handleTestBackground = async () => {
    setBgBusy(true);
    setBgFeedback(null);
    try {
      if (permission === 'granted' && !bgActive) {
        await ensureWebpushrBackgroundSubscription();
        setBgActive(await isBackgroundPushActive());
      }
      const res = await triggerBackgroundChatPushDetailed({
        title: 'Проверка фонового уведомления',
        message: 'Если ты это видишь при закрытом сайте — фон работает!',
        targetUrl: 'https://atfal-m.pages.dev',
      });
      if (res.ok) {
        setBgFeedback({
          ok: true,
          text: 'Запрос отправлен в Webpushr. Сверни браузер — пуш придёт на устройство.',
        });
      } else {
        setBgFeedback({
          ok: false,
          text: res.error || 'Не удалось отправить фоновый пуш.',
        });
      }
    } finally {
      setBgBusy(false);
    }
  };

  const handleTest = () => {
    sendAppNotification({
      category: 'lessonStart',
      title: 'Проверка уведомлений Atfal 5М',
      body: 'Всё работает отлично — ты получишь сигнал о начале урока и новых сообщениях!',
      targetTab: 'schedule',
      forceShow: true,
    });
    setJustTested(true);
    window.setTimeout(() => setJustTested(false), 1800);
  };

  const statusText = !prefs.enabled
    ? 'Выключены'
    : permission === 'granted'
      ? 'Включены'
      : permission === 'denied'
        ? 'Заблокированы'
        : 'Выключены в браузере';

  return (
    <div className="rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#CBD8E6] dark:border-slate-700 overflow-hidden">
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <span className="w-7 h-7 rounded-lg bg-[#FFE135] border border-[#0E2954] flex items-center justify-center shrink-0">
            {prefs.enabled ? (
              <BellRing className="w-3.5 h-3.5 text-[#0E2954]" />
            ) : (
              <BellOff className="w-3.5 h-3.5 text-[#0E2954]" />
            )}
          </span>
          <span className="min-w-0 flex items-center gap-1.5 flex-wrap">
            <span className="font-display font-extrabold text-xs sm:text-sm text-[#0E2954] dark:text-white leading-tight">
              Уведомления
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                prefs.enabled && permission === 'granted'
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-[#E2E8F0] dark:bg-slate-700 text-[#475569] dark:text-slate-300'
              }`}
            >
              {statusText}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestPermission()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFE135] border border-[#0E2954] text-[11px] font-black text-[#0E2954] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3 h-3" />
              Включить
            </button>
          )}
          <button
            type="button"
            onClick={handleTest}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-[11px] font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {justTested ? (
              <>
                <Check className="w-3 h-3 text-[#16A34A]" />
                OK
              </>
            ) : (
              'Тест'
            )}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-[11px] font-bold text-[#475569] dark:text-slate-200 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            aria-expanded={expanded}
          >
            <span>{expanded ? 'Скрыть' : 'Настроить'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden border-t border-[#DCE8F5] dark:border-slate-700"
          >
            <div className="p-3 space-y-2.5">
              {/* Master + Sound switches */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updatePref({ enabled: !prefs.enabled })}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                    prefs.enabled
                      ? 'bg-white dark:bg-slate-900 border-[#1D4ED8]/50'
                      : 'bg-[#F1F5F9] dark:bg-slate-900/50 border-[#CBD8E6] dark:border-slate-700 opacity-75'
                  }`}
                >
                  <span className="text-xs font-extrabold text-[#0E2954] dark:text-white">
                    Все уведомления
                  </span>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                      prefs.enabled ? 'bg-[#16A34A]' : 'bg-[#94A3B8]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        prefs.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updatePref({ soundEnabled: !prefs.soundEnabled })}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 border-[#CBD8E6] dark:border-slate-700 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E2954] dark:text-white">
                    <Volume2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
                    Звуковой сигнал
                  </span>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                      prefs.soundEnabled ? 'bg-[#1D4ED8]' : 'bg-[#94A3B8]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        prefs.soundEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Background Web Push status & action */}
              <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11.5px] font-extrabold text-[#0E2954] dark:text-white">
                      Фоновые пуши (при закрытом сайте)
                    </span>
                    <span
                      className={`ml-2 inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                        bgActive
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {bgActive === null ? 'Проверка...' : bgActive ? 'Подключены' : 'Не подключены'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {permission === 'granted' && !bgActive && (
                      <button
                        type="button"
                        disabled={bgBusy}
                        onClick={() => void handleConnectBackground()}
                        className="px-2.5 py-1 rounded-lg bg-[#FFE135] border border-[#0E2954] text-[11px] font-black text-[#0E2954] disabled:opacity-50 cursor-pointer"
                      >
                        {bgBusy ? '...' : 'Подключить'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={bgBusy || permission !== 'granted'}
                      onClick={() => void handleTestBackground()}
                      className="px-2.5 py-1 rounded-lg bg-[#E5F6FE] dark:bg-slate-800 border border-[#93C5FD] dark:border-slate-600 text-[11px] font-bold text-[#0E2954] dark:text-sky-200 disabled:opacity-50 cursor-pointer"
                    >
                      {bgBusy ? 'Отправка...' : 'Тест фона'}
                    </button>
                  </div>
                </div>
                {bgFeedback && (
                  <p
                    className={`text-[10.5px] font-semibold leading-snug ${
                      bgFeedback.ok
                        ? 'text-[#166534] dark:text-emerald-300'
                        : 'text-[#B91C1C] dark:text-rose-300'
                    }`}
                  >
                    {bgFeedback.text}
                  </p>
                )}
              </div>

              {/* Category toggles */}
              {prefs.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {PREF_TOGGLES.map((item) => {
                    const active = Boolean(prefs[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          updatePref({ [item.key]: !active } as Partial<NotificationPrefs>)
                        }
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900/80 border border-[#DCE8F5] dark:border-slate-700 text-left cursor-pointer hover:border-[#1D4ED8]/50"
                      >
                        <span className="min-w-0">
                          <span className="block text-[11.5px] font-bold text-[#0E2954] dark:text-white leading-tight">
                            {item.label}
                          </span>
                          <span className="block text-[10px] text-[#64748B] dark:text-slate-400 leading-tight mt-0.5">
                            {item.hint}
                          </span>
                        </span>
                        <span
                          className={`w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 ${
                            active ? 'bg-[#16A34A]' : 'bg-[#CBD5E1] dark:bg-slate-600'
                          }`}
                        >
                          <span
                            className={`block w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
                              active ? 'translate-x-3.5' : 'translate-x-0'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CompactNotificationButton: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPrefs>(() =>
    loadNotificationPrefs()
  );
  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());

  useEffect(() => {
    return subscribeNotificationPrefs((next) => {
      setPrefs(next);
      setPermission(getBrowserNotificationPermission());
    });
  }, []);

  const isActive =
    prefs.enabled && (permission === 'granted' || permission === 'unsupported');

  const handleClick = async () => {
    if (permission === 'default') {
      const res = await requestAppNotificationPermission();
      setPermission(res);
      if (res === 'granted') {
        setPrefs(saveNotificationPrefs({ enabled: true }));
        sendAppNotification({
          category: 'lessonStart',
          title: 'Уведомления включены!',
          body: 'Будем напоминать о начале уроков и новых сообщениях из чата.',
          targetTab: 'schedule',
          forceShow: true,
        });
      }
      return;
    }

    if (permission === 'denied') {
      sendAppNotification({
        category: 'lessonStart',
        title: 'Уведомления заблокированы браузером',
        body: 'Разреши их в настройках сайта (значок замка в адресной строке).',
        targetTab: 'settings',
        forceShow: true,
      });
      return;
    }

    const nextEnabled = !prefs.enabled;
    setPrefs(saveNotificationPrefs({ enabled: nextEnabled }));
    if (nextEnabled) {
      sendAppNotification({
        category: 'lessonStart',
        title: 'Уведомления включены',
        body: 'Сигналы о начале уроков и чате снова активны.',
        targetTab: 'schedule',
        forceShow: true,
      });
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      title={
        isActive
          ? 'Уведомления включены (нажми, чтобы выключить)'
          : 'Включить уведомления о начале уроков и чате'
      }
      aria-label={isActive ? 'Уведомления включены' : 'Включить уведомления'}
      className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold border-2 rounded-2xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        isActive
          ? 'bg-[#DCFCE7] dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-200 border-[#2BB656]/70 hover:brightness-95'
          : 'bg-white dark:bg-slate-900 text-[#0E2954] dark:text-slate-100 border-[#1D4ED8]/40 dark:border-slate-700 hover:bg-[#FFE135]/40'
      }`}
    >
      {isActive ? (
        <BellRing className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Bell className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-sky-300" />
      )}
      <span className="hidden sm:inline">{isActive ? 'Увед. вкл' : 'Уведомления'}</span>
      <span className="sm:hidden">{isActive ? 'Вкл' : 'Увед.'}</span>
    </button>
  );
};

const STARTUP_PROMPT_DISMISS_KEY = 'atfal_5m_notif_prompt_dismissed_v1';

export const StartupNotificationPrompt: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const perm = getBrowserNotificationPermission();
    if (perm !== 'default') return;
    try {
      if (sessionStorage.getItem(STARTUP_PROMPT_DISMISS_KEY) === '1') return;
    } catch {
      // Ignore storage errors
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(STARTUP_PROMPT_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleEnable = async () => {
    const res = await requestAppNotificationPermission();
    setVisible(false);
    try {
      sessionStorage.setItem(STARTUP_PROMPT_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    if (res === 'granted') {
      saveNotificationPrefs({ enabled: true });
      sendAppNotification({
        category: 'lessonStart',
        title: 'Уведомления включены!',
        body: 'Теперь ты не пропустишь уроки и новые сообщения из чата класса 5М.',
        targetTab: 'schedule',
        forceShow: true,
      });
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#0E2954]/50 backdrop-blur-xs no-print"
          onClick={handleDismiss}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="startup-notif-title"
            className="w-full max-w-sm rounded-[1.5rem] p-1 bg-[#FFE135] border-[2.5px] border-[#0E2954] shadow-2xl"
          >
            <div className="rounded-[1.25rem] bg-white dark:bg-slate-900 border-2 border-[#0E2954] dark:border-slate-700 p-5 text-center space-y-3.5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center">
                <BellRing className="w-6 h-6 text-[#0E2954]" />
              </div>
              <div className="space-y-1">
                <h3
                  id="startup-notif-title"
                  className="font-display font-black text-lg text-[#0E2954] dark:text-white leading-tight"
                >
                  Включить уведомления?
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  Чтобы сразу узнавать о начале уроков, новых сообщениях из чата и объявлениях класса 5М.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleEnable()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-sm font-black text-[#0E2954] hover:brightness-95 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  Включить уведомления
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="w-full py-2 px-4 rounded-xl text-xs font-bold text-[#64748B] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Не сейчас
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

