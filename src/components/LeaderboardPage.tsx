import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Info, UserCheck, X } from 'lucide-react';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import {
  clearSpreadsheetCache,
  getCachedSheetValuesSync,
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
  loadSavedStudentName,
  MY_NAME_SYNC_EVENT,
  preloadSheetsInBatches,
  saveStudentName,
} from '../services/gradebookCache';
import { SheetTabInfo } from '../services/googleSheets';
import { filterClass5MSubjects } from '../utils/gradebookParser';
import { ClassLeaderboardView } from './ClassLeaderboardView';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';

interface LeaderboardPageProps {
  hasToken: boolean;
  frameColorHex: string;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({
  hasToken,
  frameColorHex,
  enableAnimations = true,
  animationIntensity = 'playful',
  borderStyle = 'poster',
}) => {
  const initialConfig = useMemo(() => loadSavedSheetConfig(), []);
  const [myStudentName, setMyStudentName] = useState<string>(() =>
    loadSavedStudentName()
  );
  const [subjectSheets, setSubjectSheets] = useState<SheetTabInfo[]>([]);
  const [sheetCacheMap, setSheetCacheMap] = useState<
    Record<string, string[][]>
  >({});
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hideSurnames, setHideSurnames] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    const onNameSync = (e: Event) => {
      const detailName = (e as CustomEvent<{ name?: string }>).detail?.name;
      setMyStudentName(detailName ?? loadSavedStudentName());
    };
    window.addEventListener(MY_NAME_SYNC_EVENT, onNameSync);
    return () => window.removeEventListener(MY_NAME_SYNC_EVENT, onNameSync);
  }, []);

  const handleSelectMyName = useCallback((name: string) => {
    setMyStudentName(name);
    saveStudentName(name);
  }, []);

  const loadLeaderboardData = useCallback(
    async (forceRefresh = false) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        if (forceRefresh) {
          clearSpreadsheetCache(initialConfig.spreadsheetId);
        }
        const meta = await getOrFetchSpreadsheetMeta(
          initialConfig.spreadsheetId,
          {
            useOAuth: hasToken,
            forceRefresh,
          }
        );
        const valid5MSheets = filterClass5MSubjects(meta.sheets);
        setSubjectSheets(valid5MSheets);

        if (valid5MSheets.length === 0) {
          setSheetCacheMap({});
          setProgress({ loaded: 0, total: 0 });
          return;
        }

        const cachedMap: Record<string, string[][]> = {};
        if (!forceRefresh) {
          for (const sheet of valid5MSheets) {
            const cached = getCachedSheetValuesSync(
              initialConfig.spreadsheetId,
              sheet.sheetId
            );
            if (cached) {
              cachedMap[String(sheet.sheetId)] = cached;
            }
          }
          if (Object.keys(cachedMap).length > 0) {
            setSheetCacheMap(cachedMap);
          }
        }

        const missing = forceRefresh
          ? valid5MSheets
          : valid5MSheets.filter((s) => !cachedMap[String(s.sheetId)]);

        if (missing.length === 0) {
          setProgress({
            loaded: valid5MSheets.length,
            total: valid5MSheets.length,
          });
          setLastUpdated(new Date());
          return;
        }

        const alreadyLoadedCount = valid5MSheets.length - missing.length;
        setProgress({
          loaded: alreadyLoadedCount,
          total: valid5MSheets.length,
        });

        const fetchedMap = await preloadSheetsInBatches(
          initialConfig.spreadsheetId,
          missing,
          {
            useOAuth: hasToken,
            forceRefresh,
            batchSize: 4,
            onProgress: (loaded) => {
              setProgress({
                loaded: alreadyLoadedCount + loaded,
                total: valid5MSheets.length,
              });
            },
          }
        );

        setSheetCacheMap((prev) => ({
          ...(forceRefresh ? {} : prev),
          ...cachedMap,
          ...fetchedMap,
        }));
        setLastUpdated(new Date());
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить таблицу лидеров.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [initialConfig.spreadsheetId, hasToken]
  );

  useEffect(() => {
    loadLeaderboardData(false);
  }, [loadLeaderboardData]);

  // Extract student names from the first loaded subject sheet for quick selection
  const studentNames = useMemo(() => {
    const firstSheet = subjectSheets[0];
    const rows = firstSheet ? sheetCacheMap[String(firstSheet.sheetId)] : null;
    if (!rows) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const row of rows) {
      const col0 = (row[0] || '').trim();
      const col1 = (row[1] || '').trim();
      const candidate = /^\d+$/.test(col0) && col1 ? col1 : col0;
      if (
        !candidate ||
        candidate.length < 3 ||
        /^(№|фио|ученик|итого|средний|всего|1 четверть|2 четверть|3 четверть|4 четверть|дата|урок)/i.test(
          candidate
        )
      ) {
        continue;
      }
      if (!seen.has(candidate)) {
        seen.add(candidate);
        names.push(candidate);
      }
    }
    return names.sort((a, b) => a.localeCompare(b, 'ru'));
  }, [subjectSheets, sheetCacheMap]);

  return (
    <div className="space-y-6">
      <PosterHeroHeader
        title="Топ класса 5М"
        badgeText="Класс 5М"
        subtitle={
          lastUpdated
            ? `Рейтинг по 7 предметам · обновлено в ${lastUpdated.toLocaleTimeString(
                'ru-RU',
                { hour: '2-digit', minute: '2-digit' }
              )}`
            : 'Рейтинг учеников по среднему баллу и выполнению ДЗ'
        }
        frameColorHex={frameColorHex}
        animationIntensity={animationIntensity}
        compact
      />

      {/* Shelf 1: Who am I + Clear explanation of rules */}
      <PosterFrame
        frameColorHex={frameColorHex}
        borderStyle={borderStyle}
        innerClassName="p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/60 border border-[#1D4ED8]/25 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
            </div>
            <div>
              <div className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-white">
                Найти себя в топе класса 5М
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Выберите своё имя — сразу покажем ваше место и сколько осталось до Топ-3.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto min-w-0">
            <select
              value={myStudentName}
              onChange={(e) => handleSelectMyName(e.target.value)}
              aria-label="Выберите себя в списке класса"
              className="flex-1 min-w-0 md:flex-none md:min-w-[230px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0E2954] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
            >
              <option value="">Выберите ученика...</option>
              {studentNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {myStudentName && (
              <button
                type="button"
                onClick={() => handleSelectMyName('')}
                className="p-2 rounded-xl text-[#64748B] hover:text-[#EF4444] cursor-pointer shrink-0"
                title="Сбросить выбранного ученика"
                aria-label="Сбросить выбор"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-800 flex items-start gap-2 text-xs text-[#475569] dark:text-slate-400">
          <Info className="w-4 h-4 text-[#0891D1] shrink-0 mt-0.5" />
          <span>
            <strong>Как считается «Балл топа»:</strong> учитываются оценки по всем 7 предметам класса 5М и процент сданных домашних заданий. Нажмите на любую строку таблицы, чтобы выбрать ученика.
          </span>
        </div>
      </PosterFrame>

      {errorMessage && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadLeaderboardData(true)}
            className="px-3 py-1.5 text-xs font-bold bg-[#991B1B] text-white rounded-xl cursor-pointer shrink-0"
          >
            Повторить
          </button>
        </div>
      )}

      {/* Shelf 2 & 3: Podium + Full Leaderboard */}
      <ClassLeaderboardView
        subjectSheets={subjectSheets}
        sheetCacheMap={sheetCacheMap}
        myStudentName={myStudentName}
        onSelectMyName={handleSelectMyName}
        isLoading={isLoading}
        progress={progress}
        onRefresh={() => loadLeaderboardData(true)}
        hideSurnames={hideSurnames}
        onToggleHideSurnames={() => setHideSurnames((v) => !v)}
        enableAnimations={enableAnimations}
        animationIntensity={animationIntensity}
        borderStyle={borderStyle}
        frameColorHex={frameColorHex}
      />
    </div>
  );
};
