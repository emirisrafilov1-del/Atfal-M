import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Compass,
  Download,
  HelpCircle,
  Laptop,
  Lock,
  MonitorDown,
  MoreHorizontal,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

const DISMISS_KEY = 'atfal_5m_pwa_banner_dismissed_v1';

export type InstallPlatformTab = 'ios' | 'android' | 'pc';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlatform?: InstallPlatformTab;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  isOpen,
  onClose,
  initialPlatform,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [activePlatform, setActivePlatform] =
    useState<InstallPlatformTab>('ios');

  useEffect(() => {
    if (!isOpen) return;
    if (initialPlatform) {
      setActivePlatform(initialPlatform);
    } else if (isIOS) {
      setActivePlatform('ios');
    } else if (isAndroid) {
      setActivePlatform('android');
    } else {
      setActivePlatform('pc');
    }
  }, [isOpen, initialPlatform, isIOS, isAndroid]);

  if (!isOpen) return null;

  const tabs: Array<{
    id: InstallPlatformTab;
    label: string;
    subLabel: string;
    Icon: typeof Smartphone;
  }> = [
    {
      id: 'ios',
      label: 'iPhone / iPad',
      subLabel: 'Safari',
      Icon: Tablet,
    },
    {
      id: 'android',
      label: 'Android',
      subLabel: 'Chrome',
      Icon: Smartphone,
    },
    {
      id: 'pc',
      label: 'На ПК',
      subLabel: 'Windows / Mac',
      Icon: Laptop,
    },
  ];

  const modalBody = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#0E2954]/55 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[calc(100dvh-1.5rem)] flex flex-col p-1 sm:p-1.5 rounded-[1.6rem] sm:rounded-[2rem] border-[2.5px] border-[#1D4ED8] dark:border-slate-600 bg-[#FFE135] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
      >
        <div className="flex-1 min-h-0 flex flex-col rounded-[1.3rem] sm:rounded-[1.65rem] bg-white dark:bg-slate-900 border-[2.5px] sm:border-[3px] border-[#0E2954] dark:border-slate-700 overflow-hidden">
          {/* Modal Header */}
          <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-start justify-between gap-2.5 sm:gap-3 bg-[#FFFDF5] dark:bg-slate-900 shrink-0">
            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFE135] border-2 border-[#0E2954] flex items-center justify-center shrink-0 shadow-2xs">
                <Download className="w-5 h-5 text-[#0E2954]" />
              </div>
              <div className="min-w-0">
                <h3
                  id="install-modal-title"
                  className="font-display font-black text-base sm:text-xl text-[#0E2954] dark:text-white leading-tight break-words"
                >
                  Подробная установка приложения
                </h3>
                <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 mt-0.5 leading-snug">
                  Выбери своё устройство ниже и просто повтори шаги по порядку.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#0E2954] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Закрыть окно"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3 Big Platform Tabs */}
          <div className="px-3 pt-3 sm:px-6 sm:pt-3.5 shrink-0">
            <p className="text-[11px] font-bold text-[#475569] dark:text-slate-400 mb-1.5 px-1">
              1. Выбери, куда устанавливаешь:
            </p>
            <div
              role="tablist"
              aria-label="Выбор устройства для установки"
              className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700"
            >
              {tabs.map(({ id, label, subLabel, Icon }) => {
                const isActive = activePlatform === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActivePlatform(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl transition-all cursor-pointer min-w-0 ${
                      isActive
                        ? 'bg-[#FFE135] text-[#0E2954] border-2 border-[#0E2954] shadow-xs'
                        : 'text-[#475569] dark:text-slate-300 border-2 border-transparent hover:bg-white/80 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 max-w-full">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-[11px] min-[380px]:text-xs sm:text-sm font-black whitespace-nowrap leading-tight">
                        {label}
                      </span>
                    </div>
                    <span
                      className={`text-[9.5px] sm:text-[10px] font-bold whitespace-nowrap leading-tight ${
                        isActive
                          ? 'text-[#0E2954]/80'
                          : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      {subLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Detailed Instructions */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 sm:px-6 space-y-3.5">
            {isInstalled && (
              <div className="p-3.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border-2 border-[#6EE7B7] dark:border-emerald-700 flex items-center gap-2.5 text-xs sm:text-sm text-[#047857] dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  На этом устройстве «5М Школа» уже установлена! Ниже инструкция, если хочешь поставить ещё и на другое устройство.
                </span>
              </div>
            )}

            {/* ================= IPHONE / IPAD ================= */}
            {activePlatform === 'ios' && (
              <div className="space-y-3">
                {/* Visual Mini Safari Bar */}
                <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#CBD8E6] dark:border-slate-700 space-y-2">
                  <div className="text-[11px] font-extrabold text-[#475569] dark:text-slate-400 uppercase tracking-wide">
                    Как выглядит нужная кнопка в Safari:
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] truncate">
                      <Lock className="w-3.5 h-3.5 text-[#2BB656] shrink-0" />
                      <span className="truncate font-mono-tabular">atfal-m.pages.dev</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFE135] border-2 border-[#0E2954] text-xs font-black text-[#0E2954] shrink-0">
                      <Share className="w-3.5 h-3.5" />
                      <span>Вот эта кнопка</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    На <strong>iPhone</strong> она в самом <strong>низу посередине</strong> экрана. На <strong>iPad</strong> — в <strong>правом верхнем углу</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#E5F6FE] dark:bg-sky-950/50 border-2 border-[#93C5FD] dark:border-sky-800 flex items-start gap-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-sky-100">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-sky-900 border border-[#60A5FA] flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                  </div>
                  <div className="min-w-0 leading-relaxed">
                    <strong>Шаг 0 (проверь браузер):</strong> нужен синий значок{' '}
                    <strong>Safari</strong>. Если ты открыл сайт прямо внутри{' '}
                    <strong>WhatsApp</strong> или <strong>Telegram</strong>, сначала нажми внизу/сверху на значок компаса{' '}
                    <span className="inline-block px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-[#93C5FD] font-bold text-[11px]">
                      Открыть в Safari
                    </span>
                    .
                  </div>
                </div>

                <ol className="space-y-2.5">
                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#FFE135] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-[#0E2954] flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Нажми на кнопку «Поделиться»</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E5F6FE] dark:bg-sky-950 border border-[#1D4ED8]/40 text-xs font-extrabold text-[#1D4ED8] dark:text-sky-300">
                          <Share className="w-3.5 h-3.5" />
                          Квадрат со стрелкой ↑
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Откроется белое меню снизу (на iPhone) или окошко сверху справа (на iPad).
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#FFE135] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-[#0E2954] flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Пролистай список вниз и нажми</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-xs font-extrabold text-[#0E2954] dark:text-white">
                          <PlusSquare className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
                          На экран «Домой»
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Не нажимай на контакты или «Копировать» сверху — просто проведи пальцем по меню чуть ниже, пока не увидишь строчку с плюсиком <strong>«На экран “Домой”»</strong>.
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#2BB656] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-white flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Нажми справа сверху</span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-extrabold">
                          Добавить
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Название «5М Школа» менять не нужно — просто нажми синее слово <strong>«Добавить»</strong> в правом верхнем углу. Иконка школы сразу появится на экране!
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            )}

            {/* ================= ANDROID ================= */}
            {activePlatform === 'android' && (
              <div className="space-y-3">
                {isInstallable && !isInstalled && (
                  <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/35 border-2 border-[#F59E0B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-xs sm:text-sm text-[#0E2954] dark:text-amber-100">
                      <div className="font-black flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#D97706]" />
                        Быстрая установка готова!
                      </div>
                      <div className="text-xs text-[#475569] dark:text-amber-200/80 mt-0.5">
                        Нажми жёлтую кнопку — телефон сам установит приложение за 2 секунды.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={install}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-black bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                    >
                      <Download className="w-4 h-4" />
                      Установить сейчас
                    </button>
                  </div>
                )}

                {/* Visual Mini Chrome Android Bar */}
                <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#CBD8E6] dark:border-slate-700 space-y-2">
                  <div className="text-[11px] font-extrabold text-[#475569] dark:text-slate-400 uppercase tracking-wide">
                    Где находится меню в Google Chrome:
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] truncate">
                      <Lock className="w-3.5 h-3.5 text-[#2BB656] shrink-0" />
                      <span className="truncate font-mono-tabular">atfal-m.pages.dev</span>
                    </div>
                    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFE135] border-2 border-[#0E2954] text-xs font-black text-[#0E2954] shrink-0">
                      <MoreVertical className="w-3.5 h-3.5" />
                      <span>Три точки</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#E5F6FE] dark:bg-sky-950/50 border-2 border-[#93C5FD] dark:border-sky-800 text-xs sm:text-sm text-[#0E2954] dark:text-sky-100 leading-relaxed">
                  <strong>Шаг 0 (проверь браузер):</strong> нужен{' '}
                  <strong>Google Chrome</strong> (круглый разноцветный значок). Если ты открыл сайт внутри{' '}
                  <strong>Telegram</strong> или <strong>WhatsApp</strong>, нажми три точки сверху и выбери{' '}
                  <span className="inline-block px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-[#93C5FD] font-bold text-[11px]">
                    Открыть в Chrome
                  </span>
                  .
                </div>

                <ol className="space-y-2.5">
                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#FFE135] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-[#0E2954] flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Нажми на три точки в правом верхнем углу</span>
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-[#0E2954] dark:text-white">
                          <MoreVertical className="w-4 h-4" />
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Откроется длинный список действий в Google Chrome.
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#FFE135] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-[#0E2954] flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Выбери пункт</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 text-xs font-extrabold text-[#0E2954] dark:text-white">
                          <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300" />
                          Установить приложение
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Если вместо него написано <strong>«Добавить на гл. экран»</strong> — нажми на него, и телефон спросит: <strong>«Установить»</strong> или «Создать ярлык». Выбирай именно{' '}
                        <strong>«Установить»</strong>, чтобы приложение открывалось на весь экран!
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#2BB656] border-2 border-[#0E2954] font-mono-tabular font-black text-sm text-white flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="min-w-0 space-y-1.5 text-xs sm:text-sm text-[#0E2954] dark:text-slate-200">
                      <div className="font-black flex flex-wrap items-center gap-2">
                        <span>Нажми</span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-extrabold">
                          Установить
                        </span>
                        <span>и подожди 3 секунды</span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        Android установит «5М Школа» как настоящее приложение. Значок появится на главном экране и в общем списке программ!
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            )}

            {/* ================= PC (WINDOWS / MAC) ================= */}
            {activePlatform === 'pc' && (
              <div className="space-y-3">
                {isInstallable && !isInstalled && (
                  <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/35 border-2 border-[#F59E0B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-xs sm:text-sm text-[#0E2954] dark:text-amber-100">
                      <div className="font-black flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#D97706]" />
                        Самый простой способ — 1 кнопка!
                      </div>
                      <div className="text-xs text-[#475569] dark:text-amber-200/80 mt-0.5">
                        Нажми на жёлтую кнопку справа, а затем подтверди «Установить» в верхнем окошке браузера.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={install}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-black bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                    >
                      <MonitorDown className="w-4 h-4" />
                      Установить на ПК
                    </button>
                  </div>
                )}

                {/* Visual Mini Desktop Browser Address Bar */}
                <div className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#CBD8E6] dark:border-slate-700 space-y-2">
                  <div className="text-[11px] font-extrabold text-[#475569] dark:text-slate-400 uppercase tracking-wide">
                    Где искать кнопки в верхней строке браузера на компьютере:
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] truncate">
                      <Lock className="w-3.5 h-3.5 text-[#2BB656] shrink-0" />
                      <span className="truncate font-mono-tabular">atfal-m.pages.dev</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFE135] border-2 border-[#0E2954] text-[11px] font-black text-[#0E2954]"
                        title="Кнопка установки в строке адреса"
                      >
                        <MonitorDown className="w-3.5 h-3.5" />
                        <span className="hidden min-[400px]:inline">Установка</span>
                      </span>
                      <Star className="w-4 h-4 text-[#94A3B8]" />
                      <span
                        className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E5F6FE] dark:bg-sky-950 border border-[#1D4ED8]/40 text-[#1D4ED8] dark:text-sky-300"
                        title="Меню браузера"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    Смотри в <strong>правый верхний угол</strong> браузера: либо жёлтый значок рядом со звёздочкой <strong>☆</strong>, либо меню <strong>⋮</strong> / <strong>⋯</strong>.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {/* Chrome */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 space-y-2">
                    <div className="font-black text-xs sm:text-sm text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-[#FFE135] border border-[#0E2954] text-xs font-black text-[#0E2954]">
                        Google Chrome
                      </span>
                      <span>(Windows и Mac)</span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed pl-1">
                      <li>
                        <strong>1.</strong> Посмотри в правый конец строки адреса (сразу слева от звёздочки <strong>☆</strong>). Если там есть маленький значок экрана со стрелкой{' '}
                        <MonitorDown className="inline w-3.5 h-3.5 text-[#1D4ED8]" /> — нажми на него и нажми <strong>«Установить»</strong>.
                      </li>
                      <li>
                        <strong>2.</strong> Если такого значка нет: нажми на три точки{' '}
                        <strong className="inline-flex items-center px-1 rounded bg-white dark:bg-slate-900 border border-[#CBD8E6]">
                          <MoreVertical className="w-3 h-3" />
                        </strong>{' '}
                        в самом правом верхнем углу Chrome → наведи мышку на строку{' '}
                        <strong>«Трансляция, сохранение, публикация»</strong> (в старых версиях называется{' '}
                        <strong>«Сохранить и поделиться»</strong>).
                      </li>
                      <li>
                        <strong>3.</strong> В выпадающем списке нажми{' '}
                        <strong>«Установить страницу как приложение…»</strong> (или <strong>«Установить "5М Школа"…»</strong>) → нажми синюю кнопку{' '}
                        <strong>«Установить»</strong>.
                      </li>
                      <li>
                        <strong>4.</strong> Сразу откроется отдельное окно школы, а ярлык появится на <strong>Рабочем столе</strong> (Windows) или в <strong>Dock / Launchpad</strong> (Mac).
                      </li>
                    </ol>
                  </div>

                  {/* Edge */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 space-y-2">
                    <div className="font-black text-xs sm:text-sm text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-[#E5F6FE] border border-[#1D4ED8]/40 text-xs font-black text-[#1D4ED8]">
                        Microsoft Edge
                      </span>
                      <span>(Windows)</span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed pl-1">
                      <li>
                        <strong>1.</strong> В правой части строки адреса нажми на значок <strong>трёх квадратиков с плюсиком</strong> → <strong>«Установить»</strong>.
                      </li>
                      <li>
                        <strong>2.</strong> Или нажми три точки{' '}
                        <strong className="inline-flex items-center px-1 rounded bg-white dark:bg-slate-900 border border-[#CBD8E6]">
                          <MoreHorizontal className="w-3 h-3" />
                        </strong>{' '}
                        справа сверху → <strong>«Приложения»</strong> → <strong>«Установить этот сайт как приложение»</strong> → <strong>«Установить»</strong>.
                      </li>
                    </ol>
                  </div>

                  {/* Yandex */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 space-y-1.5">
                    <div className="font-black text-xs sm:text-sm text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-black text-[#991B1B]">
                        Яндекс Браузер
                      </span>
                    </div>
                    <p className="text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed">
                      Нажми кнопку меню <strong>≡</strong> в правом верхнем углу → <strong>«Дополнительно»</strong> → <strong>«Установить приложение»</strong> (или <strong>«Создать ярлык на рабочем столе»</strong>).
                    </p>
                  </div>

                  {/* Mac Safari */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#DCE8F5] dark:border-slate-700 space-y-1.5">
                    <div className="font-black text-xs sm:text-sm text-[#0E2954] dark:text-white flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] border border-[#38BDF8] text-xs font-black text-[#0369A1]">
                        Safari на Mac
                      </span>
                      <span>(MacBook / iMac)</span>
                    </div>
                    <p className="text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed">
                      Нажми кнопку{' '}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#CBD8E6] font-bold text-[#1D4ED8] dark:text-sky-300">
                        <Share className="w-3 h-3" /> Поделиться
                      </span>{' '}
                      справа от строки адреса → <strong>«Добавить в Dock…»</strong>. Либо в самом верху экрана нажми <strong>«Файл» → «Добавить в Dock…» → «Добавить»</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Troubleshooting Help Box */}
            <div className="p-3.5 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E2954] dark:text-white">
                <HelpCircle className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                <span>Что делать, если кнопки «Установить» нигде нет?</span>
              </div>
              <ul className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 space-y-1 list-disc pl-4 leading-relaxed">
                <li>
                  Проверь, что открыл сайт в обычном окне браузера (<strong>Chrome</strong> или <strong>Safari</strong>), а не в режиме «Инкогнито» и не внутри Telegram / WhatsApp.
                </li>
                <li>
                  Возможно, приложение <strong>уже установлено</strong>: тогда вместо «Установить» браузер показывает «Открыть в приложении» — проверь значок «5М Школа» на рабочем столе.
                </li>
                <li>
                  Ничего скачивать из App Store или Google Play не нужно — установка бесплатная и занимает пару секунд.
                </li>
              </ul>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-4 py-3 sm:px-6 border-t border-[#E2E8F0] dark:border-slate-800 bg-[#FFFDF5] dark:bg-slate-900 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-sm font-black text-[#0E2954] hover:brightness-95 cursor-pointer"
            >
              Понятно!
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalBody;
  return createPortal(modalBody, document.body);
};

export const PWAInstallBanner: React.FC<{ hidden?: boolean }> = ({
  hidden = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (hidden || isInstalled || dismissed) {
    return null;
  }

  const shouldShowBanner = isInstallable || isIOS || isAndroid;
  if (!shouldShowBanner) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      <div className="mb-5 w-full max-w-full min-w-0 overflow-hidden p-3 sm:px-4 rounded-2xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#1D4ED8]/70 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 no-print">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/70 border border-[#1D4ED8]/30 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-[#1D4ED8] dark:text-sky-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-white leading-tight break-words">
              Установите «5М Школа» как приложение
            </div>
            <div className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 leading-snug mt-0.5 break-words">
              {isInstallable
                ? 'Откроется на весь экран без адресной строки браузера и работает быстрее.'
                : isIOS
                ? 'Добавьте приложение на экран «Домой» в Safari за 2 нажатия.'
                : 'Устанавливается в Chrome как настоящее приложение (без панели браузера).'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0 self-end sm:self-auto">
          {isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Установить
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              {isIOS ? (
                <Share className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Как установить
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="p-2 rounded-xl text-[#64748B] hover:text-[#0E2954] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Скрыть предложение установки"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <InstallGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};

export const PWAInstallSettingsCard: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  return (
    <>
      <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/70 border border-[#1D4ED8]/25 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
            </div>
            <div>
              <h4 className="font-display font-extrabold text-sm text-[#0E2954] dark:text-white">
                Установить приложение на телефон, iPad или ПК
              </h4>
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                {isInstalled
                  ? 'Приложение уже установлено и работает в полноэкранном режиме.'
                  : 'Работает на iPhone/iPad (Safari), Android (Google Chrome) и компьютере.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCFCE7] text-[#166534] text-xs font-bold whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Установлено
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Установить сейчас
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 rounded-xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              Инструкция (iPhone / Android / ПК)
            </button>
          </div>
        </div>
      </div>

      <InstallGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-3 sm:left-4 right-3 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Нет интернета — показаны сохранённые данные</span>
    </div>
  );
};
