import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Download,
  HardDrive,
  Lock,
  Palette,
  Printer,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Plus,
  ExternalLink,
  Bookmark,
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
import { PosterFrame, PosterHeroHeader } from './PosterHeader';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAll: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onSaveLinksAsDefault?: () => void;
}

type SettingsShelf = 'appearance' | 'school' | 'links' | 'backup';

const SETTINGS_SHELVES: Array<{
  id: SettingsShelf;
  label: string;
  Icon: typeof Palette;
}> = [
  { id: 'appearance', label: 'Оформление', Icon: Palette },
  { id: 'school', label: 'Эффекты и учёба', Icon: Sparkles },
  { id: 'links', label: 'Видеоссылки', Icon: Video },
  { id: 'backup', label: 'Данные', Icon: HardDrive },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetAll,
  onExportBackup,
  onImportBackup,
  onSaveLinksAsDefault,
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity =
    !settings.enableAnimations || prefersReduced
      ? 'off'
      : settings.animationIntensity || 'playful';
  const shouldAnimate = effectiveIntensity !== 'off';
  const activeTheme = APP_THEMES[settings.theme] || APP_THEMES.sunny;

  const [activeShelf, setActiveShelf] = useState<SettingsShelf>('appearance');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [linksSavedNotice, setLinksSavedNotice] = useState(false);
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [newCustomUrl, setNewCustomUrl] = useState('');
  const [editingColorSubject, setEditingColorSubject] = useState<string>(
    KNOWN_SUBJECTS[0]
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [newChecklistLabel, setNewChecklistLabel] = useState('');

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

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PosterHeroHeader
        title="Настройки кабинета"
        badgeText={`${settings.className} · Оформление`}
        frameColorHex={activeTheme.frameOuterHex}
        animationIntensity={effectiveIntensity}
        compact
      />

      <PosterFrame
        frameColorHex={activeTheme.frameOuterHex}
        borderStyle={settings.borderStyle}
        innerClassName="p-5 sm:p-8"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div>
            <h2 className="font-display font-black text-xl sm:text-2xl text-[#0E2954] dark:text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300" />
              Параметры и дизайн
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475569] dark:text-slate-400">
              Выбирайте тему постера, силу анимаций, цвета предметов, девиз и чек-лист.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#F8FBFE] dark:bg-slate-800 border-2 border-[#1D4ED8]/35 dark:border-slate-700 text-[#0E2954] dark:text-white rounded-xl hover:bg-[#E5F6FE] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Печать
            </motion.button>
          </div>
        </div>

        {/* Organized Shelf Switcher Tabs */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-2xl">
          {SETTINGS_SHELVES.map(({ id, label, Icon }) => {
            const isActive = activeShelf === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveShelf(id)}
                className={`relative flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0E2954]'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0E2954] dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={shouldAnimate ? 'settings-shelf-pill' : undefined}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#FFE135] border border-[#0E2954]/25 shadow-xs"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4 shrink-0" />
                <span className="relative z-10 truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Animated Shelf Content */}
        <AnimatePresence mode="wait">
          {activeShelf === 'appearance' && (
            <motion.div
              key="shelf-appearance"
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
              transition={{ duration: 0.2 }}
              className="pt-6 space-y-6"
            >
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
                        onClick={() => onUpdateSettings({ theme: themeKey })}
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
                        onClick={() => onUpdateSettings({ borderStyle: item.id })}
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
                        onClick={() => onUpdateSettings({ cardShape: item.id })}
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
                        onClick={() => onUpdateSettings({ tableDensity: item.id })}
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
                        onClick={() => onUpdateSettings({ fontScale: item.id })}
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
                              onUpdateSettings({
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
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
              transition={{ duration: 0.2 }}
              className="pt-6 space-y-6"
            >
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
                          onUpdateSettings({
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
                        onClick={() => onUpdateSettings({ pomodoroWorkMins: mins })}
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
                    onChange={(e) => onUpdateSettings({ schoolName: e.target.value })}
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
                      onUpdateSettings({ duaTranslation: e.target.value })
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
                  onChange={(e) => onUpdateSettings({ studentQuote: e.target.value })}
                  placeholder="Напишите свой мотивирующий девиз..."
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STUDENT_QUOTES_PRESETS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({ studentQuote: q })}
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
                        onUpdateSettings({ [toggle.key]: e.target.checked })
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
                          onUpdateSettings({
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
                      onUpdateSettings({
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
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
              transition={{ duration: 0.2 }}
              className="pt-6 space-y-5"
            >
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
                      onUpdateSettings({ defaultMeetingUrl: e.target.value })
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
                        onUpdateSettings({ subjectLinks: updated });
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
                          onUpdateSettings({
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
                          href={lnk.url}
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
                            onUpdateSettings({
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
                      onUpdateSettings({
                        customLinks: [
                          ...(settings.customLinks || []),
                          {
                            id: `lnk-${Date.now()}`,
                            title: newCustomTitle.trim(),
                            url: formattedUrl,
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

          {activeShelf === 'backup' && (
            <motion.div
              key="shelf-backup"
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
              transition={{ duration: 0.2 }}
              className="pt-6 space-y-6"
            >
              <div>
                <h3 className="font-display font-extrabold text-lg text-[#0E2954] dark:text-white mb-2">
                  Резервная копия данных
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mb-4">
                  Сохраните домашние задания, чек-лист и настройки оформления в файл JSON или восстановите их на другом устройстве.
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
                    Скачать копию (JSON)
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
                  Сброс настроек по умолчанию
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mb-3">
                  Вернёт стандартную тему и оформление Класс 5М, а также очистит список домашних заданий на этом устройстве.
                </p>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-[#FCA5A5] text-[#DC2626] rounded-xl hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Сбросить всё к исходным
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FCA5A5]">
                    <span className="text-xs font-semibold text-[#991B1B] dark:text-red-300">
                      Точно сбросить все настройки?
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
        </AnimatePresence>
      </PosterFrame>
    </div>
  );
};
