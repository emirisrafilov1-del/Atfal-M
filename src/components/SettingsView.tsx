import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Lock,
  NotebookPen,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import {
  AnimationIntensity,
  APP_THEMES,
  AppSettings,
  BorderStyle,
  CardShape,
  FontScale,
  getSubjectStyle,
  KNOWN_SUBJECTS,
  STUDENT_QUOTES_PRESETS,
  SUBJECT_COLOR_PRESETS,
  SubjectColorKey,
  TableDensity,
  ThemeId,
} from '../data/schoolData';
import { sanitizeHttpUrl, StudentAccount } from '../services/studentAccounts';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import { PWAInstallSettingsCard } from './PWAInstallBanner';
import { StudentAccountShelf } from './StudentAccountShelf';

export type SettingsShelf =
  | 'appearance'
  | 'school'
  | 'links'
  | 'account'
  | 'backup';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAll: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onSaveLinksAsDefault?: () => void;
  onNavigateTab?: (
    tab: 'schedule' | 'homework' | 'gradebook' | 'leaderboard'
  ) => void;
  activeAccount?: StudentAccount | null;
  onAccountUnlocked?: (account: StudentAccount) => void;
  onAccountUpdated?: (updated: StudentAccount) => void;
  onLockAccount?: () => void;
  onAccountDeleted?: () => void;
  requestedShelf?: SettingsShelf | null;
  onClearRequestedShelf?: () => void;
}

type HelpAudience = 'student' | 'parent';

const SETTINGS_SHELVES: Array<{
  id: SettingsShelf;
  label: string;
  Icon: typeof Palette;
}> = [
  { id: 'appearance', label: 'Цвета и вид', Icon: Palette },
  { id: 'school', label: 'Учёба и анимации', Icon: Sparkles },
  { id: 'links', label: 'Ссылки на уроки', Icon: Video },
  { id: 'account', label: 'Мой аккаунт', Icon: UserCheck },
  { id: 'backup', label: 'Помощь и копия', Icon: HelpCircle },
];

const HELP_STEPS: Record<
  HelpAudience,
  Array<{
    id: string;
    shortTitle: string;
    title: string;
    description: string;
    tips: string[];
    actionLabel: string;
    targetTab?: 'schedule' | 'homework' | 'gradebook' | 'leaderboard';
    targetShelf?: SettingsShelf;
  }>
