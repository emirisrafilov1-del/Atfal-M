import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { saveStudentName } from './gradebookCache';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const chatAuth = getAuth(app);

function initChatDb(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  try {
    return initializeFirestore(
      app,
      {
        // Force HTTP long-polling so zero WebSockets are opened by Firestore
        experimentalForceLongPolling: true,
      },
      dbId
    );
  } catch {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const chatDb = initChatDb();

export const MAX_CHAT_NAME_LENGTH = 60;
export const MAX_CHAT_TEXT_LENGTH = 1500;
export const MAX_PREVIEW_LENGTH = 160;
export const MAX_VOICE_SECONDS = 180;
export const MAX_AUDIO_DATA_URL_LENGTH = 650000;
export const MAX_IMAGE_DATA_URL_LENGTH = 320000;
export const DEFAULT_USTAZ_NAME = 'Устаза Петимат Аюбовна (Математика)';

export interface StudentAccountInfo {
  id: string;
  name: string;
}

export const CLASS_5M_STUDENT_ACCOUNTS: StudentAccountInfo[] = [
  { id: 'stu_01', name: 'Абдулхаев Камиль' },
  { id: 'stu_02', name: 'Баротов Хамза' },
  { id: 'stu_03', name: 'Гинятуллин Хасан' },
  { id: 'stu_04', name: 'Дышеков Ибрагим' },
  { id: 'stu_05', name: 'Ирназаров Амин' },
  { id: 'stu_06', name: 'Исрафилов Эмир' },
  { id: 'stu_07', name: 'Мингалимов Карим' },
  { id: 'stu_08', name: 'Ремиханов Салих' },
  { id: 'stu_09', name: 'Санжаров Муслим' },
  { id: 'stu_10', name: 'Саркисян Малик' },
  { id: 'stu_11', name: 'Султанов Руслан' },
  { id: 'stu_12', name: 'Султанов Юнус' },
  { id: 'stu_13', name: 'Уразов Махди' },
  { id: 'stu_14', name: 'Фаваризов Халид' },
];

export const CLASS_5M_DEFAULT_USTAZ_ROSTER: string[] = [
  'Устаза Петимат Аюбовна (Математика)',
  'Устаза Жайна Алмагомедовна (Русский, Литература)',
  'Устаз Мурад Аятоллаевич (География)',
  'Устаза Дарья Эдуардовна (История)',
  'Устаза Диана Хасановна (Биология)',
  'Устаза Роза Петровна (Английский)',
  'Классная руководительница Марьям Абдурахмановна',
  'Модератор Ханифа',
];

export const LEGACY_MISLABELED_ROSTER_ENTRIES = new Set([
  'Устаз класса 5М',
  'Устаза Марьям Абдурахмановна (Классный рук.)',
  'Устаза Ханифа (Модератор)',
  'Устаза Мурад Аятоллаевич (География)',
  'Устаза Мурад Аятоллаевич',
  'Устаза Мурад',
]);

const MALE_NAME_RE =
  /(?:^|[\s,()\-–—])(?:мурад|адам|ибрагим|мухаммад|мухаммед|ахмад|ахмед|али|юсуф|ислам|умар|омар|магомед|руслан|салих|хасан|хусейн|камиль|амин|эмир|карим|муслим|малик|юнус|махди|халид|хамза|тимур|артур|дамир|амир|абдурахман|абдуллах|абдулла|иса|муса|рамазан|сулейман|осман|усман|билал|заид|зейд|тарик|ильяс|дауд|шамиль|мансур|ансар|нур|фарид|саид|рашид)(?:$|[\s,()\-–—])/i;

const MALE_PATRONYMIC_RE = /(?:ович|евич|ич|оглы)(?:$|[\s,()\-–—])/i;

function isLikelyMaleStaffName(raw: string): boolean {
  const lower = raw.toLowerCase();
  return MALE_PATRONYMIC_RE.test(lower) || MALE_NAME_RE.test(lower);
}

export type StaffRoleType = 'classLead' | 'moderator' | 'ustaz_m' | 'ustaz_f';

export interface StaffProfileMeta {
  rawName: string;
  baseKey: string;
  role: StaffRoleType;
  roleLabel: string;
  roleShortLabel: string;
  cleanFirstName: string;
  shortDisplayName: string;
  subject: string;
}

export function getStaffProfileMeta(rawName: string): StaffProfileMeta {
  const trimmed = (rawName || '').trim().replace(/\s+/g, ' ');
  const baseKey = normalizeStaffBaseName(trimmed);
  const parenMatch = trimmed.match(/\(([^)]*)\)\s*$/);
  const parenContent = (parenMatch?.[1] || '').trim();
  const lowerFull = trimmed.toLowerCase();
  const lowerBase = baseKey.toLowerCase();

  let role: StaffRoleType = 'ustaz_f';
  if (
    lowerFull.startsWith('классная руководительница') ||
    lowerFull.startsWith('классный руководитель') ||
    lowerFull.startsWith('кл. рук') ||
    /классн(?:ый|ая)\s+рук/i.test(parenContent) ||
    lowerBase.includes('марьям')
  ) {
    role = 'classLead';
  } else if (
    lowerFull.startsWith('модератор') ||
    /модератор/i.test(parenContent) ||
    lowerBase.includes('ханифа')
  ) {
    role = 'moderator';
  } else if (
    isLikelyMaleStaffName(baseKey) ||
    lowerBase.startsWith('устаз ') ||
    lowerBase === 'устаз'
  ) {
    role = 'ustaz_m';
  } else {
    role = 'ustaz_f';
  }

  const stripped = baseKey
    .replace(
      /^(?:классная\s+руководительница|классный\s+руководитель|кл\.\s*рук\.?|модератор|устаза|устаз)\s+/i,
      ''
    )
    .trim();
  const parts = stripped.split(/\s+/).filter(Boolean);
  const cleanFirstName = parts[0] || stripped || 'Сотрудник';

  const subject =
    role === 'classLead' || role === 'moderator'
      ? ''
      : /классн|модератор/i.test(parenContent)
        ? ''
        : parenContent;

  const roleLabel =
    role === 'classLead'
      ? 'Классная руководительница'
      : role === 'moderator'
        ? 'Модератор'
        : role === 'ustaz_m'
          ? 'Устаз'
          : 'Устаза';

  const roleShortLabel =
    role === 'classLead'
      ? 'Кл. рук.'
      : role === 'moderator'
        ? 'Модератор'
        : role === 'ustaz_m'
          ? 'Устаз'
          : 'Устаза';

  const shortDisplayName =
    role === 'classLead'
      ? `Кл. рук. ${cleanFirstName}`
      : role === 'moderator'
        ? `Модератор ${cleanFirstName}`
        : role === 'ustaz_m'
          ? `Устаз ${cleanFirstName}`
          : `Устаза ${cleanFirstName}`;

  return {
    rawName: trimmed,
    baseKey,
    role,
    roleLabel,
    roleShortLabel,
    cleanFirstName,
    shortDisplayName,
    subject,
  };
}

export function formatJournalTeacherTitle(
  rawName: string,
  subjectsLabel?: string
): string {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  if (/^классн(?:ая|ый)\s+рук/i.test(cleaned) || /^модератор\b/i.test(cleaned)) {
    return cleaned.slice(0, MAX_CHAT_NAME_LENGTH);
  }
  const withoutTitle = cleaned.replace(/^устаз[а]?\s+/i, '').trim();
  const isMale = isLikelyMaleStaffName(withoutTitle);
  const title = isMale ? 'Устаз' : 'Устаза';
  const full = subjectsLabel
    ? `${title} ${withoutTitle} (${subjectsLabel})`
    : `${title} ${withoutTitle}`;
  return full.slice(0, MAX_CHAT_NAME_LENGTH);
}

export function formatJournalStaffRoleTitle(
  rawName: string,
  roleType: 'classLead' | 'moderator'
): string {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const stripped = cleaned
    .replace(
      /^(?:классная\s+руководительница|классный\s+руководитель|кл\.\s*рук\.?|модератор|устаза|устаз)\s+/i,
      ''
    )
    .trim();
  if (roleType === 'classLead') {
    return `Классная руководительница ${stripped}`.slice(
      0,
      MAX_CHAT_NAME_LENGTH
    );
  }
  return `Модератор ${stripped}`.slice(0, MAX_CHAT_NAME_LENGTH);
}

export function normalizeStaffBaseName(rawName: string): string {
  return rawName
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

export async function computeDirectThreadId(
  studentAccountId: string,
  staffName: string
): Promise<string> {
  const baseName = normalizeStaffBaseName(staffName);
  const digest = await sha256Hex(
    `atfal5m-dm-v1:${studentAccountId.trim()}:${baseName}`
  );
  return `${studentAccountId.trim()}__${digest.slice(0, 16)}`;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export class AnonymousAuthDisabledError extends Error {
  constructor() {
    super(
      'В Firebase Console ещё не включён анонимный вход (Anonymous) для чата без почты.'
    );
    this.name = 'AnonymousAuthDisabledError';
  }
}

export class InvalidUstazCodeError extends Error {
  constructor() {
    super('Неверный пароль устаза. Проверьте пароль и попробуйте снова.');
    this.name = 'InvalidUstazCodeError';
  }
}

export class InvalidStudentPasswordError extends Error {
  constructor() {
    super('Неверный пароль ученика. Проверьте свой пароль и попробуйте снова.');
    this.name = 'InvalidStudentPasswordError';
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = chatAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

export function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('quota exceeded');
}

export function getFirebaseConsoleLinks() {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  return {
    projectId,
    dbId,
    authProvidersUrl: `https://console.firebase.google.com/project/${projectId}/authentication/providers`,
    firestoreUpgradeUrl: `https://console.firebase.google.com/project/${projectId}/firestore/databases/${dbId}/data?openUpgradeDialog=true`,
  };
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export interface VoiceAttachment {
  audioDataUrl: string;
  audioDurationSec: number;
}

export interface ImageAttachment {
  imageDataUrl: string;
}

const VALID_AUDIO_DATA_URL_RE =
  /^data:audio\/(webm|ogg|mp4|mpeg|aac|wav|x-m4a)([;][ a-zA-Z0-9_=+.,-]+)*;base64,[A-Za-z0-9+/=]+$/;

const VALID_IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

function validateVoiceAttachment(
  voice?: VoiceAttachment
): VoiceAttachment | undefined {
  if (!voice) return undefined;
  const cleanUrl = voice.audioDataUrl.trim();
  if (cleanUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
    throw new Error(
      'Голосовое сообщение получилось слишком большим. Попробуйте записать чуть короче (до 45–60 сек).'
    );
  }
  if (!VALID_AUDIO_DATA_URL_RE.test(cleanUrl)) {
    throw new Error('Неподдерживаемый формат аудиозаписи.');
  }
  const duration = Math.max(
    1,
    Math.min(MAX_VOICE_SECONDS, Math.round(voice.audioDurationSec || 1))
  );
  return { audioDataUrl: cleanUrl, audioDurationSec: duration };
}

function validateImageAttachment(
  image?: ImageAttachment
): ImageAttachment | undefined {
  if (!image) return undefined;
  const cleanUrl = image.imageDataUrl.trim();
  if (cleanUrl.length < 30 || cleanUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
    throw new Error(
      'Фото получилось слишком большим даже после сжатия. Выберите изображение поменьше.'
    );
  }
  if (!VALID_IMAGE_DATA_URL_RE.test(cleanUrl)) {
    throw new Error('Поддерживаются только фото JPG, PNG, WebP или GIF.');
  }
  return { imageDataUrl: cleanUrl };
}

export function formatVoiceDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let padded = unescape(encodeURIComponent(input));
  const asciiLen = padded.length * 8;
  padded += '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiLen / maxWord) | 0;
  words[words.length] = asciiLen | 0;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

async function computeUstazVerifier(passcode: string): Promise<string> {
  return sha256Hex(`atfal5m-ustaz-v1:${passcode.trim()}`);
}

async function computeStudentVerifier(
  accountId: string,
  passcode: string
): Promise<string> {
  return sha256Hex(
    `atfal5m-stu-v1:${accountId}:${passcode.trim().toLowerCase()}`
  );
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(chatDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function waitForInitialAuth(): Promise<User | null> {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(chatAuth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

export async function ensureChatAuth(): Promise<User> {
  const existing = chatAuth.currentUser ?? (await waitForInitialAuth());
  if (existing) {
    return existing;
  }
  try {
    const cred = await signInAnonymously(chatAuth);
    return cred.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/admin-restricted-operation' ||
      code === 'auth/operation-not-allowed'
    ) {
      throw new AnonymousAuthDisabledError();
    }
    throw err;
  }
}

export interface BroadcastMessageItem {
  id: string;
  scope: 'broadcast';
  senderRole: 'ustaz';
  senderUid: string;
  senderName: string;
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  imageDataUrl?: string;
  editedAtMs?: number;
  createdAtMs: number;
}

export interface GeneralMessageItem {
  id: string;
  scope: 'general';
  senderRole: 'student' | 'ustaz';
  senderAccountId: string;
  senderUid: string;
  senderName: string;
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  imageDataUrl?: string;
  editedAtMs?: number;
  createdAtMs: number;
}

export interface DirectMessageItem {
  id: string;
  threadId: string;
  studentUid: string;
  studentName: string;
  ustazName: string;
  recipientStaffKey: string;
  senderRole: 'student' | 'ustaz';
  senderUid: string;
  senderName: string;
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  imageDataUrl?: string;
  editedAtMs?: number;
  createdAtMs: number;
}

export interface ReadCursorItem {
  readerKey: string;
  readerRole: 'student' | 'ustaz';
  readerUid: string;
  readerName: string;
  lastReadAtMs: number;
}

export interface StudentThreadSummary {
  threadId: string;
  studentUid: string;
  studentName: string;
  ustazName: string;
  recipientStaffKey: string;
  lastMessagePreview: string;
  lastSenderRole: 'student' | 'ustaz';
  unreadForUstaz: boolean;
  unreadForStudent: boolean;
  updatedAtMs: number;
}

export interface UstazMemberProfile {
  uid: string;
  displayName: string;
  role: 'ustaz';
}

export interface StudentSessionProfile {
  uid: string;
  accountId: string;
  studentName: string;
  role: 'student';
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function getCurrentUstazMember(
  uid: string
): Promise<UstazMemberProfile | null> {
  const path = `ustaz_members/${uid}`;
  try {
    const snap = await getDoc(doc(chatDb, 'ustaz_members', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.role !== 'ustaz') return null;
    return {
      uid: String(data.uid || uid),
      displayName: String(data.displayName || DEFAULT_USTAZ_NAME),
      role: 'ustaz',
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    throw err;
  }
}

export async function getCurrentStudentSession(
  uid: string
): Promise<StudentSessionProfile | null> {
  const path = `student_sessions/${uid}`;
  try {
    const snap = await getDoc(doc(chatDb, 'student_sessions', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.role !== 'student') return null;
    const accountId = String(data.accountId || '');
    const account = CLASS_5M_STUDENT_ACCOUNTS.find((a) => a.id === accountId);
    if (!account) return null;
    return {
      uid: String(data.uid || uid),
      accountId: account.id,
      studentName: account.name,
      role: 'student',
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    throw err;
  }
}

export async function getUstazRoster(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(chatDb, 'chat_config', 'roster'));
    if (!snap.exists()) return CLASS_5M_DEFAULT_USTAZ_ROSTER;
    const names = snap.data().ustazNames;
    if (!Array.isArray(names) || names.length === 0) {
      return CLASS_5M_DEFAULT_USTAZ_ROSTER;
    }
    const merged = [
      ...names.filter(
        (x): x is string =>
          typeof x === 'string' &&
          x.trim().length > 0 &&
          !LEGACY_MISLABELED_ROSTER_ENTRIES.has(x.trim())
      ),
    ];
    for (const def of CLASS_5M_DEFAULT_USTAZ_ROSTER) {
      const defBase = def.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
      const exists = merged.some(
        (m) => m.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase() === defBase
      );
      if (!exists) merged.push(def);
    }
    return merged.slice(0, 15);
  } catch {
    return CLASS_5M_DEFAULT_USTAZ_ROSTER;
  }
}

export async function loginAsUstazWithCode(
  passcode: string,
  displayName: string
): Promise<UstazMemberProfile> {
  const user = await ensureChatAuth();
  const cleanCode = passcode.trim();
  const cleanName = sanitizeText(displayName, MAX_CHAT_NAME_LENGTH);
  if (cleanCode.length < 4) {
    throw new Error('Введите пароль устаза.');
  }
  if (cleanName.length < 2) {
    throw new Error('Укажите имя устаза / устазы (минимум 2 символа).');
  }

  const verifier = await computeUstazVerifier(cleanCode);
  const existingRoster = await getUstazRoster();
  const existingMember = await getCurrentUstazMember(user.uid);
  const existingRosterSnap = await getDoc(doc(chatDb, 'chat_config', 'roster'));

  const nextRoster = existingRoster.includes(cleanName)
    ? existingRoster
    : [cleanName, ...existingRoster].slice(0, 15);

  const batch = writeBatch(chatDb);

  batch.set(doc(chatDb, 'ustaz_verifications', user.uid), {
    uid: user.uid,
    verifier,
    createdAt: serverTimestamp(),
  });

  if (existingMember) {
    batch.update(doc(chatDb, 'ustaz_members', user.uid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(chatDb, 'ustaz_members', user.uid), {
      uid: user.uid,
      displayName: cleanName,
      role: 'ustaz',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (existingRosterSnap.exists()) {
    batch.update(doc(chatDb, 'chat_config', 'roster'), {
      ustazNames: nextRoster,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(chatDb, 'chat_config', 'roster'), {
      ustazNames: nextRoster,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      throw new InvalidUstazCodeError();
    }
    throw err;
  }

  return { uid: user.uid, displayName: cleanName, role: 'ustaz' };
}

export async function exitUstazRole(): Promise<void> {
  const user = chatAuth.currentUser;
  if (!user) return;
  const batch = writeBatch(chatDb);
  batch.delete(doc(chatDb, 'ustaz_members', user.uid));
  batch.delete(doc(chatDb, 'ustaz_verifications', user.uid));
  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, `ustaz_members/${user.uid}`);
    }
    throw err;
  }
}

export async function loginAsStudentWithPassword(
  accountId: string,
  passcode: string
): Promise<StudentSessionProfile> {
  const account = CLASS_5M_STUDENT_ACCOUNTS.find((a) => a.id === accountId);
  if (!account) {
    throw new Error('Выберите свой аккаунт из списка учеников 5М.');
  }
  const cleanPass = passcode.trim().toLowerCase();
  if (cleanPass.length < 3) {
    throw new Error('Введите свой пароль ученика.');
  }

  const user = await ensureChatAuth();
  const verifier = await computeStudentVerifier(account.id, cleanPass);
  const existingSession = await getCurrentStudentSession(user.uid);

  const batch = writeBatch(chatDb);
  batch.set(doc(chatDb, 'student_verifications', user.uid), {
    uid: user.uid,
    accountId: account.id,
    verifier,
    createdAt: serverTimestamp(),
  });

  if (existingSession) {
    batch.update(doc(chatDb, 'student_sessions', user.uid), {
      accountId: account.id,
      studentName: account.name,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(chatDb, 'student_sessions', user.uid), {
      uid: user.uid,
      accountId: account.id,
      studentName: account.name,
      role: 'student',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      throw new InvalidStudentPasswordError();
    }
    throw err;
  }

  // Ensure student thread header exists for DMs (preserving existing history if created from another device)
  const threadRef = doc(chatDb, 'student_threads', account.id);
  try {
    const threadSnap = await getDoc(threadRef);
    if (!threadSnap.exists()) {
      await setDoc(threadRef, {
        studentUid: account.id,
        studentName: account.name,
        lastMessagePreview: '',
        lastSenderRole: 'student',
        unreadForUstaz: false,
        unreadForStudent: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Thread header will also be created automatically on first direct message
  }

  saveStudentName(account.name);
  return {
    uid: user.uid,
    accountId: account.id,
    studentName: account.name,
    role: 'student',
  };
}

export async function exitStudentSession(): Promise<void> {
  const user = chatAuth.currentUser;
  if (!user) return;
  const batch = writeBatch(chatDb);
  batch.delete(doc(chatDb, 'student_sessions', user.uid));
  batch.delete(doc(chatDb, 'student_verifications', user.uid));
  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `student_sessions/${user.uid}`
      );
    }
    throw err;
  }
}

export async function sendGeneralMessage(params: {
  senderRole: 'student' | 'ustaz';
  senderAccountId: string;
  senderName: string;
  text: string;
  voice?: VoiceAttachment;
  image?: ImageAttachment;
}): Promise<void> {
  const user = await ensureChatAuth();
  const cleanName = sanitizeText(params.senderName, MAX_CHAT_NAME_LENGTH);
  const cleanText = sanitizeText(params.text, MAX_CHAT_TEXT_LENGTH);
  const validVoice = validateVoiceAttachment(params.voice);
  const validImage = validateImageAttachment(params.image);
  if (!cleanText && !validVoice && !validImage) return;
  if (!cleanName) {
    throw new Error('Войдите в свой аккаунт, чтобы отправлять сообщения.');
  }

  const msgRef = doc(collection(chatDb, 'channels', 'general', 'messages'));
  const path = `channels/general/messages/${msgRef.id}`;
  try {
    await setDoc(msgRef, {
      scope: 'general',
      senderRole: params.senderRole,
      senderAccountId: params.senderAccountId,
      senderUid: user.uid,
      senderName: cleanName,
      text: cleanText,
      ...(validVoice
        ? {
            audioDataUrl: validVoice.audioDataUrl,
            audioDurationSec: validVoice.audioDurationSec,
          }
        : {}),
      ...(validImage ? { imageDataUrl: validImage.imageDataUrl } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    throw err;
  }
}

export async function editGeneralMessage(
  messageId: string,
  newText: string,
  allowEmptyIfMedia = false
): Promise<void> {
  const cleanText = sanitizeText(newText, MAX_CHAT_TEXT_LENGTH);
  if (!cleanText && !allowEmptyIfMedia) {
    throw new Error('Текст сообщения не может быть пустым.');
  }
  const path = `channels/general/messages/${messageId}`;
  try {
    await updateDoc(doc(chatDb, 'channels', 'general', 'messages', messageId), {
      text: cleanText,
      editedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function deleteGeneralMessage(messageId: string): Promise<void> {
  const path = `channels/general/messages/${messageId}`;
  try {
    await deleteDoc(doc(chatDb, 'channels', 'general', 'messages', messageId));
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function sendBroadcastMessage(
  ustazName: string,
  text: string,
  voice?: VoiceAttachment,
  image?: ImageAttachment
): Promise<void> {
  const user = await ensureChatAuth();
  const cleanName =
    sanitizeText(ustazName, MAX_CHAT_NAME_LENGTH) || DEFAULT_USTAZ_NAME;
  const cleanText = sanitizeText(text, MAX_CHAT_TEXT_LENGTH);
  const validVoice = validateVoiceAttachment(voice);
  const validImage = validateImageAttachment(image);
  if (!cleanText && !validVoice && !validImage) return;

  const msgRef = doc(collection(chatDb, 'channels', 'broadcast', 'messages'));
  const path = `channels/broadcast/messages/${msgRef.id}`;
  try {
    await setDoc(msgRef, {
      scope: 'broadcast',
      senderRole: 'ustaz',
      senderUid: user.uid,
      senderName: cleanName,
      text: cleanText,
      ...(validVoice
        ? {
            audioDataUrl: validVoice.audioDataUrl,
            audioDurationSec: validVoice.audioDurationSec,
          }
        : {}),
      ...(validImage ? { imageDataUrl: validImage.imageDataUrl } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    throw err;
  }
}

export async function editBroadcastMessage(
  messageId: string,
  newText: string,
  allowEmptyIfMedia = false
): Promise<void> {
  const cleanText = sanitizeText(newText, MAX_CHAT_TEXT_LENGTH);
  if (!cleanText && !allowEmptyIfMedia) {
    throw new Error('Текст объявления не может быть пустым.');
  }
  const path = `channels/broadcast/messages/${messageId}`;
  try {
    await updateDoc(
      doc(chatDb, 'channels', 'broadcast', 'messages', messageId),
      {
        text: cleanText,
        editedAt: serverTimestamp(),
      }
    );
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function deleteBroadcastMessage(messageId: string): Promise<void> {
  const path = `channels/broadcast/messages/${messageId}`;
  try {
    await deleteDoc(doc(chatDb, 'channels', 'broadcast', 'messages', messageId));
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function sendDirectMessage(params: {
  targetStudentUid: string;
  targetStudentName: string;
  ustazName: string;
  senderRole: 'student' | 'ustaz';
  senderName: string;
  text: string;
  voice?: VoiceAttachment;
  image?: ImageAttachment;
}): Promise<string | undefined> {
  const user = await ensureChatAuth();
  const cleanText = sanitizeText(params.text, MAX_CHAT_TEXT_LENGTH);
  const validVoice = validateVoiceAttachment(params.voice);
  const validImage = validateImageAttachment(params.image);
  const cleanStudentName = sanitizeText(
    params.targetStudentName,
    MAX_CHAT_NAME_LENGTH
  );
  const cleanUstazName =
    sanitizeText(params.ustazName, MAX_CHAT_NAME_LENGTH) || DEFAULT_USTAZ_NAME;
  const recipientStaffKey = normalizeStaffBaseName(cleanUstazName);
  const cleanSenderName =
    sanitizeText(params.senderName, MAX_CHAT_NAME_LENGTH) ||
    (params.senderRole === 'ustaz' ? cleanUstazName : cleanStudentName);

  if (!cleanText && !validVoice && !validImage) return undefined;
  if (!cleanStudentName) {
    throw new Error('Выберите получателя.');
  }
  if (!recipientStaffKey) {
    throw new Error('Выберите устаза или сотрудника.');
  }

  const threadId = await computeDirectThreadId(
    params.targetStudentUid,
    cleanUstazName
  );
  const threadRef = doc(chatDb, 'direct_threads', threadId);
  const msgRef = doc(collection(chatDb, 'direct_threads', threadId, 'messages'));
  const path = `direct_threads/${threadId}/messages/${msgRef.id}`;

  try {
    const existingThread = await getDoc(threadRef);
    const mediaTag = validVoice
      ? `🎤 Голосовое (${formatVoiceDuration(validVoice.audioDurationSec)})`
      : validImage
        ? '📷 Фото'
        : '';
    const previewSource =
      mediaTag && cleanText ? `${mediaTag} · ${cleanText}` : mediaTag || cleanText;
    const preview = sanitizeText(previewSource, MAX_PREVIEW_LENGTH);

    const batch = writeBatch(chatDb);

    if (existingThread.exists()) {
      batch.update(threadRef, {
        lastMessagePreview: preview,
        lastSenderRole: params.senderRole,
        unreadForUstaz: params.senderRole === 'student',
        unreadForStudent: params.senderRole === 'ustaz',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(threadRef, {
        threadId,
        studentUid: params.targetStudentUid,
        studentName: cleanStudentName,
        ustazName: cleanUstazName,
        recipientStaffKey,
        lastMessagePreview: preview,
        lastSenderRole: params.senderRole,
        unreadForUstaz: params.senderRole === 'student',
        unreadForStudent: params.senderRole === 'ustaz',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(msgRef, {
      threadId,
      studentUid: params.targetStudentUid,
      studentName: cleanStudentName,
      ustazName: cleanUstazName,
      recipientStaffKey,
      senderRole: params.senderRole,
      senderUid: user.uid,
      senderName: cleanSenderName,
      text: cleanText,
      ...(validVoice
        ? {
            audioDataUrl: validVoice.audioDataUrl,
            audioDurationSec: validVoice.audioDurationSec,
          }
        : {}),
      ...(validImage ? { imageDataUrl: validImage.imageDataUrl } : {}),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return threadId;
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    throw err;
  }
}

export async function editDirectMessage(
  threadId: string,
  messageId: string,
  newText: string,
  allowEmptyIfMedia = false
): Promise<void> {
  const cleanText = sanitizeText(newText, MAX_CHAT_TEXT_LENGTH);
  if (!cleanText && !allowEmptyIfMedia) {
    throw new Error('Текст сообщения не может быть пустым.');
  }
  const path = `direct_threads/${threadId}/messages/${messageId}`;
  try {
    await updateDoc(
      doc(chatDb, 'direct_threads', threadId, 'messages', messageId),
      {
        text: cleanText,
        editedAt: serverTimestamp(),
      }
    );
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export async function markThreadRead(
  threadId: string,
  readerRole: 'student' | 'ustaz'
): Promise<void> {
  if (!threadId || !threadId.includes('__')) return;
  const threadRef = doc(chatDb, 'direct_threads', threadId);
  const path = `direct_threads/${threadId}`;
  try {
    await updateDoc(threadRef, {
      ...(readerRole === 'ustaz'
        ? { unreadForUstaz: false }
        : { unreadForStudent: false }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function deleteDirectMessage(
  threadId: string,
  messageId: string
): Promise<void> {
  const path = `direct_threads/${threadId}/messages/${messageId}`;
  try {
    await deleteDoc(
      doc(chatDb, 'direct_threads', threadId, 'messages', messageId)
    );
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function upsertChannelReadCursor(
  channelId: 'general' | 'broadcast',
  params: {
    readerKey: string;
    readerRole: 'student' | 'ustaz';
    readerName: string;
  }
): Promise<void> {
  const user = await ensureChatAuth();
  const cleanName = sanitizeText(params.readerName, MAX_CHAT_NAME_LENGTH);
  if (!cleanName || !params.readerKey) return;
  const cursorRef = doc(
    chatDb,
    'channels',
    channelId,
    'read_cursors',
    params.readerKey
  );
  const path = `channels/${channelId}/read_cursors/${params.readerKey}`;
  try {
    const snap = await getDoc(cursorRef);
    if (snap.exists()) {
      await updateDoc(cursorRef, {
        readerUid: user.uid,
        readerName: cleanName,
        lastReadAt: serverTimestamp(),
      });
    } else {
      await setDoc(cursorRef, {
        readerKey: params.readerKey,
        readerRole: params.readerRole,
        readerUid: user.uid,
        readerName: cleanName,
        lastReadAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function upsertDirectReadCursor(
  studentUid: string,
  params: {
    readerKey: string;
    readerRole: 'student' | 'ustaz';
    readerName: string;
  }
): Promise<void> {
  const user = await ensureChatAuth();
  const cleanName = sanitizeText(params.readerName, MAX_CHAT_NAME_LENGTH);
  if (!cleanName || !params.readerKey || !studentUid) return;
  const cursorRef = doc(
    chatDb,
    'student_threads',
    studentUid,
    'read_cursors',
    params.readerKey
  );
  const path = `student_threads/${studentUid}/read_cursors/${params.readerKey}`;
  try {
    const snap = await getDoc(cursorRef);
    if (snap.exists()) {
      await updateDoc(cursorRef, {
        readerUid: user.uid,
        readerName: cleanName,
        lastReadAt: serverTimestamp(),
      });
    } else {
      await setDoc(cursorRef, {
        readerKey: params.readerKey,
        readerRole: params.readerRole,
        readerUid: user.uid,
        readerName: cleanName,
        lastReadAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export function subscribeGeneralMessages(
  onData: (items: GeneralMessageItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'channels/general/messages';
  const q = query(
    collection(chatDb, 'channels', 'general', 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: GeneralMessageItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            scope: 'general' as const,
            senderRole:
              data.senderRole === 'ustaz'
                ? ('ustaz' as const)
                : ('student' as const),
            senderAccountId: String(data.senderAccountId || ''),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Участник 5М'),
            text: String(data.text || ''),
            ...(typeof data.audioDataUrl === 'string' && data.audioDataUrl
              ? {
                  audioDataUrl: data.audioDataUrl,
                  audioDurationSec: Number(data.audioDurationSec || 1),
                }
              : {}),
            ...(typeof data.imageDataUrl === 'string' && data.imageDataUrl
              ? { imageDataUrl: data.imageDataUrl }
              : {}),
            ...(data.editedAt ? { editedAtMs: toMillis(data.editedAt) } : {}),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onData(items);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeBroadcasts(
  onData: (items: BroadcastMessageItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'channels/broadcast/messages';
  const q = query(
    collection(chatDb, 'channels', 'broadcast', 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: BroadcastMessageItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            scope: 'broadcast' as const,
            senderRole: 'ustaz' as const,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || DEFAULT_USTAZ_NAME),
            text: String(data.text || ''),
            ...(typeof data.audioDataUrl === 'string' && data.audioDataUrl
              ? {
                  audioDataUrl: data.audioDataUrl,
                  audioDurationSec: Number(data.audioDurationSec || 1),
                }
              : {}),
            ...(typeof data.imageDataUrl === 'string' && data.imageDataUrl
              ? { imageDataUrl: data.imageDataUrl }
              : {}),
            ...(data.editedAt ? { editedAtMs: toMillis(data.editedAt) } : {}),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onData(items);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeStudentThreadMessages(
  threadId: string,
  onData: (items: DirectMessageItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `direct_threads/${threadId}/messages`;
  const q = query(
    collection(chatDb, 'direct_threads', threadId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DirectMessageItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ustazName = String(data.ustazName || DEFAULT_USTAZ_NAME);
          return {
            id: d.id,
            threadId: String(data.threadId || threadId),
            studentUid: String(data.studentUid || ''),
            studentName: String(data.studentName || ''),
            ustazName,
            recipientStaffKey: String(
              data.recipientStaffKey || normalizeStaffBaseName(ustazName)
            ),
            senderRole:
              data.senderRole === 'ustaz'
                ? ('ustaz' as const)
                : ('student' as const),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || ''),
            text: String(data.text || ''),
            ...(typeof data.audioDataUrl === 'string' && data.audioDataUrl
              ? {
                  audioDataUrl: data.audioDataUrl,
                  audioDurationSec: Number(data.audioDurationSec || 1),
                }
              : {}),
            ...(typeof data.imageDataUrl === 'string' && data.imageDataUrl
              ? { imageDataUrl: data.imageDataUrl }
              : {}),
            ...(data.editedAt ? { editedAtMs: toMillis(data.editedAt) } : {}),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onData(items);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeChannelReadCursors(
  channelId: 'general' | 'broadcast',
  onData: (cursors: ReadCursorItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `channels/${channelId}/read_cursors`;
  const q = query(
    collection(chatDb, 'channels', channelId, 'read_cursors'),
    where('readerRole', 'in', ['student', 'ustaz']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cursors: ReadCursorItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            readerKey: String(data.readerKey || d.id),
            readerRole:
              data.readerRole === 'ustaz'
                ? ('ustaz' as const)
                : ('student' as const),
            readerUid: String(data.readerUid || ''),
            readerName: String(data.readerName || 'Участник 5М'),
            lastReadAtMs: toMillis(data.lastReadAt),
          };
        })
        .sort((a, b) => b.lastReadAtMs - a.lastReadAtMs);
      onData(cursors);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeDirectReadCursors(
  studentUid: string,
  onData: (cursors: ReadCursorItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `student_threads/${studentUid}/read_cursors`;
  const q = query(
    collection(chatDb, 'student_threads', studentUid, 'read_cursors'),
    where('readerRole', 'in', ['student', 'ustaz']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cursors: ReadCursorItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            readerKey: String(data.readerKey || d.id),
            readerRole:
              data.readerRole === 'ustaz'
                ? ('ustaz' as const)
                : ('student' as const),
            readerUid: String(data.readerUid || ''),
            readerName: String(data.readerName || 'Участник 5М'),
            lastReadAtMs: toMillis(data.lastReadAt),
          };
        })
        .sort((a, b) => b.lastReadAtMs - a.lastReadAtMs);
      onData(cursors);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeStaffDirectThreads(
  staffDisplayName: string,
  onData: (threads: StudentThreadSummary[]) => void,
  onError: (err: Error) => void
): () => void {
  const staffKey = normalizeStaffBaseName(staffDisplayName);
  const path = 'direct_threads';
  const q = query(
    collection(chatDb, 'direct_threads'),
    where('recipientStaffKey', '==', staffKey),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: StudentThreadSummary[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ustazName = String(data.ustazName || staffDisplayName);
          return {
            threadId: String(data.threadId || d.id),
            studentUid: String(data.studentUid || ''),
            studentName: String(data.studentName || 'Ученик'),
            ustazName,
            recipientStaffKey: String(
              data.recipientStaffKey || normalizeStaffBaseName(ustazName)
            ),
            lastMessagePreview: String(data.lastMessagePreview || ''),
            lastSenderRole: (data.lastSenderRole === 'ustaz'
              ? 'ustaz'
              : 'student') as 'student' | 'ustaz',
            unreadForUstaz: Boolean(data.unreadForUstaz),
            unreadForStudent: Boolean(data.unreadForStudent),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(threads);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeStudentDirectThreads(
  studentAccountId: string,
  onData: (threads: StudentThreadSummary[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'direct_threads';
  const q = query(
    collection(chatDb, 'direct_threads'),
    where('studentUid', '==', studentAccountId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: StudentThreadSummary[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ustazName = String(data.ustazName || DEFAULT_USTAZ_NAME);
          return {
            threadId: String(data.threadId || d.id),
            studentUid: String(data.studentUid || studentAccountId),
            studentName: String(data.studentName || 'Ученик'),
            ustazName,
            recipientStaffKey: String(
              data.recipientStaffKey || normalizeStaffBaseName(ustazName)
            ),
            lastMessagePreview: String(data.lastMessagePreview || ''),
            lastSenderRole: (data.lastSenderRole === 'ustaz'
              ? 'ustaz'
              : 'student') as 'student' | 'ustaz',
            unreadForUstaz: Boolean(data.unreadForUstaz),
            unreadForStudent: Boolean(data.unreadForStudent),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(threads);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeAllStudentThreads(
  onData: (threads: StudentThreadSummary[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'student_threads';
  const q = query(
    collection(chatDb, 'student_threads'),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: StudentThreadSummary[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          threadId: d.id,
          studentUid: String(data.studentUid || d.id),
          studentName: String(data.studentName || 'Ученик'),
          ustazName: DEFAULT_USTAZ_NAME,
          recipientStaffKey: normalizeStaffBaseName(DEFAULT_USTAZ_NAME),
          lastMessagePreview: String(data.lastMessagePreview || ''),
          lastSenderRole: data.lastSenderRole === 'ustaz' ? 'ustaz' : 'student',
          unreadForUstaz: Boolean(data.unreadForUstaz),
          unreadForStudent: Boolean(data.unreadForStudent),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(threads);
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}

export function subscribeLoggedInStudentAccountIds(
  onData: (accountIds: string[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'student_sessions';
  const q = query(collection(chatDb, 'student_sessions'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const ids = new Set<string>();
      for (const d of snap.docs) {
        const accountId = d.data()?.accountId;
        if (typeof accountId === 'string' && accountId.trim()) {
          ids.add(accountId.trim());
        }
      }
      onData(Array.from(ids));
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      onError(err);
    }
  );
}
