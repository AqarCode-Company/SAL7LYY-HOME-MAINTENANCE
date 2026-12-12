import { useEffect, useState } from 'react';

export type AlertKind = 'dispatch' | 'urgent' | 'chat';
export type BrowserPermissionState = NotificationPermission | 'unsupported';

export interface AlertPreferences {
  soundEnabled: boolean;
  browserPushEnabled: boolean;
  dispatchAlerts: boolean;
  chatAlerts: boolean;
}

const STORAGE_KEY = 'sal7lyy_alert_prefs';

const DEFAULT_PREFS: AlertPreferences = {
  soundEnabled: true,
  browserPushEnabled: true,
  dispatchAlerts: true,
  chatAlerts: true,
};

let audioCtx: AudioContext | null = null;
let audioUnlockWired = false;
const seenAlertKeys = new Set<string>();
const listeners = new Set<(prefs: AlertPreferences) => void>();

export function getAlertPrefs(): AlertPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AlertPreferences>;
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function setAlertPrefs(patch: Partial<AlertPreferences>): AlertPreferences {
  const next = { ...getAlertPrefs(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  for (const cb of listeners) cb(next);
  return next;
}

export function useAlertPrefs() {
  const [prefs, setPrefs] = useState<AlertPreferences>(getAlertPrefs);
  const [permission, setPermission] = useState<BrowserPermissionState>(getBrowserNotificationPermission);

  useEffect(() => {
    const onUpdate = (next: AlertPreferences) => setPrefs(next);
    listeners.add(onUpdate);
    const syncPerm = () => setPermission(getBrowserNotificationPermission());
    window.addEventListener('focus', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      listeners.delete(onUpdate);
      window.removeEventListener('focus', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, []);

  const updatePrefs = (patch: Partial<AlertPreferences>) => {
    setAlertPrefs(patch);
  };

  const enableBrowserPush = async (): Promise<BrowserPermissionState> => {
    const result = await requestBrowserNotifications();
    setPermission(result);
    if (result === 'granted') {
      setAlertPrefs({ browserPushEnabled: true });
    }
    return result;
  };

  return { prefs, permission, updatePrefs, enableBrowserPush };
}

export function getBrowserNotificationPermission(): BrowserPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotifications(): Promise<BrowserPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  if (Notification.permission === 'denied') {
    return 'denied';
  }
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return getBrowserNotificationPermission();
  }
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function initAudioUnlock(): void {
  if (typeof window === 'undefined' || audioUnlockWired) return;
  audioUnlockWired = true;
  const unlock = () => {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playAlertSound(kind: AlertKind, force = false): void {
  const prefs = getAlertPrefs();
  if (!force) {
    if (!prefs.soundEnabled) return;
    if (kind === 'chat' && !prefs.chatAlerts) return;
    if ((kind === 'dispatch' || kind === 'urgent') && !prefs.dispatchAlerts) return;
  }

  const ctx = ensureAudioContext();
  if (!ctx) return;

  try {
    if (kind === 'urgent') {
      // Bright rapid dispatch cadence
      scheduleTone(ctx, 880, 0.0, 0.14, 'triangle', 0.16);
      scheduleTone(ctx, 1108.73, 0.12, 0.14, 'triangle', 0.16);
      scheduleTone(ctx, 1318.51, 0.24, 0.22, 'triangle', 0.18);
      scheduleTone(ctx, 1760, 0.38, 0.24, 'sine', 0.15);
    } else if (kind === 'dispatch') {
      // Clean two-note dispatch bell
      scheduleTone(ctx, 880, 0.0, 0.16, 'triangle', 0.14);
      scheduleTone(ctx, 1318.51, 0.13, 0.26, 'sine', 0.16);
    } else {
      // Subtle chat message chime
      scheduleTone(ctx, 783.99, 0.0, 0.12, 'sine', 0.11);
      scheduleTone(ctx, 1046.5, 0.1, 0.18, 'sine', 0.13);
    }
  } catch {
    // ignore Web Audio blocks prior to user gesture
  }
}

export function markAlertSeen(key: string): boolean {
  if (seenAlertKeys.has(key)) return false;
  seenAlertKeys.add(key);
  if (seenAlertKeys.size > 400) {
    const first = seenAlertKeys.values().next().value;
    if (first) seenAlertKeys.delete(first);
  }
  return true;
}

export function notifyRealtimeEvent(params: {
  dedupKey: string;
  kind: AlertKind;
  title: string;
  body: string;
  tag?: string;
  playAudio?: boolean;
  onClick?: () => void;
}): void {
  if (!markAlertSeen(params.dedupKey)) return;

  const prefs = getAlertPrefs();

  if (params.playAudio !== false) {
    playAlertSound(params.kind);
  }

  const categoryAllowed = params.kind === 'chat' ? prefs.chatAlerts : prefs.dispatchAlerts;
  if (
    prefs.browserPushEnabled &&
    categoryAllowed &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      const n = new Notification(params.title, {
        body: params.body,
        icon: '/assets/brand/logos/logo.png',
        badge: '/assets/brand/logos/logo.png',
        tag: params.tag || params.dedupKey,
        requireInteraction: params.kind === 'urgent',
      });
      n.onclick = () => {
        window.focus();
        n.close();
        params.onClick?.();
      };
    } catch {
      // ignore sandbox Notification failures
    }
  }
}
