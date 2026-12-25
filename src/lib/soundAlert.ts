const SOUND_ALERTS_STORAGE_KEY = 'reels_sound_alerts_enabled';
const DEFAULT_DEDUP_WINDOW_MS = 2500;
const MAX_SEEN_ALERTS = 200;
const RESUME_PLAY_WINDOW_MS = 1500;

type SoundKind = 'priority' | 'done' | 've_added';

function resolveSoundUrl(filename: string): string {
  try {
    const base =
      typeof import.meta !== 'undefined'
        ? ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/')
        : '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}sounds/${filename}`;
  } catch {
    return `/sounds/${filename}`;
  }
}

const SOUND_URLS: Record<SoundKind, string> = {
  priority: resolveSoundUrl('priority.mp3'),
  done: resolveSoundUrl('done.mp3'),
  ve_added: resolveSoundUrl('ve_added.mp3'),
};

let sharedAudioContext: AudioContext | null = null;
let listenersAttached = false;

/** Maps alert key -> expiration epoch ms for deduplication. */
const seenAlerts = new Map<string, number>();

const rawBytesCache: Partial<Record<SoundKind, ArrayBuffer>> = {};
const rawFetchInFlight: Partial<Record<SoundKind, Promise<ArrayBuffer | null>>> = {};
const decodedBufferCache: Partial<Record<SoundKind, AudioBuffer>> = {};
const decodeInFlight: Partial<Record<SoundKind, Promise<AudioBuffer | null>>> = {};

interface ChimeNote {
  freq: number;
  offsetSec: number;
  durationSec: number;
  sineGain: number;
  triangleGain: number;
  shimmerGain?: number;
}

const PRIORITY_ALERT_NOTES: readonly ChimeNote[] = [
  { freq: 659.25, offsetSec: 0.0, durationSec: 0.22, sineGain: 0.16, triangleGain: 0.07 }, // E5
  { freq: 880.0, offsetSec: 0.105, durationSec: 0.24, sineGain: 0.18, triangleGain: 0.08 }, // A5
  { freq: 1318.51, offsetSec: 0.21, durationSec: 0.34, sineGain: 0.2, triangleGain: 0.09, shimmerGain: 0.035 }, // E6 + shimmer
];

const DONE_ALERT_NOTES: readonly ChimeNote[] = [
  { freq: 523.25, offsetSec: 0.0, durationSec: 0.16, sineGain: 0.14, triangleGain: 0.035 }, // C5
  { freq: 659.25, offsetSec: 0.07, durationSec: 0.18, sineGain: 0.15, triangleGain: 0.035 }, // E5
  { freq: 783.99, offsetSec: 0.14, durationSec: 0.2, sineGain: 0.16, triangleGain: 0.04 }, // G5
  { freq: 1046.5, offsetSec: 0.21, durationSec: 0.24, sineGain: 0.18, triangleGain: 0.045 }, // C6
];

const VE_ADDED_ALERT_NOTES: readonly ChimeNote[] = [
  { freq: 587.33, offsetSec: 0.0, durationSec: 0.16, sineGain: 0.15, triangleGain: 0.04 }, // D5
  { freq: 880.0, offsetSec: 0.09, durationSec: 0.22, sineGain: 0.17, triangleGain: 0.05 }, // A5
];

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  try {
    if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
      return sharedAudioContext;
    }
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    sharedAudioContext = new AudioCtx();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

async function fetchSoundBytes(kind: SoundKind): Promise<ArrayBuffer | null> {
  const cached = rawBytesCache[kind];
  if (cached) return cached;

  const existing = rawFetchInFlight[kind];
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const res = await fetch(SOUND_URLS[kind], { cache: 'force-cache' });
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      if (!buf || buf.byteLength === 0) return null;
      rawBytesCache[kind] = buf;
      return buf;
    } catch {
      return null;
    } finally {
      delete rawFetchInFlight[kind];
    }
  })();

  rawFetchInFlight[kind] = promise;
  return promise;
}

