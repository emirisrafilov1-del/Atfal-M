import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Download,
  FileImage,
  Printer,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeStudentAchievements,
  renderReportCardPng,
  SubjectSummaryRecord,
  summarizeStudentRecords,
} from '../utils/studentAnalytics';

interface ReportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  quarterLabel: string;
  records: SubjectSummaryRecord[];
  frameColorHex?: string;
  enableAnimations?: boolean;
}

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  isOpen,
  onClose,
  studentName,
  quarterLabel,
  records,
  frameColorHex = '#FFE135',
  enableAnimations = true,
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = enableAnimations && !prefersReduced;

  const [pngDataUrl, setPngDataUrl] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const achievements = useMemo(
    () => computeStudentAchievements(records),
    [records]
  );

  const totals = useMemo(() => summarizeStudentRecords(records), [records]);

  useEffect(() => {
    if (!isOpen) return;
    setSavedNotice(null);
    const dataUrl = renderReportCardPng({
      studentName: studentName || 'Ученик 5М класса',
      quarterLabel: quarterLabel || 'Текущая четверть',
      records,
      achievements,
      generatedAt: new Date(),
    });
    setPngDataUrl(dataUrl);
  }, [isOpen, studentName, quarterLabel, records, achievements]);

  const fileName = useMemo(() => {
    const safeName = (studentName || '5M')
      .trim()
      .replace(/[^a-zA-Zа-яА-ЯёЁ0-9_-]+/g, '_');
    const today = new Date().toISOString().slice(0, 10);
    return `Otchet_5M_${safeName}_${today}.png`;
  }, [studentName]);

  const handleDownloadPng = () => {
    if (!pngDataUrl) return;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSavedNotice('Карточка сохранена как PNG-изображение!');
  };

  const handleShareToIpadPhotos = async () => {
    if (!pngDataUrl) return;
    setIsSharing(true);
    try {
      const response = await fetch(pngDataUrl);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `Отчёт 5М — ${studentName || 'Ученик'}`,
          text: `Успеваемость ${studentName || '5М'} · Средний балл ${
            totals.overallAvg !== null ? totals.overallAvg.toFixed(2) : '—'
          }`,
          files: [file],
        });
        setSavedNotice('Открыто системное меню iPad (выберите «Сохранить изображение»)');
      } else {
        handleDownloadPng();
      }
    } catch (err) {
      // User cancelled share or browser blocked file share -> fallback download if non-abort
      if (!(err instanceof Error && err.name === 'AbortError')) {
        handleDownloadPng();
      }
    } finally {
      setIsSharing(false);
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={shouldAnimate ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={shouldAnimate ? { opacity: 0 } : undefined}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5 bg-[#0E2954]/55 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={shouldAnimate ? { opacity: 0, scale: 0.95, y: 12 } : false}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldAnimate ? { opacity: 0, scale: 0.96, y: 8 } : undefined}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col p-1 sm:p-1.5 rounded-[1.6rem] sm:rounded-[2rem] border-[2.5px] border-[#1D4ED8] shadow-2xl"
            style={{ backgroundColor: frameColorHex }}
          >
            <div className="min-h-0 bg-white dark:bg-slate-900 border-[2.5px] sm:border-[3px] border-[#0E2954] dark:border-slate-700 rounded-[1.3rem] sm:rounded-[1.6rem] p-4 sm:p-6 flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DCE8F5] dark:border-slate-800 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#FFF4C2] dark:bg-amber-950/60 border border-[#0E2954]/20 flex items-center justify-center shrink-0">
                    <FileImage className="w-5 h-5 text-[#0E2954] dark:text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-black text-lg sm:text-xl text-[#0E2954] dark:text-white truncate">
                      Карточка-отчёт для iPad
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-slate-400 truncate">
                      {studentName || 'Ученик 5М'} · {quarterLabel} ·{' '}
                      {new Date().toLocaleDateString('ru-RU')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Закрыть отчёт"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Action Buttons Bar */}
              <div className="py-3 flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleShareToIpadPhotos}
                  disabled={!pngDataUrl || isSharing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-extrabold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4" />
                  Сохранить в Фото (iPad)
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!pngDataUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold bg-[#112A56] dark:bg-sky-600 text-white rounded-xl hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Скачать PNG
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-[#0E2954] dark:text-slate-200 rounded-xl hover:bg-[#EEF6FC] cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Печать
                </button>
              </div>

              {savedNotice && (
                <div className="mb-3 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-xs font-semibold flex items-center gap-2 shrink-0">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Scrollable iPad-Ready PNG Image Preview */}
              <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#F1F5F9] dark:bg-slate-950 border border-[#DCE8F5] dark:border-slate-800 p-2 sm:p-3">
                {pngDataUrl ? (
                  <img
                    src={pngDataUrl}
                    alt={`Карточка-отчёт — ${studentName}`}
                    className="w-full h-auto rounded-xl shadow-md select-auto"
                  />
                ) : (
                  <div className="h-72 flex items-center justify-center text-sm text-[#64748B]">
                    Создаём карточку-отчёт...
                  </div>
                )}
              </div>

              <div className="pt-3 flex items-center gap-2 text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
                <span>
                  Совет для iPad: нажмите «Сохранить в Фото (iPad)» или зажмите пальцем саму картинку выше → «Сохранить в Фото».
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
