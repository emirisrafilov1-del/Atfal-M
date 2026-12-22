import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bookmark,
  Check,
  Download,
  ExternalLink,
  HardDrive,
  Lock,
  MessageSquare,
  Monitor,
  Moon,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { NotificationSettingsCard } from './NotificationCenterUI';
import {
  AnimationIntensity,
  APP_THEMES,
  AppSettings,
  BorderStyle,
  CardShape,
  ChatAnimationLevel,
  ChatBubbleStyle,
  ChatBubbleWidth,
  ChatComposerHeight,
  ChatDensity,
  ChatDoubleTapEmoji,
  ChatFontSize,
  ChatSettings,
  ChatWallpaper,
  DEFAULT_CHAT_SETTINGS,
  FontScale,
  getSubjectStyle,
  KNOWN_SUBJECTS,
  STUDENT_QUOTES_PRESETS,
  SUBJECT_COLOR_PRESETS,
  SubjectColorKey,
  TableDensity,
  ThemeMode,
} from '../data/schoolData';
import { sanitizeHttpUrl } from '../utils/urlSafety';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import { PWAInstallSettingsCard } from './PWAInstallBanner';

export type SettingsShelf = 'appearance' | 'chat' | 'school' | 'links' | 'backup';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAll: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onSaveLinksAsDefault?: () => void;
  onNavigateTab?: (
    tab: 'schedule' | 'homework' | 'gradebook' | 'leaderboard' | 'chat'
  ) => void;
}

const SETTINGS_SHELVES: Array<{
  id: SettingsShelf;
  label: string;
  Icon: typeof Palette;
}> = [
  { id: 'appearance', label: 'Вид', Icon: Palette },
  { id: 'chat', label: 'Чат', Icon: MessageSquare },
  { id: 'school', label: 'Учёба', Icon: Sparkles },
  { id: 'links', label: 'Ссылки', Icon: Video },
  { id: 'backup', label: 'Данные', Icon: HardDrive },
];

type ChatSettingSection =
  | 'all'
  | 'text'
  | 'wallpaper'
  | 'animations'
  | 'input'
  | 'unread';

