import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  Download,
  ExternalLink,
  Eye,
  FileImage,
  GraduationCap,
  HelpCircle,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  NotebookTabs,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  appendSheetRow,
  AuthExpiredError,
  batchUpdateCells,
  colIndexToLetter,
  DEFAULT_SHEET_GID,
  DEFAULT_SPREADSHEET_ID,
  DEFAULT_SPREADSHEET_URL,
  parseSpreadsheetInput,
  PendingCellChange,
  SheetsApiError,
  SheetTabInfo,
  SpreadsheetMetadata,
} from '../services/googleSheets';
import {
  clearSpreadsheetCache,
  getOrFetchSheetValues,
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
  loadSavedStudentName,
  MY_NAME_SYNC_EVENT,
  preloadSheetsInBatches,
  saveStudentName,
  SHEET_URL_STORAGE_KEY,
} from '../services/gradebookCache';
import {
  calculateTargetAdvice,
  classifyCellKind,
  extractNumericGrades,
  filterClass5MSubjects,
  FINAL_QUARTER_META,
  FinalQuarterKey,
  FinalQuarterValues,
  getGradeChipStyle,
  hasAbsenceMark,
  isClass5MSubject,
  isDoneHwMark,
  isMissedHwMark,
  parseFinalGradesData,
  parseNumericAverage,
  parseSheetLayout,
  SheetSection,
  summarizeMarks,
} from '../utils/gradebookParser';
import {
  buildStudentSubjectRecords,
  computeStudentAchievements,
  SubjectSummaryRecord,
} from '../utils/studentAnalytics';
import { AnimationIntensity, BorderStyle } from '../data/schoolData';
import { AppHelpModal } from './AppHelpModal';
import { GradebookDiaryView } from './GradebookDiaryView';
import { GoogleSignInButton } from './GoogleSignInButton';
import { NotebookAchievements } from './NotebookAchievements';
import { PosterFrame, PosterHeroHeader } from './PosterHeader';
import { ReportCardModal } from './ReportCardModal';

type GradebookMode = 'subjects' | 'diary' | 'final';

interface GradebookViewProps {
  user: User | null;
  hasToken: boolean;
  isLoggingIn: boolean;
  onLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onAuthExpired: () => void;
  authNotice?: string | null;
  subjectHint?: string | null;
  onClearSubjectHint?: () => void;
  onOpenLeaderboard?: () => void;
  frameColorHex: string;
  enableAnimations?: boolean;
  animationIntensity?: AnimationIntensity;
  borderStyle?: BorderStyle;
}

type SortMode = 'sheet' | 'name' | 'avg-desc' | 'avg-asc';
type GpaFilter = 'all' | 'honor' | 'good' | 'attention';
type TableDisplayMode = 'table' | 'cards';
type ColumnFilterMode = 'all' | 'grades' | 'hw';
type ModalEntryFilter = 'all' | 'grade' | 'hw' | 'absent';

