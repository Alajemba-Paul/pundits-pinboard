/// Synthesized tactile interaction SFX powered by @anaarsonist/ruido.
/// Custom "noir" theme extends `wood` with a darker, drier room and low peaks
/// matching the physical brass chain / paper / CRT aesthetic.
/// Ambient HTML5 music loops and ducking remain in src/utils/soundEffects.ts.

import {
  defineCue,
  defineTheme,
  play,
  setEnabled,
  setTheme,
  setVolume,
  start,
  stopAll,
  unlock,
  type Cue,
  type CueName,
  type Emphasis,
  type Handle,
  type PlayOptions,
} from '@anaarsonist/ruido';
import { reverb } from '@anaarsonist/ruido/effects';
import { air, click, knock, noise, struck, thud, tick } from '@anaarsonist/ruido/layers';
import { wood } from '@anaarsonist/ruido/themes';

const NOOP_HANDLE: Handle = Object.freeze({
  playing: false,
  release() {},
  stop() {},
});

/**
 * Custom detective-noir cues:
 * - chainYank: brass pull-chain detent click + low damped knock with quick drop
 * - paperLift: bandpass-filtered paper rustle + soft dry board contact
 * - crtTick:   very short mechanical typewriter tick, heavily rate-limited
 */
const chainYank = defineCue({
  gain: 0.72,
  minInterval: 0.09,
  vary: { pitch: 0.03, level: 0.08 },
  layers: [
    ...click(1650, { q: 3.5, decay: 0.012, peak: 0.14 }),
    knock(195, { decay: 0.032, peak: 0.2 }),
    thud(125, { decay: 0.045, peak: 0.16, offset: 0.012 }),
    struck({
      frequency: 620,
      material: 'metal',
      decay: 0.042,
      peak: 0.045,
      hardness: 1100,
      contact: 0.04,
      offset: 0.004,
    }),
  ],
});

const paperLift = defineCue({
  gain: 0.68,
  minInterval: 0.06,
  vary: { pitch: 0.05, level: 0.1 },
  layers: [
    noise({
      color: 'pink',
      type: 'bandpass',
      frequency: 1380,
      q: 1.5,
      attack: 0.012,
      decay: 0.095,
      peak: 0.15,
      glideTo: 920,
      glideTime: 0.1,
    }),
    air(700, 1550, {
      color: 'brown',
      attack: 0.008,
      decay: 0.075,
      peak: 0.09,
    }),
    struck({
      frequency: 260,
      material: 'wood',
      decay: 0.05,
      peak: 0.055,
      hardness: 650,
      contact: 0.06,
    }),
  ],
});

const crtTick = defineCue({
  gain: 0.42,
  minInterval: 0.048,
  vary: { pitch: 0.07, level: 0.18 },
  layers: [
    tick(1850, { q: 2.6, decay: 0.0045, peak: 0.11 }),
    knock(185, { decay: 0.016, peak: 0.12 }),
  ],
});

/**
 * Darker, drier variant of the `wood` theme for the pitch-black case room.
 */
export const noirTheme = defineTheme({
  name: 'noir',
  extends: wood,
  gain: 0.56,
  room: 0.48,
  space: reverb({
    decay: 0.34,
    predelay: 0.008,
    damping: 0.88,
    tone: 1650,
    mix: 0.08,
  }),
  cues: {
    chainYank,
    paperLift,
    crtTick,
    // Keep declarative data-ruido="type" soft and consistent with crtTick.
    type: crtTick,
    tap: defineCue({
      gain: 0.68,
      minInterval: 0.04,
      vary: { pitch: 0.02, level: 0.1 },
      layers: [
        struck({
          frequency: 420,
          material: 'wood',
          decay: 0.065,
          peak: 0.11,
          hardness: 1100,
          contact: 0.06,
        }),
        knock(180, { decay: 0.025, peak: 0.1, from: 'normal' }),
      ],
    }),
    select: defineCue({
      gain: 0.72,
      minInterval: 0.045,
      vary: { pitch: 0.015, level: 0.08 },
      layers: [
        struck({
          frequency: 560,
          material: 'wood',
          decay: 0.045,
          peak: 0.09,
          hardness: 1000,
          contact: 0.05,
        }),
        tick(1550, { q: 2.8, decay: 0.005, peak: 0.08, from: 'normal' }),
      ],
    }),
    open: defineCue({
      gain: 0.68,
      room: 0.9,
      minInterval: 0.06,
      layers: [
        air(340, 1220, { attack: 0.022, decay: 0.14, peak: 0.11, color: 'brown' }),
        struck({
          frequency: 440,
          material: 'marimba',
          decay: 0.22,
          peak: 0.065,
          offset: 0.035,
          hardness: 950,
          contact: 0.05,
        }),
      ],
    }),
    close: defineCue({
      gain: 0.66,
      room: 0.8,
      minInterval: 0.06,
      layers: [
        air(1180, 290, { attack: 0.008, decay: 0.13, peak: 0.1, color: 'brown' }),
        struck({
          frequency: 311.13,
          material: 'marimba',
          decay: 0.15,
          peak: 0.065,
          offset: 0.02,
          hardness: 750,
          contact: 0.05,
        }),
      ],
    }),
    notify: defineCue({
      gain: 0.62,
      room: 1.1,
      retrigger: 'replace',
      minInterval: 0.12,
      layers: [
        struck({
          frequency: 783.99,
          material: 'marimba',
          decay: 0.42,
          peak: 0.06,
          hardness: 1150,
          contact: 0.05,
        }),
        struck({
          frequency: 1174.66,
          material: 'marimba',
          decay: 0.45,
          peak: 0.04,
          offset: 0.08,
          hardness: 1000,
          contact: 0.04,
          from: 'normal',
        }),
      ],
    }),
  },
});

