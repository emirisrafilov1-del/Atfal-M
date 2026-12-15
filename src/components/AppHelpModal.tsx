import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  HelpCircle,
  NotebookPen,
  Smartphone,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

export type HelpSectionId =
  | 'schedule'
  | 'homework'
  | 'gradebook'
  | 'leaderboard'
  | 'install';

interface AppHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: HelpSectionId;
  onNavigateTab?: (
    tab: 'schedule' | 'homework' | 'gradebook' | 'leaderboard'
  ) => void;
  onOpenInstallGuide?: () => void;
}

const HELP_SECTIONS: Array<{
  id: HelpSectionId;
  label: string;
  title: string;
  intro: string;
  Icon: typeof CalendarDays;
  steps: Array<{ title: string; text: string }>;
  tip: string;
  targetTab?: 'schedule' | 'homework' | 'gradebook' | 'leaderboard';
  actionLabel?: string;
}> = [
  {
    id: 'schedule',
    label: 'Уроки',
    title: 'Расписание и вход на онлайн-урок',
    intro:
      'Здесь показано точное расписание класса 5М с воскресенья по четверг и подсказка, какой урок идёт прямо сейчас.',
    Icon: CalendarDays,
    steps: [
      {
        title: 'Нажми на любой предмет в таблице',
        text: 'Откроется удобное окошко: там можно сразу перейти на видеоурок (Zoom / Meet), быстро записать домашку или открыть оценки по этому предмету.',
      },
      {
        title: 'Смотри на зелёный блок сверху',
        text: 'Во время занятий он показывает таймер до конца урока и зелёную кнопку «Войти на урок».',
      },
      {
        title: 'Выбери своё имя 1 раз',
        text: 'В блоке «Внимание на предметы» выбери своё имя из списка 5М — оно автоматически запомнится для Журнала и Топа класса.',
      },
      {
        title: 'Чек-лист готовности внизу',
        text: 'Перед началом уроков ставь галочки: тетрадь, ручка, вода, тишина. Утром можно сбросить их кнопкой «Новый день».',
      },
    ],
    tip: 'На телефоне можно выбрать один конкретный день кнопками «Вс, Пн, Вт, Ср, Чт» над таблицей, чтобы не листать вбок.',
    targetTab: 'schedule',
    actionLabel: 'Перейти к расписанию',
  },
  {
    id: 'homework',
    label: 'ДЗ',
    title: 'Дневник домашних заданий и таймер',
    intro:
      'Удобный личный список домашек: всё сохраняется прямо на твоём телефоне, планшете или компьютере.',
    Icon: NotebookPen,
    steps: [
      {
        title: 'Быстрая запись за 5 секунд',
        text: 'Выбери предмет, нажми готовую кнопку вроде «+ Стр.» или «+ Упр.» и допиши номер задания.',
      },
      {
        title: 'Срок и важность',
        text: 'Если задание срочное или на конкретный день — нажми кнопку «Срок и важность», чтобы выделить его.',
      },
      {
        title: 'Отмечай выполненное',
        text: 'Нажми на пустой квадратик слева от задания, когда закончишь — оно перенесётся в раздел «Готово».',
      },
      {
        title: 'Таймер учёбы (25 + 10)',
        text: 'Справа включай таймер: 25 минут спокойно делай уроки, затем переключайся на «Перемену» и отдыхай 10 минут.',
      },
    ],
    tip: 'Домашку можно записать даже прямо из Расписания: просто нажми на нужный урок в таблице и введи задание в поле «Быстро записать ДЗ».',
    targetTab: 'homework',
    actionLabel: 'Открыть Дневник ДЗ',
  },
  {
    id: 'gradebook',
    label: 'Журнал',
    title: 'Оценки, «Мой дневник» и табель',
    intro:
      'Оценки загружаются напрямую из школьной Google Таблицы класса 5М — пароль или регистрация ученикам не нужны.',
    Icon: BookOpen,
    steps: [
      {
        title: 'Три удобных режима сверху',
        text: '«По предметам» — подробная таблица по одному уроку. «Мой дневник» — все 7 предметов сразу на одном экране. «Итоговые» — оценки за четверти.',
      },
      {
        title: 'Что значат значки в таблице',
        text: '✅ — ДЗ сделано, ❌ или Х — ДЗ не сделано, Н — не был на уроке, Ч — четвертная оценка, 🔒 — четверть ещё не началась.',
      },
      {
        title: 'Калькулятор «Что если получу...»',
        text: 'Нажми +5 или +4 и сразу посмотри, как изменится твой средний балл и хватит ли до оценки «5» в четверти.',
      },
      {
        title: 'Карточка-отчёт для iPad и фото',
        text: 'Кнопка «Карточка-отчёт (iPad)» делает красивую картинку со всеми твоими оценками, которую легко сохранить в Фото или отправить родителям.',
      },
    ],
    tip: 'На мобильном телефоне в журнале удобно переключиться с «Таблицы» на режим «Карточки» — тогда оценки читаются крупно и без горизонтальной прокрутки.',
    targetTab: 'gradebook',
    actionLabel: 'Открыть Журнал',
  },
  {
    id: 'leaderboard',
    label: 'Топ',
    title: 'Таблица лидеров — Топ класса 5М',
    intro:
      'Честный рейтинг класса по 7 основным предметам: учитываются оценки и то, насколько регулярно ученик сдаёт ДЗ.',
    Icon: Trophy,
    steps: [
      {
        title: 'Как считается «Балл топа»',
        text: 'Формула объединяет твой средний балл по оценкам и процент выполненных домашних заданий (✅ против ❌/Х).',
      },
      {
        title: 'Топ по определённым урокам',
        text: 'Нажми на любой предмет (например, «Математика») или включи «Выбрать несколько уроков», чтобы увидеть рейтинг именно по нужным предметам.',
      },
      {
        title: 'Сортировка и поиск',
        text: 'Можно переключать рейтинг: «Общий топ», «По среднему баллу», «По пятёркам» или «По дисциплине ДЗ».',
      },
      {
        title: 'Режим «Скрыть фамилии»',
        text: 'Если хочешь показать свой результат друзьям или родителям, включи переключатель — чужие фамилии скроются до одной буквы.',
      },
    ],
    tip: 'Нажми на любую строчку в таблице лидеров — это сразу отметит ученика как «Вы», покажет место и сколько позиций осталось до Топ-3.',
    targetTab: 'leaderboard',
    actionLabel: 'Открыть Топ класса',
  },
  {
    id: 'install',
    label: 'На экран',
    title: 'Как добавить приложение на телефон и ПК',
    intro:
      'Сайт atfal-m.pages.dev можно установить на экран за 10 секунд — он будет открываться как обычное приложение без лишних кнопок браузера.',
    Icon: Smartphone,
    steps: [
      {
        title: 'iPhone и iPad (через Safari)',
        text: 'Открой сайт в синем браузере Safari → нажми «Поделиться» (квадрат со стрелкой вверх) → «На экран “Домой”» → «Добавить».',
      },
      {
        title: 'Android (через Google Chrome)',
        text: 'Нажми на три точки справа сверху → «Установить приложение» (или «Добавить на гл. экран» → «Установить»).',
      },
      {
        title: 'Компьютер или ноутбук',
        text: 'В строке адреса Chrome / Edge справа нажми на значок установки или через меню браузера выбери «Установить страницу как приложение».',
      },
    ],
    tip: 'Не нужно ничего искать в App Store или Google Play. А если ссылка открылась внутри Telegram или WhatsApp — сначала нажми «Открыть в браузере».',
  },
];