> = {
  student: [
    {
      id: 'step-schedule',
      shortTitle: '1. Уроки и вход',
      title: 'Расписание класса 5М и вход на онлайн-урок',
      description:
        'На главной странице всегда видно расписание с воскресенья по четверг и текущее время. Нажмите на любой предмет в таблице — откроется окно с кнопкой видеоурока.',
      tips: [
        'Зелёная надпись «Идёт сейчас» подсказывает, какой урок проходит прямо сейчас.',
        'Внизу под расписанием можно отмечать готовность перед началом занятий.',
        'Нажав на предмет, можно сразу посмотреть свои оценки или записать ДЗ.',
      ],
      actionLabel: 'Перейти в Расписание',
      targetTab: 'schedule',
    },
    {
      id: 'step-hw',
      shortTitle: '2. Задания и таймер',
      title: 'Дневник домашних заданий и таймер учёбы',
      description:
        'Записывайте домашние задания, чтобы ничего не забыть. Выберите предмет, напишите задание (или нажмите готовую фразу в «Быстрой вставке») и нажмите «Добавить».',
      tips: [
        'Кнопка «Срок и важность» позволяет указать дату сдачи и пометить важное задание.',
        'Ставьте галочку слева от задания, когда выполните его.',
        'Справа работает таймер учёбы (по умолчанию 25 минут) и перерыва.',
      ],
      actionLabel: 'Открыть Дневник ДЗ',
      targetTab: 'homework',
    },
    {
      id: 'step-grades',
      shortTitle: '3. Мои оценки',
      title: 'Электронный журнал, «Мой дневник» и расчёт балла',
      description:
        'Журнал автоматически загружает оценки класса 5М из Google Таблицы без паролей. Выберите своё имя в выпадающем списке один раз — приложение запомнит вас.',
      tips: [
        'Вкладка «Мой дневник» собирает все ваши предметы и оценки на одном экране.',
        'Кнопка «Что если получу...» помогает посчитать, как изменится средний балл после новой оценки.',
        'Четверти с замочком 🔒 откроются автоматически, когда появятся оценки.',
      ],
      actionLabel: 'Открыть Журнал',
      targetTab: 'gradebook',
    },
    {
      id: 'step-leaderboard',
      shortTitle: '4. Топ класса 5М',
      title: 'Таблица лидеров и топ по определённым урокам',
      description:
        'Во вкладке «Топ класса» виден рейтинг учеников 5М по оценкам и выполнению домашних заданий — как по всем предметам сразу, так и по одному выбранному уроку.',
      tips: [
        'Нажмите на предмет (например, «Математика») или включите выбор нескольких уроков для отдельного топа.',
        'Переключатель «Скрыть фамилии» прячет чужие фамилии до одной буквы.',
        'Нажав на любую строку, можно выбрать себя и увидеть сколько позиций осталось до Топ-3.',
      ],
      actionLabel: 'Открыть Топ класса',
      targetTab: 'leaderboard',
    },
    {
      id: 'step-links',
      shortTitle: '5. Мой аккаунт',
      title: 'Личный локальный аккаунт, ссылки и оформление',
      description:
        'Во вкладке «Мой аккаунт» вы можете выбрать себя из класса 5М и защитить личные ДЗ, ссылки и цвета секретным кодом, чтобы другие ученики не зашли.',
      tips: [
        'Нажмите «Выйти / Сменить ученика» во вкладке «Мой аккаунт», когда заканчиваете работу на общем устройстве.',
        'Во вкладке «Ссылки на уроки» закрепите общую или предметные ссылки Zoom/Meet.',
        'Во вкладке «Цвета и вид» можно выбрать светлую или тёмную тему.',
      ],
      actionLabel: 'Открыть Мой аккаунт',
      targetShelf: 'account',
    },
  ],
  parent: [
    {
      id: 'parent-grades',
      shortTitle: '1. Оценки ребёнка',
      title: 'Как быстро посмотреть успеваемость по всем предметам',
      description:
        'Откройте раздел «Журнал» и выберите вкладку «Мой дневник». Затем нажмите на имя вашего ребёнка в списке класса 5М — оно сохранится для следующих визитов.',
      tips: [
        'Сверху сразу виден общий средний балл и количество пятёрок, четвёрок, троек.',
        'На карточке каждого предмета указана подсказка: например, сколько пятёрок нужно до «5».',
        'Нажмите «Показывать даты», чтобы видеть, за какой именно день выставлена оценка.',
      ],
      actionLabel: 'Открыть Журнал',
      targetTab: 'gradebook',
    },
    {
      id: 'parent-schedule',
      shortTitle: '2. Время уроков',
      title: 'Контроль расписания и подключение к видеоурокам',
      description:
        'Во вкладке «Расписание» показано точное время каждого урока (с 8:00 до 12:00, с воскресенья по четверг) и кнопка быстрого входа в видеоконференцию.',
      tips: [
        'Расписание класса 5М зафиксировано — ребёнок не сможет случайно его удалить.',
        'При нажатии на любой предмет откроется ссылка на урок и последние оценки по нему.',
        'Чек-лист внизу помогает ребёнку проверить готовность: вода, тетрадь, тишина.',
      ],
      actionLabel: 'Открыть Расписание',
      targetTab: 'schedule',
    },
    {
      id: 'parent-hw',
      shortTitle: '3. Проверка ДЗ',
      title: 'Проверка домашних заданий и самостоятельная работа',
      description:
        'Во вкладке «Дневник ДЗ» ребёнок отмечает выполненные задания. Вы сразу видите вкладки «Сделать» и «Готово», чтобы проверить, что ещё осталось.',
      tips: [
        'Важные задания выделены заметным значком и всегда видны в списке.',
        'Справа встроен спокойный таймер: ребёнок учится работать по 20–25 минут без отвлечений.',
      ],
      actionLabel: 'Открыть Дневник ДЗ',
      targetTab: 'homework',
    },
    {
      id: 'parent-transfer',
      shortTitle: '4. Перенос и сброс',
      title: 'Перенос настроек на другое устройство',
      description:
        'Оценки хранятся в облачной Google Таблице и видны с любого телефона. А личные ссылки на уроки и список ДЗ сохраняются на текущем устройстве.',
      tips: [
        'Чтобы перенести ссылки и ДЗ на другой телефон или планшет, нажмите «Скачать копию в файл» ниже.',
        'На новом устройстве нажмите «Загрузить из файла» и выберите скачанный файл.',
        'Если ребёнок сбил цвета, кнопка «Сбросить оформление и ДЗ» вернёт стандартный вид 5М (ссылки останутся).',
      ],
      actionLabel: 'Настроить ссылки',
      targetShelf: 'links',
    },
  ],
};

