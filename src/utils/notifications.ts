export type NotificationCategory =
  | 'lessonStart'
  | 'lessonSoon'
  | 'chatMessages'
  | 'broadcasts'
  | 'homeworkTimer'
  | 'homeworkDeadlines'
  | 'telegramSync'
  | 'studyQuiz';

export type NotificationTargetTab =
  | 'schedule'
  | 'homework'
  | 'gradebook'
  | 'study'
  | 'leaderboard'
  | 'chat'
  | 'settings';

export interface NotificationPrefs {
  enabled: boolean;
  soundEnabled: boolean;
  lessonStart: boolean;
  lessonSoon: boolean;
  chatMessages: boolean;
  broadcasts: boolean;
  homeworkTimer: boolean;
  homeworkDeadlines: boolean;
  telegramSync: boolean;
  studyQuiz: boolean;
}

export interface InAppNotificationToast {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  targetTab?: NotificationTargetTab;
  createdAt: number;
}

declare global {
  interface Window {
    webpushr?: (...args: unknown[]) => void;
  }
}

const PREFS_STORAGE_KEY = 'atfal_5m_notifications_prefs_v1';
const SENT_KEYS_STORAGE_KEY = 'atfal_5m_notifications_sent_v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  soundEnabled: true,
  lessonStart: true,
  lessonSoon: true,
  chatMessages: true,
  broadcasts: true,
  homeworkTimer: true,
  homeworkDeadlines: true,
  telegramSync: true,
  studyQuiz: true,
};

const toastListeners = new Set<(toast: InAppNotificationToast) => void>();
const prefsListeners = new Set<(prefs: NotificationPrefs) => void>();
const recentDedupeKeys = new Map<string, number>();

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(patch: Partial<NotificationPrefs>): NotificationPrefs {
  const next: NotificationPrefs = {
    ...loadNotificationPrefs(),
    ...patch,
  };
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  for (const listener of prefsListeners) {
    listener(next);
  }
  return next;
}

export function subscribeNotificationPrefs(
  listener: (prefs: NotificationPrefs) => void
): () => void {
  prefsListeners.add(listener);
  return () => {
    prefsListeners.delete(listener);
  };
}

export function subscribeNotificationToasts(
  listener: (toast: InAppNotificationToast) => void
): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

const WEBPUSHR_PUBLIC_KEY =
  'BCuDAZtRBIlnlsEYAIPo-tN3rqmxOxJhOwxsB0k5kwrGtKVGqZm4G53TlcL27frNXVVD4uSxzO_z3BSne70X9gk';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buf: ArrayBuffer | null): string | null {
  if (!buf) return null;
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export async function isBackgroundPushActive(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  if (Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function ensureWebpushrBackgroundSubscription(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
    ]);
    if (!reg) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(WEBPUSHR_PUBLIC_KEY),
      });
    }

    const body = {
      endpoint: sub.endpoint,
      key: arrayBufferToBase64(sub.getKey('p256dh')),
      token: arrayBufferToBase64(sub.getKey('auth')),
      site_id: WEBPUSHR_PUBLIC_KEY,
      type: 'POST',
      old: '',
      welcome_notification: 0,
      timezone: new Date().getTimezoneOffset(),
    };

    const res = await fetch('https://subscriber.webpushr.com/subscribe/', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    if (typeof window.webpushr === 'function') {
      try {
        window.webpushr('attributes', {
          class: '5M',
          app: 'Atfal School',
          notifications: 'enabled',
        });
      } catch {
        // Ignore third-party SDK errors
      }
    }

    return res.ok;
  } catch {
    return false;
  }
}

export async function requestAppNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    // Register directly with Webpushr on the unified /sw.js so background push works immediately
    if (result === 'granted') {
      await ensureWebpushrBackgroundSubscription();
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export function syncWebpushrAttributes(attrs: Record<string, string>): void {
  if (typeof window === 'undefined' || typeof window.webpushr !== 'function') return;
  try {
    window.webpushr('attributes', {
      class: '5M',
      ...attrs,
    });
  } catch {
    // Ignore third-party SDK errors
  }
}

export interface BackgroundPushResult {
  ok: boolean;
  status?: number;
  error?: string;
}

export async function triggerBackgroundChatPushDetailed(payload: {
  title?: string;
  message: string;
  targetUrl?: string;
}): Promise<BackgroundPushResult> {
  const cleanMessage = payload.message.trim().slice(0, 240);
  if (!cleanMessage) return { ok: false, error: 'Пустое сообщение' };
  try {
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AtfalSchool',
      },
      body: JSON.stringify({
        title: (payload.title || 'Новое сообщение в чате').trim().slice(0, 100),
        message: cleanMessage,
        target_url: payload.targetUrl || 'https://atfal-m.pages.dev',
      }),
    });
    if (res.ok) return { ok: true, status: res.status };
    let errorText = '';
    try {
      const data = (await res.json()) as { error?: string; configured?: boolean };
      if (data.configured === false || res.status === 503) {
        errorText = 'На сервере не заданы секреты Webpushr.';
      } else if (data.error) {
        errorText = data.error;
      }
    } catch {
      // Ignore JSON parse errors
    }
    return {
      ok: false,
      status: res.status,
      error: errorText || `Ошибка сервера (${res.status})`,
    };
  } catch {
    return { ok: false, error: 'Нет соединения с сервером push' };
  }
}

