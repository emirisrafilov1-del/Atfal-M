import {
  AppSettings,
  DEFAULT_SETTINGS,
  HomeworkItem,
  SubjectColorKey,
} from '../data/schoolData';
import { MY_NAME_STORAGE_KEY } from './gradebookCache';

export interface StudentAccount {
  id: string;
  displayName: string;
  studentName: string;
  avatarColor: SubjectColorKey;
  secretHint?: string;
  pinSalt: string;
  pinHash: string;
  requirePinOnOpen: boolean;
  failedAttempts: number;
  lockedUntil: number;
  createdAt: string;
  updatedAt: string;
}

export const ACCOUNT_AVATAR_COLORS: SubjectColorKey[] = [
  'gold',
  'blue',
  'green',
  'teal',
  'purple',
  'orange',
  'indigo',
  'pink',
];

const ACCOUNTS_REGISTRY_KEY = 'atfal_5m_accounts_v1';
const AUTO_UNLOCK_ACCOUNT_KEY = 'atfal_5m_auto_account_id_v1';

export const GUEST_SETTINGS_KEY = 'atfal_5m_settings_v1';
export const GUEST_HOMEWORK_KEY = 'atfal_5m_homework_v1';
export const DEFAULT_LINKS_STORAGE_KEY = 'atfal_5m_default_links_v1';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;
const PBKDF2_ITERATIONS = 100_000;

export interface SavedDefaultLinks {
  defaultMeetingUrl?: string;
  subjectLinks?: Record<string, string>;
  customLinks?: Array<{ id: string; title: string; url: string }>;
}

export function sanitizeHttpUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePinHash(
  secretCode: string,
  saltBytes: Uint8Array<ArrayBuffer>
): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secretCode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

function accountSettingsKey(accountId: string): string {
  return `atfal_5m_acc_${accountId}_settings`;
}

function accountHomeworkKey(accountId: string): string {
  return `atfal_5m_acc_${accountId}_homework`;
}

function accountNameKey(accountId: string): string {
  return `atfal_5m_acc_${accountId}_my_name`;
}

export function loadStudentAccounts(): StudentAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as StudentAccount[];
  } catch {
    return [];
  }
}

