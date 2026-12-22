import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import {
  getBrowserNotificationPermission,
  InAppNotificationToast,
  loadNotificationPrefs,
  NotificationCategory,
  NotificationPrefs,
  NotificationTargetTab,
  requestAppNotificationPermission,
  saveNotificationPrefs,
  sendAppNotification,
  subscribeNotificationPrefs,
  subscribeNotificationToasts,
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

  useEffect(() => {
    return subscribeNotificationPrefs(setPrefs);
  }, []);

  const updatePref = (patch: Partial<NotificationPrefs>) => {
    setPrefs(saveNotificationPrefs(patch));
  };

  const handleRequestPermission = async () => {
    const res = await requestAppNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      updatePref({ enabled: true });
      sendAppNotification({
        category: 'lessonStart',
        title: 'Уведомления включены',
        body: 'Теперь ты не пропустишь уроки, объявления и сообщения класса 5М.',
        targetTab: 'schedule',
        forceShow: true,
      });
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

  return (
    <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#CBD8E6] dark:border-slate-700 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center shrink-0">
            {prefs.enabled ? (
              <BellRing className="w-4 h-4 text-[#0E2954]" />
            ) : (
              <BellOff className="w-4 h-4 text-[#0E2954]" />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="font-display font-extrabold text-sm text-[#0E2954] dark:text-white leading-tight">
              Push-уведомления и сигналы
            </h4>
            <p className="text-[11px] text-[#475569] dark:text-slate-300 mt-0.5 leading-snug">
              {permission === 'granted'
                ? 'Браузерные уведомления разрешены (Webpushr + сигналы приложения).'
                : permission === 'denied'
                  ? 'В браузере уведомления заблокированы — разрешите их в настройках сайта, пока работают сигналы внутри приложения.'
                  : permission === 'unsupported'
                    ? 'Этот браузер не поддерживает push-окна — работают сигналы внутри приложения.'
                    : 'Нажми «Включить», чтобы получать уведомления о начале уроков и чате даже в фоне.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestPermission()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-[11px] font-black text-[#0E2954] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              Включить
            </button>
          )}
          <button
            type="button"
            onClick={handleTest}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-[11px] font-bold text-[#0E2954] dark:text-slate-100 hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {justTested ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                Отправлено
              </>
            ) : (
              'Проверить'
            )}
          </button>
        </div>
      </div>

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
  );
};
