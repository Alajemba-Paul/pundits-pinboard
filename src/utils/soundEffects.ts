/// 3-track HTML5 <audio loop preload="none"> ambient switcher
/// + synthesized tactile Ruido SFX wrappers (chain yank, paper lift, CRT key tick).
/// Ambient loops and ducking remain here; one-shot SFX live in src/utils/ruidoSfx.ts.
/// Pauses immediately on visibilitychange (hidden), blur, and pagehide.

import {
  playPaperLift,
  playPullChain,
  playTypeTick,
  setRuidoEnabled,
  stopRuidoAll,
} from './ruidoSfx';

export type AudioTrack = 'off' | 'cinematic' | 'lofi' | 'afrophonk';

export const AUDIO_TRACKS: {
  id: AudioTrack;
  label: string;
  src?: string;
}[] = [
  { id: 'off', label: 'OFF' },
  { id: 'cinematic', label: 'CINEMATIC', src: '/audio/cinematic.mp3' },
  { id: 'lofi', label: 'LO-FI', src: '/audio/lofi.mp3' },
  { id: 'afrophonk', label: 'AFROPHONK', src: '/audio/afrophonk.mp3' },
];

export function nextAudioTrack(current: AudioTrack): AudioTrack {
  const idx = AUDIO_TRACKS.findIndex((t) => t.id === current);
  return AUDIO_TRACKS[(idx + 1) % AUDIO_TRACKS.length].id;
}

export function getAudioTrackLabel(track: AudioTrack): string {
  return AUDIO_TRACKS.find((t) => t.id === track)?.label ?? 'OFF';
}

const IDLE_VOLUME = 0.28;
const DUCK_VOLUME = 0.1;

let activeTrack: AudioTrack = 'off';
let duckedState = false;
let audioEl: HTMLAudioElement | null = null;
let loadedSrc = '';
const missingSrcs = new Set<string>();
const notifiedMissingSrcs = new Set<string>();
let fadeTimer: number | null = null;
let listenersBound = false;
let missingTrackHandler: ((track: AudioTrack, src: string) => void) | null = null;

function stopFade() {
  if (fadeTimer !== null) {
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

function fadeVolumeTo(target: number) {
  if (!audioEl) return;
  stopFade();
  const el = audioEl;
  const clampedTarget = Math.max(0, Math.min(1, target));
  fadeTimer = window.setInterval(() => {
    const diff = clampedTarget - el.volume;
    if (Math.abs(diff) <= 0.015) {
      el.volume = clampedTarget;
      stopFade();
      return;
    }
    el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.28));
  }, 45);
}

function pauseAll() {
  stopFade();
  if (audioEl && !audioEl.paused) {
    audioEl.pause();
  }
  stopRuidoAll();
}

function resumeIfAllowed() {
  if (activeTrack === 'off') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const meta = AUDIO_TRACKS.find((t) => t.id === activeTrack);
  if (!meta?.src || missingSrcs.has(meta.src)) return;
  if (!audioEl) return;
  audioEl.volume = duckedState ? DUCK_VOLUME : IDLE_VOLUME;
  void audioEl.play().catch(() => {
    // Missing file or autoplay policy — remain quiet.
  });
}

function bindLifecycleListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  const onVisibility = () => {
    if (document.hidden) {
      pauseAll();
    } else {
      resumeIfAllowed();
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', pauseAll);
  window.addEventListener('pagehide', pauseAll);
  window.addEventListener('focus', resumeIfAllowed);
}

function notifyMissing(track: AudioTrack, src: string) {
  if (!missingTrackHandler || notifiedMissingSrcs.has(src)) return;
  notifiedMissingSrcs.add(src);
  missingTrackHandler(track, src);
}

export function setAudioState(
  track: AudioTrack,
  ducked: boolean,
  onMissingTrack?: (track: AudioTrack, src: string) => void,
): void {
  bindLifecycleListeners();
  activeTrack = track;
  duckedState = ducked;
  if (onMissingTrack) missingTrackHandler = onMissingTrack;
  setRuidoEnabled(track !== 'off');

  if (typeof window === 'undefined') return;

  if (track === 'off' || (typeof document !== 'undefined' && document.hidden)) {
    pauseAll();
    return;
  }

  const meta = AUDIO_TRACKS.find((t) => t.id === track);
  if (!meta?.src) {
    pauseAll();
    return;
  }

  if (missingSrcs.has(meta.src)) {
    if (audioEl && !audioEl.paused) audioEl.pause();
    notifyMissing(track, meta.src);
    return;
  }

  if (!audioEl) {
    audioEl = new Audio();
    audioEl.loop = true;
    audioEl.preload = 'none';
    audioEl.addEventListener('error', () => {
      if (loadedSrc) {
        missingSrcs.add(loadedSrc);
        notifyMissing(activeTrack, loadedSrc);
      }
      stopFade();
      if (audioEl && !audioEl.paused) audioEl.pause();
    });
  }

  const targetVol = ducked ? DUCK_VOLUME : IDLE_VOLUME;

  if (loadedSrc !== meta.src) {
    loadedSrc = meta.src;
    audioEl.src = meta.src;
    audioEl.volume = targetVol;
    void audioEl.play().catch(() => {
      // Missing file or blocked autoplay; keep tactile SFX working cleanly.
    });
    return;
  }

  if (audioEl.paused) {
    audioEl.volume = targetVol;
    void audioEl.play().catch(() => {});
  } else {
    fadeVolumeTo(targetVol);
  }
}

export function stopAudio(): void {
  activeTrack = 'off';
  setRuidoEnabled(false);
  pauseAll();
}

/** Crisp short pull-chain click (only when sound track is not OFF). */
export function playLightSwitch(enabled: boolean): void {
  if (!enabled) return;
  playPullChain();
}

/** Gentle paper rustle when lifting a pinned dossier. */
export function playPaperRustle(enabled: boolean): void {
  if (!enabled) return;
  playPaperLift();
}

/** Soft, throttled mechanical typewriter tick during CRT reveal. */
export function playKeyTick(enabled: boolean): void {
  if (!enabled) return;
  playTypeTick();
}