async function ensureDecodedBuffer(ctx: AudioContext, kind: SoundKind): Promise<AudioBuffer | null> {
  const cached = decodedBufferCache[kind];
  if (cached) return cached;

  const existing = decodeInFlight[kind];
  if (existing) return existing;

  const promise = (async () => {
    try {
      const raw = await fetchSoundBytes(kind);
      if (!raw) return null;
      // Copy before decoding because decodeAudioData detaches the passed ArrayBuffer.
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      decodedBufferCache[kind] = decoded;
      return decoded;
    } catch {
      return null;
    } finally {
      delete decodeInFlight[kind];
    }
  })();

  decodeInFlight[kind] = promise;
  return promise;
}

function warmPreloadSounds(ctx?: AudioContext | null): void {
  if (typeof window === 'undefined') return;
  if (ctx) {
    void ensureDecodedBuffer(ctx, 'priority');
    void ensureDecodedBuffer(ctx, 'done');
    void ensureDecodedBuffer(ctx, 've_added');
  } else {
    void fetchSoundBytes('priority');
    void fetchSoundBytes('done');
    void fetchSoundBytes('ve_added');
  }
}

/**
 * Returns whether Reels sound alerts are enabled in localStorage.
 * Defaults to `true` when unset or when storage is unavailable.
 */
export function isSoundAlertsEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return true;
    }
    const stored = window.localStorage.getItem(SOUND_ALERTS_STORAGE_KEY);
    if (stored === null) return true;
    return stored !== 'false';
  } catch {
    return true;
  }
}

/**
 * Persists the user's sound alert preference in localStorage.
 */
export function setSoundAlertsEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return;
    }
    window.localStorage.setItem(SOUND_ALERTS_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors (private mode / quota restrictions)
  }
}

/**
 * Initializes or resumes the singleton Web Audio API AudioContext and warms MP3 buffers.
 * Safe to call repeatedly across user interactions or before playback.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    warmPreloadSounds(ctx);
  } catch {
    // Ignore AudioContext initialization failures
  }
}

function attachAutoUnlockListeners(): void {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  const handleUnlock = () => {
    unlockAudioContext();
  };

  try {
    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleUnlock, { passive: true, once: true });
  } catch {
    // Ignore environments where window event registration is restricted
  }

  warmPreloadSounds(null);
}

attachAutoUnlockListeners();

/**
 * Deduplicates rapid alert triggers for the same key within `windowMs`.
 * Returns `true` if the alert should play now, `false` if already seen recently.
 */
export function shouldPlayAlertOnce(key: string, windowMs = DEFAULT_DEDUP_WINDOW_MS): boolean {
  if (!key) return true;

  const now = Date.now();
  for (const [entryKey, expiresAt] of seenAlerts.entries()) {
    if (expiresAt <= now) {
      seenAlerts.delete(entryKey);
    }
  }

  const existingExpiry = seenAlerts.get(key);
  if (existingExpiry !== undefined && existingExpiry > now) {
    return false;
  }

  // Keep memory bounded if many unique keys arrive within a single window.
  if (seenAlerts.size >= MAX_SEEN_ALERTS) {
    const oldestKey = seenAlerts.keys().next().value;
    if (oldestKey !== undefined) {
      seenAlerts.delete(oldestKey);
    }
  }

  seenAlerts.set(key, now + Math.max(0, windowMs));
  return true;
}

function scheduleOscillatorVoice(
  ctx: AudioContext,
  destination: AudioNode,
  type: OscillatorType,
  freq: number,
  peakGain: number,
  start: number,
  attackEnd: number,
  stopTime: number,
): void {
  if (peakGain <= 0) return;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(peakGain, attackEnd);
  env.gain.exponentialRampToValueAtTime(0.0001, stopTime);

  osc.connect(env);
  env.connect(destination);
  osc.start(start);
  osc.stop(stopTime + 0.02);
}