const HELP_FAQ: Array<{ id: string; q: string; a: string }> = [
  {
    id: 'faq-login',
    q: 'Нужно ли вводить пароль для Журнала и зачем вкладка «Мой аккаунт»?',
    a: 'Расписание, Журнал и Топ класса всегда открываются сразу и без паролей. Вкладка «Мой аккаунт» в Настройках нужна по желанию: вы выбираете себя из списка 5М и ставите свой личный секретный код, чтобы другие ученики на этом же телефоне или компьютере не могли зайти в ваши ДЗ и личные настройки.',
  },
  {
    id: 'faq-lock',
    q: 'Почему на 2, 3 или 4 четверти нарисован замочек 🔒?',
    a: 'Замочек показывает, что эта четверть ещё не началась или оценки за неё пока не выставлены в таблице. Как только появятся первые оценки, четверть откроется автоматически.',
  },
  {
    id: 'faq-marks',
    q: 'Что означают значки ✅, ❌ и Н в журнале?',
    a: '✅ — домашнее задание выполнено; ❌ — домашнее задание не выполнено; Н — ученик отсутствовал на уроке; Ч — итоговая оценка за четверть.',
  },
  {
    id: 'faq-links',
    q: 'Почему ссылки или настройки иногда нужно было обновлять?',
    a: 'Мы исправили это: теперь любое переключение темы, анимаций, таймера и ссылок сохраняется и применяется мгновенно, без перезагрузки. А кнопка «Сделать мои ссылки по умолчанию» закрепляет ваши адреса уроков даже после сброса.',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetAll,
  onExportBackup,
  onImportBackup,
  onSaveLinksAsDefault,
  onNavigateTab,
  activeAccount,
  onAccountUnlocked,
  onAccountUpdated,
  onLockAccount,
  onAccountDeleted,
  requestedShelf,
  onClearRequestedShelf,
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !settings.enableAnimations || prefersReduced
      ? 'off'
      : settings.animationIntensity || 'playful';
  const shouldAnimate = effectiveIntensity !== 'off';
  const activeTheme = APP_THEMES[settings.theme] || APP_THEMES.sunny;

  const [activeShelf, setActiveShelf] = useState<SettingsShelf>(
    requestedShelf || 'appearance'
  );

  React.useEffect(() => {
    if (requestedShelf) {
      setActiveShelf(requestedShelf);
      onClearRequestedShelf?.();
    }
  }, [requestedShelf, onClearRequestedShelf]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [linksSavedNotice, setLinksSavedNotice] = useState(false);
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [newCustomUrl, setNewCustomUrl] = useState('');
  const [editingColorSubject, setEditingColorSubject] = useState<string>(
    KNOWN_SUBJECTS[0]
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [newChecklistLabel, setNewChecklistLabel] = useState('');

  // Interactive Help & Hints state
  const [helpAudience, setHelpAudience] = useState<HelpAudience>('student');
  const [activeHelpStepIdx, setActiveHelpStepIdx] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-login');
  const [openShelfHint, setOpenShelfHint] = useState<SettingsShelf | null>(null);

  const applySetting = (patch: Partial<AppSettings>) => {
    onUpdateSettings(patch);
    setSavedToast(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result || ''));
      setImportNotice(
        ok
          ? 'Резервная копия успешно восстановлена.'
          : 'Не удалось прочитать файл резервной копии.'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const previewShapeClass =
    settings.cardShape === 'pill'
      ? 'rounded-full'
      : settings.cardShape === 'rounded'
      ? 'rounded-2xl'
      : 'rounded-lg';

  const currentHelpSteps = HELP_STEPS[helpAudience];
  const currentHelpStep =
    currentHelpSteps[activeHelpStepIdx] || currentHelpSteps[0];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PosterHeroHeader
        title="Настройки и помощь"
        badgeText={`${settings.className} · Подсказки и оформление`}
        frameColorHex={activeTheme.frameOuterHex}
        animationIntensity={effectiveIntensity}
        compact
      />

      <PosterFrame
        frameColorHex={activeTheme.frameOuterHex}
        borderStyle={settings.borderStyle}
        innerClassName="p-4 sm:p-8"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div>
            <h2 className="font-display font-black text-xl sm:text-2xl text-[#0E2954] dark:text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300" />
              Параметры и подсказки
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475569] dark:text-slate-400">
              Всё сохраняется сразу после нажатия — перезагружать страницу не нужно.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AnimatePresence>
              {savedToast && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#2BB656] text-xs font-extrabold whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  Сохранено
                </motion.span>
              )}
            </AnimatePresence>
            {activeAccount && (
              <button
                type="button"
                onClick={() => setActiveShelf('account')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl bg-[#DCFCE7] dark:bg-emerald-950/60 border border-[#2BB656]/50 text-[#166534] dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {activeAccount.displayName}
              </button>
            )}
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={() => setActiveShelf('backup')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeShelf === 'backup'
                  ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                  : 'bg-[#E5F6FE] dark:bg-sky-950/60 border-[#1D4ED8]/40 dark:border-sky-700 text-[#0E2954] dark:text-sky-200 hover:bg-[#D5EFFC]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Как пользоваться?
            </motion.button>
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#F8FBFE] dark:bg-slate-800 border-2 border-[#1D4ED8]/35 dark:border-slate-700 text-[#0E2954] dark:text-white rounded-xl hover:bg-[#E5F6FE] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Печать
            </motion.button>
          </div>
        </div>

        {/* Organized Shelf Switcher Tabs (balanced rows on mobile, tablet, desktop) */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-2 p-1.5 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-2xl">
          {SETTINGS_SHELVES.map(({ id, label, Icon }, idx) => {
            const isActive = activeShelf === id;
            const spanClass =
              idx < 3
                ? 'col-span-1 sm:col-span-2 lg:col-span-1'
                : idx === 3
                ? 'col-span-1 sm:col-span-3 lg:col-span-1'
                : 'col-span-2 sm:col-span-3 lg:col-span-1';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveShelf(id)}
                className={`${spanClass} relative flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/25 shadow-xs'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Shelf Content (instant switch without blocking exit wait) */}
        {activeShelf === 'appearance' && (
          <motion.div
            key="shelf-appearance"
            initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="pt-6 space-y-6"
          >
              {/* Contextual Interactive Hint for Appearance Shelf */}
              <div className="rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenShelfHint((prev) =>
                      prev === 'appearance' ? null : 'appearance'
                    )
                  }
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1D4ED8] dark:text-sky-300 cursor-pointer hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    Подсказка: как изменить цвета, форму карточек и размер текста
                  </span>
                  {openShelfHint === 'appearance' ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {openShelfHint === 'appearance' && (
                    <motion.div
                      initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-3.5 pt-1 text-xs text-[#334E7B] dark:text-slate-300 space-y-1.5 border-t border-[#DCE8F5] dark:border-slate-700">
                        <p>
                          1. Нажмите на любую из 8 карточек ниже, чтобы поменять фон и цвета всего сайта (есть светлые и тёмные темы для вечера).
                        </p>
                        <p>
                          2. В блоке «Живой предпросмотр» сразу видно, как выглядят уроки и рамки в выбранном стиле.
                        </p>
                        <p>
                          3. Если текст кажется мелким — выберите «Крупный» в пункте «Размер шрифта уроков».
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Live Mini Poster Preview */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#E5F6FE] via-[#FFFDF5] to-[#FEF3C7] dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-[#1D4ED8]/40 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#1D4ED8] dark:text-sky-300">
                    Живой предпросмотр стиля 5М
                  </span>
                  <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5">
                    Так выглядят таблица, рамки и капсулы уроков с выбранными настройками.
                  </p>
                </div>

                <div
                  className="p-1.5 rounded-2xl border-2 border-[#1D4ED8] shrink-0"
                  style={{ backgroundColor: activeTheme.frameOuterHex }}
                >
                  <div className="bg-white dark:bg-slate-900 border-2 border-[#1D4ED8] rounded-xl px-3 py-2 flex items-center gap-2">
                    {['Русский', 'Математика', 'История'].map((subj) => {
                      const st = getSubjectStyle(subj, settings.subjectColors);
                      return (
                        <span
                          key={subj}
                          className={`px-2.5 py-1 ${previewShapeClass} border-b-2 font-display font-extrabold ${
                            settings.fontScale === 'large' ? 'text-sm' : 'text-xs'
                          } ${st.bg} ${st.text} ${st.border}`}
                        >
                          {subj}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 8 Curated Themes */}
              <div>
                <h3 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white mb-3">
                  Цветовая тема оформления ({Object.keys(APP_THEMES).length} тем)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(Object.keys(APP_THEMES) as ThemeId[]).map((themeKey, idx) => {
                    const t = APP_THEMES[themeKey];
                    const isSelected = settings.theme === themeKey;
                    return (
                      <motion.button
                        key={themeKey}
                        type="button"
                        initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: shouldAnimate ? idx * 0.025 : 0 }}
                        whileHover={shouldAnimate ? { y: -2, scale: 1.02 } : undefined}
                        whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
                        onClick={() => applySetting({ theme: themeKey })}
                        className={`text-left p-3.5 rounded-2xl border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#1D4ED8] dark:border-[#FFD43B] bg-[#FFFDF8] dark:bg-slate-800 shadow-sm'
                            : 'border-[#DCE8F5] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="flex items-center gap-1.5">
                            {t.previewSwatches.map((hex, i) => (
                              <span
                                key={i}
                                className="w-4 h-4 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          {isSelected && (
                            <motion.span
                              initial={shouldAnimate ? { scale: 0 } : false}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                              className="w-5 h-5 rounded-full bg-[#2BB656] text-white flex items-center justify-center"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </motion.span>
                          )}
                        </div>
                        <div className="font-display font-bold text-sm text-[#0E2954] dark:text-white">
                          {t.name}
                        </div>
                        <p className="mt-1 text-[11px] text-[#475569] dark:text-slate-400 leading-snug">
                          {t.description}
                        </p>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Border Style / Card Shape / Density / Font Scale */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Стиль рамок блоков
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'poster', label: 'Постер 5М' },
                        { id: 'classic', label: 'Классика' },
                      ] as { id: BorderStyle; label: string }[]
                    ).map((item) => (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                        onClick={() => applySetting({ borderStyle: item.id })}
                        className={`py-2 px-2 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                          settings.borderStyle === item.id
                            ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]/30'
                            : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Форма карточек уроков
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'pill', label: 'Капсулы' },
                        { id: 'rounded', label: 'Плитки' },
                        { id: 'square', label: 'Строгие' },
                      ] as { id: CardShape; label: string }[]
                    ).map((item) => (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                        onClick={() => applySetting({ cardShape: item.id })}
                        className={`py-2 px-1.5 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                          settings.cardShape === item.id
                            ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                            : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Плотность таблицы
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'compact', label: 'Компакт' },
                        { id: 'normal', label: 'Обычно' },
                        { id: 'spacious', label: 'Широко' },
                      ] as { id: TableDensity; label: string }[]
                    ).map((item) => (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                        onClick={() => applySetting({ tableDensity: item.id })}
                        className={`py-2 px-1.5 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                          settings.tableDensity === item.id
                            ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                            : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Размер шрифта уроков
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'normal', label: 'Обычный' },
                        { id: 'large', label: 'Крупный' },
                      ] as { id: FontScale; label: string }[]
                    ).map((item) => (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                        onClick={() => applySetting({ fontScale: item.id })}
                        className={`py-2 px-2 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                          settings.fontScale === item.id
                            ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                            : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Custom Subject Colors */}
              <div className="pt-5 border-t border-[#E2E8F0] dark:border-slate-800">
                <h3 className="text-sm font-bold text-[#0E2954] dark:text-white mb-2.5">
                  Цвета предметов в расписании и заданиях
                </h3>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <select
                    value={editingColorSubject}
                    onChange={(e) => setEditingColorSubject(e.target.value)}
                    className="px-3.5 py-2 text-xs font-bold text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl cursor-pointer"
                  >
                    {KNOWN_SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(SUBJECT_COLOR_PRESETS) as SubjectColorKey[]).map(
                      (colorKey) => {
                        const preset = SUBJECT_COLOR_PRESETS[colorKey];
                        const current = getSubjectStyle(
                          editingColorSubject,
                          settings.subjectColors
                        );
                        const isActive = current.key === colorKey;
                        return (
                          <motion.button
                            key={colorKey}
                            type="button"
                            whileHover={shouldAnimate ? { scale: 1.15 } : undefined}
                            whileTap={shouldAnimate ? { scale: 0.92 } : undefined}
                            onClick={() =>
                              applySetting({
                                subjectColors: {
                                  ...settings.subjectColors,
                                  [editingColorSubject]: colorKey,
                                },
                              })
                            }
                            className={`w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                              isActive
                                ? 'border-[#0E2954] dark:border-white scale-110'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: preset.accentHex }}
                            title={preset.label}
                            aria-label={preset.label}
                          >
                            {isActive && (
                              <Check className="w-4 h-4 text-white drop-shadow-xs" />
                            )}
                          </motion.button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeShelf === 'school' && (
            <motion.div
              key="shelf-school"
              initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="pt-6 space-y-6"
            >
              {/* Contextual Interactive Hint for Study & Animations Shelf */}
              <div className="rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenShelfHint((prev) =>
                      prev === 'school' ? null : 'school'
                    )
                  }
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1D4ED8] dark:text-sky-300 cursor-pointer hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    Подсказка: зачем нужен таймер, чек-лист и настройка анимаций
                  </span>
                  {openShelfHint === 'school' ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {openShelfHint === 'school' && (
                    <motion.div
                      initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-3.5 pt-1 text-xs text-[#334E7B] dark:text-slate-300 space-y-1.5 border-t border-[#DCE8F5] dark:border-slate-700">
                        <p>
                          • Если экран телефона тормозит или хочется меньше движения — поставьте анимации на «Плавные» или «Выкл».
                        </p>
                        <p>
                          • Время «Таймера занятий» сразу обновится на странице «Дневник ДЗ».
                        </p>
                        <p>
                          • Чек-лист готовности отображается внизу под расписанием — туда можно добавить свои напоминания перед уроком.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Fixed Class 5М Notice */}
              <div className="p-3.5 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800/80 border-2 border-[#FFD43B] flex items-center gap-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                <Lock className="w-4 h-4 text-[#D97706] shrink-0" />
                <span>
                  Приложение работает только для{' '}
                  <strong>{settings.className}</strong> — название класса и расписание уроков зафиксированы.
                </span>
              </div>

              {/* Animation Intensity + Default Timer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
                  <label className="block text-xs font-bold text-[#0E2954] dark:text-white mb-2">
                    Интенсивность анимаций в приложении
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'playful', label: 'Яркие' },
                        { id: 'subtle', label: 'Плавные' },
                        { id: 'off', label: 'Выкл' },
                      ] as { id: AnimationIntensity; label: string }[]
                    ).map((opt) => (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={shouldAnimate ? { scale: 0.95 } : undefined}
                        onClick={() =>
                          applySetting({
                            animationIntensity: opt.id,
                            enableAnimations: opt.id !== 'off',
                          })
                        }
                        className={`py-2 px-2 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                          (settings.enableAnimations
                            ? settings.animationIntensity
                            : 'off') === opt.id
                            ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]/30'
                            : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
                  <label className="block text-xs font-bold text-[#0E2954] dark:text-white mb-2">
                    Таймер занятий по умолчанию
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[15, 20, 25, 30, 40].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => applySetting({ pomodoroWorkMins: mins })}
                        className={`py-2 text-xs font-mono-tabular font-bold rounded-xl border cursor-pointer transition-colors ${
                          settings.pomodoroWorkMins === mins
                            ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8]'
                            : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {mins}м
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* School Name, Dua & Student Quote */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Название школы
                  </label>
                  <input
                    type="text"
                    value={settings.schoolName}
                    onChange={(e) => applySetting({ schoolName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Перевод дуа внизу расписания
                  </label>
                  <input
                    type="text"
                    value={settings.duaTranslation}
                    onChange={(e) =>
                      applySetting({ duaTranslation: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                  Личный девиз ученика в верхней строке
                </label>
                <input
                  type="text"
                  value={settings.studentQuote}
                  onChange={(e) => applySetting({ studentQuote: e.target.value })}
                  placeholder="Напишите свой мотивирующий девиз..."
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STUDENT_QUOTES_PRESETS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => applySetting({ studentQuote: q })}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-full text-[#475569] dark:text-slate-300 hover:bg-[#FFE135] hover:text-[#0E2954] cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'showDecorations' as const,
                    label: 'Иллюстрации постера (книги, самолётик, рюкзак, мечеть)',
                  },
                  {
                    key: 'showReadinessChecklist' as const,
                    label: 'Чек-лист готовности к урокам под расписанием',
                  },
                  {
                    key: 'enableSound' as const,
                    label: 'Мягкий звуковой сигнал окончания учебного таймера',
                  },
                  {
                    key: 'showLiveClock' as const,
                    label: 'Живой статус онлайн-урока и кнопка входа в видеозвонок',
                  },
                  {
                    key: 'showDuaBanner' as const,
                    label: 'Рамка дуа «رَبِّ زِدْنِي عِلْمًا» внизу расписания',
                  },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 cursor-pointer hover:border-[#1D4ED8]/50 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-medium text-[#0E2954] dark:text-slate-200">
                      {toggle.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings[toggle.key]}
                      onChange={(e) =>
                        applySetting({ [toggle.key]: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#1D4ED8] dark:accent-[#FFD43B] cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              {/* Checklist Editor in Settings */}
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-[#0E2954] dark:text-white">
                  Редактор чек-листа готовности к урокам
                </h3>
                <div className="space-y-2">
                  {(settings.checklistItems || []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700"
                    >
                      <span className="text-xs font-medium text-[#0E2954] dark:text-slate-200 truncate">
                        {item.label}
                      </span>
                      <button
                        type="button"
                      onClick={() =>
                        applySetting({
                          checklistItems: settings.checklistItems.filter(
                            (c) => c.id !== item.id
                          ),
                        })
                      }
                      className="p-1 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer"
                      aria-label="Удалить пункт"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newChecklistLabel}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  placeholder="Новый пункт чек-листа..."
                  className="flex-1 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  disabled={!newChecklistLabel.trim()}
                  onClick={() => {
                    if (!newChecklistLabel.trim()) return;
                    applySetting({
                      checklistItems: [
                        ...(settings.checklistItems || []),
                        {
                          id: `hab-${Date.now()}`,
                          label: newChecklistLabel.trim(),
                          done: false,
                        },
                      ],
                    });
                    setNewChecklistLabel('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-[#FFE135] border border-[#0E2954]/30 text-[#0E2954] rounded-xl disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Добавить
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {activeShelf === 'links' && (
            <motion.div
              key="shelf-links"
              initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="pt-6 space-y-5"
            >
              {/* Contextual Interactive Hint for Links Shelf */}
              <div className="rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenShelfHint((prev) =>
                      prev === 'links' ? null : 'links'
                    )
                  }
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1D4ED8] dark:text-sky-300 cursor-pointer hover:bg-[#E5F6FE]/50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    Подсказка: как прикрепить ссылку Zoom / Meet ко всем урокам
                  </span>
                  {openShelfHint === 'links' ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {openShelfHint === 'links' && (
                    <motion.div
                      initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-3.5 pt-1 text-xs text-[#334E7B] dark:text-slate-300 space-y-1.5 border-t border-[#DCE8F5] dark:border-slate-700">
                        <p>
                          1. Если все уроки проходят по одной ссылке — вставьте её в поле «Общая ссылка класса 5М по умолчанию» и нажмите «Применить ко всем предметам».
                        </p>
                        <p>
                          2. Если у каждого учителя своя ссылка — вставьте нужную ссылку под конкретным предметом.
                        </p>
                        <p>
                          3. Нажмите жёлтую кнопку «Сделать мои ссылки по умолчанию», чтобы эти ссылки сохранились даже при сбросе оформления.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white">
                    Ссылки на онлайн-уроки и закладки 5М
                  </h3>
                  <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                    Все указанные ссылки сохраняются автоматически и используются по умолчанию в расписании.
                  </p>
                </div>

                {onSaveLinksAsDefault && (
                  <motion.button
                    type="button"
                    whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                    onClick={() => {
                      onSaveLinksAsDefault();
                      setLinksSavedNotice(true);
                      window.setTimeout(() => setLinksSavedNotice(false), 2400);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {linksSavedNotice ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#166534]" />
                        Сохранено по умолчанию!
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        Сделать мои ссылки по умолчанию
                      </>
                    )}
                  </motion.button>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200">
                  Общая ссылка класса 5М по умолчанию
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={settings.defaultMeetingUrl}
                    onChange={(e) =>
                      applySetting({ defaultMeetingUrl: e.target.value })
                    }
                    placeholder="https://meet.google.com/... или https://zoom.us/j/..."
                    className="flex-1 px-3.5 py-2.5 text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {settings.defaultMeetingUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated: Record<string, string> = {
                          ...settings.subjectLinks,
                        };
                        for (const s of KNOWN_SUBJECTS) {
                          if (!updated[s]?.trim()) {
                            updated[s] = settings.defaultMeetingUrl.trim();
                          }
                        }
                        applySetting({ subjectLinks: updated });
                        if (onSaveLinksAsDefault) onSaveLinksAsDefault();
                        setLinksSavedNotice(true);
                        window.setTimeout(() => setLinksSavedNotice(false), 2400);
                      }}
                      className="px-3.5 py-2 text-xs font-bold bg-[#1D4ED8] text-white rounded-xl hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      Применить ко всем предметам
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {KNOWN_SUBJECTS.map((subj) => {
                  const st = getSubjectStyle(subj, settings.subjectColors);
                  return (
                    <div
                      key={subj}
                      className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700"
                    >
                      <label className="flex items-center gap-2 text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.accentHex }}
                        />
                        {subj}
                      </label>
                      <input
                        type="url"
                        value={settings.subjectLinks[subj] || ''}
                        onChange={(e) =>
                          applySetting({
                            subjectLinks: {
                              ...settings.subjectLinks,
                              [subj]: e.target.value,
                            },
                          })
                        }
                        placeholder={
                          settings.defaultMeetingUrl
                            ? `По умолчанию: ${settings.defaultMeetingUrl}`
                            : 'https://...'
                        }
                        className="w-full px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Extra Custom Bookmarks */}
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-[#0E2954] dark:text-white">
                  Мои дополнительные ссылки и ресурсы (учебники, чаты, портал)
                </h4>
                {(settings.customLinks || []).length > 0 && (
                  <div className="space-y-2">
                    {(settings.customLinks || []).map((lnk) => (
                      <div
                        key={lnk.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700"
                      >
                        <a
                          href={sanitizeHttpUrl(lnk.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline min-w-0 truncate"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{lnk.title}</span>
                          <span className="text-[#64748B] font-normal truncate hidden sm:inline">
                            ({lnk.url})
                          </span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            applySetting({
                              customLinks: (settings.customLinks || []).filter(
                                (x) => x.id !== lnk.id
                              ),
                            })
                          }
                          className="p-1 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer shrink-0"
                          aria-label="Удалить ссылку"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newCustomTitle}
                    onChange={(e) => setNewCustomTitle(e.target.value)}
                    placeholder="Название (например: Библиотека)"
                    className="sm:col-span-4 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="url"
                    value={newCustomUrl}
                    onChange={(e) => setNewCustomUrl(e.target.value)}
                    placeholder="https://..."
                    className="sm:col-span-6 px-3 py-2 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    disabled={!newCustomTitle.trim() || !newCustomUrl.trim()}
                    onClick={() => {
                      const rawUrl = newCustomUrl.trim();
                      const formattedUrl = /^https?:\/\//i.test(rawUrl)
                        ? rawUrl
                        : `https://${rawUrl}`;
                      const safeUrl = sanitizeHttpUrl(formattedUrl);
                      if (!safeUrl) return;
                      applySetting({
                        customLinks: [
                          ...(settings.customLinks || []),
                          {
                            id: `lnk-${Date.now()}`,
                            title: newCustomTitle.trim(),
                            url: safeUrl,
                          },
                        ],
                      });
                      setNewCustomTitle('');
                      setNewCustomUrl('');
                    }}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold bg-[#FFE135] border border-[#0E2954]/30 text-[#0E2954] rounded-xl disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Добавить
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeShelf === 'account' && (
            <motion.div
              key="shelf-account"
              initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
            >
              <StudentAccountShelf
                activeAccount={activeAccount ?? null}
                onAccountUnlocked={(acc) => onAccountUnlocked?.(acc)}
                onAccountUpdated={(acc) => onAccountUpdated?.(acc)}
                onLockAccount={() => onLockAccount?.()}
                onAccountDeleted={() => onAccountDeleted?.()}
              />
            </motion.div>
          )}

          {activeShelf === 'backup' && (
            <motion.div
              key="shelf-backup"
              initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="pt-6 space-y-6"
            >
              <PWAInstallSettingsCard />

              {/* Interactive Built-In Help Center for Parents & Students */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#E5F6FE] via-[#FFFDF5] to-[#FEF9C3]/50 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-[#1D4ED8]/40 dark:border-slate-700 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="font-display font-black text-lg text-[#0E2954] dark:text-white flex items-center gap-2">
                      <HelpCircle className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                      Интерактивный помощник: как всё устроено
                    </h3>
                    <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-300">
                      Выберите, кто пользуется приложением, и нажимайте на шаги ниже.
                    </p>
                  </div>

                  {/* Role Toggle: Student vs Parent */}
                  <div className="inline-flex items-center gap-1 p-1 bg-white/90 dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl self-start sm:self-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setHelpAudience('student');
                        setActiveHelpStepIdx(0);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        helpAudience === 'student'
                          ? 'bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/25 shadow-2xs'
                          : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954]'
                      }`}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      Для ученика
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHelpAudience('parent');
                        setActiveHelpStepIdx(0);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        helpAudience === 'parent'
                          ? 'bg-[#1D4ED8] text-white shadow-2xs'
                          : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954]'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Для родителей
                    </button>
                  </div>
                </div>

                {/* Interactive Step Selector */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {currentHelpSteps.map((step, idx) => {
                    const isActive = idx === activeHelpStepIdx;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setActiveHelpStepIdx(idx)}
                        className={`px-3 py-2.5 rounded-xl text-left text-xs font-bold border-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white dark:bg-slate-900 border-[#1D4ED8] dark:border-[#FFD43B] text-[#0E2954] dark:text-white shadow-xs'
                            : 'bg-white/65 dark:bg-slate-800/65 border-transparent text-[#475569] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="block truncate">{step.shortTitle}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Interactive Step Detail Card */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <h4 className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-white">
                      {currentHelpStep.title}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        if (currentHelpStep.targetTab && onNavigateTab) {
                          onNavigateTab(currentHelpStep.targetTab);
                        } else if (currentHelpStep.targetShelf) {
                          setActiveShelf(currentHelpStep.targetShelf);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      {currentHelpStep.targetTab === 'schedule' && (
                        <CalendarDays className="w-3.5 h-3.5" />
                      )}
                      {currentHelpStep.targetTab === 'homework' && (
                        <NotebookPen className="w-3.5 h-3.5" />
                      )}
                      {currentHelpStep.targetTab === 'gradebook' && (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                      {currentHelpStep.targetShelf === 'links' && (
                        <Video className="w-3.5 h-3.5" />
                      )}
                      <span>{currentHelpStep.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-[#334E7B] dark:text-slate-300 leading-relaxed">
                    {currentHelpStep.description}
                  </p>

                  <ul className="space-y-1.5 pt-1">
                    {currentHelpStep.tips.map((tip) => (
                      <li
                        key={tip}
                        className="flex items-start gap-2 text-xs text-[#475569] dark:text-slate-300"
                      >
                        <Check className="w-3.5 h-3.5 text-[#2BB656] shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Quick Visual Legend of Marks & Locks */}
                <div className="p-3.5 rounded-xl bg-white/85 dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700 space-y-2">
                  <div className="text-xs font-extrabold text-[#0E2954] dark:text-white">
                    Шпаргалка по значкам в журнале:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#166534] dark:text-emerald-300 font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#166534] font-mono-tabular font-bold">
                        5 / 4
                      </span>
                      <span>Хорошие оценки</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#047857] dark:text-emerald-300 font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857] font-bold">
                        ✅ / ❌
                      </span>
                      <span>ДЗ сдано / не сдано</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#6B21A8] dark:text-purple-300 font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-[#F3E8FF] text-[#6B21A8] font-bold">
                        Н
                      </span>
                      <span>Пропуск урока</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#475569] dark:text-slate-300 font-semibold">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#64748B] font-bold">
                        <Lock className="w-3 h-3" />
                      </span>
                      <span>Четверть закрыта</span>
                    </div>
                  </div>
                </div>

                {/* Expandable FAQ Accordion */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-extrabold text-[#0E2954] dark:text-white">
                    Частые вопросы (нажмите, чтобы открыть ответ):
                  </div>
                  {HELP_FAQ.map((item) => {
                    const isOpen = openFaqId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFaqId((prev) =>
                              prev === item.id ? null : item.id
                            )
                          }
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#0E2954] dark:text-white cursor-pointer hover:bg-[#F8FBFE] dark:hover:bg-slate-800/70"
                        >
                          <span>{item.q}</span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
                          )}
                        </button>
                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={
                                shouldAnimate
                                  ? { opacity: 0, height: 0 }
                                  : false
                              }
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={
                                shouldAnimate
                                  ? { opacity: 0, height: 0 }
                                  : undefined
                              }
                              className="overflow-hidden"
                            >
                              <p className="px-3.5 pb-3 pt-1 text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed border-t border-[#F1F5F9] dark:border-slate-800">
                                {item.a}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white mb-2">
                  Сохранить настройки и задания в файл
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mb-4">
                  Если хотите перенести свои цвета, ссылки и домашние задания на другой телефон или планшет — скачайте файл и загрузите его там.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileHover={shouldAnimate ? { scale: 1.02 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
                    onClick={onExportBackup}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Скачать копию в файл
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={shouldAnimate ? { scale: 1.02 } : undefined}
                    whileTap={shouldAnimate ? { scale: 0.97 } : undefined}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-white dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-white rounded-xl hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Загрузить из файла
                  </motion.button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                </div>

                {importNotice && (
                  <p className="mt-3 text-xs font-semibold text-[#1D4ED8] dark:text-sky-300">
                    {importNotice}
                  </p>
                )}
              </div>

              <div className="pt-5 border-t border-[#E2E8F0] dark:border-slate-800">
                <h3 className="font-display font-bold text-base text-[#0E2954] dark:text-white mb-1">
                  Вернуть стандартный вид 5М
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mb-3">
                  Вернёт стандартные цвета и очистит список ДЗ на этом устройстве (сохранённые вами ссылки останутся).
                </p>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-[#FCA5A5] text-[#DC2626] rounded-xl hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Сбросить оформление и ДЗ
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FCA5A5]">
                    <span className="text-xs font-semibold text-[#991B1B] dark:text-red-300">
                      Точно сбросить оформление и ДЗ?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetAll();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-[#DC2626] text-white rounded-lg cursor-pointer"
                    >
                      Да, сбросить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 bg-white dark:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
      </PosterFrame>
    </div>
  );
};