export const AppHelpModal: React.FC<AppHelpModalProps> = ({
  isOpen,
  onClose,
  initialSection = 'schedule',
  onNavigateTab,
  onOpenInstallGuide,
}) => {
  const [activeSection, setActiveSection] =
    useState<HelpSectionId>(initialSection);

  useEffect(() => {
    if (isOpen) {
      setActiveSection(initialSection);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const current =
    HELP_SECTIONS.find((s) => s.id === activeSection) || HELP_SECTIONS[0];
  const SectionIcon = current.Icon;

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#0E2954]/55 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col p-1 sm:p-1.5 rounded-[1.6rem] sm:rounded-[2rem] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 bg-[#FFE135] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-help-modal-title"
      >
        <div className="flex-1 min-h-0 flex flex-col rounded-[1.3rem] sm:rounded-[1.65rem] bg-white dark:bg-slate-900 border-[2.5px] sm:border-[3px] border-[#0E2954] dark:border-slate-700 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-start justify-between gap-2.5 bg-[#FFFDF5] dark:bg-slate-900 shrink-0">
            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#E5F6FE] dark:bg-sky-950/70 border-2 border-[#0E2954] flex items-center justify-center shrink-0">
                <HelpCircle className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300" />
              </div>
              <div className="min-w-0">
                <h3
                  id="app-help-modal-title"
                  className="font-display font-black text-base sm:text-xl text-[#0E2954] dark:text-white leading-tight break-words"
                >
                  Понятный гид по «5М Школе»
                </h3>
                <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 mt-0.5 leading-snug">
                  Выбери нужный раздел — здесь коротко и просто объяснено, как всё работает.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#0E2954] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Закрыть подсказки"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 5 Section Tabs */}
          <div className="px-3 pt-3 sm:px-6 shrink-0">
            <div
              role="tablist"
              aria-label="Разделы подсказок"
              className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700"
            >
              {HELP_SECTIONS.map(({ id, label, Icon }) => {
                const isActive = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveSection(id)}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-xl transition-all cursor-pointer min-w-0 ${
                      isActive
                        ? 'bg-[#FFE135] text-[#0E2954] border-2 border-[#0E2954] shadow-2xs'
                        : 'text-[#475569] dark:text-slate-300 border-2 border-transparent hover:bg-white/80 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-[9.5px] min-[380px]:text-[10.5px] sm:text-xs font-black whitespace-nowrap leading-tight">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 sm:px-6 space-y-3.5">
            <div className="p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center shrink-0">
                <SectionIcon className="w-4 h-4 text-[#0E2954]" />
              </div>
              <div className="min-w-0">
                <h4 className="font-display font-black text-sm sm:text-base text-[#0E2954] dark:text-white leading-snug">
                  {current.title}
                </h4>
                <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5 leading-relaxed">
                  {current.intro}
                </p>
              </div>
            </div>

            <ol className="space-y-2.5">
              {current.steps.map((step, idx) => (
                <li
                  key={step.title}
                  className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-800/50 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded-full bg-[#FFE135] border-2 border-[#0E2954] font-mono-tabular font-black text-xs text-[#0E2954] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-white">
                      {step.title}
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="p-3.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-[#6EE7B7] dark:border-emerald-700/60 flex items-start gap-2.5 text-xs text-[#065F46] dark:text-emerald-200 leading-relaxed">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Полезный совет:</strong> {current.tip}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="px-4 py-3 sm:px-6 border-t border-[#E2E8F0] dark:border-slate-800 bg-[#FFFDF5] dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            {current.id === 'install' && onOpenInstallGuide ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInstallGuide();
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E5F6FE] dark:bg-sky-950 border-2 border-[#1D4ED8] text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-sky-200 hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Подробная инструкция
              </button>
            ) : current.targetTab && onNavigateTab ? (
              <button
                type="button"
                onClick={() => {
                  const target = current.targetTab!;
                  onClose();
                  onNavigateTab(target);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E5F6FE] dark:bg-sky-950 border-2 border-[#1D4ED8] text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-sky-200 hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                {current.actionLabel}
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-xs sm:text-sm font-black text-[#0E2954] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              Всё понятно!
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