const CHAT_WALLPAPER_OPTIONS: Array<{
  id: ChatWallpaper;
  name: string;
  previewCls: string;
}> = [
  {
    id: 'sky',
    name: 'Небо',
    previewCls: 'bg-gradient-to-br from-[#DDF2FE] via-[#F2FAFF] to-[#FFFDF5]',
  },
  {
    id: 'dots',
    name: 'Точки',
    previewCls:
      'bg-[#F0F7FD] bg-[radial-gradient(#93C5FD_1.2px,transparent_1.2px)] [background-size:10px_10px]',
  },
  {
    id: 'grid',
    name: 'Тетрадь',
    previewCls:
      'bg-[#FFFDF5] bg-[linear-gradient(to_right,#BFDBFE_1px,transparent_1px),linear-gradient(to_bottom,#BFDBFE_1px,transparent_1px)] [background-size:12px_12px]',
  },
  {
    id: 'warm',
    name: 'Крем',
    previewCls: 'bg-gradient-to-br from-[#FEF3C7] via-[#FFFDF5] to-[#FFEDD5]',
  },
  {
    id: 'mint',
    name: 'Мята',
    previewCls: 'bg-gradient-to-br from-[#DCFCE7] via-[#F0FDF4] to-[#E0F2FE]',
  },
  {
    id: 'lavender',
    name: 'Лаванда',
    previewCls: 'bg-gradient-to-br from-[#EDE9FE] via-[#FAF5FF] to-[#E0F2FE]',
  },
  {
    id: 'midnight',
    name: 'Ночь',
    previewCls: 'bg-gradient-to-br from-[#0B1528] via-[#13223D] to-[#1E3A5F]',
  },
  { id: 'plain', name: 'Чистый', previewCls: 'bg-white dark:bg-slate-900' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetAll,
  onExportBackup,
  onImportBackup,
  onSaveLinksAsDefault,
  onNavigateTab,
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !settings.enableAnimations || prefersReduced
      ? 'off'
      : settings.animationIntensity || 'playful';
  const shouldAnimate = effectiveIntensity !== 'off';

  const currentThemeMode: ThemeMode =
    settings.themeMode || (settings.theme === 'night' ? 'dark' : 'light');
  const activeTheme =
    currentThemeMode === 'dark' ? APP_THEMES.night : APP_THEMES.sunny;

  const [activeShelf, setActiveShelf] = useState<SettingsShelf>('appearance');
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
  const [chatSection, setChatSection] = useState<ChatSettingSection>('all');

  const chatCfg: ChatSettings = {
    ...DEFAULT_CHAT_SETTINGS,
    ...(settings.chatSettings || {}),
  };

  const applySetting = (patch: Partial<AppSettings>) => {
    onUpdateSettings(patch);
    setSavedToast(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedToast(false), 1600);
  };

  const applyChatSetting = (patch: Partial<ChatSettings>) => {
    applySetting({
      chatSettings: {
        ...chatCfg,
        ...patch,
      },
    });
  };

  const applyThemeMode = (mode: ThemeMode) => {
    applySetting({
      themeMode: mode,
      theme: mode === 'dark' ? 'night' : 'sunny',
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result || ''));
      setImportNotice(
        ok
          ? 'Резервная копия восстановлена.'
          : 'Не удалось прочитать файл.'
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

  const renderSwitchRow = (
    key: string,
    label: string,
    checked: boolean,
    onToggle: () => void
  ) => (
    <button
      key={key}
      type="button"
      onClick={onToggle}
      className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 cursor-pointer hover:border-[#1D4ED8]/50 text-left min-w-0"
    >
      <span className="text-[11.5px] font-bold text-[#0E2954] dark:text-slate-100 leading-snug min-w-0">
        {label}
      </span>
      <span
        className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-[#1D4ED8]' : 'bg-slate-300 dark:bg-slate-600'
        }`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );

  return (
    <div className="space-y-3 sm:space-y-4 max-w-4xl mx-auto">
      <PosterHeroHeader
        title="Настройки"
        badgeText={settings.className}
        frameColorHex={activeTheme.frameOuterHex}
        animationIntensity={effectiveIntensity}
        compact
      />

      <PosterFrame
        frameColorHex={activeTheme.frameOuterHex}
        borderStyle={settings.borderStyle}
        innerClassName="p-3 sm:p-5 overflow-hidden"
      >
        {/* Compact Header + Tiny Light/Dark/System Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
            <h2 className="font-display font-black text-base sm:text-lg text-[#0E2954] dark:text-white truncate">
              Параметры
            </h2>
            <AnimatePresence>
              {savedToast && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#2BB656] text-[10.5px] font-extrabold whitespace-nowrap"
                >
                  <Check className="w-3 h-3" />
                  OK
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Compact 3-way Light / Dark / System Switcher */}
            <div
              role="group"
              aria-label="Тема оформления"
              className="inline-flex items-center p-0.5 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700"
            >
              {(
                [
                  { id: 'light', label: 'Свет', Icon: Sun },
                  { id: 'dark', label: 'Тьма', Icon: Moon },
                  { id: 'system', label: 'Авто', Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = currentThemeMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyThemeMode(id)}
                    title={
                      id === 'light'
                        ? 'Светлая тема'
                        : id === 'dark'
                          ? 'Тёмная тема'
                          : 'Системная тема'
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#FFE135] text-[#0E2954] shadow-2xs'
                        : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden min-[380px]:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              title="Печать"
              aria-label="Печать"
              className="inline-flex items-center justify-center w-8 h-8 bg-[#F8FBFE] dark:bg-slate-800 border border-[#1D4ED8]/35 dark:border-slate-700 text-[#0E2954] dark:text-white rounded-xl hover:bg-[#E5F6FE] cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Prominent Notifications Control at the very top of Settings */}
        <div className="mt-3">
          <NotificationSettingsCard />
        </div>

        {/* Compact 5-Shelf Navigation Bar */}
        <div className="mt-3 grid grid-cols-5 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-xl">
          {SETTINGS_SHELVES.map(({ id, label, Icon }) => {
            const isActive = activeShelf === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveShelf(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 px-1 sm:px-2 rounded-lg text-[10.5px] sm:text-xs font-extrabold transition-colors cursor-pointer min-w-0 ${
                  isActive
                    ? 'bg-[#FFE135] text-[#0E2954] border border-[#0E2954]/20 shadow-2xs'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. APPEARANCE SHELF (compact!) */}
        {activeShelf === 'appearance' && (
          <motion.div
            key="shelf-appearance"
            initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="pt-3.5 space-y-3.5"
          >
            {/* Theme Mode Row + Responsive Non-Overflowing Subject Preview */}
            <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#1D4ED8] dark:text-sky-300">
                  Тема и предпросмотр
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'light', label: 'Светлая', Icon: Sun },
                      { id: 'dark', label: 'Тёмная', Icon: Moon },
                      { id: 'system', label: 'Системная', Icon: Monitor },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = currentThemeMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => applyThemeMode(id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0E2954] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#0E2954] dark:border-[#FFD43B]'
                            : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700 hover:border-[#1D4ED8]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fixed Responsive Framed Pill Preview (never overflows!) */}
              <div
                className="p-1 rounded-2xl border-2 border-[#1D4ED8] w-full sm:w-auto max-w-full min-w-0 overflow-hidden"
                style={{ backgroundColor: activeTheme.frameOuterHex }}
              >
                <div className="bg-white dark:bg-slate-900 border-2 border-[#1D4ED8] rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-center gap-1.5 min-w-0">
                  {['Русский', 'Математика', 'История'].map((subj) => {
                    const st = getSubjectStyle(subj, settings.subjectColors);
                    return (
                      <span
                        key={subj}
                        className={`px-2 py-0.5 ${previewShapeClass} border-b-2 font-display font-extrabold whitespace-nowrap ${
                          settings.fontScale === 'large'
                            ? 'text-[13px]'
                            : 'text-[11px]'
                        } ${st.bg} ${st.text} ${st.border}`}
                      >
                        {subj}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact Shape / Border / Density / Font Grid */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Рамки
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'poster', label: 'Постер' },
                      { id: 'classic', label: 'Классика' },
                    ] as { id: BorderStyle; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applySetting({ borderStyle: item.id })}
                      className={`py-1.5 px-1.5 text-[11px] font-bold rounded-lg border cursor-pointer truncate ${
                        settings.borderStyle === item.id
                          ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]/30'
                          : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Форма
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'pill', label: 'Капс.' },
                      { id: 'rounded', label: 'Плит.' },
                      { id: 'square', label: 'Строг.' },
                    ] as { id: CardShape; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applySetting({ cardShape: item.id })}
                      className={`py-1.5 px-1 text-[11px] font-bold rounded-lg border cursor-pointer truncate ${
                        settings.cardShape === item.id
                          ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                          : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Плотность
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'compact', label: 'Комп.' },
                      { id: 'normal', label: 'Норма' },
                      { id: 'spacious', label: 'Шир.' },
                    ] as { id: TableDensity; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applySetting({ tableDensity: item.id })}
                      className={`py-1.5 px-1 text-[11px] font-bold rounded-lg border cursor-pointer truncate ${
                        settings.tableDensity === item.id
                          ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                          : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Шрифт
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'normal', label: 'Обычн.' },
                      { id: 'large', label: 'Крупн.' },
                    ] as { id: FontScale; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applySetting({ fontScale: item.id })}
                      className={`py-1.5 px-1.5 text-[11px] font-bold rounded-lg border cursor-pointer truncate ${
                        settings.fontScale === item.id
                          ? 'bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#1D4ED8] dark:border-[#FFD43B]'
                          : 'bg-white dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Subject Color Picker */}
            <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-bold text-[#475569] dark:text-slate-300">
                Цвет предмета:
              </span>
              <select
                value={editingColorSubject}
                onChange={(e) => setEditingColorSubject(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-bold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-lg cursor-pointer max-w-full"
              >
                {KNOWN_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(SUBJECT_COLOR_PRESETS) as SubjectColorKey[]).map(
                  (colorKey) => {
                    const preset = SUBJECT_COLOR_PRESETS[colorKey];
                    const current = getSubjectStyle(
                      editingColorSubject,
                      settings.subjectColors
                    );
                    const isActive = current.key === colorKey;
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onClick={() =>
                          applySetting({
                            subjectColors: {
                              ...settings.subjectColors,
                              [editingColorSubject]: colorKey,
                            },
                          })
                        }
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                          isActive
                            ? 'border-[#0E2954] dark:border-white scale-110'
                            : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.accentHex }}
                        title={preset.label}
                        aria-label={preset.label}
                      >
                        {isActive && (
                          <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" />
                        )}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* 2. CHAT SETTINGS SHELF (huge feature set, compact layout!) */}
        {activeShelf === 'chat' && (
          <motion.div
            key="shelf-chat"
            initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="pt-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-black text-sm sm:text-base text-[#0E2954] dark:text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                Настройки чата
              </h3>
              <div className="flex items-center gap-1.5">
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('chat')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold bg-[#FFE135] border border-[#0E2954] text-[#0E2954] rounded-lg cursor-pointer"
                  >
                    Открыть чат
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    applySetting({ chatSettings: DEFAULT_CHAT_SETTINGS })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-white dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-300 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Сброс
                </button>
              </div>
            </div>

            {/* Compact Live Chat Preview */}
            <div
              className={`rounded-2xl border-2 border-[#0E2954]/20 dark:border-slate-700 p-2.5 overflow-hidden ${
                CHAT_WALLPAPER_OPTIONS.find((w) => w.id === chatCfg.wallpaper)
                  ?.previewCls || 'bg-[#F0F7FD]'
              }`}
            >
              <div
                className={
                  chatCfg.density === 'compact'
                    ? 'space-y-1'
                    : chatCfg.density === 'spacious'
                      ? 'space-y-2.5'
                      : 'space-y-1.5'
                }
              >
                {chatCfg.showDayDividers && (
                  <div className="flex justify-center">
                    <span className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-slate-800/90 text-[9.5px] font-bold text-[#0E2954] dark:text-slate-200">
                      Сегодня
                    </span>
                  </div>
                )}
                <div className="flex items-end gap-1.5">
                  {chatCfg.showAvatars && (
                    <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-[9.5px] font-black flex items-center justify-center shrink-0">
                      П
                    </span>
                  )}
                  <div
                    className={`px-2.5 py-1.5 border border-[#0E2954]/15 bg-[#FFFDF5] dark:bg-slate-800 text-[#0E2954] dark:text-slate-100 ${
                      chatCfg.bubbleStyle === 'pill'
                        ? 'rounded-2xl rounded-bl-sm'
                        : chatCfg.bubbleStyle === 'compact'
                          ? 'rounded-lg'
                          : 'rounded-xl rounded-bl-sm'
                    } ${chatCfg.bubbleWidth === 'wide' ? 'max-w-[92%]' : 'max-w-[80%]'}`}
                  >
                    {chatCfg.showSenderNames && (
                      <div className="text-[10px] font-extrabold text-teal-700 dark:text-teal-300">
                        Устаза Петимат
                      </div>
                    )}
                    <div
                      className={`leading-snug ${
                        chatCfg.fontSize === 'sm'
                          ? 'text-[11.5px]'
                          : chatCfg.fontSize === 'lg'
                            ? 'text-[14px]'
                            : chatCfg.fontSize === 'xl'
                              ? 'text-[15.5px]'
                              : 'text-[12.5px]'
                      }`}
                    >
                      Ассаляму алейкум! Повторите тему 😊
                    </div>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      {chatCfg.doubleTapHeart && (
                        <span className="text-[10px] px-1 rounded-full bg-[#FFE135]/40">
                          {chatCfg.defaultDoubleTapEmoji}
                        </span>
                      )}
                      {chatCfg.showTimestamps && (
                        <span className="text-[9.5px] font-mono-tabular text-slate-400">
                          10:31
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <div
                    className={`px-2.5 py-1.5 border border-[#1D4ED8]/30 bg-gradient-to-b from-[#D5F0FD] to-[#DCF3FE] dark:from-[#173663] dark:to-[#13294B] text-[#0E2954] dark:text-slate-100 ${
                      chatCfg.bubbleStyle === 'pill'
                        ? 'rounded-2xl rounded-br-sm'
                        : chatCfg.bubbleStyle === 'compact'
                          ? 'rounded-lg'
                          : 'rounded-xl rounded-br-sm'
                    } ${chatCfg.bubbleWidth === 'wide' ? 'max-w-[92%]' : 'max-w-[80%]'}`}
                  >
                    <div
                      className={`leading-snug ${
                        chatCfg.fontSize === 'sm'
                          ? 'text-[11.5px]'
                          : chatCfg.fontSize === 'lg'
                            ? 'text-[14px]'
                            : chatCfg.fontSize === 'xl'
                              ? 'text-[15.5px]'
                              : 'text-[12.5px]'
                      }`}
                    >
                      Ваалейкум ассалям! Готово ✅
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Sub-Filter Chips */}
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'text', label: 'Текст' },
                  { id: 'wallpaper', label: 'Обои' },
                  { id: 'animations', label: 'Анимации' },
                  { id: 'input', label: 'Ввод' },
                  { id: 'unread', label: 'Звук' },
                ] as Array<{ id: ChatSettingSection; label: string }>
              ).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setChatSection(sec.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                    chatSection === sec.id
                      ? 'bg-[#0E2954] dark:bg-[#FFD43B] text-white dark:text-[#0E2954] border-[#0E2954] dark:border-[#FFD43B]'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#DCE8F5] dark:border-slate-700'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {/* Text & Bubbles */}
            {(chatSection === 'all' || chatSection === 'text') && (
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Шрифт
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'sm', label: 'S' },
                          { id: 'md', label: 'M' },
                          { id: 'lg', label: 'L' },
                          { id: 'xl', label: 'XL' },
                        ] as Array<{ id: ChatFontSize; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => applyChatSetting({ fontSize: opt.id })}
                          className={`py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                            chatCfg.fontSize === opt.id
                              ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]'
                              : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Пузырьки
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'rounded', label: 'Мягк.' },
                          { id: 'compact', label: 'Строг.' },
                          { id: 'pill', label: 'Капс.' },
                        ] as Array<{ id: ChatBubbleStyle; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            applyChatSetting({ bubbleStyle: opt.id })
                          }
                          className={`py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer truncate ${
                            chatCfg.bubbleStyle === opt.id
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Отступы
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'compact', label: 'Тесно' },
                          { id: 'comfortable', label: 'Норма' },
                          { id: 'spacious', label: 'Широко' },
                        ] as Array<{ id: ChatDensity; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => applyChatSetting({ density: opt.id })}
                          className={`py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer truncate ${
                            chatCfg.density === opt.id
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Ширина
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'normal', label: 'Обычно' },
                          { id: 'wide', label: 'Широко' },
                        ] as Array<{ id: ChatBubbleWidth; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            applyChatSetting({ bubbleWidth: opt.id })
                          }
                          className={`py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            chatCfg.bubbleWidth === opt.id
                              ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]'
                              : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {renderSwitchRow('showAvatars', 'Аватары собеседников', chatCfg.showAvatars, () =>
                    applyChatSetting({ showAvatars: !chatCfg.showAvatars })
                  )}
                  {renderSwitchRow('showTimestamps', 'Время сообщений', chatCfg.showTimestamps, () =>
                    applyChatSetting({ showTimestamps: !chatCfg.showTimestamps })
                  )}
                  {renderSwitchRow('showSenderNames', 'Имена отправителей', chatCfg.showSenderNames, () =>
                    applyChatSetting({ showSenderNames: !chatCfg.showSenderNames })
                  )}
                  {renderSwitchRow('showDayDividers', 'Разделители дат', chatCfg.showDayDividers, () =>
                    applyChatSetting({ showDayDividers: !chatCfg.showDayDividers })
                  )}
                </div>
              </div>
            )}

            {/* Wallpaper */}
            {(chatSection === 'all' || chatSection === 'wallpaper') && (
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {CHAT_WALLPAPER_OPTIONS.map((wp) => {
                    const active = chatCfg.wallpaper === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => applyChatSetting({ wallpaper: wp.id })}
                        className={`p-1.5 rounded-xl border-2 cursor-pointer transition-all bg-white dark:bg-slate-900 min-w-0 ${
                          active
                            ? 'border-[#1D4ED8] dark:border-[#FFD43B]'
                            : 'border-[#DCE8F5] dark:border-slate-700'
                        }`}
                      >
                        <div
                          className={`h-7 rounded-lg border border-black/10 ${wp.previewCls} flex items-center justify-end p-1`}
                        >
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-[#2BB656] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[10px] font-extrabold text-[#0E2954] dark:text-white text-center truncate">
                          {wp.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {renderSwitchRow(
                    'showOrbsAndSparkles',
                    'Блики и звёздочки фона',
                    chatCfg.showOrbsAndSparkles,
                    () =>
                      applyChatSetting({
                        showOrbsAndSparkles: !chatCfg.showOrbsAndSparkles,
                      })
                  )}
                  {renderSwitchRow(
                    'showWatermark',
                    'Логотип на фоне чата',
                    chatCfg.showWatermark,
                    () =>
                      applyChatSetting({ showWatermark: !chatCfg.showWatermark })
                  )}
                </div>
              </div>
            )}

            {/* Animations & Reactions */}
            {(chatSection === 'all' || chatSection === 'animations') && (
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Уровень анимаций
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'max', label: 'Макс' },
                          { id: 'smooth', label: 'Плавные' },
                          { id: 'off', label: 'Выкл' },
                        ] as Array<{ id: ChatAnimationLevel; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            applyChatSetting({ animationLevel: opt.id })
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            chatCfg.animationLevel === opt.id
                              ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]'
                              : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                      Реакция по двойному тапу
                    </label>
                    <div className="grid grid-cols-6 gap-1">
                      {(['❤️', '👍', '🔥', '⭐', '😊', '🤲'] as ChatDoubleTapEmoji[]).map(
                        (em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() =>
                              applyChatSetting({ defaultDoubleTapEmoji: em })
                            }
                            className={`py-1 rounded-lg text-base border cursor-pointer ${
                              chatCfg.defaultDoubleTapEmoji === em
                                ? 'bg-[#FFE135] border-[#0E2954]'
                                : 'bg-white dark:bg-slate-900 border-[#CBD8E6] dark:border-slate-700'
                            }`}
                          >
                            {em}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {renderSwitchRow('sendBurst', 'Конфетти при отправке', chatCfg.sendBurst, () =>
                    applyChatSetting({ sendBurst: !chatCfg.sendBurst })
                  )}
                  {renderSwitchRow(
                    'doubleTapHeart',
                    'Реакция двойным тапом',
                    chatCfg.doubleTapHeart,
                    () =>
                      applyChatSetting({
                        doubleTapHeart: !chatCfg.doubleTapHeart,
                      })
                  )}
                </div>
              </div>
            )}

            {/* Input & Buttons */}
            {(chatSection === 'all' || chatSection === 'input') && (
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-bold text-[#475569] dark:text-slate-300">
                    Высота ввода:
                  </span>
                  <div className="grid grid-cols-3 gap-1 flex-1 max-w-[260px]">
                    {(
                      [
                        { id: 'compact', label: 'Комп.' },
                        { id: 'normal', label: 'Обычно' },
                        { id: 'tall', label: 'Высоко' },
                      ] as Array<{ id: ChatComposerHeight; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          applyChatSetting({ composerHeight: opt.id })
                        }
                        className={`py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          chatCfg.composerHeight === opt.id
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {renderSwitchRow('enterToSend', 'Enter отправляет', chatCfg.enterToSend, () =>
                    applyChatSetting({ enterToSend: !chatCfg.enterToSend })
                  )}
                  {renderSwitchRow(
                    'showPaperclipButton',
                    'Кнопка скрепки',
                    chatCfg.showPaperclipButton,
                    () =>
                      applyChatSetting({
                        showPaperclipButton: !chatCfg.showPaperclipButton,
                      })
                  )}
                  {renderSwitchRow(
                    'showEmojiButton',
                    'Кнопка эмодзи',
                    chatCfg.showEmojiButton,
                    () =>
                      applyChatSetting({
                        showEmojiButton: !chatCfg.showEmojiButton,
                      })
                  )}
                </div>
              </div>
            )}

            {/* Unread & Sound */}
            {(chatSection === 'all' || chatSection === 'unread') && (
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {renderSwitchRow(
                    'showUnreadBadges',
                    'Значки непрочитанных',
                    chatCfg.showUnreadBadges,
                    () =>
                      applyChatSetting({
                        showUnreadBadges: !chatCfg.showUnreadBadges,
                      })
                  )}
                  {renderSwitchRow(
                    'showUnreadDivider',
                    'Полоса «Новые сообщения»',
                    chatCfg.showUnreadDivider,
                    () =>
                      applyChatSetting({
                        showUnreadDivider: !chatCfg.showUnreadDivider,
                      })
                  )}
                  {renderSwitchRow(
                    'autoScrollOnSend',
                    'Автопрокрутка вниз',
                    chatCfg.autoScrollOnSend,
                    () =>
                      applyChatSetting({
                        autoScrollOnSend: !chatCfg.autoScrollOnSend,
                      })
                  )}
                  {renderSwitchRow(
                    'soundOnReceive',
                    'Звук новых сообщений',
                    chatCfg.soundOnReceive,
                    () =>
                      applyChatSetting({
                        soundOnReceive: !chatCfg.soundOnReceive,
                      })
                  )}
                  {renderSwitchRow(
                    'compactChatList',
                    'Компактный список чатов',
                    chatCfg.compactChatList,
                    () =>
                      applyChatSetting({
                        compactChatList: !chatCfg.compactChatList,
                      })
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* 3. SCHOOL & SOUND SHELF (compact!) */}
        {activeShelf === 'school' && (
          <motion.div
            key="shelf-school"
            initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="pt-3.5 space-y-3"
          >
            <div className="px-3 py-2 rounded-xl bg-[#FFFDF5] dark:bg-slate-800/80 border border-[#FFD43B] flex items-center gap-2 text-xs text-[#0E2954] dark:text-slate-200">
              <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span>
                Фиксированный класс: <strong>{settings.className}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
                <label className="block text-[11px] font-bold text-[#0E2954] dark:text-white mb-1.5">
                  Анимации
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'playful', label: 'Яркие' },
                      { id: 'subtle', label: 'Плавные' },
                      { id: 'off', label: 'Выкл' },
                    ] as { id: AnimationIntensity; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        applySetting({
                          animationIntensity: opt.id,
                          enableAnimations: opt.id !== 'off',
                        })
                      }
                      className={`py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer ${
                        (settings.enableAnimations
                          ? settings.animationIntensity
                          : 'off') === opt.id
                          ? 'bg-[#FFE135] text-[#0E2954] border-[#0E2954]/30'
                          : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#CBD8E6] dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700">
                <label className="block text-[11px] font-bold text-[#0E2954] dark:text-white mb-1.5">
                  Таймер учёбы
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {[15, 20, 25, 30, 40].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => applySetting({ pomodoroWorkMins: mins })}
                      className={`py-1.5 text-[11px] font-mono-tabular font-bold rounded-lg border cursor-pointer ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Название школы
                </label>
                <input
                  type="text"
                  value={settings.schoolName}
                  onChange={(e) => applySetting({ schoolName: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                  Перевод дуа
                </label>
                <input
                  type="text"
                  value={settings.duaTranslation}
                  onChange={(e) =>
                    applySetting({ duaTranslation: e.target.value })
                  }
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] dark:text-slate-300 mb-1">
                Девиз ученика
              </label>
              <input
                type="text"
                value={settings.studentQuote}
                onChange={(e) => applySetting({ studentQuote: e.target.value })}
                placeholder="Ваш девиз..."
                className="w-full px-3 py-1.5 text-xs font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {STUDENT_QUOTES_PRESETS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => applySetting({ studentQuote: q })}
                    className="px-2 py-0.5 text-[10.5px] font-semibold bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-full text-[#475569] dark:text-slate-300 hover:bg-[#FFE135] hover:text-[#0E2954] cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {renderSwitchRow(
                'showDecorations',
                'Иллюстрации на фоне',
                settings.showDecorations,
                () =>
                  applySetting({ showDecorations: !settings.showDecorations })
              )}
              {renderSwitchRow(
                'showReadinessChecklist',
                'Чек-лист готовности к урокам',
                settings.showReadinessChecklist,
                () =>
                  applySetting({
                    showReadinessChecklist: !settings.showReadinessChecklist,
                  })
              )}
              {renderSwitchRow(
                'enableSound',
                'Звук окончания таймера',
                settings.enableSound,
                () => applySetting({ enableSound: !settings.enableSound })
              )}
              {renderSwitchRow(
                'showLiveClock',
                'Живой статус онлайн-урока',
                settings.showLiveClock,
                () => applySetting({ showLiveClock: !settings.showLiveClock })
              )}
              {renderSwitchRow(
                'showDuaBanner',
                'Рамка дуа внизу расписания',
                settings.showDuaBanner,
                () => applySetting({ showDuaBanner: !settings.showDuaBanner })
              )}
            </div>

            {/* Compact Checklist Editor */}
            <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-[#0E2954] dark:text-white">
                Пункты чек-листа
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(settings.checklistItems || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 min-w-0"
                  >
                    <span className="text-[11.5px] font-medium text-[#0E2954] dark:text-slate-200 truncate">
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
                      className="p-0.5 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer shrink-0"
                      aria-label="Удалить пункт"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newChecklistLabel}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  placeholder="Новый пункт..."
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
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
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#FFE135] border border-[#0E2954]/30 text-[#0E2954] rounded-xl disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Добавить
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* 4. LINKS SHELF (compact!) */}
        {activeShelf === 'links' && (
          <motion.div
            key="shelf-links"
            initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="pt-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-white">
                Ссылки на уроки
              </h3>
              {onSaveLinksAsDefault && (
                <button
                  type="button"
                  onClick={() => {
                    onSaveLinksAsDefault();
                    setLinksSavedNotice(true);
                    window.setTimeout(() => setLinksSavedNotice(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-extrabold bg-[#FFE135] border border-[#0E2954] text-[#0E2954] rounded-lg cursor-pointer"
                >
                  {linksSavedNotice ? (
                    <>
                      <Check className="w-3 h-3 text-[#166534]" />
                      Сохранено!
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3 h-3" />
                      По умолчанию
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2">
              <label className="block text-[11px] font-bold text-[#0E2954] dark:text-slate-200">
                Общая ссылка по умолчанию
              </label>
              <div className="flex flex-col sm:flex-row gap-1.5">
                <input
                  type="url"
                  value={settings.defaultMeetingUrl}
                  onChange={(e) =>
                    applySetting({ defaultMeetingUrl: e.target.value })
                  }
                  placeholder="https://meet.google.com/... или Zoom"
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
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
                      window.setTimeout(() => setLinksSavedNotice(false), 2000);
                    }}
                    className="px-3 py-1.5 text-[11px] font-bold bg-[#1D4ED8] text-white rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Ко всем
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {KNOWN_SUBJECTS.map((subj) => {
                const st = getSubjectStyle(subj, settings.subjectColors);
                return (
                  <div
                    key={subj}
                    className="p-2.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 min-w-0"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0E2954] dark:text-slate-200 mb-1">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.accentHex }}
                      />
                      <span className="truncate">{subj}</span>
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
                          ? settings.defaultMeetingUrl
                          : 'https://...'
                      }
                      className="w-full px-2.5 py-1.5 text-[11.5px] text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-[#0E2954] dark:text-white">
                Дополнительные ссылки
              </div>
              {(settings.customLinks || []).length > 0 && (
                <div className="space-y-1.5">
                  {(settings.customLinks || []).map((lnk) => (
                    <div
                      key={lnk.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 min-w-0"
                    >
                      <a
                        href={sanitizeHttpUrl(lnk.url) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline min-w-0 truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{lnk.title}</span>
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
                        className="p-0.5 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer shrink-0"
                        aria-label="Удалить ссылку"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <input
                  type="text"
                  value={newCustomTitle}
                  onChange={(e) => setNewCustomTitle(e.target.value)}
                  placeholder="Название"
                  className="sm:col-span-4 min-w-0 px-2.5 py-1.5 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <input
                  type="url"
                  value={newCustomUrl}
                  onChange={(e) => setNewCustomUrl(e.target.value)}
                  placeholder="https://..."
                  className="sm:col-span-6 min-w-0 px-2.5 py-1.5 text-xs text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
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
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#FFE135] border border-[#0E2954]/30 text-[#0E2954] rounded-xl disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Доб.
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* 5. DATA, BACKUP & PWA SHELF (no parent help wall!) */}
        {activeShelf === 'backup' && (
          <motion.div
            key="shelf-backup"
            initial={shouldAnimate ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="pt-3.5 space-y-3"
          >
            <PWAInstallSettingsCard />

            <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2.5">
              <div>
                <h3 className="font-display font-extrabold text-sm text-[#0E2954] dark:text-white">
                  Резервная копия
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5">
                  Экспорт и импорт настроек, ссылок и ДЗ файлом.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Скачать копию
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-white rounded-xl cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Загрузить
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </div>

              {importNotice && (
                <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-300">
                  {importNotice}
                </p>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-[#FEF2F2]/60 dark:bg-red-950/20 border border-[#FCA5A5]/70 dark:border-red-900/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#0E2954] dark:text-white">
                    Сброс оформления и ДЗ
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    Сохранённые ссылки останутся.
                  </p>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white dark:bg-slate-800 border border-[#FCA5A5] text-[#DC2626] rounded-xl cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Сбросить
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onResetAll();
                        setConfirmReset(false);
                      }}
                      className="px-2.5 py-1.5 text-xs font-bold bg-[#DC2626] text-white rounded-lg cursor-pointer"
                    >
                      Да
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-lg cursor-pointer"
                    >
                      Нет
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </PosterFrame>
    </div>
  );
};
