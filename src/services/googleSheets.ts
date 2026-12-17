import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DEFAULT_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/114C_po8EF0Up0Zbc898oBxNv_D2YDNUJqtNi1dvVALc/edit?gid=595091036#gid=595091036';
export const DEFAULT_SPREADSHEET_ID = '114C_po8EF0Up0Zbc898oBxNv_D2YDNUJqtNi1dvVALc';
export const DEFAULT_SHEET_GID = 595091036;

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
// Strictly in-memory token cache (never localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: SheetTabInfo[];
}

export interface PendingCellChange {
  rowIndex: number; // 0-based in sheet values
  colIndex: number; // 0-based in sheet values
  oldValue: string;
  newValue: string;
  rowLabel: string;
  colLabel: string;
}

export class AuthExpiredError extends Error {
  constructor(message = 'Сессия Google истекла. Войдите снова.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'SheetsApiError';
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.(user);
    }
  });
};

export function getAuthErrorMessage(err: unknown): {
  message: string;
  isUserCancelled: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        message:
          'Окно входа Google было закрыто до завершения авторизации. Нажмите «Войти через Google» ещё раз и дождитесь возврата в приложение.',
        isUserCancelled: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        message:
          'Предыдущий запрос на вход был отменён. Нажмите «Войти через Google» ещё раз.',
        isUserCancelled: true,
      };
    case 'auth/popup-blocked':
      return {
        message:
          'Браузер заблокировал всплывающее окно входа. Разрешите всплывающие окна для этого сайта и повторите попытку.',
        isUserCancelled: false,
      };
    case 'auth/unauthorized-domain':
      return {
        message:
          'Текущий адрес сайта не разрешён для входа через Google. Откройте приложение по основному адресу или проверьте настройки домена.',
        isUserCancelled: false,
      };
    case 'auth/network-request-failed':
      return {
        message:
          'Сетевая ошибка при входе в Google. Проверьте подключение к интернету и попробуйте снова.',
        isUserCancelled: false,
      };
    default:
      return {
        message: 'Не удалось выполнить вход через Google. Попробуйте ещё раз.',
        isUserCancelled: false,
      };
  }
}

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Не удалось получить токен доступа Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const getCurrentUser = (): User | null => auth.currentUser;

export const logout = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

export function parseSpreadsheetInput(input: string): {
  spreadsheetId: string;
  gid: number | null;
} {
  const trimmed = input.trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
  if (idMatch) {
    return {
      spreadsheetId: idMatch[1],
      gid: gidMatch ? Number(gidMatch[1]) : null,
    };
  }
  return {
    spreadsheetId: trimmed,
    gid: null,
  };
}