function saveStudentAccounts(accounts: StudentAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_REGISTRY_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

export function setAutoUnlockAccountId(accountId: string | null): void {
  try {
    if (accountId) {
      localStorage.setItem(AUTO_UNLOCK_ACCOUNT_KEY, accountId);
    } else {
      localStorage.removeItem(AUTO_UNLOCK_ACCOUNT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAutoUnlockOnDevice(): void {
  setAutoUnlockAccountId(null);
}

export function getAutoUnlockAccount(): StudentAccount | null {
  try {
    const id = localStorage.getItem(AUTO_UNLOCK_ACCOUNT_KEY);
    if (!id) return null;
    const acc = loadStudentAccounts().find((a) => a.id === id) || null;
    if (!acc || acc.requirePinOnOpen) {
      localStorage.removeItem(AUTO_UNLOCK_ACCOUNT_KEY);
      return null;
    }
    return acc;
  } catch {
    return null;
  }
}

export async function createStudentAccount(params: {
  displayName: string;
  studentName: string;
  secretCode: string;
  secretHint?: string;
  avatarColor: SubjectColorKey;
  requirePinOnOpen: boolean;
}): Promise<
  { ok: true; account: StudentAccount } | { ok: false; error: string }
> {
  const cleanName = params.displayName.trim();
  const cleanStudentName = params.studentName.trim() || cleanName;
  const cleanCode = params.secretCode.trim();

  if (cleanName.length < 2) {
    return {
      ok: false,
      error: 'Выберите себя из списка или введите имя (минимум 2 буквы).',
    };
  }
  if (cleanCode.length < 4) {
    return {
      ok: false,
      error: 'Придумайте секретный код или слово минимум из 4 символов.',
    };
  }

  const existing = loadStudentAccounts();
  const duplicateLabel = existing.find(
    (a) => a.displayName.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicateLabel) {
    return {
      ok: false,
      error:
        'Профиль с таким логином уже есть на этом устройстве. Укажите другой логин для профиля (например, добавьте прозвище или цифру) или войдите по коду.',
    };
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashBytes = await derivePinHash(cleanCode, salt);
  const nowIso = new Date().toISOString();
  const id = `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const account: StudentAccount = {
    id,
    displayName: cleanName,
    studentName: cleanStudentName,
    avatarColor: params.avatarColor,
    secretHint: params.secretHint?.trim() || undefined,
    pinSalt: bytesToBase64(salt),
    pinHash: bytesToBase64(hashBytes),
    requirePinOnOpen: params.requirePinOnOpen,
    failedAttempts: 0,
    lockedUntil: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Migrate existing Guest data cleanly into the very first created profile
  if (existing.length === 0) {
    try {
      const guestSettingsRaw = localStorage.getItem(GUEST_SETTINGS_KEY);
      if (guestSettingsRaw) {
        localStorage.setItem(accountSettingsKey(id), guestSettingsRaw);
      }
      const guestHomeworkRaw = localStorage.getItem(GUEST_HOMEWORK_KEY);
      if (guestHomeworkRaw) {
        localStorage.setItem(accountHomeworkKey(id), guestHomeworkRaw);
      }
    } catch {
      // Ignore storage errors
    }
  }

  try {
    localStorage.setItem(accountNameKey(id), cleanStudentName);
  } catch {
    // Ignore storage errors
  }

  saveStudentAccounts([...existing, account]);
  setAutoUnlockAccountId(params.requirePinOnOpen ? null : id);

  return { ok: true, account };
}

export async function verifyStudentAccountPin(
  accountId: string,
  secretCode: string
): Promise<
  { ok: true; account: StudentAccount } | { ok: false; error: string }
> {
  const accounts = loadStudentAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) {
    return { ok: false, error: 'Аккаунт не найден на этом устройстве.' };
  }

  const account = accounts[idx];
  const now = Date.now();
  if (account.lockedUntil > now) {
    const sec = Math.ceil((account.lockedUntil - now) / 1000);
    return {
      ok: false,
      error: `Слишком много неверных попыток. Подождите ${sec} сек.`,
    };
  }

  const cleanCode = secretCode.trim();
  if (!cleanCode) {
    return { ok: false, error: 'Введите ваш секретный код или слово.' };
  }

  let matched = false;
  try {
    const saltBytes = base64ToBytes(account.pinSalt);
    const storedHash = base64ToBytes(account.pinHash);
    const derived = await derivePinHash(cleanCode, saltBytes);
    matched = constantTimeEqual(derived, storedHash);
  } catch {
    matched = false;
  }

  if (!matched) {
    const nextFailed = (account.failedAttempts || 0) + 1;
    const hitLimit = nextFailed >= MAX_FAILED_ATTEMPTS;
    const updated: StudentAccount = {
      ...account,
      failedAttempts: hitLimit ? 0 : nextFailed,
      lockedUntil: hitLimit ? now + LOCKOUT_DURATION_MS : 0,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [...accounts];
    nextList[idx] = updated;
    saveStudentAccounts(nextList);

    if (hitLimit) {
      return {
        ok: false,
        error: 'Код введён неверно 5 раз. Включена пауза 30 секунд.',
      };
    }
    const left = MAX_FAILED_ATTEMPTS - nextFailed;
    return {
      ok: false,
      error: `Неверный секретный код или слово. Осталось попыток: ${left}.`,
    };
  }

  const unlocked: StudentAccount = {
    ...account,
    failedAttempts: 0,
    lockedUntil: 0,
    updatedAt: new Date().toISOString(),
  };
  const nextList = [...accounts];
  nextList[idx] = unlocked;
  saveStudentAccounts(nextList);
  setAutoUnlockAccountId(unlocked.requirePinOnOpen ? null : unlocked.id);

  return { ok: true, account: unlocked };
}

export function updateStudentAccountProfile(
  accountId: string,
  patch: {
    avatarColor?: SubjectColorKey;
    requirePinOnOpen?: boolean;
    displayName?: string;
    studentName?: string;
  }
): StudentAccount | null {
  const accounts = loadStudentAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) return null;

  const updated: StudentAccount = {
    ...accounts[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  const nextList = [...accounts];
  nextList[idx] = updated;
  saveStudentAccounts(nextList);

  if (typeof patch.requirePinOnOpen === 'boolean') {
    const autoId = (() => {
      try {
        return localStorage.getItem(AUTO_UNLOCK_ACCOUNT_KEY);
      } catch {
        return null;
      }
    })();
    if (patch.requirePinOnOpen && autoId === accountId) {
      clearAutoUnlockOnDevice();
    } else if (!patch.requirePinOnOpen) {
      setAutoUnlockAccountId(accountId);
    }
  }

  return updated;
}

export async function changeStudentAccountPin(
  accountId: string,
  currentCode: string,
  nextCode: string,
  nextHint?: string
): Promise<
  { ok: true; account: StudentAccount } | { ok: false; error: string }
> {
  const check = await verifyStudentAccountPin(accountId, currentCode);
  if (!check.ok) {
    return check;
  }

  const cleanNext = nextCode.trim();
  if (cleanNext.length < 4) {
    return {
      ok: false,
      error: 'Новый код должен содержать минимум 4 символа.',
    };
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashBytes = await derivePinHash(cleanNext, salt);

  const accounts = loadStudentAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) {
    return { ok: false, error: 'Аккаунт не найден.' };
  }

  const updated: StudentAccount = {
    ...accounts[idx],
    pinSalt: bytesToBase64(salt),
    pinHash: bytesToBase64(hashBytes),
    secretHint: nextHint?.trim() || undefined,
    failedAttempts: 0,
    lockedUntil: 0,
    updatedAt: new Date().toISOString(),
  };
  const nextList = [...accounts];
  nextList[idx] = updated;
  saveStudentAccounts(nextList);

  return { ok: true, account: updated };
}

export async function deleteStudentAccount(
  accountId: string,
  secretCode: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const check = await verifyStudentAccountPin(accountId, secretCode);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  const accounts = loadStudentAccounts().filter((a) => a.id !== accountId);
  saveStudentAccounts(accounts);

  try {
    localStorage.removeItem(accountSettingsKey(accountId));
    localStorage.removeItem(accountHomeworkKey(accountId));
    localStorage.removeItem(accountNameKey(accountId));
    if (localStorage.getItem(AUTO_UNLOCK_ACCOUNT_KEY) === accountId) {
      localStorage.removeItem(AUTO_UNLOCK_ACCOUNT_KEY);
    }
    if (accounts.length === 0) {
      localStorage.removeItem(MY_NAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }

  return { ok: true };
}

export function loadSavedDefaultLinks(): SavedDefaultLinks {
  try {
    const raw = localStorage.getItem(DEFAULT_LINKS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedDefaultLinks;
  } catch {
    return {};
  }
}

export function saveDefaultLinks(payload: SavedDefaultLinks): void {
  try {
    localStorage.setItem(DEFAULT_LINKS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

function hydrateSettingsFromKey(storageKey: string): AppSettings {
  try {
    const defaultLinks = loadSavedDefaultLinks();
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        defaultMeetingUrl:
          defaultLinks.defaultMeetingUrl ?? DEFAULT_SETTINGS.defaultMeetingUrl,
        subjectLinks: defaultLinks.subjectLinks ?? DEFAULT_SETTINGS.subjectLinks,
        customLinks: defaultLinks.customLinks ?? DEFAULT_SETTINGS.customLinks,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultMeetingUrl:
        parsed.defaultMeetingUrl ||
        defaultLinks.defaultMeetingUrl ||
        DEFAULT_SETTINGS.defaultMeetingUrl,
      subjectLinks:
        parsed.subjectLinks && Object.keys(parsed.subjectLinks).length > 0
          ? parsed.subjectLinks
          : defaultLinks.subjectLinks || DEFAULT_SETTINGS.subjectLinks,
      customLinks:
        parsed.customLinks && parsed.customLinks.length > 0
          ? parsed.customLinks
          : defaultLinks.customLinks || DEFAULT_SETTINGS.customLinks,
      className: DEFAULT_SETTINGS.className,
      weekPreset: DEFAULT_SETTINGS.weekPreset,
      timeSlots: DEFAULT_SETTINGS.timeSlots,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function hydrateHomeworkFromKey(storageKey: string): HomeworkItem[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HomeworkItem[]) : [];
  } catch {
    return [];
  }
}

export function loadGuestSettings(): AppSettings {
  return hydrateSettingsFromKey(GUEST_SETTINGS_KEY);
}

export function saveGuestSettings(next: AppSettings): void {
  try {
    localStorage.setItem(GUEST_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function loadGuestHomework(): HomeworkItem[] {
  return hydrateHomeworkFromKey(GUEST_HOMEWORK_KEY);
}

export function saveGuestHomework(next: HomeworkItem[]): void {
  try {
    localStorage.setItem(GUEST_HOMEWORK_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function loadAccountSettings(accountId: string): AppSettings {
  return hydrateSettingsFromKey(accountSettingsKey(accountId));
}

export function saveAccountSettings(accountId: string, next: AppSettings): void {
  try {
    localStorage.setItem(accountSettingsKey(accountId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function loadAccountHomework(accountId: string): HomeworkItem[] {
  return hydrateHomeworkFromKey(accountHomeworkKey(accountId));
}

export function saveAccountHomework(
  accountId: string,
  next: HomeworkItem[]
): void {
  try {
    localStorage.setItem(accountHomeworkKey(accountId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function resetProfileData(
  accountId: string | null,
  currentSettings: AppSettings
): { settings: AppSettings; homework: HomeworkItem[] } {
  const savedDefaults = loadSavedDefaultLinks();
  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    defaultMeetingUrl:
      savedDefaults.defaultMeetingUrl ||
      currentSettings.defaultMeetingUrl ||
      '',
    subjectLinks:
      savedDefaults.subjectLinks &&
      Object.keys(savedDefaults.subjectLinks).length > 0
        ? savedDefaults.subjectLinks
        : currentSettings.subjectLinks,
    customLinks:
      savedDefaults.customLinks && savedDefaults.customLinks.length > 0
        ? savedDefaults.customLinks
        : currentSettings.customLinks || [],
  };

  const sKey = accountId ? accountSettingsKey(accountId) : GUEST_SETTINGS_KEY;
  const hKey = accountId ? accountHomeworkKey(accountId) : GUEST_HOMEWORK_KEY;
  try {
    localStorage.setItem(sKey, JSON.stringify(nextSettings));
    localStorage.removeItem(hKey);
  } catch {
    // Ignore storage errors
  }

  return { settings: nextSettings, homework: [] };
}