const DEFAULT_VOLUME = 0.62;

// Initialize theme and default-enabled state (independent of ambient music).
setTheme(noirTheme);
setVolume(DEFAULT_VOLUME);
setEnabled(true);

function canPlay(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof document !== 'undefined' && document.hidden) return false;
  return true;
}

function fire(cue: CueName | Cue, options?: PlayOptions): Handle {
  if (!canPlay()) return NOOP_HANDLE;
  return play(cue, options);
}

/** Sync Ruido enablement (explicit SFX mute control; independent of ambient music). */
export function setRuidoEnabled(enabled: boolean): void {
  setEnabled(enabled);
}

/** Update Ruido master SFX volume (0..1). */
export function setRuidoVolume(volume: number): void {
  setVolume(volume);
}

/** Wake the Web Audio context synchronously inside a user gesture (e.g. pull chain). */
export function unlockRuido(): void {
  if (typeof window === 'undefined') return;
  void unlock().catch(() => {});
}

/** Fade out any active or held cues (used on tab hide, blur, pagehide, unmount). */
export function stopRuidoAll(): void {
  stopAll();
}

/** Overhead pull-chain click / tungsten light switch. */
export function playPullChain(): void {
  fire(chainYank, { emphasis: 'normal' });
}

/** Pinned dossier / paper lift / opening an exhibit from the board. */
export function playPaperLift(): void {
  fire(paperLift, { emphasis: 'normal' });
}

/** Opening a menu, drawer, lightbox, or terminal panel. */
export function playMenuOpen(): void {
  fire('open', { emphasis: 'subtle' });
}

/** Closing a menu, drawer, lightbox, spotlight, or panel. */
export function playMenuClose(): void {
  fire('close', { emphasis: 'subtle' });
}

/** Soft, heavily throttled mechanical typewriter tick for CRT text reveals. */
export function playTypeTick(): void {
  fire(crtTick, { emphasis: 'subtle', volume: 0.72 });
}

/** Discrete light button / link tap. */
export function playTap(emphasis: Emphasis = 'subtle'): void {
  fire('tap', { emphasis });
}

/** Discrete selection (menu item, storyboard step, puzzle tile swap). */
export function playSelect(emphasis: Emphasis = 'subtle'): void {
  fire('select', { emphasis });
}

/** Toggle action (board ↔ dossier mode, audio enable confirmation). */
export function playToggle(emphasis: Emphasis = 'subtle'): void {
  fire('toggle', { emphasis });
}

/** Completed / resolved outcome (solved puzzle, signed guestbook, copied email). */
export function playSuccess(emphasis: Emphasis = 'normal'): void {
  fire('success', { emphasis });
}

/** Mild warning (misplaced puzzle tiles, duplicate guestbook entry). */
export function playWarning(emphasis: Emphasis = 'subtle'): void {
  fire('warning', { emphasis });
}

/** Failure / validation error. */
export function playError(emphasis: Emphasis = 'subtle'): void {
  fire('error', { emphasis });
}

/** Subtle toast / completion notification chime. */
export function playNotify(delay = 0): void {
  fire('notify', { emphasis: 'subtle', delay });
}

/** Held loading hum — caller MUST call handle.release() when settled. */
export function startLoading(): Handle {
  if (!canPlay()) return NOOP_HANDLE;
  return start('loading', { emphasis: 'subtle', volume: 0.55 });
}