export function colIndexToLetter(colIndex: number): string {
  let n = colIndex;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function formatA1Cell(sheetTitle: string, rowIndex: number, colIndex: number): string {
  const escapedTitle = sheetTitle.replace(/'/g, "''");
  return `'${escapedTitle}'!${colIndexToLetter(colIndex)}${rowIndex + 1}`;
}

async function sheetsFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = cachedAccessToken;
  if (!token) {
    throw new AuthExpiredError();
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new AuthExpiredError();
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const apiMessage =
      data?.error?.message || `Ошибка Google Sheets API (${res.status})`;
    throw new SheetsApiError(res.status, apiMessage);
  }

  return data as T;
}

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (csvText[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export async function fetchPublicSpreadsheetMeta(
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const cleanId = spreadsheetId.trim();
  if (!/^[a-zA-Z0-9-_]{10,100}$/.test(cleanId)) {
    throw new SheetsApiError(400, 'Некорректный идентификатор таблицы.');
  }

  const targetUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    cleanId
  )}/htmlview`;
  const res = await fetch('/api/sheet?url=' + encodeURIComponent(targetUrl));

  if (!res.ok) {
    const errJson = await res
      .clone()
      .json()
      .catch(() => null as { error?: string } | null);
    throw new SheetsApiError(
      res.status,
      errJson?.error ||
        (res.status === 401 || res.status === 403
          ? 'Таблица закрыта для просмотра по ссылке. Попросите учителя включить доступ «Все, у кого есть ссылка» или войдите как редактор.'
          : `Не удалось загрузить таблицу (HTTP ${res.status}).`)
    );
  }

  const html = await res.text();
  if (
    html.includes('accounts.google.com/ServiceLogin') ||
    html.includes('Request access')
  ) {
    throw new SheetsApiError(
      403,
      'У этой таблицы отключён просмотр по ссылке. Войдите через Google как участник с доступом.'
    );
  }

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : 'Журнал';
  const title = rawTitle
    .replace(/\s*-\s*Google\s*(Sheets|Spreadsheets|Таблицы).*$/i, '')
    .trim();

  const seenGids = new Set<number>();
  const sheets: SheetTabInfo[] = [];
  const tabRegex =
    /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]*",\s*gid:\s*"(\d+)"/g;
  let match: RegExpExecArray | null;
  while ((match = tabRegex.exec(html)) !== null) {
    const sheetName = decodeHtmlEntities(match[1]);
    const gid = Number(match[2]);
    if (!seenGids.has(gid)) {
      seenGids.add(gid);
      sheets.push({
        sheetId: gid,
        title: sheetName || 'Лист',
        rowCount: 100,
        columnCount: 26,
      });
    }
  }

  return {
    spreadsheetId: cleanId,
    title: title || 'Школьный журнал',
    sheets,
  };
}

export async function fetchPublicSheetValues(
  spreadsheetId: string,
  gid: number
): Promise<string[][]> {
  const cleanId = spreadsheetId.trim();
  const cleanGid = String(gid ?? 0).trim();
  if (!/^[a-zA-Z0-9-_]{10,100}$/.test(cleanId)) {
    throw new SheetsApiError(400, 'Некорректный идентификатор таблицы.');
  }
  if (!/^\d+$/.test(cleanGid)) {
    throw new SheetsApiError(400, 'Некорректный идентификатор листа (gid).');
  }

  const targetUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    cleanId
  )}/export?format=csv&gid=${encodeURIComponent(cleanGid)}`;
  const res = await fetch('/api/sheet?url=' + encodeURIComponent(targetUrl));

  if (!res.ok) {
    const errJson = await res
      .clone()
      .json()
      .catch(() => null as { error?: string } | null);
    throw new SheetsApiError(
      res.status,
      errJson?.error ||
        (res.status === 401 || res.status === 403
          ? 'Нет доступа к просмотру листа по ссылке.'
          : `Не удалось загрузить лист (HTTP ${res.status}).`)
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const bodyText = await res.text();
  if (
    contentType.includes('text/html') &&
    bodyText.includes('ServiceLogin')
  ) {
    throw new SheetsApiError(403, 'Таблица требует входа в Google-аккаунт.');
  }

  return parseCsv(bodyText);
}

export async function fetchSpreadsheetMeta(
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`;

  const raw = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(url);

  return {
    spreadsheetId: raw.spreadsheetId,
    title: raw.properties?.title || 'Школьный журнал',
    sheets: (raw.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || 'Лист',
      rowCount: s.properties?.gridProperties?.rowCount ?? 100,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = encodeURIComponent(`'${sheetTitle.replace(/'/g, "''")}'`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;

  const raw = await sheetsFetch<{ values?: string[][] }>(url);
  return raw.values || [];
}

export async function batchUpdateCells(
  spreadsheetId: string,
  sheetTitle: string,
  changes: PendingCellChange[]
): Promise<{ totalUpdatedCells: number }> {
  if (changes.length === 0) {
    return { totalUpdatedCells: 0 };
  }

  const data = changes.map((change) => ({
    range: formatA1Cell(sheetTitle, change.rowIndex, change.colIndex),
    majorDimension: 'ROWS',
    values: [[change.newValue]],
  }));

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;

  const res = await sheetsFetch<{ totalUpdatedCells?: number }>(url, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });

  return { totalUpdatedCells: res.totalUpdatedCells ?? changes.length };
}

export async function appendSheetRow(
  spreadsheetId: string,
  sheetTitle: string,
  rowValues: string[]
): Promise<void> {
  const range = encodeURIComponent(`'${sheetTitle.replace(/'/g, "''")}'!A1`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  await sheetsFetch(url, {
    method: 'POST',
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: [rowValues],
    }),
  });
}
