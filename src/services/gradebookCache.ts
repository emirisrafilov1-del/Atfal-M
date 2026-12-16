import {
  DEFAULT_SHEET_GID,
  DEFAULT_SPREADSHEET_ID,
  DEFAULT_SPREADSHEET_URL,
  fetchPublicSheetValues,
  fetchPublicSpreadsheetMeta,
  fetchSheetValues,
  fetchSpreadsheetMeta,
  parseSpreadsheetInput,
  SheetTabInfo,
  SpreadsheetMetadata,
} from './googleSheets';

export const MY_NAME_STORAGE_KEY = 'atfal_5m_my_name_v1';
export const SHEET_URL_STORAGE_KEY = 'atfal_5m_sheet_url_v1';
export const MY_NAME_SYNC_EVENT = 'atfal_5m_my_name_changed';

let activeStudentAccountId: string | null = null;

function getStudentNameStorageKey(): string {
  return activeStudentAccountId
    ? `atfal_5m_acc_${activeStudentAccountId}_my_name`
    : MY_NAME_STORAGE_KEY;
}

export function setActiveStudentAccountScope(
  accountId: string | null,
  fallbackStudentName?: string
): void {
  activeStudentAccountId = accountId;
  if (accountId && fallbackStudentName) {
    try {
      const key = getStudentNameStorageKey();
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, fallbackStudentName);
      }
    } catch {
      // Ignore storage errors
    }
  }
  const currentName = loadSavedStudentName();
  try {
    window.dispatchEvent(
      new CustomEvent(MY_NAME_SYNC_EVENT, { detail: { name: currentName } })
    );
  } catch {
    // Ignore dispatch errors
  }
}

export interface SavedSheetConfig {
  url: string;
  spreadsheetId: string;
  gid: number | null;
}

export function loadSavedSheetConfig(): SavedSheetConfig {
  try {
    const saved = localStorage.getItem(SHEET_URL_STORAGE_KEY);
    if (saved) {
      const parsed = parseSpreadsheetInput(saved);
      if (parsed.spreadsheetId) {
        return {
          url: saved,
          spreadsheetId: parsed.spreadsheetId,
          gid: parsed.gid,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {
    url: DEFAULT_SPREADSHEET_URL,
    spreadsheetId: DEFAULT_SPREADSHEET_ID,
    gid: DEFAULT_SHEET_GID,
  };
}

export function loadSavedStudentName(): string {
  try {
    return localStorage.getItem(getStudentNameStorageKey()) || '';
  } catch {
    return '';
  }
}

export function saveStudentName(name: string): void {
  try {
    const key = getStudentNameStorageKey();
    if (name) {
      localStorage.setItem(key, name);
    } else {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(
      new CustomEvent(MY_NAME_SYNC_EVENT, { detail: { name } })
    );
  } catch {
    // Ignore storage errors
  }
}

const metaCache = new Map<string, SpreadsheetMetadata>();
const metaInFlight = new Map<string, Promise<SpreadsheetMetadata>>();

const sheetValuesCache = new Map<string, string[][]>();
const sheetValuesInFlight = new Map<string, Promise<string[][]>>();

function makeValuesKey(spreadsheetId: string, gid: number): string {
  return `${spreadsheetId}:${gid}`;
}

export function getCachedSheetValuesSync(
  spreadsheetId: string,
  gid: number
): string[][] | undefined {
  return sheetValuesCache.get(makeValuesKey(spreadsheetId, gid));
}

export function setCachedSheetValuesSync(
  spreadsheetId: string,
  gid: number,
  values: string[][]
): void {
  sheetValuesCache.set(makeValuesKey(spreadsheetId, gid), values);
}

export function clearSpreadsheetCache(spreadsheetId?: string): void {
  if (!spreadsheetId) {
    metaCache.clear();
    sheetValuesCache.clear();
    return;
  }
  metaCache.delete(spreadsheetId);
  for (const key of Array.from(sheetValuesCache.keys())) {
    if (key.startsWith(`${spreadsheetId}:`)) {
      sheetValuesCache.delete(key);
    }
  }
}

export async function getOrFetchSpreadsheetMeta(
  spreadsheetId: string,
  options?: { useOAuth?: boolean; forceRefresh?: boolean }
): Promise<SpreadsheetMetadata> {
  const useOAuth = Boolean(options?.useOAuth);
  const forceRefresh = Boolean(options?.forceRefresh);

  if (!forceRefresh) {
    const cached = metaCache.get(spreadsheetId);
    if (cached) return cached;
  }

  const inflightKey = `${spreadsheetId}:${useOAuth ? 'oauth' : 'pub'}`;
  const existing = metaInFlight.get(inflightKey);
  if (existing && !forceRefresh) return existing;

  const promise = (
    useOAuth
      ? fetchSpreadsheetMeta(spreadsheetId)
      : fetchPublicSpreadsheetMeta(spreadsheetId)
  )
    .then((res) => {
      metaCache.set(spreadsheetId, res);
      return res;
    })
    .finally(() => {
      metaInFlight.delete(inflightKey);
    });

  metaInFlight.set(inflightKey, promise);
  return promise;
}

export async function getOrFetchSheetValues(
  spreadsheetId: string,
  sheet: SheetTabInfo,
  options?: { useOAuth?: boolean; forceRefresh?: boolean }
): Promise<string[][]> {
  const useOAuth = Boolean(options?.useOAuth);
  const forceRefresh = Boolean(options?.forceRefresh);
  const cacheKey = makeValuesKey(spreadsheetId, sheet.sheetId);

  if (!forceRefresh) {
    const cached = sheetValuesCache.get(cacheKey);
    if (cached) return cached;
  }

  const inflightKey = `${cacheKey}:${useOAuth ? 'oauth' : 'pub'}`;
  const existing = sheetValuesInFlight.get(inflightKey);
  if (existing && !forceRefresh) return existing;

  const promise = (
    useOAuth
      ? fetchSheetValues(spreadsheetId, sheet.title)
      : fetchPublicSheetValues(spreadsheetId, sheet.sheetId)
  )
    .then((rows) => {
      sheetValuesCache.set(cacheKey, rows);
      return rows;
    })
    .finally(() => {
      sheetValuesInFlight.delete(inflightKey);
    });

  sheetValuesInFlight.set(inflightKey, promise);
  return promise;
}

export async function preloadSheetsInBatches(
  spreadsheetId: string,
  sheets: SheetTabInfo[],
  options?: {
    useOAuth?: boolean;
    forceRefresh?: boolean;
    batchSize?: number;
    onProgress?: (loaded: number, total: number, errors: number) => void;
  }
): Promise<Record<string, string[][]>> {
  const batchSize = options?.batchSize ?? 4;
  const result: Record<string, string[][]> = {};
  let completed = 0;
  let errors = 0;

  for (let i = 0; i < sheets.length; i += batchSize) {
    const batch = sheets.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (sheet) => {
        try {
          const rows = await getOrFetchSheetValues(spreadsheetId, sheet, {
            useOAuth: options?.useOAuth,
            forceRefresh: options?.forceRefresh,
          });
          result[String(sheet.sheetId)] = rows;
        } catch {
          errors++;
        } finally {
          completed++;
          options?.onProgress?.(completed, sheets.length, errors);
        }
      })
    );
  }

  return result;
}
