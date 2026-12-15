import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

const DISMISS_KEY = 'atfal_5m_pwa_banner_dismissed_v1';

export const PWAInstallBanner: React.FC = () => {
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

  if (isInstalled || dismissed) {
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
      <div className="mb-5 p-3.5 sm:px-4 rounded-2xl bg-[#FFFDF5] dark:bg-slate-900 border-2 border-[#1D4ED8]/70 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/70 border border-[#1D4ED8]/30 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#0E2954] dark:text-white leading-tight">
              Установите «5М Школа» как приложение на телефон
            </div>
            <div className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 leading-snug mt-0.5">
              {isInstallable
                ? 'Откроется на весь экран без адресной строки браузера и работает быстрее.'
                : isIOS
                ? 'Добавьте приложение на экран «Домой» в Safari за 2 нажатия.'
                : 'Устанавливается в Chrome как настоящее приложение (без панели браузера).'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          {isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Установить приложение
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              {isIOS ? (
                <Share className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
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

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E2954]/45 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border-2 border-[#1D4ED8] dark:border-slate-700 p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-black text-lg text-[#0E2954] dark:text-white">
                  {isIOS
                    ? 'Установка на iPhone / iPad'
                    : 'Установка на Android (Chrome)'}
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                  Приложение откроется на весь экран и появится в списке программ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-xl text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Закрыть"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs sm:text-sm text-[#334E7B] dark:text-slate-300">
                <li>
                  1. Нажмите кнопку <strong>«Поделиться»</strong> внизу экрана
                  Safari.
                </li>
                <li>
                  2. Прокрутите список вниз и нажмите{' '}
                  <strong>«На экран “Домой”»</strong>.
                </li>
                <li>
                  3. Нажмите <strong>«Добавить»</strong> в правом верхнем углу.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs sm:text-sm text-[#334E7B] dark:text-slate-300">
                <li>
                  1. Нажмите на три точки <strong>⋮</strong> в правом верхнем углу
                  Google Chrome.
                </li>
                <li>
                  2. Выберите пункт <strong>«Установить приложение»</strong> (или{' '}
                  <strong>«Добавить на главный экран» → «Установить»</strong>).
                </li>
                <li>
                  3. Если открыто внутри другого приложения, сначала откройте
                  ссылку именно в самом браузере <strong>Chrome</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#FFE135] border-2 border-[#0E2954] text-xs font-extrabold text-[#0E2954] cursor-pointer"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const PWAInstallSettingsCard: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  return (
    <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/70 border border-[#1D4ED8]/25 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
          </div>
          <div>
            <h4 className="font-display font-extrabold text-sm text-[#0E2954] dark:text-white">
              Установить приложение на телефон или компьютер
            </h4>
            <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
              {isInstalled
                ? 'Приложение уже установлено и работает в полноэкранном режиме.'
                : 'Поддерживается установка в Google Chrome на Android и Safari на iPhone/iPad.'}
            </p>
          </div>
        </div>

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
      </div>

      {!isInstalled && !isInstallable && (
        <div className="text-xs text-[#334E7B] dark:text-slate-300 bg-white dark:bg-slate-900 rounded-xl p-3 border border-[#E2E8F0] dark:border-slate-700 leading-relaxed">
          {isIOS ? (
            <span>
              В Safari нажмите <strong>Поделиться</strong> →{' '}
              <strong>На экран «Домой»</strong>.
            </span>
          ) : (
            <span>
              В Google Chrome на Android откройте меню <strong>⋮</strong> (три
              точки справа сверху) и нажмите{' '}
              <strong>«Установить приложение»</strong>. Если ссылка была открыта
              во встроенном браузере WhatsApp/Telegram, сначала выберите{' '}
              <strong>«Открыть в Chrome»</strong>.
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Нет интернета — показаны сохранённые данные</span>
    </div>
  );
};