export async function triggerBackgroundChatPush(payload: {
  title?: string;
  message: string;
  targetUrl?: string;
}): Promise<boolean> {
  const res = await triggerBackgroundChatPushDetailed(payload);
  return res.ok;
}

export function hasSentPersistentNotification(key: string): boolean {
  try {
    const raw = localStorage.getItem(SENT_KEYS_STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number>;
    return Boolean(map[key]);
  } catch {
    return false;
  }
}

export function markPersistentNotificationSent(key: string): void {
  try {
    const raw = localStorage.getItem(SENT_KEYS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const now = Date.now();
    // Prune entries older than 3 days
    for (const k of Object.keys(map)) {
      if (now - map[k] > 3 * 24 * 60 * 60 * 1000) {
        delete map[k];
      }
    }
    map[key] = now;
    localStorage.setItem(SENT_KEYS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function playSoftNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 880]; // E5 -> A5 gentle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // Ignore audio errors (e.g. autoplay policy before gesture)
  }
}

export interface SendAppNotificationOptions {
  category: NotificationCategory;
  title: string;
  body: string;
  targetTab?: NotificationTargetTab;
  dedupeKey?: string;
  dedupeWindowMs?: number;
  persistentOnceKey?: string;
  forceShow?: boolean;
}

export function sendAppNotification(opts: SendAppNotificationOptions): boolean {
  if (typeof window === 'undefined') return false;
  const prefs = loadNotificationPrefs();
  if (!opts.forceShow) {
    if (!prefs.enabled) return false;
    if (!prefs[opts.category]) return false;
  }

  if (opts.persistentOnceKey && hasSentPersistentNotification(opts.persistentOnceKey)) {
    return false;
  }

  if (opts.dedupeKey) {
    const now = Date.now();
    const prev = recentDedupeKeys.get(opts.dedupeKey);
    const windowMs = opts.dedupeWindowMs ?? 60_000;
    if (prev && now - prev < windowMs) return false;
    recentDedupeKeys.set(opts.dedupeKey, now);
    if (recentDedupeKeys.size > 150) {
      const firstKey = recentDedupeKeys.keys().next().value;
      if (firstKey !== undefined) recentDedupeKeys.delete(firstKey);
    }
  }

  if (opts.persistentOnceKey) {
    markPersistentNotificationSent(opts.persistentOnceKey);
  }

  const safeTitle = opts.title.trim().slice(0, 100);
  const safeBody = opts.body.trim().slice(0, 220);

  // 1. In-app toast notification
  const toast: InAppNotificationToast = {
    id: `nt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: opts.category,
    title: safeTitle,
    body: safeBody,
    targetTab: opts.targetTab,
    createdAt: Date.now(),
  };
  for (const listener of toastListeners) {
    listener(toast);
  }

  // 2. Soft sound chime
  if (prefs.soundEnabled) {
    playSoftNotificationChime();
  }

  // 3. OS / Browser Notification (great when tab is in background or minimized)
  const shouldFireBrowserNotif =
    'Notification' in window &&
    Notification.permission === 'granted' &&
    (document.hidden || Boolean(opts.forceShow));

  if (shouldFireBrowserNotif) {
    try {
      const notifOptions: NotificationOptions = {
        body: safeBody,
        icon: '/pwa-192x192.png',
        badge: '/favicon.png',
        tag: opts.dedupeKey || opts.category,
      };
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        void navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(safeTitle, notifOptions))
          .catch(() => {
            new Notification(safeTitle, notifOptions);
          });
      } else {
        const n = new Notification(safeTitle, notifOptions);
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    } catch {
      // Ignore browser notification errors
    }
  }

  return true;
}