export const GradebookView: React.FC<GradebookViewProps> = ({
  user,
  hasToken,
  isLoggingIn,
  onLogin,
  onLogout,
  onAuthExpired,
  authNotice,
  subjectHint,
  onClearSubjectHint,
  onOpenLeaderboard,
  frameColorHex,
  enableAnimations = true,
  animationIntensity = 'playful',
  borderStyle = 'poster',
}) => {
  const prefersReduced = useReducedMotion();
  const effectiveIntensity: AnimationIntensity = enableAnimations
    ? animationIntensity
    : 'off';
  const shouldAnimate = effectiveIntensity !== 'off' && !prefersReduced;

  const initialSheetConfig = useMemo(() => loadSavedSheetConfig(), []);

  const [gradebookMode, setGradebookMode] = useState<GradebookMode>('subjects');
  const [tableDisplayMode, setTableDisplayMode] =
    useState<TableDisplayMode>('table');
  const [columnFilter, setColumnFilter] = useState<ColumnFilterMode>('all');
  const [showDatesInMyStrip, setShowDatesInMyStrip] = useState(true);
  const [pinMyRowTop, setPinMyRowTop] = useState(true);

  const [spreadsheetInput, setSpreadsheetInput] = useState(
    initialSheetConfig.url
  );
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState(
    initialSheetConfig.spreadsheetId
  );
  const [targetGid, setTargetGid] = useState<number | null>(
    initialSheetConfig.gid
  );
  const [showToolsShelf, setShowToolsShelf] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [isLoadingRating, setIsLoadingRating] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [showTeacherPanel, setShowTeacherPanel] = useState(false);
  const [showAuthHelp, setShowAuthHelp] = useState(false);
  const [showAnalyticsShelf, setShowAnalyticsShelf] = useState(false);
  const [finalQuarter, setFinalQuarter] = useState<FinalQuarterKey>('q1');
  const [showAllFinalSubjects, setShowAllFinalSubjects] = useState(false);
  const [useRawFinalTable, setUseRawFinalTable] = useState(false);

  // Simulator state for "Мои оценки" & Report Card Modal
  const [showMySim, setShowMySim] = useState(false);
  const [mySimGrades, setMySimGrades] = useState<number[]>([]);
  const [modalEntryFilter, setModalEntryFilter] =
    useState<ModalEntryFilter>('all');
  const [modalSimGrades, setModalSimGrades] = useState<number[]>([]);

  const [myStudentName, setMyStudentName] = useState<string>(() =>
    loadSavedStudentName()
  );

  useEffect(() => {
    const onNameSync = (e: Event) => {
      const detailName = (e as CustomEvent<{ name?: string }>).detail?.name;
      setMyStudentName(detailName ?? loadSavedStudentName());
    };
    window.addEventListener(MY_NAME_SYNC_EVENT, onNameSync);
    return () => window.removeEventListener(MY_NAME_SYNC_EVENT, onNameSync);
  }, []);

  const handleSelectMyName = (name: string) => {
    setMyStudentName(name);
    setMySimGrades([]);
    saveStudentName(name);
  };

  const [meta, setMeta] = useState<SpreadsheetMetadata | null>(null);
  const [activeSheetTitle, setActiveSheetTitle] = useState<string>('');
  const [serverRows, setServerRows] = useState<string[][]>([]);
  const [draftRows, setDraftRows] = useState<string[][]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [manualHeaderRowIdx, setManualHeaderRowIdx] = useState<number | null>(
    null
  );

  // Client-side sheet cache for instant switching & "Мой дневник" aggregation
  const sheetCacheRef = useRef<Record<string, string[][]>>({});
  const [sheetCacheMap, setSheetCacheMap] = useState<
    Record<string, string[][]>
  >({});

  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [isLoadingValues, setIsLoadingValues] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('sheet');
  const [gpaFilter, setGpaFilter] = useState<GpaFilter>('all');
  const [selectedStudentRowIdx, setSelectedStudentRowIdx] = useState<
    number | null
  >(null);

  const [editingCell, setEditingCell] = useState<{
    rowIndex: number;
    colIndex: number;
    value: string;
    rowLabel: string;
    colLabel: string;
  } | null>(null);

  const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);
  const [pendingRefreshTab, setPendingRefreshTab] = useState<string | null>(
    null
  );
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState(() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}.${mm}`;
  });
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');

  const isTeacherMode = hasToken;

  const getCachedOrFetchSheet = useCallback(
    async (sheet: SheetTabInfo, forceRefresh = false): Promise<string[][]> => {
      const key = String(sheet.sheetId);
      if (!forceRefresh && sheetCacheRef.current[key]) {
        return sheetCacheRef.current[key];
      }
      const values = await getOrFetchSheetValues(activeSpreadsheetId, sheet, {
        useOAuth: isTeacherMode,
        forceRefresh,
      });

      sheetCacheRef.current = { ...sheetCacheRef.current, [key]: values };
      setSheetCacheMap((prev) => ({ ...prev, [key]: values }));
      return values;
    },
    [activeSpreadsheetId, isTeacherMode]
  );

  const loadSheetValues = useCallback(
    async (
      sheetId: string,
      tabTitle: string,
      tabGid: number,
      useOAuth: boolean,
      options?: { forceRefresh?: boolean; preferredQuarterLabel?: string }
    ) => {
      const cacheKey = String(tabGid);
      const cached =
        !options?.forceRefresh && sheetId === activeSpreadsheetId
          ? sheetCacheRef.current[cacheKey]
          : undefined;

      if (cached) {
        setServerRows(cached);
        setDraftRows(cached.map((r) => [...r]));
        setErrorMessage(null);
        setManualHeaderRowIdx(null);

        const layout = parseSheetLayout(cached);
        if (options?.preferredQuarterLabel) {
          const preferred = layout.sections.find(
            (s) =>
              s.label.toLowerCase() ===
              options.preferredQuarterLabel?.toLowerCase()
          );
          if (preferred) {
            setActiveSectionId(preferred.id);
            return;
          }
        }
        const withGrades = [...layout.sections]
          .reverse()
          .find((s) => s.hasGrades);
        setActiveSectionId(
          withGrades?.id || layout.sections[0]?.id || 'main'
        );
        return;
      }

      setIsLoadingValues(true);
      setErrorMessage(null);
      setManualHeaderRowIdx(null);
      try {
        const values = await getOrFetchSheetValues(
          sheetId,
          { sheetId: tabGid, title: tabTitle, rowCount: 100, columnCount: 26 },
          { useOAuth, forceRefresh: options?.forceRefresh }
        );

        sheetCacheRef.current = {
          ...sheetCacheRef.current,
          [cacheKey]: values,
        };
        setSheetCacheMap((prev) => ({ ...prev, [cacheKey]: values }));

        setServerRows(values);
        setDraftRows(values.map((r) => [...r]));
        setLastSyncedAt(new Date());

        const layout = parseSheetLayout(values);
        if (options?.preferredQuarterLabel) {
          const preferred = layout.sections.find(
            (s) =>
              s.label.toLowerCase() ===
              options.preferredQuarterLabel?.toLowerCase()
          );
          if (preferred) {
            setActiveSectionId(preferred.id);
            return;
          }
        }
        const withGrades = [...layout.sections]
          .reverse()
          .find((s) => s.hasGrades);
        setActiveSectionId(
          withGrades?.id || layout.sections[0]?.id || 'main'
        );
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          onAuthExpired();
        } else if (err instanceof SheetsApiError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage('Не удалось загрузить данные листа.');
        }
      } finally {
        setIsLoadingValues(false);
      }
    },
    [onAuthExpired, activeSpreadsheetId]
  );

  const loadSpreadsheet = useCallback(
    async (
      sheetId: string,
      preferredGid: number | null,
      useOAuth: boolean
    ) => {
      setIsLoadingMeta(true);
      setErrorMessage(null);
      sheetCacheRef.current = {};
      setSheetCacheMap({});
      try {
        const fetchedMeta = await getOrFetchSpreadsheetMeta(sheetId, {
          useOAuth,
        });
        setMeta(fetchedMeta);

        const valid5MSheets = filterClass5MSubjects(fetchedMeta.sheets);
        let initialTab = valid5MSheets[0] || fetchedMeta.sheets[0];
        if (subjectHint) {
          const hintMatch =
            valid5MSheets.find((s) =>
              s.title.toLowerCase().includes(subjectHint.toLowerCase())
            ) ||
            fetchedMeta.sheets.find((s) =>
              s.title.toLowerCase().includes(subjectHint.toLowerCase())
            );
          if (hintMatch) {
            initialTab = hintMatch;
          }
        } else if (preferredGid !== null) {
          const gidMatch = fetchedMeta.sheets.find(
            (s) => s.sheetId === preferredGid
          );
          if (
            gidMatch &&
            (isClass5MSubject(gidMatch.title) || /итогов/i.test(gidMatch.title))
          ) {
            initialTab = gidMatch;
          }
        }

        if (initialTab) {
          setActiveSheetTitle(initialTab.title);
          await loadSheetValues(
            sheetId,
            initialTab.title,
            initialTab.sheetId,
            useOAuth,
            { forceRefresh: false }
          );
        }
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          onAuthExpired();
        } else if (err instanceof SheetsApiError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage('Ошибка загрузки таблицы.');
        }
      } finally {
        setIsLoadingMeta(false);
      }
    },
    [loadSheetValues, onAuthExpired, subjectHint]
  );

  useEffect(() => {
    if (activeSpreadsheetId) {
      loadSpreadsheet(activeSpreadsheetId, targetGid, isTeacherMode);
    }
  }, [activeSpreadsheetId, targetGid, isTeacherMode, loadSpreadsheet]);

  useEffect(() => {
    if (subjectHint && meta) {
      const match = meta.sheets.find((s) =>
        s.title.toLowerCase().includes(subjectHint.toLowerCase())
      );
      if (match) {
        setGradebookMode(/итогов/i.test(match.title) ? 'final' : 'subjects');
        if (match.title !== activeSheetTitle) {
          setActiveSheetTitle(match.title);
          loadSheetValues(
            activeSpreadsheetId,
            match.title,
            match.sheetId,
            isTeacherMode
          );
        }
      }
    }
  }, [
    subjectHint,
    meta,
    activeSheetTitle,
    activeSpreadsheetId,
    isTeacherMode,
    loadSheetValues,
  ]);

  const parsedLayout = useMemo(() => parseSheetLayout(draftRows), [draftRows]);

  const parsedFinalGrades = useMemo(
    () => parseFinalGradesData(draftRows, activeSheetTitle),
    [draftRows, activeSheetTitle]
  );

  const isFinalTableMode = Boolean(parsedFinalGrades) && !useRawFinalTable;

  useEffect(() => {
    if (!parsedFinalGrades) return;
    const latestOpen = [...FINAL_QUARTER_META]
      .reverse()
      .find((q) => parsedFinalGrades.quarterAvailability[q.key]);
    if (latestOpen) {
      setFinalQuarter(latestOpen.key);
    } else {
      setFinalQuarter('q1');
    }
  }, [parsedFinalGrades]);

  const activeSection = useMemo<SheetSection>(() => {
    const found = parsedLayout.sections.find((s) => s.id === activeSectionId);
    const base = found || parsedLayout.sections[0] || {
      id: 'main',
      label: 'Таблица',
      dateHeaderRowIdx: null,
      headerRowIdx: 0,
      startRowIdx: 1,
      endRowIdx: Math.max(draftRows.length - 1, 0),
      hasGrades: true,
    };
    if (manualHeaderRowIdx !== null) {
      return {
        ...base,
        headerRowIdx: manualHeaderRowIdx,
        startRowIdx: manualHeaderRowIdx + 1,
      };
    }
    return base;
  }, [parsedLayout, activeSectionId, draftRows.length, manualHeaderRowIdx]);

  const headerRowIndex = activeSection.headerRowIdx;
  const dateHeaderRowIndex = activeSection.dateHeaderRowIdx;

  const allBodyRows = useMemo(() => {
    const indices: number[] = [];
    const maxR = Math.min(activeSection.endRowIdx, draftRows.length - 1);
    for (let r = activeSection.startRowIdx; r <= maxR; r++) {
      const row = draftRows[r] || [];
      const hasAnyContent = row.some((c) => c && c.trim().length > 0);
      if (!hasAnyContent) continue;
      const firstCell = (row[0] || '').trim().toLowerCase();
      if (/^[1-4]\s*четверть/.test(firstCell)) continue;
      indices.push(r);
    }
    return indices;
  }, [draftRows, activeSection]);

  const rawMaxCol = useMemo(() => {
    let max = 0;
    const fromRow =
      dateHeaderRowIndex !== null ? dateHeaderRowIndex : headerRowIndex;
    const toRow = Math.min(activeSection.endRowIdx, draftRows.length - 1);
    for (let r = fromRow; r <= toRow; r++) {
      const len = (draftRows[r] || []).length;
      if (len > max) max = len;
    }
    return Math.max(max, 4);
  }, [draftRows, activeSection, headerRowIndex, dateHeaderRowIndex]);

  const rawHeaderRow = useMemo(() => {
    const raw = draftRows[headerRowIndex] || [];
    return Array.from({ length: rawMaxCol }, (_, i) => raw[i] ?? '');
  }, [draftRows, headerRowIndex, rawMaxCol]);

  const nameColIndex = useMemo(() => {
    const idx = rawHeaderRow.findIndex((h) =>
      /фио|ученик|имя|фамилия|student|name/i.test(h)
    );
    if (idx !== -1) return idx;
    if (rawHeaderRow[0]?.trim() === '№' && rawMaxCol > 1) return 1;
    const firstBody = draftRows[activeSection.startRowIdx] || [];
    if (/^\d+$/.test((firstBody[0] || '').trim()) && (firstBody[1] || '').trim()) {
      return 1;
    }
    return 0;
  }, [rawHeaderRow, rawMaxCol, draftRows, activeSection.startRowIdx]);

  const rawDateHeaderRow = useMemo(() => {
    if (dateHeaderRowIndex === null) return null;
    const raw = draftRows[dateHeaderRowIndex] || [];
    const filled: string[] = [];
    let current = '';
    for (let c = 0; c < rawMaxCol; c++) {
      const cell = (raw[c] ?? '').trim();
      if (cell) {
        current = cell;
        filled.push(cell);
      } else if (c > nameColIndex && current) {
        filled.push(current);
      } else {
        filled.push('');
      }
    }
    return filled;
  }, [draftRows, dateHeaderRowIndex, rawMaxCol, nameColIndex]);

  const visibleColIndices = useMemo(() => {
    let cutAtCol = rawMaxCol;
    for (let c = nameColIndex + 1; c < rawMaxCol; c++) {
      const hVal = (rawHeaderRow[c] || '').trim();
      const dVal = (draftRows[dateHeaderRowIndex ?? -1]?.[c] || '').trim();
      if (/фио\s*учащ/i.test(hVal) || /^уроки$/i.test(dVal)) {
        cutAtCol = Math.min(cutAtCol, c - 1);
        break;
      }
    }

    const cols: number[] = [];
    for (let c = 0; c < cutAtCol; c++) {
      if (c === 0 || c === nameColIndex) {
        cols.push(c);
        continue;
      }
      if (c < nameColIndex) {
        const hasVal =
          Boolean(rawHeaderRow[c]?.trim()) ||
          allBodyRows.some((r) => Boolean((draftRows[r]?.[c] || '').trim()));
        if (hasVal) cols.push(c);
        continue;
      }

      const colValues = allBodyRows.map((r) => (draftRows[r]?.[c] || '').trim());
      const anyStudentValue = colValues.some(Boolean);

      if (activeSection.isSummaryTable) {
        if (anyStudentValue) {
          cols.push(c);
        }
        continue;
      }

      const hasSubHeader = Boolean(rawHeaderRow[c]?.trim());
      const hasRawDateHeader = Boolean(
        dateHeaderRowIndex !== null &&
          (draftRows[dateHeaderRowIndex]?.[c] || '').trim()
      );

      if (!(anyStudentValue || (hasSubHeader && hasRawDateHeader))) {
        continue;
      }

      // Apply columnFilter ('all' | 'grades' | 'hw')
      if (columnFilter === 'grades') {
        const hasNumericGrade = colValues.some(
          (v) => extractNumericGrades([v]).length > 0
        );
        if (!hasNumericGrade) continue;
      } else if (columnFilter === 'hw') {
        const subHeaderLower = (rawHeaderRow[c] || '').toLowerCase();
        const isHwHeader = /дз|дом/.test(subHeaderLower);
        const hasHwMark = colValues.some(
          (v) => isDoneHwMark(v) || isMissedHwMark(v)
        );
        if (!isHwHeader && !hasHwMark) continue;
      }

      cols.push(c);
    }

    if (cols.length <= 2 && columnFilter === 'all') {
      return Array.from({ length: Math.min(rawMaxCol, 8) }, (_, i) => i);
    }
    return cols;
  }, [
    rawMaxCol,
    nameColIndex,
    rawHeaderRow,
    draftRows,
    dateHeaderRowIndex,
    allBodyRows,
    activeSection.isSummaryTable,
    columnFilter,
  ]);

  // All grade columns (unfiltered by columnFilter) for accurate GPA calculations
  const allDataColIndices = useMemo(() => {
    let cutAtCol = rawMaxCol;
    for (let c = nameColIndex + 1; c < rawMaxCol; c++) {
      const hVal = (rawHeaderRow[c] || '').trim();
      const dVal = (draftRows[dateHeaderRowIndex ?? -1]?.[c] || '').trim();
      if (/фио\s*учащ/i.test(hVal) || /^уроки$/i.test(dVal)) {
        cutAtCol = Math.min(cutAtCol, c - 1);
        break;
      }
    }
    const cols: number[] = [];
    for (let c = nameColIndex + 1; c < cutAtCol; c++) {
      if (allBodyRows.some((r) => Boolean((draftRows[r]?.[c] || '').trim()))) {
        cols.push(c);
      }
    }
    return cols;
  }, [rawMaxCol, nameColIndex, rawHeaderRow, draftRows, dateHeaderRowIndex, allBodyRows]);

  const pendingChanges = useMemo<PendingCellChange[]>(() => {
    if (!isTeacherMode) return [];
    const changes: PendingCellChange[] = [];
    const totalRows = Math.max(draftRows.length, serverRows.length);

    for (let r = 0; r < totalRows; r++) {
      const draftRow = draftRows[r] || [];
      const serverRow = serverRows[r] || [];
      const rowLen = Math.max(draftRow.length, serverRow.length);

      for (let c = 0; c < rowLen; c++) {
        const oldVal = serverRow[c] ?? '';
        const newVal = draftRow[c] ?? '';
        if (oldVal !== newVal) {
          const rowName =
            draftRow[nameColIndex]?.trim() ||
            serverRow[nameColIndex]?.trim() ||
            `Строка ${r + 1}`;
          const colName =
            rawHeaderRow[c]?.trim() || `Столбец ${colIndexToLetter(c)}`;
          changes.push({
            rowIndex: r,
            colIndex: c,
            oldValue: oldVal,
            newValue: newVal,
            rowLabel: rowName,
            colLabel: colName,
          });
        }
      }
    }
    return changes;
  }, [isTeacherMode, draftRows, serverRows, nameColIndex, rawHeaderRow]);

  const pendingChangeMap = useMemo(() => {
    const map = new Set<string>();
    for (const ch of pendingChanges) {
      map.add(`${ch.rowIndex}:${ch.colIndex}`);
    }
    return map;
  }, [pendingChanges]);

  const handleCellDraftUpdate = (
    rowIndex: number,
    colIndex: number,
    value: string
  ) => {
    setDraftRows((prev) => {
      const next = prev.map((r) => [...r]);
      while (next.length <= rowIndex) next.push([]);
      while (next[rowIndex].length <= colIndex) next[rowIndex].push('');
      next[rowIndex][colIndex] = value;
      return next;
    });
    setSyncNotice(null);
  };

  const handleConfirmSaveToSheets = async () => {
    if (!activeSheetTitle || pendingChanges.length === 0) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const { totalUpdatedCells } = await batchUpdateCells(
        activeSpreadsheetId,
        activeSheetTitle,
        pendingChanges
      );
      setShowSaveConfirmModal(false);
      setSyncNotice(
        `Синхронизировано с Google Таблицей (обновлено ячеек: ${totalUpdatedCells})`
      );
      await loadSheetValues(
        activeSpreadsheetId,
        activeSheetTitle,
        activeGid,
        true,
        { forceRefresh: true }
      );
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        setShowSaveConfirmModal(false);
        onAuthExpired();
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Не удалось сохранить изменения в Google Таблицу.'
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const activeGid = useMemo(() => {
    const found = meta?.sheets.find((s) => s.title === activeSheetTitle);
    return found?.sheetId ?? targetGid ?? DEFAULT_SHEET_GID;
  }, [meta, activeSheetTitle, targetGid]);

  const finalSheetTab = useMemo(
    () => meta?.sheets.find((s) => /итогов/i.test(s.title)) || null,
    [meta]
  );

  const regularSheets = useMemo(
    () => filterClass5MSubjects(meta?.sheets || []),
    [meta]
  );

  const ensureAllSubjectsCached = useCallback(
    async (forceRefresh = false) => {
      if (regularSheets.length === 0) return;
      const missing = forceRefresh
        ? regularSheets
        : regularSheets.filter((s) => !sheetCacheRef.current[String(s.sheetId)]);
      if (missing.length === 0) return;

      setIsLoadingRating(true);
      try {
        if (forceRefresh) {
          clearSpreadsheetCache(activeSpreadsheetId);
        }
        const loadedMap = await preloadSheetsInBatches(
          activeSpreadsheetId,
          missing,
          {
            useOAuth: isTeacherMode,
            forceRefresh,
            batchSize: 4,
          }
        );
        sheetCacheRef.current = { ...sheetCacheRef.current, ...loadedMap };
        setSheetCacheMap((prev) => ({ ...prev, ...loadedMap }));
      } finally {
        setIsLoadingRating(false);
      }
    },
    [regularSheets, activeSpreadsheetId, isTeacherMode]
  );

  const myMultiSubjectRecords = useMemo<SubjectSummaryRecord[]>(() => {
    if (!myStudentName || regularSheets.length === 0) return [];
    return buildStudentSubjectRecords(
      regularSheets,
      sheetCacheMap,
      myStudentName
    );
  }, [myStudentName, regularSheets, sheetCacheMap]);

  const myAchievements = useMemo(
    () => computeStudentAchievements(myMultiSubjectRecords),
    [myMultiSubjectRecords]
  );

  const handleOpenReportCardFromSubjects = async () => {
    await ensureAllSubjectsCached(false);
    setShowReportModal(true);
  };

  const handleSwitchTab = (
    tabTitle: string,
    gid: number,
    preferredQuarterLabel?: string
  ) => {
    const targetMode: GradebookMode = /итогов/i.test(tabTitle)
      ? 'final'
      : 'subjects';
    setGradebookMode(targetMode);

    if (tabTitle === activeSheetTitle && !preferredQuarterLabel) return;
    if (pendingChanges.length > 0 && tabTitle !== activeSheetTitle) {
      setPendingRefreshTab(tabTitle);
      return;
    }
    setActiveSheetTitle(tabTitle);
    setSyncNotice(null);
    setSelectedStudentRowIdx(null);
    loadSheetValues(activeSpreadsheetId, tabTitle, gid, isTeacherMode, {
      preferredQuarterLabel,
    });
  };

  const handleOpenMode = (mode: GradebookMode) => {
    setGradebookMode(mode);
    if (mode === 'final' && finalSheetTab) {
      if (activeSheetTitle !== finalSheetTab.title) {
        handleSwitchTab(finalSheetTab.title, finalSheetTab.sheetId);
      }
    } else if (mode === 'subjects' && /итогов/i.test(activeSheetTitle)) {
      const firstRegular = regularSheets[0];
      if (firstRegular) {
        handleSwitchTab(firstRegular.title, firstRegular.sheetId);
      }
    }
  };

  const handleRefreshClick = () => {
    if (pendingChanges.length > 0) {
      setPendingRefreshTab(activeSheetTitle);
      return;
    }
    clearSpreadsheetCache(activeSpreadsheetId);
    if (gradebookMode === 'diary') {
      sheetCacheRef.current = {};
      setSheetCacheMap({});
      return;
    }
    loadSheetValues(
      activeSpreadsheetId,
      activeSheetTitle,
      activeGid,
      isTeacherMode,
      { forceRefresh: true }
    );
  };

  const handleConfirmDiscardAndRefresh = () => {
    if (!pendingRefreshTab) return;
    const targetTitle = pendingRefreshTab;
    const found = meta?.sheets.find((s) => s.title === targetTitle);
    setPendingRefreshTab(null);
    setActiveSheetTitle(targetTitle);
    setSyncNotice(null);
    loadSheetValues(
      activeSpreadsheetId,
      targetTitle,
      found?.sheetId ?? activeGid,
      isTeacherMode,
      { forceRefresh: true }
    );
  };

  const handleAddColumn = () => {
    const title = newColumnTitle.trim();
    if (!title) return;
    let targetCol = rawHeaderRow.findIndex(
      (h, idx) => idx > nameColIndex && h.trim() === ''
    );
    if (targetCol === -1) targetCol = rawMaxCol;
    handleCellDraftUpdate(headerRowIndex, targetCol, title);
    setShowAddColumnModal(false);
  };

  const handleConfirmAddStudent = async () => {
    const trimmed = newStudentName.trim();
    if (!trimmed || !activeSheetTitle) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const rowValues = Array.from(
        { length: Math.max(nameColIndex + 1, 1) },
        () => ''
      );
      if (nameColIndex === 1 && rawHeaderRow[0]?.trim() === '№') {
        rowValues[0] = String(allBodyRows.length + 1);
      }
      rowValues[nameColIndex] = trimmed;

      await appendSheetRow(activeSpreadsheetId, activeSheetTitle, rowValues);
      setShowAddStudentModal(false);
      setNewStudentName('');
      setSyncNotice(`Ученик «${trimmed}» добавлен в Google Таблицу`);
      await loadSheetValues(
        activeSpreadsheetId,
        activeSheetTitle,
        activeGid,
        true,
        { forceRefresh: true }
      );
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        setShowAddStudentModal(false);
        onAuthExpired();
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Не удалось добавить строку ученика.'
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = spreadsheetInput.trim();
    const parsed = parseSpreadsheetInput(trimmed);
    if (!parsed.spreadsheetId) return;
    setActiveSpreadsheetId(parsed.spreadsheetId);
    setTargetGid(parsed.gid);
    try {
      localStorage.setItem(SHEET_URL_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage errors
    }
    setShowUrlEditor(false);
    setSyncNotice('Подключена выбранная Google Таблица');
  };

  const handleResetSheetUrl = () => {
    setSpreadsheetInput(DEFAULT_SPREADSHEET_URL);
    setActiveSpreadsheetId(DEFAULT_SPREADSHEET_ID);
    setTargetGid(DEFAULT_SHEET_GID);
    try {
      localStorage.removeItem(SHEET_URL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setShowUrlEditor(false);
    setSyncNotice('Возвращена стандартная таблица класса 5М');
  };

  const activeFinalSubjects = useMemo(() => {
    if (!parsedFinalGrades) return [];
    const pool = showAllFinalSubjects
      ? parsedFinalGrades.subjects
      : parsedFinalGrades.gradedSubjects;
    const only5M = pool.filter((s) => isClass5MSubject(s.name));
    return only5M.length > 0 ? only5M : pool;
  }, [parsedFinalGrades, showAllFinalSubjects]);

  const studentNamesList = useMemo(() => {
    if (isFinalTableMode && parsedFinalGrades) {
      return parsedFinalGrades.students.map((s) => ({
        rowIdx: s.rowIdx,
        name: s.name,
      }));
    }
    const names: Array<{ rowIdx: number; name: string }> = [];
    for (const r of allBodyRows) {
      const name = (draftRows[r]?.[nameColIndex] || '').trim();
      if (name && !/^(итого|средний|всего)/i.test(name)) {
        names.push({ rowIdx: r, name });
      }
    }
    return names;
  }, [
    isFinalTableMode,
    parsedFinalGrades,
    allBodyRows,
    draftRows,
    nameColIndex,
  ]);

  const classAnalytics = useMemo(() => {
    let totalGrades = 0;
    let gradeSum = 0;
    let honorStudents = 0;
    let absences = 0;
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0 };

    if (isFinalTableMode && parsedFinalGrades) {
      for (const stu of parsedFinalGrades.students) {
        const gradeCells = activeFinalSubjects.map(
          (subj) => stu.bySubject[subj.name]?.[finalQuarter] || ''
        );
        const nums = extractNumericGrades(gradeCells);
        totalGrades += nums.length;
        gradeSum += nums.reduce((a, b) => a + b, 0);
        for (const n of nums) {
          const rounded = Math.round(n);
          if (rounded >= 5) dist[5]++;
          else if (rounded === 4) dist[4]++;
          else if (rounded === 3) dist[3]++;
          else dist[2]++;
        }
        if (nums.length > 0) {
          const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
          if (avg >= 4.5) honorStudents++;
        }
      }
      return {
        studentCount: parsedFinalGrades.students.length,
        totalGrades,
        classAverage: totalGrades > 0 ? gradeSum / totalGrades : null,
        honorStudents,
        absences: 0,
        dist,
      };
    }

    for (const r of allBodyRows) {
      const row = draftRows[r] || [];
      const gradeCells = allDataColIndices.map((c) => row[c] ?? '');
      const nums = extractNumericGrades(gradeCells);
      totalGrades += nums.length;
      gradeSum += nums.reduce((a, b) => a + b, 0);
      for (const n of nums) {
        const rounded = Math.round(n);
        if (rounded >= 5) dist[5]++;
        else if (rounded === 4) dist[4]++;
        else if (rounded === 3) dist[3]++;
        else dist[2]++;
      }
      if (nums.length > 0) {
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        if (avg >= 4.5) honorStudents++;
      }
      for (const cell of gradeCells) {
        if (hasAbsenceMark(cell)) absences++;
      }
    }

    return {
      studentCount: allBodyRows.length,
      totalGrades,
      classAverage: totalGrades > 0 ? gradeSum / totalGrades : null,
      honorStudents,
      absences,
      dist,
    };
  }, [
    isFinalTableMode,
    parsedFinalGrades,
    activeFinalSubjects,
    finalQuarter,
    allBodyRows,
    draftRows,
    allDataColIndices,
  ]);

  const myStudentSummary = useMemo(() => {
    if (!myStudentName) return null;

    if (isFinalTableMode && parsedFinalGrades) {
      const stu = parsedFinalGrades.students.find(
        (s) => s.name.toLowerCase() === myStudentName.toLowerCase()
      );
      if (!stu) return { found: false as const, name: myStudentName };

      const gradeCells = activeFinalSubjects.map(
        (subj) => stu.bySubject[subj.name]?.[finalQuarter] || ''
      );
      const avg = parseNumericAverage(gradeCells);
      const counts = summarizeMarks(gradeCells);
      const advice = calculateTargetAdvice(gradeCells);
      const allGrades = activeFinalSubjects
        .map((subj) => ({
          label: subj.name,
          dateLabel: '',
          value: stu.bySubject[subj.name]?.[finalQuarter] || '',
          quarters: stu.bySubject[subj.name],
        }))
        .filter((item) => Boolean(item.value));

      return {
        found: true as const,
        rowIdx: stu.rowIdx,
        name: stu.name,
        avg,
        counts,
        advice,
        rawNumericGrades: extractNumericGrades(gradeCells),
        allGrades,
        finalSubjects: activeFinalSubjects.map((subj) => ({
          name: subj.name,
          value: stu.bySubject[subj.name]?.[finalQuarter] || '',
          quarters: stu.bySubject[subj.name] || {
            q1: '',
            q2: '',
            q3: '',
            q4: '',
            year: '',
          },
        })),
      };
    }

    const match = studentNamesList.find(
      (s) => s.name.toLowerCase() === myStudentName.toLowerCase()
    );
    if (!match) return { found: false as const, name: myStudentName };

    const row = draftRows[match.rowIdx] || [];
    const gradeCells = allDataColIndices.map((c) => row[c] ?? '');
    const avg = parseNumericAverage(gradeCells);
    const counts = summarizeMarks(gradeCells);
    const advice = calculateTargetAdvice(gradeCells);

    const allGrades: Array<{ label: string; dateLabel: string; value: string }> = [];
    for (const c of allDataColIndices) {
      const val = (row[c] ?? '').trim();
      if (!val) continue;
      const isOnlyHwMark =
        extractNumericGrades([val]).length === 0 &&
        (isDoneHwMark(val) || isMissedHwMark(val));
      if (isOnlyHwMark) continue;

      const dateStr = rawDateHeaderRow?.[c]?.trim() || '';
      const subStr = rawHeaderRow[c]?.trim() || '';
      const label =
        dateStr && subStr && dateStr !== subStr
          ? `${dateStr} · ${subStr}`
          : subStr || dateStr || colIndexToLetter(c);
      allGrades.push({
        label,
        dateLabel: dateStr || subStr,
        value: val,
      });
    }

    return {
      found: true as const,
      rowIdx: match.rowIdx,
      name: match.name,
      avg,
      counts,
      advice,
      rawNumericGrades: extractNumericGrades(gradeCells),
      allGrades,
      finalSubjects: null as Array<{
        name: string;
        value: string;
        quarters: FinalQuarterValues;
      }> | null,
    };
  }, [
    myStudentName,
    isFinalTableMode,
    parsedFinalGrades,
    activeFinalSubjects,
    finalQuarter,
    studentNamesList,
    draftRows,
    allDataColIndices,
    rawDateHeaderRow,
    rawHeaderRow,
  ]);

  const filteredFinalStudents = useMemo(() => {
    if (!isFinalTableMode || !parsedFinalGrades) return [];
    let list = parsedFinalGrades.students;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((stu) => {
        if (stu.name.toLowerCase().includes(q)) return true;
        return activeFinalSubjects.some((subj) =>
          (stu.bySubject[subj.name]?.[finalQuarter] || '')
            .toLowerCase()
            .includes(q)
        );
      });
    }

    if (gpaFilter !== 'all') {
      list = list.filter((stu) => {
        const avg = parseNumericAverage(
          activeFinalSubjects.map(
            (subj) => stu.bySubject[subj.name]?.[finalQuarter] || ''
          )
        );
        if (avg === null) return false;
        if (gpaFilter === 'honor') return avg >= 4.5;
        if (gpaFilter === 'good') return avg >= 3.5 && avg < 4.5;
        return avg < 3.5;
      });
    }

    if (sortMode !== 'sheet') {
      list = [...list].sort((a, b) => {
        if (sortMode === 'name') return a.name.localeCompare(b.name, 'ru');
        const avgA = parseNumericAverage(
          activeFinalSubjects.map(
            (s) => a.bySubject[s.name]?.[finalQuarter] || ''
          )
        );
        const avgB = parseNumericAverage(
          activeFinalSubjects.map(
            (s) => b.bySubject[s.name]?.[finalQuarter] || ''
          )
        );
        if (avgA === null && avgB === null) return 0;
        if (avgA === null) return 1;
        if (avgB === null) return -1;
        return sortMode === 'avg-desc' ? avgB - avgA : avgA - avgB;
      });
    }

    if (pinMyRowTop && myStudentName) {
      const myLower = myStudentName.toLowerCase();
      const idx = list.findIndex((s) => s.name.toLowerCase() === myLower);
      if (idx > 0) {
        list = [list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)];
      }
    }

    return list;
  }, [
    isFinalTableMode,
    parsedFinalGrades,
    searchQuery,
    gpaFilter,
    sortMode,
    activeFinalSubjects,
    finalQuarter,
    pinMyRowTop,
    myStudentName,
  ]);

  const bodyRowIndices = useMemo(() => {
    let filtered = allBodyRows;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((r) =>
        (draftRows[r] || []).some((c) => c.toLowerCase().includes(q))
      );
    }

    if (gpaFilter !== 'all') {
      filtered = filtered.filter((r) => {
        const row = draftRows[r] || [];
        const avg = parseNumericAverage(
          allDataColIndices.map((c) => row[c] ?? '')
        );
        if (avg === null) return false;
        if (gpaFilter === 'honor') return avg >= 4.5;
        if (gpaFilter === 'good') return avg >= 3.5 && avg < 4.5;
        return avg < 3.5;
      });
    }

    if (sortMode !== 'sheet') {
      filtered = [...filtered].sort((a, b) => {
        const rowA = draftRows[a] || [];
        const rowB = draftRows[b] || [];
        if (sortMode === 'name') {
          const nameA = (rowA[nameColIndex] || '').trim();
          const nameB = (rowB[nameColIndex] || '').trim();
          return nameA.localeCompare(nameB, 'ru');
        }
        const avgA = parseNumericAverage(
          allDataColIndices.map((c) => rowA[c] ?? '')
        );
        const avgB = parseNumericAverage(
          allDataColIndices.map((c) => rowB[c] ?? '')
        );
        if (avgA === null && avgB === null) return 0;
        if (avgA === null) return 1;
        if (avgB === null) return -1;
        return sortMode === 'avg-desc' ? avgB - avgA : avgA - avgB;
      });
    }

    if (pinMyRowTop && myStudentName) {
      const myLower = myStudentName.toLowerCase();
      const idx = filtered.findIndex(
        (r) => (draftRows[r]?.[nameColIndex] || '').trim().toLowerCase() === myLower
      );
      if (idx > 0) {
        filtered = [filtered[idx], ...filtered.slice(0, idx), ...filtered.slice(idx + 1)];
      }
    }

    return filtered;
  }, [
    allBodyRows,
    draftRows,
    searchQuery,
    gpaFilter,
    sortMode,
    nameColIndex,
    allDataColIndices,
    pinMyRowTop,
    myStudentName,
  ]);

  const handleExportCsv = () => {
    const csvRows =
      isFinalTableMode && parsedFinalGrades
        ? [
            [
              '№',
              'ФИО учащегося',
              ...activeFinalSubjects.map((s) => s.name),
              'Ср. балл',
            ],
            ...parsedFinalGrades.students.map((stu, idx) => {
              const cells = activeFinalSubjects.map(
                (s) => stu.bySubject[s.name]?.[finalQuarter] || ''
              );
              const avg = parseNumericAverage(cells);
              return [
                String(idx + 1),
                stu.name,
                ...cells,
                avg !== null ? avg.toFixed(2) : '',
              ];
            }),
          ]
        : [
            ...(rawDateHeaderRow
              ? [visibleColIndices.map((c) => rawDateHeaderRow[c] ?? '')]
              : []),
            visibleColIndices.map((c) => rawHeaderRow[c] ?? ''),
            ...allBodyRows.map((r) =>
              visibleColIndices.map((c) => draftRows[r]?.[c] ?? '')
            ),
          ];
    const csvText =
      '\uFEFF' +
      csvRows
        .map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeSheetTitle || 'journal'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const directSheetUrl = `https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}/edit#gid=${activeGid}`;

  const orderedStudentRowIds = useMemo(() => {
    if (isFinalTableMode) {
      return filteredFinalStudents.map((s) => s.rowIdx);
    }
    return bodyRowIndices;
  }, [isFinalTableMode, filteredFinalStudents, bodyRowIndices]);

  const selectedStudentData = useMemo(() => {
    if (selectedStudentRowIdx === null) return null;

    if (isFinalTableMode && parsedFinalGrades) {
      const stu = parsedFinalGrades.students.find(
        (s) => s.rowIdx === selectedStudentRowIdx
      );
      if (stu) {
        const gradeCells = activeFinalSubjects.map(
          (subj) => stu.bySubject[subj.name]?.[finalQuarter] || ''
        );
        const counts = summarizeMarks(gradeCells);
        const entries = activeFinalSubjects
          .map((subj) => {
            const val = stu.bySubject[subj.name]?.[finalQuarter] || '';
            return {
              colTitle: subj.name,
              value: val || '—',
              kind: 'grade' as const,
            };
          })
          .filter((e) => e.value !== '—' || showAllFinalSubjects);

        return {
          name: stu.name,
          entries,
          counts,
          average: parseNumericAverage(gradeCells),
          advice: calculateTargetAdvice(gradeCells),
          rawNumericGrades: extractNumericGrades(gradeCells),
        };
      }
    }

    const row = draftRows[selectedStudentRowIdx] || [];
    const name =
      row[nameColIndex]?.trim() || `Ученик #${selectedStudentRowIdx + 1}`;
    const entries: Array<{
      colTitle: string;
      value: string;
      kind: 'grade' | 'hw' | 'absent' | 'other';
    }> = [];
    const gradeCells = allDataColIndices.map((c) => row[c] ?? '');
    const counts = summarizeMarks(gradeCells);

    for (const c of allDataColIndices) {
      const val = (row[c] ?? '').trim();
      if (!val) continue;
      const dateStr = rawDateHeaderRow?.[c]?.trim();
      const subStr = rawHeaderRow[c]?.trim();
      const colTitle =
        dateStr && subStr && dateStr !== subStr
          ? `${dateStr} (${subStr})`
          : subStr || dateStr || colIndexToLetter(c);
      entries.push({ colTitle, value: val, kind: classifyCellKind(val) });
    }

    return {
      name,
      entries,
      counts,
      average: parseNumericAverage(gradeCells),
      advice: calculateTargetAdvice(gradeCells),
      rawNumericGrades: extractNumericGrades(gradeCells),
    };
  }, [
    selectedStudentRowIdx,
    isFinalTableMode,
    parsedFinalGrades,
    activeFinalSubjects,
    finalQuarter,
    showAllFinalSubjects,
    draftRows,
    nameColIndex,
    allDataColIndices,
    rawHeaderRow,
    rawDateHeaderRow,
  ]);

  const openStudentModal = (rowIdx: number) => {
    setModalEntryFilter('all');
    setModalSimGrades([]);
    setSelectedStudentRowIdx(rowIdx);
  };

  const stepSelectedStudent = (dir: -1 | 1) => {
    if (selectedStudentRowIdx === null || orderedStudentRowIds.length === 0)
      return;
    const pos = orderedStudentRowIds.indexOf(selectedStudentRowIdx);
    if (pos === -1) return;
    const nextPos =
      (pos + dir + orderedStudentRowIds.length) % orderedStudentRowIds.length;
    setModalSimGrades([]);
    setSelectedStudentRowIdx(orderedStudentRowIds[nextPos]);
  };

  const totalDistCount =
    classAnalytics.dist[5] +
    classAnalytics.dist[4] +
    classAnalytics.dist[3] +
    classAnalytics.dist[2];

  const mySimulatedAvg = useMemo(() => {
    if (!myStudentSummary || !myStudentSummary.found) return null;
    const combined = [...myStudentSummary.rawNumericGrades, ...mySimGrades];
    if (combined.length === 0) return null;
    return combined.reduce((a, b) => a + b, 0) / combined.length;
  }, [myStudentSummary, mySimGrades]);

  return (
    <div className="space-y-6">
      <PosterHeroHeader
        title={
          gradebookMode === 'diary'
            ? 'Мой дневник'
            : gradebookMode === 'final'
            ? 'Итоговые оценки'
            : 'Электронный журнал'
        }
        badgeText={
          gradebookMode === 'subjects' && activeSheetTitle
            ? `Класс 5М · ${activeSheetTitle}`
            : 'Класс 5М'
        }
        subtitle={
          meta?.title
            ? `${meta.title}${
                lastSyncedAt
                  ? ` · обновлено в ${lastSyncedAt.toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : ''
              }`
            : undefined
        }
        frameColorHex={frameColorHex}
        animationIntensity={effectiveIntensity}
        compact
      />

      {/* Gradebook Header + Primary Mode Bar */}
      <PosterFrame
        frameColorHex={frameColorHex}
        borderStyle={borderStyle}
        innerClassName="p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-slate-400">
              <span className="font-bold text-[#0E2954] dark:text-white">
                {meta?.title || 'Журнал Atfal School · 5М'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#0891D1]">
                {isTeacherMode ? (
                  <>
                    <Pencil className="w-3 h-3" />
                    Режим редактирования
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" />
                    Синхронизация с таблицей
                  </>
                )}
              </span>
              {lastSyncedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    Обновлено в{' '}
                    {lastSyncedAt.toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </>
              )}
            </div>

            {gradebookMode !== 'diary' && parsedLayout.metaLines.length > 0 && (
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                {parsedLayout.metaLines.slice(0, 2).join(' · ')}
              </p>
            )}

            {subjectHint && (
              <div className="mt-1.5 flex items-center gap-2 text-xs text-[#0891D1]">
                <span>Выбран предмет из расписания: {subjectHint}</span>
                {onClearSubjectHint && (
                  <button
                    type="button"
                    onClick={onClearSubjectHint}
                    className="underline hover:text-[#112A56] dark:hover:text-white cursor-pointer"
                  >
                    сбросить
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={handleRefreshClick}
              disabled={isLoadingValues || isLoadingMeta}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#112A56] dark:text-white bg-white dark:bg-slate-800 border border-[#112A56] dark:border-slate-600 rounded-xl hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isLoadingValues || isLoadingMeta ? 'animate-spin' : ''
                }`}
              />
              Обновить
            </motion.button>

            <motion.button
              type="button"
              whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
              onClick={() => setShowToolsShelf((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showToolsShelf
                  ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1]'
                  : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#112A56] dark:text-white hover:bg-[#EEF6FC]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Инструменты
              {showToolsShelf ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#E5F6FE] dark:bg-sky-950/60 border border-[#1D4ED8]/35 dark:border-sky-700 rounded-xl hover:bg-[#D5EFFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Подсказки
            </button>

            {isTeacherMode && (
              <>
                <button
                  type="button"
                  onClick={() => setShowSaveConfirmModal(true)}
                  disabled={pendingChanges.length === 0 || isSaving}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                    pendingChanges.length > 0
                      ? 'bg-[#2BB656] text-white hover:bg-[#239C48] cursor-pointer'
                      : 'bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Save className="w-4 h-4" />
                  Сохранить в таблицу
                  {pendingChanges.length > 0 && (
                    <span className="font-mono-tabular">
                      ({pendingChanges.length})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="p-2 rounded-xl text-[#475569] dark:text-slate-400 bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 hover:text-[#EF4444] cursor-pointer"
                  title={`Выйти (${user?.email || 'Google'})`}
                  aria-label="Выйти из Google"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Gradebook Primary Workspace Mode Switcher ("По предметам" / "Мой дневник" / "Итоговые оценки") */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-2xl">
          {(
            [
              {
                id: 'subjects' as GradebookMode,
                label: 'По предметам',
                subtitle: 'Оценки по урокам',
                Icon: BookOpen,
              },
              {
                id: 'diary' as GradebookMode,
                label: 'Мой дневник',
                subtitle: 'Все 7 предметов сразу',
                Icon: NotebookTabs,
              },
              {
                id: 'final' as GradebookMode,
                label: 'Итоговые оценки',
                subtitle: 'Табель за четверть',
                Icon: Award,
              },
            ] as const
          ).map(({ id, label, subtitle, Icon }) => {
            const isActive = gradebookMode === id;
            const disabled = id === 'final' && !finalSheetTab && Boolean(meta);
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={() => handleOpenMode(id)}
                className={`relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isActive
                    ? 'text-[#112A56]'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#112A56] dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={shouldAnimate ? 'gradebook-mode-pill' : undefined}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#FFD43B] border border-[#112A56]/25 shadow-xs"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4 shrink-0" />
                <div className="relative z-10 min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    {label}
                  </div>
                  <div
                    className={`text-[11px] leading-tight truncate ${
                      isActive
                        ? 'text-[#112A56]/80'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Clear 1-line Contextual Mode Hint */}
        <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 px-1">
          {gradebookMode === 'subjects'
            ? 'Подсказка: выберите предмет и четверть ниже. Нажмите на имя ученика, чтобы открыть подробную карточку и симулятор «Что если получу...».'
            : gradebookMode === 'diary'
            ? 'Подсказка: здесь собраны все 7 предметов класса 5М на одном экране — удобно проверять средний балл и сохранять карточку-отчёт на iPad.'
            : 'Подсказка: здесь видны четвертные оценки по всем предметам сразу. Четверти с замочком 🔒 откроются позже.'}
        </p>

        {/* Collapsible Tools Shelf ("Инструменты" -> Действия с таблицей) */}
        <AnimatePresence>
          {showToolsShelf && (
            <motion.div
              initial={shouldAnimate ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldAnimate ? { opacity: 0, height: 0 } : undefined}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUrlEditor((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112A56] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#EEF6FC] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Другая Google Таблица
                  </button>

                  <a
                    href={directSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112A56] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#EEF6FC] whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Открыть в Google Таблицах
                  </a>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={draftRows.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112A56] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:bg-[#EEF6FC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать таблицу (Excel)
                  </button>

                  {onOpenLeaderboard && (
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0E2954] bg-[#FFE135] border border-[#0E2954]/25 rounded-xl hover:brightness-95 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Открыть Топ класса
                    </button>
                  )}

                  {!isTeacherMode && (
                    <button
                      type="button"
                      onClick={() => setShowTeacherPanel((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#475569] dark:text-slate-300 bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl hover:text-[#112A56] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Вход для учителя (ставить оценки)
                    </button>
                  )}
                </div>

                {showUrlEditor && (
                  <form
                    onSubmit={handleApplyUrl}
                    className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="text"
                      value={spreadsheetInput}
                      onChange={(e) => setSpreadsheetInput(e.target.value)}
                      placeholder="Вставьте ссылку на Google Таблицу или её ID"
                      className="flex-1 px-3.5 py-2 text-xs sm:text-sm text-[#112A56] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Подключить таблицу
                    </button>
                    {activeSpreadsheetId !== DEFAULT_SPREADSHEET_ID && (
                      <button
                        type="button"
                        onClick={handleResetSheetUrl}
                        className="px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-sky-300 bg-[#E5F4FC] dark:bg-slate-800 border border-[#93C5FD] dark:border-slate-700 rounded-xl hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Таблица 5М по умолчанию
                      </button>
                    )}
                  </form>
                )}

                {showTeacherPanel && !isTeacherMode && (
                  <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-xs text-[#334E7B] dark:text-slate-300 leading-relaxed">
                        <strong className="text-[#112A56] dark:text-white">
                          Для просмотра оценок вход не нужен
                        </strong>{' '}
                        — все данные загружаются автоматически. Вход через Google
                        нужен только владельцу или редактору этой таблицы.
                      </div>
                      <GoogleSignInButton
                        onClick={onLogin}
                        disabled={isLoggingIn}
                        label={isLoggingIn ? 'Вход...' : 'Войти через Google'}
                      />
                    </div>

                    {authNotice && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs">
                        {authNotice}
                      </div>
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAuthHelp((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0891D1] hover:underline cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        Если Google показывает «Доступ заблокирован»
                        {showAuthHelp ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {showAuthHelp && (
                        <div className="mt-2.5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 text-xs text-[#334E7B] dark:text-slate-300 space-y-1.5 leading-relaxed">
                          <p>
                            1. Откройте{' '}
                            <a
                              href="https://console.cloud.google.com/auth/audience?project=gen-lang-client-0249811505"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-[#0891D1] underline"
                            >
                              Google Cloud Console (Аудитория)
                            </a>{' '}
                            → в разделе <strong>Test users</strong> добавьте аккаунт
                            редактора или нажмите <strong>Publish app</strong>.
                          </p>
                          <p>
                            2. Если появляется экран «Google не подтвердил это
                            приложение», нажмите{' '}
                            <strong>Дополнительные настройки (Advanced)</strong> →{' '}
                            <strong>Перейти на страницу...</strong>.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sheet Tabs Switcher (only shown in "По предметам" mode) */}
        {gradebookMode === 'subjects' && meta && meta.sheets.length > 0 && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-slate-400 mr-1 whitespace-nowrap shrink-0">
              Предметы:
            </span>
            {regularSheets.map((tab) => {
              const isActive = tab.title === activeSheetTitle;
              const isCached = Boolean(sheetCacheMap[String(tab.sheetId)]);
              return (
                <motion.button
                  key={tab.sheetId}
                  type="button"
                  whileHover={shouldAnimate ? { y: -1 } : undefined}
                  whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                  onClick={() => handleSwitchTab(tab.title, tab.sheetId)}
                  className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#112A56]'
                      : 'bg-[#F8FBFE] dark:bg-slate-800 text-[#334E7B] dark:text-slate-300 border border-[#DCE8F5] dark:border-slate-700 hover:bg-[#E5F4FC]'
                  }`}
                  title={isCached ? 'Загружен в память (откроется мгновенно)' : undefined}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldAnimate ? 'gradebook-sheet-pill' : undefined}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#FFD43B] border border-[#112A56]"
                    />
                  )}
                  <span className="relative z-10">{tab.title}</span>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Quarter Selector (for Subjects or Final Grades mode) */}
        {gradebookMode !== 'diary' && (
          <>
            {parsedFinalGrades ? (
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-400 mr-1">
                    Четверть:
                  </span>
                  {FINAL_QUARTER_META.map((q) => {
                    const isOpen = parsedFinalGrades.quarterAvailability[q.key];
                    const isActive = finalQuarter === q.key && !useRawFinalTable;
                    if (!isOpen) {
                      return (
                        <button
                          key={q.key}
                          type="button"
                          disabled
                          title="Итоговые оценки за этот период ещё не выставлены"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#F1F5F9]/80 dark:bg-slate-800/40 text-[#94A3B8] dark:text-slate-500 border border-dashed border-[#CBD5E1] dark:border-slate-700 cursor-not-allowed opacity-75 whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>{q.label}</span>
                        </button>
                      );
                    }

                    return (
                      <motion.button
                        key={q.key}
                        type="button"
                        whileHover={shouldAnimate ? { y: -1 } : undefined}
                        whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                        onClick={() => {
                          setUseRawFinalTable(false);
                          setFinalQuarter(q.key);
                        }}
                        className={`relative px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'text-white dark:text-[#112A56]'
                            : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#334E7B] dark:text-slate-200 hover:bg-[#E2E8F0]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={
                              shouldAnimate ? 'gradebook-final-q-pill' : undefined
                            }
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-lg bg-[#112A56] dark:bg-[#FFD43B]"
                          />
                        )}
                        <span className="relative z-10">{q.label}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!useRawFinalTable &&
                    parsedFinalGrades.subjects.length >
                      parsedFinalGrades.gradedSubjects.length && (
                      <button
                        type="button"
                        onClick={() => setShowAllFinalSubjects((v) => !v)}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300 hover:border-[#0891D1] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {showAllFinalSubjects
                          ? `Только с оценками (${parsedFinalGrades.gradedSubjects.length})`
                          : `Все предметы (${parsedFinalGrades.subjects.length})`}
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => setUseRawFinalTable((v) => !v)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      useRawFinalTable
                        ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1]'
                        : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                    }`}
                  >
                    {useRawFinalTable ? 'Удобный табель' : 'Исходная таблица'}
                  </button>
                </div>
              </div>
            ) : (
              parsedLayout.sections.length > 1 && (
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-400 mr-1">
                    {parsedLayout.isSubjectQuarterSheet
                      ? 'Четверть:'
                      : 'Раздел:'}
                  </span>
                  {parsedLayout.sections.map((sec) => {
                    const isActive = sec.id === activeSection.id;
                    const isLocked =
                      parsedLayout.isSubjectQuarterSheet && !sec.hasGrades;

                    if (isLocked) {
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          disabled
                          title="Четверть ещё не открылась — оценки появятся позже"
                          aria-label={`${sec.label} (закрыто)`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg capitalize bg-[#F1F5F9]/80 dark:bg-slate-800/40 text-[#94A3B8] dark:text-slate-500 border border-dashed border-[#CBD5E1] dark:border-slate-700 cursor-not-allowed opacity-75 whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>{sec.label}</span>
                        </button>
                      );
                    }

                    return (
                      <motion.button
                        key={sec.id}
                        type="button"
                        whileHover={shouldAnimate ? { y: -1 } : undefined}
                        whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                        onClick={() => {
                          setActiveSectionId(sec.id);
                          setManualHeaderRowIdx(null);
                        }}
                        className={`relative px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          parsedLayout.isSubjectQuarterSheet ? 'capitalize' : ''
                        } ${
                          isActive
                            ? 'text-white dark:text-[#112A56]'
                            : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#334E7B] dark:text-slate-200 hover:bg-[#E2E8F0]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={
                              shouldAnimate ? 'gradebook-quarter-pill' : undefined
                            }
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-lg bg-[#112A56] dark:bg-[#FFD43B]"
                          />
                        )}
                        <span className="relative z-10">{sec.label}</span>
                      </motion.button>
                    );
                  })}
                  {parsedLayout.isSubjectQuarterSheet &&
                    parsedLayout.sections.some((s) => !s.hasGrades) && (
                      <span className="text-[11px] text-[#64748B] dark:text-slate-500 ml-1">
                        · с замочком откроются позже
                      </span>
                    )}
                </div>
              )
            )}
          </>
        )}
      </PosterFrame>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
          <div className="flex items-start gap-2.5 flex-1">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>{errorMessage}</div>
          </div>
          <div className="flex items-center gap-3">
            {!isTeacherMode && (
              <button
                type="button"
                onClick={onLogin}
                className="px-3 py-1.5 text-xs font-bold bg-[#112A56] text-white rounded-xl cursor-pointer"
              >
                Войти через Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Скрыть
            </button>
          </div>
        </div>
      )}

      {syncNotice && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#ECFDF5] border border-[#86EFAC] text-[#166534] text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-medium">{syncNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      )}

      {/* MODE: "Мой дневник" (All Subjects Unified) */}
      {gradebookMode === 'diary' ? (
        meta ? (
          <GradebookDiaryView
            sheets={meta.sheets}
            studentNames={studentNamesList}
            myStudentName={myStudentName}
            onSelectMyName={handleSelectMyName}
            getCachedOrFetchSheet={getCachedOrFetchSheet}
            cachedSheetCount={Object.keys(sheetCacheMap).length}
            sheetCacheMap={sheetCacheMap}
            onOpenSubjectSheet={(sheet, quarterLabel) =>
              handleSwitchTab(sheet.title, sheet.sheetId, quarterLabel)
            }
            onOpenFinalGrades={() => handleOpenMode('final')}
            enableAnimations={enableAnimations}
            frameColorHex={frameColorHex}
            borderStyle={borderStyle}
            animationIntensity={effectiveIntensity}
          />
        ) : (
          <PosterFrame
            frameColorHex={frameColorHex}
            borderStyle={borderStyle}
            innerClassName="p-8 space-y-3"
          >
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl animate-pulse"
              />
            ))}
          </PosterFrame>
        )
      ) : (
        <>
          {/* "Мои оценки" Personal Student Summary Card + Target Advisor + Simulator */}
          {!isLoadingMeta &&
            !isLoadingValues &&
            studentNamesList.length > 0 && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
              >
                <PosterFrame
                  frameColorHex={frameColorHex}
                  borderStyle={borderStyle}
                  innerClassName="p-4 sm:p-5"
                >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF4C2] dark:bg-amber-950/60 border border-[#112A56]/20 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5 text-[#112A56] dark:text-amber-300" />
                    </div>
                    <div>
                      <div className="font-display font-bold text-sm sm:text-base text-[#112A56] dark:text-white">
                        {isFinalTableMode
                          ? `Мой табель итоговых оценок (${
                              FINAL_QUARTER_META.find(
                                (q) => q.key === finalQuarter
                              )?.label || ''
                            })`
                          : `Мои оценки · ${activeSheetTitle}`}
                      </div>
                      <div className="text-xs text-[#475569] dark:text-slate-400">
                        {isFinalTableMode
                          ? 'Выберите своё имя — сразу появятся все ваши оценки по предметам'
                          : 'Выберите своё имя в списке — сразу покажем оценки, даты и сколько «5» нужно'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto min-w-0">
                    <UserCheck className="w-4 h-4 text-[#0891D1] shrink-0" />
                    <select
                      value={myStudentName}
                      onChange={(e) => handleSelectMyName(e.target.value)}
                      className="flex-1 md:flex-none w-full md:w-auto md:min-w-[220px] max-w-full px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#112A56] dark:text-white bg-[#F8FBFE] dark:bg-slate-800 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#112A56] cursor-pointer"
                      aria-label="Выберите ученика"
                    >
                      <option value="">Выберите своё имя...</option>
                      {studentNamesList.map((s) => (
                        <option key={s.rowIdx} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {myStudentName && (
                      <button
                        type="button"
                        onClick={() => handleSelectMyName('')}
                        className="p-2 rounded-xl text-[#64748B] hover:text-[#EF4444] cursor-pointer shrink-0"
                        title="Выбрать другого ученика"
                        aria-label="Сбросить выбор"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {myStudentSummary && myStudentSummary.found && (
                    <motion.div
                      initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldAnimate ? { opacity: 0, y: -6 } : undefined}
                      transition={{ duration: 0.22 }}
                      className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <div>
                            <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                              Мой средний балл ({activeSheetTitle}
                              {isFinalTableMode
                                ? ` · ${
                                    FINAL_QUARTER_META.find(
                                      (q) => q.key === finalQuarter
                                    )?.label
                                  }`
                                : parsedLayout.isSubjectQuarterSheet
                                ? `, ${activeSection.label}`
                                : ''}
                              )
                            </div>
                            <div className="flex flex-wrap items-baseline gap-2.5">
                              <div className="font-mono-tabular font-black text-3xl text-[#112A56] dark:text-white">
                                {myStudentSummary.avg !== null
                                  ? myStudentSummary.avg.toFixed(2)
                                  : '—'}
                              </div>
                              {myStudentSummary.advice.status !== 'empty' && (
                                <span
                                  className={`text-xs font-bold ${
                                    myStudentSummary.advice.status === 'excellent'
                                      ? 'text-[#166534] dark:text-emerald-400'
                                      : myStudentSummary.advice.status === 'to-five'
                                      ? 'text-[#0891D1] dark:text-sky-400'
                                      : 'text-[#B45309] dark:text-amber-400'
                                  }`}
                                >
                                  · {myStudentSummary.advice.message}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono-tabular">
                            <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#166534] font-bold">
                              5: {myStudentSummary.counts['5']}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-[#E0F2FE] text-[#075985] font-bold">
                              4: {myStudentSummary.counts['4']}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] font-bold">
                              3: {myStudentSummary.counts['3']}
                            </span>
                            {myStudentSummary.counts['2'] > 0 && (
                              <span className="px-2.5 py-1 rounded-lg bg-[#FEE2E2] text-[#991B1B] font-bold">
                                2: {myStudentSummary.counts['2']}
                              </span>
                            )}
                            {!isFinalTableMode && (
                              <>
                                <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#047857] font-bold">
                                  ДЗ ✅: {myStudentSummary.counts.hwDone}
                                </span>
                                {myStudentSummary.counts.hwMissed > 0 && (
                                  <span className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] text-[#B91C1C] font-bold">
                                    ДЗ ❌: {myStudentSummary.counts.hwMissed}
                                  </span>
                                )}
                                <span className="px-2.5 py-1 rounded-lg bg-[#F3E8FF] text-[#6B21A8] font-bold">
                                  Н: {myStudentSummary.counts.absent}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                          {!isFinalTableMode && (
                            <button
                              type="button"
                              onClick={() => setShowDatesInMyStrip((v) => !v)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                                showDatesInMyStrip
                                  ? 'bg-[#E5F4FC] dark:bg-sky-950/60 border-[#0891D1] text-[#0891D1]'
                                  : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                              }`}
                            >
                              <CalendarDays className="w-3.5 h-3.5" />
                              Показывать даты
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setShowMySim((v) => !v)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                              showMySim
                                ? 'bg-[#FFF4C2] border-[#F59E0B] text-[#112A56]'
                                : 'bg-[#F8FBFE] dark:bg-slate-800 border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                            }`}
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            Что если получу...
                          </button>

                          <button
                            type="button"
                            onClick={handleOpenReportCardFromSubjects}
                            disabled={isLoadingRating}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-50 cursor-pointer"
                          >
                            <FileImage className="w-3.5 h-3.5" />
                            {isLoadingRating ? 'Готовим...' : 'Карточка-отчёт (iPad)'}
                          </button>

                          <motion.button
                            type="button"
                            whileHover={shouldAnimate ? { scale: 1.03 } : undefined}
                            whileTap={shouldAnimate ? { scale: 0.96 } : undefined}
                            onClick={() =>
                              openStudentModal(myStudentSummary.rowIdx)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#112A56] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Все оценки подробно
                          </motion.button>
                        </div>
                      </div>

                      {/* Inline "Что если получу..." Simulator */}
                      <AnimatePresence>
                        {showMySim && (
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
                            <div className="p-3.5 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800 border border-[#FFD43B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-[#112A56] dark:text-white">
                                  Если получу ещё:
                                </span>
                                {[5, 4, 3, 2].map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() =>
                                      setMySimGrades((prev) => [...prev, g])
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular cursor-pointer ${getGradeChipStyle(
                                      String(g)
                                    )}`}
                                  >
                                    +{g}
                                  </button>
                                ))}
                                {mySimGrades.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setMySimGrades([])}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Сбросить ({mySimGrades.join(', ')})
                                  </button>
                                )}
                              </div>
                              <div className="text-xs sm:text-sm font-mono-tabular font-bold text-[#0891D1]">
                                {mySimulatedAvg !== null
                                  ? `Новый ср. балл: ${mySimulatedAvg.toFixed(2)}`
                                  : 'Добавьте оценку для расчёта'}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Subject cards in Final Grades mode OR full grade chips with dates in regular sheets */}
                      {isFinalTableMode && myStudentSummary.finalSubjects ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-1">
                          {myStudentSummary.finalSubjects.map((subj, idx) => (
                            <motion.div
                              key={subj.name}
                              initial={
                                shouldAnimate ? { opacity: 0, y: 6 } : false
                              }
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.18,
                                delay: shouldAnimate
                                  ? Math.min(0.25, idx * 0.025)
                                  : 0,
                              }}
                              whileHover={
                                shouldAnimate ? { y: -2 } : undefined
                              }
                              className="p-3 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/80 border border-[#DCE8F5] dark:border-slate-700 flex flex-col justify-between gap-2"
                            >
                              <div className="text-xs font-bold text-[#112A56] dark:text-slate-200 leading-tight line-clamp-2">
                                {subj.name}
                              </div>
                              <div className="flex items-end justify-between gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-lg text-base font-mono-tabular ${getGradeChipStyle(
                                    subj.value
                                  )}`}
                                >
                                  {subj.value || '—'}
                                </span>
                                <div className="flex items-center gap-1 text-[10px] font-mono-tabular text-[#94A3B8]">
                                  {(
                                    [
                                      'q1',
                                      'q2',
                                      'q3',
                                      'q4',
                                    ] as FinalQuarterKey[]
                                  ).map((qk, qi) => {
                                    const open =
                                      parsedFinalGrades?.quarterAvailability[
                                        qk
                                      ];
                                    const val = subj.quarters[qk];
                                    return (
                                      <span
                                        key={qk}
                                        title={
                                          open
                                            ? `${qi + 1} четверть: ${
                                                val || '—'
                                              }`
                                            : `${qi + 1} четверть закрыта`
                                        }
                                        className={
                                          qk === finalQuarter
                                            ? 'font-bold text-[#0891D1]'
                                            : 'opacity-70'
                                        }
                                      >
                                        {open ? val || '·' : '🔒'}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      ) : (
                        myStudentSummary.allGrades.length > 0 && (
                          <div className="flex flex-wrap items-start gap-2 pt-1">
                            <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400 pt-1 mr-1">
                              Все оценки ({myStudentSummary.allGrades.length}):
                            </span>
                            {myStudentSummary.allGrades.map((item, idx) => (
                              <motion.div
                                key={`${item.label}-${idx}`}
                                initial={
                                  shouldAnimate
                                    ? { opacity: 0, scale: 0.85 }
                                    : false
                                }
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{
                                  duration: 0.16,
                                  delay: shouldAnimate
                                    ? Math.min(0.35, idx * 0.015)
                                    : 0,
                                }}
                                whileHover={
                                  shouldAnimate
                                    ? { scale: 1.08, y: -1 }
                                    : undefined
                                }
                                className="inline-flex flex-col items-center"
                                title={item.label}
                              >
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-xs font-mono-tabular ${getGradeChipStyle(
                                    item.value
                                  )}`}
                                >
                                  {item.value}
                                </span>
                                {showDatesInMyStrip && item.dateLabel && (
                                  <span className="mt-0.5 text-[10px] font-mono-tabular text-[#64748B] dark:text-slate-400 max-w-[54px] truncate">
                                    {item.dateLabel}
                                  </span>
                                )}
                              </motion.div>
                            ))}
                          </div>
                        )
                      )}

                      {myMultiSubjectRecords.length > 0 && (
                        <NotebookAchievements
                          achievements={myAchievements}
                          compact
                          enableAnimations={enableAnimations}
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                </PosterFrame>
              </motion.div>
            )}

          {/* Collapsible Class Analytics Shelf ("по полочкам") */}
          {!isLoadingMeta && !isLoadingValues && draftRows.length > 0 && (
            <PosterFrame
              frameColorHex={frameColorHex}
              borderStyle={borderStyle}
              innerClassName="p-4 sm:p-5"
            >
              <button
                type="button"
                onClick={() => setShowAnalyticsShelf((v) => !v)}
                className="w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <BarChart3 className="w-4 h-4 text-[#0891D1]" />
                  <span className="font-display font-extrabold text-[#112A56] dark:text-white">
                    Статистика класса
                  </span>
                  <span aria-hidden="true" className="text-[#94A3B8]">
                    ·
                  </span>
                  <span className="font-mono-tabular text-xs text-[#475569] dark:text-slate-400">
                    Ср. балл:{' '}
                    <strong className="text-[#112A56] dark:text-white">
                      {classAnalytics.classAverage !== null
                        ? classAnalytics.classAverage.toFixed(2)
                        : '—'}
                    </strong>
                    {' · '}Отличников: {classAnalytics.honorStudents}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891D1]">
                  {showAnalyticsShelf ? 'Свернуть' : 'Развернуть'}
                  {showAnalyticsShelf ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              <AnimatePresence>
                {showAnalyticsShelf && (
                  <motion.div
                    initial={
                      shouldAnimate ? { opacity: 0, height: 0 } : false
                    }
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={
                      shouldAnimate ? { opacity: 0, height: 0 } : undefined
                    }
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 space-y-3">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {[
                          {
                            label: 'Средний балл класса',
                            value:
                              classAnalytics.classAverage !== null
                                ? classAnalytics.classAverage.toFixed(2)
                                : '—',
                            cls: 'text-[#112A56] dark:text-white',
                          },
                          {
                            label: 'Учеников · Оценок',
                            value: `${classAnalytics.studentCount} · ${classAnalytics.totalGrades}`,
                            cls: 'text-[#112A56] dark:text-white',
                          },
                          {
                            label: 'Отличников (≥ 4.5)',
                            value: String(classAnalytics.honorStudents),
                            cls: 'text-[#166534] dark:text-emerald-400',
                            icon: (
                              <Award className="w-3.5 h-3.5 text-[#2BB656]" />
                            ),
                          },
                          {
                            label: 'Отсутствий (Н)',
                            value: String(classAnalytics.absences),
                            cls: 'text-[#6B21A8] dark:text-purple-400',
                          },
                        ].map((card, i) => (
                          <motion.div
                            key={card.label}
                            initial={
                              shouldAnimate ? { opacity: 0, y: 8 } : false
                            }
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.2,
                              delay: shouldAnimate ? i * 0.04 : 0,
                            }}
                            className="bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 rounded-2xl p-3.5"
                          >
                            <div className="text-xs font-semibold text-[#475569] dark:text-slate-400 flex items-center gap-1.5">
                              {card.icon}
                              {card.label}
                            </div>
                            <div
                              className={`mt-1 font-mono-tabular font-bold text-2xl ${card.cls}`}
                            >
                              {card.value}
                            </div>
                          </motion.div>
                        ))}
                      </div>

                      {totalDistCount > 0 && (
                        <div className="bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 rounded-2xl p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                            <span className="font-semibold text-[#112A56] dark:text-white">
                              Распределение оценок ({activeSection.label})
                            </span>
                            <div className="flex items-center gap-3 font-mono-tabular text-[#475569] dark:text-slate-400">
                              <span className="text-[#166534] dark:text-emerald-400 font-bold">
                                5: {classAnalytics.dist[5]}
                              </span>
                              <span className="text-[#075985] dark:text-sky-400 font-bold">
                                4: {classAnalytics.dist[4]}
                              </span>
                              <span className="text-[#92400E] dark:text-amber-400 font-bold">
                                3: {classAnalytics.dist[3]}
                              </span>
                              <span className="text-[#991B1B] dark:text-red-400 font-bold">
                                2: {classAnalytics.dist[2]}
                              </span>
                            </div>
                          </div>
                          <motion.div
                            initial={
                              shouldAnimate ? { scaleX: 0 } : false
                            }
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            style={{ transformOrigin: 'left' }}
                            className="w-full h-3 rounded-full overflow-hidden bg-[#E2E8F0] dark:bg-slate-800 flex"
                          >
                            {classAnalytics.dist[5] > 0 && (
                              <div
                                className="h-full bg-[#2BB656]"
                                style={{
                                  width: `${
                                    (classAnalytics.dist[5] / totalDistCount) *
                                    100
                                  }%`,
                                }}
                                title={`Пятёрок: ${classAnalytics.dist[5]}`}
                              />
                            )}
                            {classAnalytics.dist[4] > 0 && (
                              <div
                                className="h-full bg-[#0891D1]"
                                style={{
                                  width: `${
                                    (classAnalytics.dist[4] / totalDistCount) *
                                    100
                                  }%`,
                                }}
                                title={`Четвёрок: ${classAnalytics.dist[4]}`}
                              />
                            )}
                            {classAnalytics.dist[3] > 0 && (
                              <div
                                className="h-full bg-[#F59E0B]"
                                style={{
                                  width: `${
                                    (classAnalytics.dist[3] / totalDistCount) *
                                    100
                                  }%`,
                                }}
                                title={`Троек: ${classAnalytics.dist[3]}`}
                              />
                            )}
                            {classAnalytics.dist[2] > 0 && (
                              <div
                                className="h-full bg-[#EF4444]"
                                style={{
                                  width: `${
                                    (classAnalytics.dist[2] / totalDistCount) *
                                    100
                                  }%`,
                                }}
                                title={`Двоек: ${classAnalytics.dist[2]}`}
                              />
                            )}
                          </motion.div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </PosterFrame>
          )}

          {/* Search, Column Filter, Sort, GPA Filter & View Mode (Table / Cards) Toolbar */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-0 sm:min-w-[200px] w-full sm:w-auto sm:max-w-xs">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск ученика или оценки..."
                  className="w-full pl-9 pr-8 py-2 text-sm bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl text-[#112A56] dark:text-white focus:outline-none focus:border-[#112A56]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#112A56] cursor-pointer"
                    aria-label="Сбросить поиск"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B]" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="text-xs font-semibold text-[#112A56] dark:text-white bg-transparent focus:outline-none cursor-pointer"
                  aria-label="Сортировка"
                >
                  <option value="sheet">Порядок таблицы</option>
                  <option value="name">По алфавиту</option>
                  <option value="avg-desc">Ср. балл (высокий)</option>
                  <option value="avg-asc">Ср. балл (низкий)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl max-w-full">
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'honor', label: 'На «5» (≥ 4.5)' },
                    { id: 'good', label: 'На «4» (3.5–4.4)' },
                    { id: 'attention', label: 'Подтянуть (< 3.5)' },
                  ] as { id: GpaFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setGpaFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      gpaFilter === f.id
                        ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                        : 'text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Column content filter in regular subject table */}
              {!isFinalTableMode && tableDisplayMode === 'table' && (
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl max-w-full">
                  {(
                    [
                      { id: 'all', label: 'Всё вместе' },
                      { id: 'grades', label: 'Только оценки' },
                      { id: 'hw', label: 'Только ДЗ' },
                    ] as { id: ColumnFilterMode; label: string }[]
                  ).map((colF) => (
                    <button
                      key={colF.id}
                      type="button"
                      onClick={() => setColumnFilter(colF.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        columnFilter === colF.id
                          ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                          : 'text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                      }`}
                    >
                      {colF.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Pin my row toggle */}
              {myStudentName && (
                <button
                  type="button"
                  onClick={() => setPinMyRowTop((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    pinMyRowTop
                      ? 'bg-[#FFF4C2] border-[#F59E0B] text-[#112A56]'
                      : 'bg-white dark:bg-slate-900 border-[#CBD8E6] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                  }`}
                  title="Показывать меня самым первым в таблице"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Я вверху списка
                </button>
              )}

              {/* Table vs Cards View Toggle */}
              <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTableDisplayMode('table')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tableDisplayMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Таблица
                </button>
                <button
                  type="button"
                  onClick={() => setTableDisplayMode('cards')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tableDisplayMode === 'cards'
                      ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#112A56]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Карточки
                </button>
              </div>

              {!parsedLayout.isSubjectQuarterSheet &&
                !isFinalTableMode &&
                draftRows.length > 1 && (
                  <div className="flex items-center gap-1.5 text-xs text-[#475569] dark:text-slate-400">
                    <span>Заголовки:</span>
                    <select
                      value={headerRowIndex}
                      onChange={(e) =>
                        setManualHeaderRowIdx(Number(e.target.value))
                      }
                      className="px-2 py-1.5 bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-lg text-xs font-semibold text-[#112A56] dark:text-white cursor-pointer"
                    >
                      {draftRows
                        .slice(0, Math.min(12, draftRows.length))
                        .map((_, idx) => (
                          <option key={idx} value={idx}>
                            Строка {idx + 1}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

              {isTeacherMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowAddColumnModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 text-[#112A56] dark:text-white rounded-xl hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    + Дата / столбец
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAddStudentModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#112A56] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    + Ученик
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Main Gradebook Content: Loading / Empty / Cards View / Sticky Table */}
          <PosterFrame frameColorHex={frameColorHex} borderStyle={borderStyle}>
            <div>
              {isLoadingMeta || isLoadingValues ? (
                <div className="p-8 space-y-3">
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-10 bg-[#F1F5F9] dark:bg-slate-800 rounded-lg animate-pulse"
                    />
                  ))}
                </div>
              ) : draftRows.length === 0 ? (
                <div className="p-12 text-center">
                  <BookOpen className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                  <p className="font-display font-bold text-lg text-[#112A56] dark:text-white">
                    Этот лист пока пуст
                  </p>
                  <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
                    Попробуйте выбрать другой лист или нажмите «Обновить».
                  </p>
                  {isTeacherMode && (
                    <button
                      type="button"
                      onClick={() => setShowAddStudentModal(true)}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#112A56] text-white rounded-xl hover:bg-[#1A3D7A] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Добавить ученика
                    </button>
                  )}
                </div>
              ) : tableDisplayMode === 'cards' ? (
                /* COMFORTABLE CARDS VIEW (Great for mobile & quick scanning) */
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {isFinalTableMode && parsedFinalGrades ? (
                    filteredFinalStudents.length === 0 ? (
                      <div className="md:col-span-2 py-10 text-center text-sm text-[#475569] dark:text-slate-400">
                        Ученики по вашему запросу не найдены.
                      </div>
                    ) : (
                      filteredFinalStudents.map((stu, idx) => {
                        const isMyRow =
                          Boolean(myStudentName) &&
                          stu.name.toLowerCase() === myStudentName.toLowerCase();
                        const gradeCells = activeFinalSubjects.map(
                          (s) => stu.bySubject[s.name]?.[finalQuarter] || ''
                        );
                        const avg = parseNumericAverage(gradeCells);
                        const graded = activeFinalSubjects
                          .map((s) => ({
                            subject: s.name,
                            val: stu.bySubject[s.name]?.[finalQuarter] || '',
                          }))
                          .filter((x) => Boolean(x.val));

                        return (
                          <button
                            key={stu.name}
                            type="button"
                            onClick={() => openStudentModal(stu.rowIdx)}
                            className={`text-left p-4 rounded-2xl border-2 transition-colors cursor-pointer space-y-3 ${
                              isMyRow
                                ? 'bg-[#FFFBE6] dark:bg-amber-950/35 border-[#F59E0B]'
                                : 'bg-[#F8FBFE] dark:bg-slate-800/60 border-[#DCE8F5] dark:border-slate-700 hover:border-[#0891D1]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono-tabular text-xs text-[#64748B]">
                                    {idx + 1}.
                                  </span>
                                  <span className="font-display font-bold text-base text-[#112A56] dark:text-white truncate">
                                    {stu.name}
                                  </span>
                                  {isMyRow && (
                                    <span className="text-[11px] font-extrabold text-[#B45309] dark:text-amber-300">
                                      (Вы)
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="font-mono-tabular font-black text-xl text-[#112A56] dark:text-white shrink-0">
                                {avg !== null ? avg.toFixed(2) : '—'}
                              </div>
                            </div>

                            {graded.length === 0 ? (
                              <div className="text-xs text-[#64748B]">
                                Оценок в этом периоде пока нет
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {graded.map((g) => (
                                  <div
                                    key={g.subject}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs"
                                  >
                                    <span className="text-[#475569] dark:text-slate-300 truncate max-w-[110px]">
                                      {g.subject}:
                                    </span>
                                    <span
                                      className={`px-1.5 rounded font-mono-tabular ${getGradeChipStyle(
                                        g.val
                                      )}`}
                                    >
                                      {g.val}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </button>
                        );
                      })
                    )
                  ) : bodyRowIndices.length === 0 ? (
                    <div className="md:col-span-2 py-10 text-center text-sm text-[#475569] dark:text-slate-400">
                      Ученики по вашему запросу не найдены.
                    </div>
                  ) : (
                    bodyRowIndices.map((rowIdx, idx) => {
                      const row = draftRows[rowIdx] || [];
                      const rowName =
                        (row[nameColIndex] ?? '').trim() ||
                        `Ученик #${rowIdx + 1}`;
                      const isMyRow =
                        Boolean(myStudentName) &&
                        rowName.toLowerCase() === myStudentName.toLowerCase();
                      const gradeCells = allDataColIndices.map(
                        (c) => row[c] ?? ''
                      );
                      const avg = parseNumericAverage(gradeCells);
                      const counts = summarizeMarks(gradeCells);
                      const entries = allDataColIndices
                        .map((c) => {
                          const val = (row[c] ?? '').trim();
                          if (!val) return null;
                          const dateStr = rawDateHeaderRow?.[c]?.trim() || '';
                          const subStr = rawHeaderRow[c]?.trim() || '';
                          return {
                            colIdx: c,
                            dateLabel: dateStr || subStr,
                            val,
                          };
                        })
                        .filter(Boolean) as Array<{
                        colIdx: number;
                        dateLabel: string;
                        val: string;
                      }>;

                      return (
                        <button
                          key={rowIdx}
                          type="button"
                          onClick={() => openStudentModal(rowIdx)}
                          className={`text-left p-4 rounded-2xl border-2 transition-colors cursor-pointer space-y-3 ${
                            isMyRow
                              ? 'bg-[#FFFBE6] dark:bg-amber-950/35 border-[#F59E0B]'
                              : 'bg-[#F8FBFE] dark:bg-slate-800/60 border-[#DCE8F5] dark:border-slate-700 hover:border-[#0891D1]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-tabular text-xs text-[#64748B]">
                                  {idx + 1}.
                                </span>
                                <span className="font-display font-bold text-base text-[#112A56] dark:text-white truncate">
                                  {rowName}
                                </span>
                                {isMyRow && (
                                  <span className="text-[11px] font-extrabold text-[#B45309] dark:text-amber-300">
                                    (Вы)
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-[#475569] dark:text-slate-400">
                                <span>5: {counts['5']}</span>
                                <span>4: {counts['4']}</span>
                                {counts['3'] > 0 && <span>3: {counts['3']}</span>}
                                <span>ДЗ ✅: {counts.hwDone}</span>
                                {counts.absent > 0 && (
                                  <span>Н: {counts.absent}</span>
                                )}
                              </div>
                            </div>
                            <div
                              className={`font-mono-tabular font-black text-xl shrink-0 ${
                                avg === null
                                  ? 'text-[#94A3B8]'
                                  : avg >= 4.5
                                  ? 'text-[#166534] dark:text-emerald-400'
                                  : avg >= 3.5
                                  ? 'text-[#075985] dark:text-sky-400'
                                  : 'text-[#92400E] dark:text-amber-400'
                              }`}
                            >
                              {avg !== null ? avg.toFixed(2) : '—'}
                            </div>
                          </div>

                          {entries.length === 0 ? (
                            <div className="text-xs text-[#64748B]">
                              Записей пока нет
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {entries.map((e) => (
                                <div
                                  key={e.colIdx}
                                  className="inline-flex flex-col items-center"
                                >
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-xs font-mono-tabular ${getGradeChipStyle(
                                      e.val
                                    )}`}
                                  >
                                    {e.val}
                                  </span>
                                  {e.dateLabel && (
                                    <span className="text-[9px] font-mono-tabular text-[#64748B] max-w-[44px] truncate">
                                      {e.dateLabel}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : isFinalTableMode && parsedFinalGrades ? (
                /* UNIFIED FINAL GRADES TABLE (with sticky headers + sticky names) */
                <div className="overflow-auto max-h-[68vh]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="sticky top-0 z-30">
                      <tr className="bg-gradient-to-b from-[#BCE8FC] to-[#E5F6FE] dark:from-slate-800 dark:to-slate-900 border-b-2 border-[#1D4ED8] dark:border-slate-700">
                        <th className="py-2.5 px-2.5 text-center font-mono-tabular font-extrabold text-[#0E2954] dark:text-amber-200 border-r border-[#93C5FD] dark:border-slate-700 w-10 bg-[#FFF4C2] dark:bg-slate-800">
                          №
                        </th>
                        <th className="py-2.5 px-2 sm:px-3 text-left font-display font-black text-[#0E2954] dark:text-amber-200 border-r-2 border-r-[#1D4ED8] dark:border-r-slate-600 sticky left-0 z-40 bg-[#FFF4C2] dark:bg-slate-800 min-w-[130px] sm:min-w-[200px] max-w-[160px] sm:max-w-none">
                          ФИО учащегося
                        </th>
                        {activeFinalSubjects.map((subj) => (
                          <th
                            key={subj.name}
                            className="py-2.5 px-2.5 text-center font-display font-extrabold text-xs sm:text-sm text-[#0E2954] dark:text-sky-200 border-r border-[#93C5FD] dark:border-slate-700 whitespace-nowrap min-w-[96px] bg-[#E5F6FE] dark:bg-slate-800"
                          >
                            {subj.name}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-center font-display font-black text-[#0E2954] dark:text-amber-200 bg-[#FFF4C2] dark:bg-amber-950/60 border-l-2 border-[#1D4ED8] dark:border-slate-700 whitespace-nowrap min-w-[92px]">
                          Ср. балл
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFinalStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={activeFinalSubjects.length + 3}
                            className="py-10 text-center text-sm text-[#475569] dark:text-slate-400"
                          >
                            Ученики по вашему запросу не найдены.
                          </td>
                        </tr>
                      ) : (
                        filteredFinalStudents.map((stu, displayIdx) => {
                          const isMyRow =
                            Boolean(myStudentName) &&
                            stu.name.toLowerCase() ===
                              myStudentName.toLowerCase();
                          const gradeCells = activeFinalSubjects.map(
                            (s) => stu.bySubject[s.name]?.[finalQuarter] || ''
                          );
                          const avg = parseNumericAverage(gradeCells);
                          const rowBg = isMyRow
                            ? 'bg-[#FFFBE6] dark:bg-amber-950/35'
                            : displayIdx % 2 === 0
                            ? 'bg-white dark:bg-slate-900'
                            : 'bg-[#FAFCFF] dark:bg-slate-900/70';

                          return (
                            <tr
                              key={stu.name}
                              className={`border-b border-[#E2E8F0] dark:border-slate-800 hover:bg-[#F0F7FC] dark:hover:bg-slate-800/80 transition-colors ${rowBg}`}
                            >
                              <td className="p-1.5 text-center font-mono-tabular text-xs text-[#64748B] border-r border-[#E2E8F0] dark:border-slate-800">
                                {displayIdx + 1}
                              </td>
                              <td
                                className={`p-1.5 border-r-2 border-r-[#112A56] dark:border-r-slate-600 sticky left-0 z-10 font-semibold text-[#112A56] dark:text-white px-2 sm:px-2.5 max-w-[160px] sm:max-w-none ${rowBg}`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openStudentModal(stu.rowIdx)}
                                    className="flex-1 text-left px-1.5 py-1 rounded-lg hover:text-[#0891D1] truncate cursor-pointer flex items-center gap-1.5"
                                  >
                                    {isMyRow && (
                                      <UserCheck className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                    )}
                                    <span className="truncate">{stu.name}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStudentModal(stu.rowIdx)}
                                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0891D1] hover:bg-[#E5F4FC] dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                                    title="Карточка успеваемости ученика"
                                    aria-label={`Табель ${stu.name}`}
                                  >
                                    <BarChart3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              {activeFinalSubjects.map((subj) => {
                                const val =
                                  stu.bySubject[subj.name]?.[finalQuarter] ||
                                  '';
                                return (
                                  <td
                                    key={subj.name}
                                    className="p-1.5 text-center border-r border-[#E2E8F0] dark:border-slate-800"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStudentModal(stu.rowIdx)
                                      }
                                      className={`w-full min-h-[32px] px-2 py-1 rounded-lg font-mono-tabular text-xs sm:text-sm cursor-pointer ${getGradeChipStyle(
                                        val
                                      )}`}
                                      title={`${stu.name} · ${subj.name}: ${
                                        val || 'нет оценки'
                                      }`}
                                    >
                                      {val || (
                                        <span className="text-[#CBD5E1] dark:text-slate-700">
                                          ·
                                        </span>
                                      )}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="py-1.5 px-3 text-center border-l-2 border-[#112A56] dark:border-slate-700 bg-[#F8FBFE] dark:bg-slate-800/60">
                                {avg !== null ? (
                                  <span
                                    className={`font-mono-tabular font-bold text-sm ${
                                      avg >= 4.5
                                        ? 'text-[#166534] dark:text-emerald-400'
                                        : avg >= 3.5
                                        ? 'text-[#075985] dark:text-sky-400'
                                        : avg >= 2.5
                                        ? 'text-[#92400E] dark:text-amber-400'
                                        : 'text-[#991B1B] dark:text-red-400'
                                    }`}
                                  >
                                    {avg.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="font-mono-tabular text-xs text-[#94A3B8]">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* REGULAR SUBJECT JOURNAL TABLE (with sticky headers + sticky names) */
                <div className="overflow-auto max-h-[68vh]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="sticky top-0 z-30">
                      {rawDateHeaderRow && (
                        <tr className="bg-[#E5F6FE] dark:bg-slate-800 border-b border-[#93C5FD] dark:border-slate-700">
                          {visibleColIndices.map((colIdx) => {
                            const dateText = rawDateHeaderRow[colIdx] ?? '';
                            const isNameCol = colIdx === nameColIndex;
                            return (
                              <th
                                key={colIdx}
                                className={`py-1.5 px-2 text-[11px] font-mono-tabular font-bold text-[#1D4ED8] dark:text-sky-300 border-r border-[#93C5FD] dark:border-slate-700 whitespace-nowrap bg-[#E5F6FE] dark:bg-slate-800 ${
                                  isNameCol
                                    ? 'sticky left-0 z-40 border-r-2 border-r-[#1D4ED8] dark:border-r-slate-600 text-left px-3'
                                    : 'text-center'
                                }`}
                              >
                                {dateText}
                              </th>
                            );
                          })}
                          <th className="py-1.5 px-3 text-center text-[11px] font-bold text-[#1D4ED8] dark:text-sky-300 bg-[#DDF2FD] dark:bg-sky-950 border-l-2 border-[#1D4ED8] dark:border-slate-700">
                            Итог
                          </th>
                        </tr>
                      )}
                      <tr className="bg-[#FFF4C2] dark:bg-amber-950 border-b-2 border-[#1D4ED8] dark:border-slate-700">
                        {visibleColIndices.map((colIdx) => {
                          const headerText = rawHeaderRow[colIdx] ?? '';
                          const isPending = pendingChangeMap.has(
                            `${headerRowIndex}:${colIdx}`
                          );
                          const isNameCol = colIdx === nameColIndex;
                          return (
                            <th
                              key={colIdx}
                              className={`py-2.5 px-2.5 text-left font-display font-extrabold text-[#0E2954] dark:text-amber-200 border-r border-[#93C5FD] dark:border-slate-700 whitespace-nowrap bg-[#FFF4C2] dark:bg-slate-800 ${
                                isNameCol
                                  ? 'sticky left-0 z-40 min-w-[130px] sm:min-w-[200px] max-w-[160px] sm:max-w-none border-r-2 border-r-[#1D4ED8] dark:border-r-slate-600'
                                  : 'text-center min-w-[54px] sm:min-w-[58px]'
                              } ${
                                isPending ? 'bg-[#FDE68A] dark:bg-amber-900/60' : ''
                              }`}
                            >
                              {isTeacherMode ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingCell({
                                      rowIndex: headerRowIndex,
                                      colIndex: colIdx,
                                      value: headerText,
                                      rowLabel: 'Заголовок таблицы',
                                      colLabel: `Столбец ${colIndexToLetter(
                                        colIdx
                                      )}`,
                                    })
                                  }
                                  className="w-full text-inherit hover:text-[#0891D1] transition-colors cursor-pointer truncate"
                                  title="Нажмите, чтобы изменить заголовок столбца"
                                >
                                  {headerText.trim() || colIndexToLetter(colIdx)}
                                </button>
                              ) : (
                                <span>
                                  {headerText.trim() || colIndexToLetter(colIdx)}
                                </span>
                              )}
                            </th>
                          );
                        })}
                        <th className="py-2.5 px-3 text-center font-display font-black text-[#0E2954] dark:text-sky-200 bg-[#E5F6FE] dark:bg-sky-950 border-l-2 border-[#1D4ED8] dark:border-slate-700 whitespace-nowrap min-w-[96px]">
                          Ср. балл
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {bodyRowIndices.length === 0 ? (
                        <tr>
                          <td
                            colSpan={visibleColIndices.length + 1}
                            className="py-10 text-center text-sm text-[#475569] dark:text-slate-400"
                          >
                            Ученики по вашему запросу не найдены.
                          </td>
                        </tr>
                      ) : (
                        bodyRowIndices.map((rowIdx, displayIdx) => {
                          const row = draftRows[rowIdx] || [];
                          const rowName = (row[nameColIndex] ?? '').trim();
                          const isMyRow =
                            Boolean(myStudentName) &&
                            rowName.toLowerCase() ===
                              myStudentName.toLowerCase();
                          const gradeCells = allDataColIndices.map(
                            (c) => row[c] ?? ''
                          );
                          const avg = parseNumericAverage(gradeCells);
                          const rowBg = isMyRow
                            ? 'bg-[#FFFBE6] dark:bg-amber-950/35'
                            : displayIdx % 2 === 0
                            ? 'bg-white dark:bg-slate-900'
                            : 'bg-[#FAFCFF] dark:bg-slate-900/70';

                          return (
                            <tr
                              key={rowIdx}
                              className={`border-b border-[#E2E8F0] dark:border-slate-800 hover:bg-[#F0F7FC] dark:hover:bg-slate-800/80 transition-colors ${rowBg}`}
                            >
                              {visibleColIndices.map((colIdx) => {
                                const cellVal = row[colIdx] ?? '';
                                const isNameCol = colIdx === nameColIndex;
                                const isIndexCol = colIdx < nameColIndex;
                                const isPending = pendingChangeMap.has(
                                  `${rowIdx}:${colIdx}`
                                );
                                const colTitle =
                                  rawHeaderRow[colIdx]?.trim() ||
                                  rawDateHeaderRow?.[colIdx]?.trim() ||
                                  `Столбец ${colIndexToLetter(colIdx)}`;

                                if (isNameCol) {
                                  return (
                                    <td
                                      key={colIdx}
                                      className={`p-1.5 border-r-2 border-r-[#112A56] dark:border-r-slate-600 sticky left-0 z-10 font-semibold text-[#112A56] dark:text-white px-2 sm:px-2.5 max-w-[160px] sm:max-w-none ${rowBg} ${
                                        isPending
                                          ? 'bg-[#FEF3C7] dark:bg-amber-950/50'
                                          : ''
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isTeacherMode) {
                                              setEditingCell({
                                                rowIndex: rowIdx,
                                                colIndex: colIdx,
                                                value: cellVal,
                                                rowLabel:
                                                  rowName ||
                                                  `Строка ${rowIdx + 1}`,
                                                colLabel: colTitle,
                                              });
                                            } else {
                                              openStudentModal(rowIdx);
                                            }
                                          }}
                                          className="flex-1 text-left px-1.5 py-1 rounded-lg hover:text-[#0891D1] truncate cursor-pointer flex items-center gap-1.5"
                                          title={
                                            isTeacherMode
                                              ? 'Нажмите, чтобы изменить имя'
                                              : 'Нажмите, чтобы открыть карточку оценок'
                                          }
                                        >
                                          {isMyRow && (
                                            <UserCheck className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                          )}
                                          <span className="truncate">
                                            {cellVal.trim() || '—'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openStudentModal(rowIdx)
                                          }
                                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0891D1] hover:bg-[#E5F4FC] dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                                          title="Карточка успеваемости ученика"
                                          aria-label={`Статистика ${rowName}`}
                                        >
                                          <BarChart3 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  );
                                }

                                return (
                                  <td
                                    key={colIdx}
                                    className={`p-1 border-r border-[#E2E8F0] dark:border-slate-800 ${
                                      isIndexCol
                                        ? 'text-center font-mono-tabular text-xs text-[#64748B]'
                                        : 'text-center'
                                    } ${
                                      isPending
                                        ? 'bg-[#FEF3C7] dark:bg-amber-950/40'
                                        : ''
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isTeacherMode) {
                                          setEditingCell({
                                            rowIndex: rowIdx,
                                            colIndex: colIdx,
                                            value: cellVal,
                                            rowLabel:
                                              rowName || `Строка ${rowIdx + 1}`,
                                            colLabel: colTitle,
                                          });
                                        } else {
                                          openStudentModal(rowIdx);
                                        }
                                      }}
                                      className={`w-full min-h-[32px] px-1.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                        isIndexCol
                                          ? 'font-mono-tabular text-xs'
                                          : `font-mono-tabular text-xs sm:text-sm ${getGradeChipStyle(
                                              cellVal
                                            )}`
                                      }`}
                                      title={
                                        isTeacherMode
                                          ? `${rowName} · ${colTitle}: нажмите, чтобы изменить`
                                          : `${rowName} · ${colTitle}: ${
                                              cellVal || 'пусто'
                                            }`
                                      }
                                    >
                                      {cellVal.trim() ? (
                                        cellVal
                                      ) : (
                                        <span className="text-[#CBD5E1] dark:text-slate-700">
                                          ·
                                        </span>
                                      )}
                                    </button>
                                  </td>
                                );
                              })}

                              <td className="py-1.5 px-3 text-center border-l-2 border-[#112A56] dark:border-slate-700 bg-[#F8FBFE] dark:bg-slate-800/60">
                                {avg !== null ? (
                                  <span
                                    className={`font-mono-tabular font-bold text-sm ${
                                      avg >= 4.5
                                        ? 'text-[#166534] dark:text-emerald-400'
                                        : avg >= 3.5
                                        ? 'text-[#075985] dark:text-sky-400'
                                        : avg >= 2.5
                                        ? 'text-[#92400E] dark:text-amber-400'
                                        : 'text-[#991B1B] dark:text-red-400'
                                    }`}
                                  >
                                    {avg.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="font-mono-tabular text-xs text-[#94A3B8]">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </PosterFrame>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#475569] dark:text-slate-400 px-1">
            <span>
              {isTeacherMode
                ? 'Нажмите на ячейку, чтобы поставить или изменить оценку · Нажмите на иконку графика для карточки.'
                : 'Подсказка: нажмите на любое имя или оценку, чтобы посмотреть подробный табель ученика.'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Обозначения: ✅ — ДЗ сделано · ❌ — ДЗ не сделано · Н — не был на уроке · Ч — четверть
            </span>
          </div>
        </>
      )}

      {/* Upgraded Student Report Card Modal (with Entry Filter, Simulator, Prev/Next classmate) */}
      {(() => {
        const studentModal = (
          <AnimatePresence>
            {selectedStudentData && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                exit={shouldAnimate ? { opacity: 0 } : undefined}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/35 backdrop-blur-xs"
              >
                <motion.div
                  initial={
                    shouldAnimate ? { opacity: 0, scale: 0.94, y: 12 } : false
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={shouldAnimate ? { opacity: 0, scale: 0.96, y: 8 } : undefined}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl"
                >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0891D1]">
                    Карточка успеваемости · {activeSheetTitle}
                    {parsedLayout.isSubjectQuarterSheet &&
                      ` (${activeSection.label})`}
                  </p>
                  <h3 className="mt-1 font-display font-black text-2xl text-[#112A56] dark:text-white truncate">
                    {selectedStudentData.name}
                  </h3>
                  {selectedStudentData.advice.status !== 'empty' && (
                    <p className="mt-0.5 text-xs font-semibold text-[#475569] dark:text-slate-400">
                      {selectedStudentData.advice.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {orderedStudentRowIds.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepSelectedStudent(-1)}
                        className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                        title="Предыдущий ученик"
                        aria-label="Предыдущий ученик"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepSelectedStudent(1)}
                        className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                        title="Следующий ученик"
                        aria-label="Следующий ученик"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedStudentRowIdx(null)}
                    className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Закрыть"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-[#F8FBFE] dark:bg-slate-800 border border-[#DCE8F5] dark:border-slate-700 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-[#475569] dark:text-slate-400">
                    Ср. балл
                  </div>
                  <div className="font-mono-tabular font-bold text-lg text-[#112A56] dark:text-white">
                    {selectedStudentData.average !== null
                      ? selectedStudentData.average.toFixed(2)
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#DCFCE7] text-[#166534]">
                  <div className="text-[11px]">5</div>
                  <div className="font-mono-tabular font-bold text-lg">
                    {selectedStudentData.counts['5']}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#E0F2FE] text-[#075985]">
                  <div className="text-[11px]">4</div>
                  <div className="font-mono-tabular font-bold text-lg">
                    {selectedStudentData.counts['4']}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FEF3C7] text-[#92400E]">
                  <div className="text-[11px]">3</div>
                  <div className="font-mono-tabular font-bold text-lg">
                    {selectedStudentData.counts['3']}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#047857]">
                  <div className="text-[11px]">ДЗ ✅</div>
                  <div className="font-mono-tabular font-bold text-lg">
                    {selectedStudentData.counts.hwDone}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F3E8FF] text-[#6B21A8]">
                  <div className="text-[11px]">Н</div>
                  <div className="font-mono-tabular font-bold text-lg">
                    {selectedStudentData.counts.absent}
                  </div>
                </div>
              </div>

              {/* Modal Virtual Simulator */}
              <div className="mt-3 p-3 rounded-2xl bg-[#FFFDF5] dark:bg-slate-800 border border-[#FFD43B] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-[#112A56] dark:text-white mr-1">
                    Что если:
                  </span>
                  {[5, 4, 3].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setModalSimGrades((prev) => [...prev, g])}
                      className={`px-2 py-0.5 rounded-lg text-xs font-mono-tabular cursor-pointer ${getGradeChipStyle(
                        String(g)
                      )}`}
                    >
                      +{g}
                    </button>
                  ))}
                  {modalSimGrades.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setModalSimGrades([])}
                      className="text-[11px] font-semibold text-[#64748B] hover:text-[#EF4444] ml-1 cursor-pointer"
                    >
                      Сброс ({modalSimGrades.join(',')})
                    </button>
                  )}
                </div>
                <span className="text-xs font-mono-tabular font-bold text-[#0891D1]">
                  {(() => {
                    const combined = [
                      ...selectedStudentData.rawNumericGrades,
                      ...modalSimGrades,
                    ];
                    if (combined.length === 0) return '—';
                    const avg =
                      combined.reduce((a, b) => a + b, 0) / combined.length;
                    return `Станет: ${avg.toFixed(2)}`;
                  })()}
                </span>
              </div>

              {/* Entry filter inside modal */}
              {!isFinalTableMode && (
                <div className="mt-3 flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl max-w-full">
                  {(
                    [
                      { id: 'all', label: 'Все' },
                      { id: 'grade', label: 'Оценки' },
                      { id: 'hw', label: 'ДЗ' },
                      { id: 'absent', label: 'Пропуски' },
                    ] as { id: ModalEntryFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setModalEntryFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        modalEntryFilter === tab.id
                          ? 'bg-white dark:bg-slate-900 text-[#112A56] dark:text-white shadow-xs'
                          : 'text-[#475569] dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 max-h-56 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl">
                {(() => {
                  const visibleEntries =
                    modalEntryFilter === 'all'
                      ? selectedStudentData.entries
                      : selectedStudentData.entries.filter(
                          (e) => e.kind === modalEntryFilter
                        );
                  if (visibleEntries.length === 0) {
                    return (
                      <div className="p-6 text-center text-xs text-[#64748B]">
                        Записей в этой категории пока нет
                      </div>
                    );
                  }
                  return visibleEntries.map((item, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-[#334E7B] dark:text-slate-300">
                        {item.colTitle}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg font-mono-tabular ${getGradeChipStyle(
                          item.value
                        )}`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ));
                })()}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    handleSelectMyName(selectedStudentData.name);
                    setSelectedStudentRowIdx(null);
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-[#0891D1] bg-[#E5F4FC] dark:bg-slate-800 rounded-xl hover:opacity-90 cursor-pointer"
                >
                  Выбрать как «Мои оценки»
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentRowIdx(null)}
                  className="px-4 py-2 text-sm font-semibold bg-[#112A56] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl cursor-pointer"
                >
                  Закрыть
                </button>
              </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        );
        return typeof document !== 'undefined'
          ? createPortal(studentModal, document.body)
          : studentModal;
      })()}

      {/* Quick Grade Picker Modal (Edit Mode only) */}
      {(() => {
        const gradePickerModal = (
          <AnimatePresence>
            {isTeacherMode && editingCell && (
              <motion.div
                initial={shouldAnimate ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                exit={shouldAnimate ? { opacity: 0 } : undefined}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs"
              >
                <motion.div
                  initial={
                    shouldAnimate ? { opacity: 0, scale: 0.94, y: 12 } : false
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={shouldAnimate ? { opacity: 0, scale: 0.96, y: 8 } : undefined}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl"
                >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                    {editingCell.rowLabel} · {editingCell.colLabel}
                  </p>
                  <h3 className="mt-0.5 font-display font-black text-xl text-[#112A56] dark:text-white">
                    Поставить оценку или изменить значение
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="p-2 rounded-xl text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Закрыть"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {editingCell.rowIndex !== headerRowIndex &&
                editingCell.colIndex !== nameColIndex && (
                  <div className="mt-4">
                    <span className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-2">
                      Быстрый выбор:
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {['5', '4', '3', '2', '✅', '❌', 'Н'].map((grade) => (
                        <button
                          key={grade}
                          type="button"
                          onClick={() => {
                            handleCellDraftUpdate(
                              editingCell.rowIndex,
                              editingCell.colIndex,
                              grade
                            );
                            setEditingCell(null);
                          }}
                          className={`py-2.5 rounded-xl font-mono-tabular text-base cursor-pointer transition-transform hover:scale-[1.03] ${getGradeChipStyle(
                            grade
                          )}`}
                        >
                          {grade}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          handleCellDraftUpdate(
                            editingCell.rowIndex,
                            editingCell.colIndex,
                            ''
                          );
                          setEditingCell(null);
                        }}
                        className="py-2.5 rounded-xl text-xs font-semibold bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] cursor-pointer"
                      >
                        Очистить
                      </button>
                    </div>
                  </div>
                )}

              <div className="mt-4">
                <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                  Значение ячейки
                </label>
                <input
                  type="text"
                  value={editingCell.value}
                  onChange={(e) =>
                    setEditingCell({ ...editingCell, value: e.target.value })
                  }
                  placeholder="Например: 5, 4+, 4/5 или ✅"
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-[#112A56] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#112A56]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCellDraftUpdate(
                        editingCell.rowIndex,
                        editingCell.colIndex,
                        editingCell.value
                      );
                      setEditingCell(null);
                    }
                  }}
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCellDraftUpdate(
                      editingCell.rowIndex,
                      editingCell.colIndex,
                      editingCell.value
                    );
                    setEditingCell(null);
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-[#112A56] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl hover:opacity-90 cursor-pointer"
                >
                  Применить
                </button>
              </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        );
        return typeof document !== 'undefined'
          ? createPortal(gradePickerModal, document.body)
          : gradePickerModal;
      })()}

      {/* Explicit Confirmation Dialog before writing to Google Sheets */}
      {showSaveConfirmModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs">
            <div className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl">
            <h3 className="font-display font-black text-xl text-[#112A56] dark:text-white">
              Подтвердите запись в Google Таблицу
            </h3>
            <p className="mt-2 text-sm text-[#334E7B] dark:text-slate-300">
              В лист{' '}
              <strong className="text-[#112A56] dark:text-white">
                «{activeSheetTitle}»
              </strong>{' '}
              таблицы «{meta?.title}» будет записано изменений:{' '}
              <strong className="font-mono-tabular text-[#112A56] dark:text-white">
                {pendingChanges.length}
              </strong>
              .
            </p>

            <div className="mt-4 max-h-60 overflow-y-auto border border-[#E2E8F0] dark:border-slate-800 rounded-2xl divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-[#F8FBFE] dark:bg-slate-800/70">
              {pendingChanges.map((ch, idx) => (
                <div
                  key={`${ch.rowIndex}-${ch.colIndex}-${idx}`}
                  className="px-3.5 py-2.5 text-xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#112A56] dark:text-white truncate">
                      {ch.rowLabel} · {ch.colLabel}
                    </div>
                    <div className="font-mono-tabular text-[#64748B]">
                      Ячейка {colIndexToLetter(ch.colIndex)}
                      {ch.rowIndex + 1}
                    </div>
                  </div>
                  <div className="font-mono-tabular shrink-0 flex items-center gap-1.5">
                    <span className="text-[#64748B] line-through">
                      {ch.oldValue || 'пусто'}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span className="font-bold text-[#166534] dark:text-emerald-400">
                      {ch.newValue || 'очистить'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSaveConfirmModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmSaveToSheets}
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {isSaving ? 'Сохранение...' : 'Подтвердить и записать'}
              </button>
            </div>
            </div>
          </div>,
          document.body
        )}

      {/* Confirm discarding unsaved edits on refresh / tab switch */}
      {pendingRefreshTab &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs">
            <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl">
              <h3 className="font-display font-black text-xl text-[#112A56] dark:text-white">
                Есть несохранённые оценки
              </h3>
              <p className="mt-2 text-sm text-[#334E7B] dark:text-slate-300">
                У вас есть {pendingChanges.length} несохранённых изменений. Если
                обновить или переключить лист сейчас, они будут потеряны.
              </p>
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPendingRefreshTab(null)}
                  className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDiscardAndRefresh}
                  className="px-4 py-2 text-sm font-bold bg-[#EF4444] text-white rounded-xl hover:bg-[#DC2626] cursor-pointer"
                >
                  Сбросить и обновить
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Add Column (Date) Modal */}
      {showAddColumnModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs">
            <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl">
              <h3 className="font-display font-black text-xl text-[#112A56] dark:text-white">
                Новый столбец в журнале
              </h3>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                Например, дата урока или тема работы. После добавления нажмите
                «Сохранить в таблицу».
              </p>
              <input
                type="text"
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
                placeholder="Например: 14.12"
                className="mt-4 w-full px-3.5 py-2.5 text-sm font-medium text-[#112A56] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#112A56]"
                autoFocus
              />
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddColumnModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-4 py-2 text-sm font-semibold bg-[#112A56] dark:bg-[#FFD43B] text-white dark:text-[#112A56] rounded-xl cursor-pointer"
                >
                  Добавить столбец
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Add Student Row Confirmation Modal */}
      {showAddStudentModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#112A56]/45 backdrop-blur-xs">
            <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-[3px] border-[#112A56] dark:border-slate-700 rounded-3xl p-4 sm:p-6 shadow-xl">
              <h3 className="font-display font-black text-xl text-[#112A56] dark:text-white">
                Добавить ученика в таблицу
              </h3>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                Новая строка будет сразу добавлена в лист «{activeSheetTitle}»
                вашей Google Таблицы.
              </p>
              <input
                type="text"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder="Имя и фамилия ученика"
                className="mt-4 w-full px-3.5 py-2.5 text-sm font-medium text-[#112A56] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#112A56]"
                autoFocus
              />
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-semibold text-[#334E7B] dark:text-slate-300 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddStudent}
                  disabled={isSaving || !newStudentName.trim()}
                  className="px-4 py-2 text-sm font-bold bg-[#2BB656] text-white rounded-xl hover:bg-[#239C48] disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? 'Добавление...' : 'Подтвердить и добавить'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ReportCardModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        studentName={myStudentName}
        quarterLabel={
          isFinalTableMode
            ? FINAL_QUARTER_META.find((q) => q.key === finalQuarter)?.label ||
              'Итоговые'
            : activeSection.label || 'Текущая четверть'
        }
        records={myMultiSubjectRecords}
        frameColorHex={frameColorHex}
        enableAnimations={enableAnimations}
      />

      <AppHelpModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        initialSection="gradebook"
      />
    </div>
  );
};