function scheduleSynthChime(ctx: AudioContext, kind: SoundKind): void {
  const notes =
    kind === 'priority'
      ? PRIORITY_ALERT_NOTES
      : kind === 've_added'
      ? VE_ADDED_ALERT_NOTES
      : DONE_ALERT_NOTES;
  const masterVolume = kind === 'priority' ? 0.85 : 0.8;
  const baseTime = ctx.currentTime + 0.01;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(masterVolume, baseTime);
  masterGain.connect(ctx.destination);

  for (const note of notes) {
    const start = baseTime + note.offsetSec;
    const attackEnd = start + 0.012;
    const stopTime = start + note.durationSec;

    scheduleOscillatorVoice(ctx, masterGain, 'sine', note.freq, note.sineGain, start, attackEnd, stopTime);
    scheduleOscillatorVoice(ctx, masterGain, 'triangle', note.freq, note.triangleGain, start, attackEnd, stopTime);
    if (note.shimmerGain) {
      scheduleOscillatorVoice(ctx, masterGain, 'sine', note.freq * 2, note.shimmerGain, start, attackEnd, stopTime);
    }
  }
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.setValueAtTime(0.95, ctx.currentTime);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime);
}

async function playHtmlAudioFallback(kind: SoundKind): Promise<boolean> {
  try {
    if (typeof Audio === 'undefined') return false;
    const audio = new Audio(SOUND_URLS[kind]);
    audio.volume = 0.95;
    await Promise.resolve(audio.play());
    return true;
  } catch {
    return false;
  }
}

async function playBufferOrFallback(ctx: AudioContext, kind: SoundKind, requestedAt: number): Promise<void> {
  const buffer = await ensureDecodedBuffer(ctx, kind);
  if (Date.now() - requestedAt > RESUME_PLAY_WINDOW_MS) {
    return;
  }
  if (buffer && ctx.state === 'running') {
    try {
      playDecodedBuffer(ctx, buffer);
      return;
    } catch {
      // Fall through to HTMLAudioElement / Web Audio synth fallback
    }
  }

  const playedHtml = await playHtmlAudioFallback(kind);
  if (!playedHtml && ctx.state === 'running') {
    try {
      scheduleSynthChime(ctx, kind);
    } catch {
      // Ignore final synth failure
    }
  }
}

function playSound(kind: SoundKind, force: boolean): boolean {
  if (!force && !isSoundAlertsEnabled()) {
    return false;
  }

  try {
    const requestedAt = Date.now();
    const ctx = getOrCreateAudioContext();

    if (!ctx) {
      void playHtmlAudioFallback(kind);
      return typeof Audio !== 'undefined';
    }

    const cachedBuffer = decodedBufferCache[kind];
    if (ctx.state === 'running' && cachedBuffer) {
      playDecodedBuffer(ctx, cachedBuffer);
      return true;
    }

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          // Skip stale playback if autoplay blocked resume until much later.
          if (ctx.state === 'running' && Date.now() - requestedAt < RESUME_PLAY_WINDOW_MS) {
            void playBufferOrFallback(ctx, kind, requestedAt);
          }
        })
        .catch(() => {
          void playHtmlAudioFallback(kind);
        });
      return true;
    }

    void playBufferOrFallback(ctx, kind, requestedAt);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays `/sounds/priority.mp3` via cached Web Audio buffer (with HTMLAudio and Web Audio synth fallback).
 */
export function playPriorityAlertSound(force = false): boolean {
  return playSound('priority', force);
}

/**
 * Plays `/sounds/done.mp3` via cached Web Audio buffer (with HTMLAudio and Web Audio synth fallback).
 */
export function playDoneAlertSound(force = false): boolean {
  return playSound('done', force);
}

/**
 * Plays `/sounds/ve_added.mp3` when a reel is transferred from Shooting to VE.
 */
export function playVeAddedAlertSound(force = false): boolean {
  return playSound('ve_added', force);
}
