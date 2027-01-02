/**
 * clock.ts: one shared 30 fps clock for all moving grounds on the page, plus the wave triggered by sending
 * a message or receiving an answer.
 *
 * Kept free of ground geometry and React components so the chat input can trigger a wave without loading
 * any of the eight grounds.
 */
import { WAVE_LASTS, type Wave } from './shapes.js';

/** Starting time in seconds, matching `STILL` in `grounds.ts` so the first moving frame matches a still one. */
export const CLOCK_START = 24;
/** Target delay before asking for the next animation frame (at 30 fps, ~33.3 ms per picture). */
const WAIT_MS = 24;
/** Minimum interval between drawn pictures in milliseconds (caps all displays at 30 fps). */
const STEP_MS = 31.8;
/** Largest time step accepted in one tick, in seconds (guards against tab-return jumps). */
const MAX_STEP_S = 0.12;
/** Time constant for speed easing between 0 and 1, in seconds. */
const SPEED_TAU_S = 0.9;
/** Inactivity duration before the ground slows to rest, in milliseconds. */
const REST_MS = 120_000;
/** Speed below which a slowing ground stops completely. */
const STOP_SPEED = 0.004;

const NO_WAVES: readonly Wave[] = [];
const PASSIVE_CAPTURE: AddEventListenerOptions = { capture: true, passive: true };
const PASSIVE: AddEventListenerOptions = { passive: true };

export type NockerlWaveKind = 'sent' | 'answer';
export interface NockerlWavePoint {
  x: number;
  y: number;
}

export interface GroundClockView {
  canvas: HTMLCanvasElement;
  /** Scale factor of the ground (1 for full size, 0.5 for half-scale previews). */
  zoom?: number | undefined;
  /** Draws one frame at the shared clock time with any active waves in this view's logical coordinates. */
  draw: (time: number, waves: readonly Wave[]) => void;
}

interface LiveWave {
  x: number;
  y: number;
  at: number;
  much: number;
}

interface ClockEntry {
  view: GroundClockView;
  inView: boolean;
  waves: LiveWave[];
  active: Wave[];
  hadWaves: boolean;
}

function collectWaves(entry: ClockEntry, now: number): readonly Wave[] {
  const { waves, active } = entry;
  if (waves.length === 0) {
    active.length = 0;
    return NO_WAVES;
  }
  let keep = 0;
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i]!;
    const age = Math.max(0, (now - w.at) / 1000);
    if (age >= WAVE_LASTS) continue;
    waves[keep] = w;
    const slot = active[keep];
    if (slot) {
      slot.x = w.x;
      slot.y = w.y;
      slot.age = age;
      slot.much = w.much;
    } else {
      active[keep] = { x: w.x, y: w.y, age, much: w.much };
    }
    keep++;
  }
  waves.length = keep;
  active.length = keep;
  return keep === 0 ? NO_WAVES : active;
}

function isBoxInView(el: Element): boolean {
  if (!el.isConnected) return false;
  if (typeof getComputedStyle === 'function' && getComputedStyle(el).visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw > 0 && vh > 0) {
    if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) return false;
  }
  return true;
}

export class GroundClock {
  private readonly entries = new Set<ClockEntry>();
  private readonly byCanvas = new Map<Element, ClockEntry>();
  /** Mounted message input boxes in recency order (last entry was used most recently). */
  private readonly boxes: Element[] = [];
  private observer: IntersectionObserver | null = null;
  private listening = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private frame = 0;
  private time = CLOCK_START;
  private speed = 1;
  private lastDraw = -Infinity;
  private lastStep = 0;
  private lastActivity = 0;
  private lastScreenX = Number.NaN;
  private lastScreenY = Number.NaN;

  currentTime(): number {
    return this.time;
  }

  wavesFor(canvas: HTMLCanvasElement): readonly Wave[] {
    const entry = this.byCanvas.get(canvas);
    return entry && entry.inView ? collectWaves(entry, performance.now()) : NO_WAVES;
  }

  add(view: GroundClockView): () => void {
    const now = performance.now();
    const first = this.entries.size === 0;
    const entry: ClockEntry = { view, inView: true, waves: [], active: [], hadWaves: false };
    this.entries.add(entry);
    this.byCanvas.set(view.canvas, entry);
    if (first) {
      this.lastActivity = now;
      this.lastStep = now;
      this.lastDraw = now;
      this.speed = 1;
      this.attach();
    }
    this.observer?.observe(view.canvas);
    this.sync();
    return () => {
      if (!this.entries.delete(entry)) return;
      this.byCanvas.delete(view.canvas);
      this.observer?.unobserve(view.canvas);
      if (this.entries.size === 0) {
        this.stopLoop();
        this.detach();
      } else {
        this.sync();
      }
    };
  }

  registerBox(el: Element): () => void {
    const idx = this.boxes.indexOf(el);
    if (idx >= 0) this.boxes.splice(idx, 1);
    this.boxes.push(el);
    return () => {
      const at = this.boxes.indexOf(el);
      if (at >= 0) this.boxes.splice(at, 1);
    };
  }

  touchBox(el: Element): void {
    const idx = this.boxes.indexOf(el);
    if (idx < 0 || idx === this.boxes.length - 1) return;
    this.boxes.splice(idx, 1);
    this.boxes.push(el);
  }

  private lastVisibleBox(): Element | null {
    for (let i = this.boxes.length - 1; i >= 0; i--) {
      const el = this.boxes[i]!;
      if (isBoxInView(el)) return el;
    }
    return null;
  }

  wave(what: NockerlWaveKind = 'sent', from?: Element | NockerlWavePoint | null | undefined): void {
    if (this.entries.size === 0 || typeof window === 'undefined') return;
    const much = what === 'answer' ? 0.7 : 1;
    const origin = from ?? this.lastVisibleBox();
    let clientX: number | undefined;
    let clientY: number | undefined;
    if (origin) {
      if (typeof (origin as Element).getBoundingClientRect === 'function') {
        const rect = (origin as Element).getBoundingClientRect();
        if (what === 'answer') {
          clientX = rect.left + rect.width * 0.1;
          clientY = rect.top - 60;
        } else {
          clientX = rect.left + rect.width * 0.8;
          clientY = rect.top;
        }
      } else {
        clientX = (origin as NockerlWavePoint).x;
        clientY = (origin as NockerlWavePoint).y;
      }
    }
    const now = performance.now();
    let added = false;
    for (const entry of this.entries) {
      if (!entry.inView) continue;
      const box = entry.view.canvas.getBoundingClientRect();
      const zoom = entry.view.zoom ?? 1;
      const x = clientX !== undefined ? (clientX - box.left) / zoom : (box.width * (what === 'answer' ? 0.1 : 0.8)) / zoom;
      const y = clientY !== undefined ? (clientY - box.top) / zoom : box.height / zoom;
      entry.waves.push({ x, y, at: now, much });
      added = true;
    }
    if (added) this.sync();
  }

  /** Resets all state for tests. */
  reset(): void {
    this.stopLoop();
    this.detach();
    this.entries.clear();
    this.byCanvas.clear();
    this.boxes.length = 0;
    this.time = CLOCK_START;
    this.speed = 1;
    this.lastDraw = -Infinity;
    this.lastStep = 0;
    this.lastActivity = 0;
    this.lastScreenX = Number.NaN;
    this.lastScreenY = Number.NaN;
  }

  private isHidden(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
  }

  private hasInView(): boolean {
    for (const entry of this.entries) if (entry.inView) return true;
    return false;
  }

  private hasPendingWaves(now: number): boolean {
    for (const entry of this.entries) {
      if (!entry.inView) continue;
      if (entry.hadWaves) return true;
      for (const w of entry.waves) if ((now - w.at) / 1000 < WAVE_LASTS) return true;
    }
    return false;
  }

  private shouldRun(now: number): boolean {
    if (this.entries.size === 0 || this.isHidden() || !this.hasInView()) return false;
    return now - this.lastActivity < REST_MS || this.speed >= STOP_SPEED || this.hasPendingWaves(now);
  }

  private attach(): void {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;
    this.lastScreenX = Number.NaN;
    this.lastScreenY = Number.NaN;
    window.addEventListener('pointermove', this.onMove, PASSIVE_CAPTURE);
    window.addEventListener('mousemove', this.onMove, PASSIVE_CAPTURE);
    window.addEventListener('pointerdown', this.onActivity, PASSIVE_CAPTURE);
    window.addEventListener('keydown', this.onActivity, PASSIVE_CAPTURE);
    window.addEventListener('wheel', this.onActivity, PASSIVE_CAPTURE);
    window.addEventListener('touchmove', this.onActivity, PASSIVE_CAPTURE);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility, PASSIVE);
    }
    if (typeof IntersectionObserver === 'function') {
      this.observer = new IntersectionObserver((records) => {
        for (const rec of records) {
          const entry = this.byCanvas.get(rec.target);
          if (!entry) continue;
          entry.inView = rec.isIntersecting;
          if (!entry.inView) {
            entry.waves.length = 0;
            entry.active.length = 0;
            entry.hadWaves = false;
          }
        }
        this.sync();
      });
    }
  }

  private detach(): void {
    if (!this.listening) return;
    this.listening = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', this.onMove, PASSIVE_CAPTURE);
      window.removeEventListener('mousemove', this.onMove, PASSIVE_CAPTURE);
      window.removeEventListener('pointerdown', this.onActivity, PASSIVE_CAPTURE);
      window.removeEventListener('keydown', this.onActivity, PASSIVE_CAPTURE);
      window.removeEventListener('wheel', this.onActivity, PASSIVE_CAPTURE);
      window.removeEventListener('touchmove', this.onActivity, PASSIVE_CAPTURE);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility, PASSIVE);
    }
    this.observer?.disconnect();
    this.observer = null;
  }

  private readonly onMove = (event: PointerEvent | MouseEvent): void => {
    const x = event.screenX;
    const y = event.screenY;
    if (typeof x !== 'number' || typeof y !== 'number') return;
    if (x === this.lastScreenX && y === this.lastScreenY) return;
    this.lastScreenX = x;
    this.lastScreenY = y;
    this.onActivity();
  };

  private readonly onActivity = (): void => {
    this.lastActivity = performance.now();
    this.sync();
  };

  private readonly onVisibility = (): void => {
    if (!this.isHidden()) this.lastActivity = performance.now();
    this.sync();
  };

  private stopLoop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.frame !== 0) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private sync(): void {
    const now = performance.now();
    if (!this.shouldRun(now)) {
      this.stopLoop();
      return;
    }
    if (this.timer !== null || this.frame !== 0) return;
    this.lastStep = now;
    if (now - this.lastDraw >= STEP_MS) {
      this.frame = requestAnimationFrame(this.onFrame);
    } else {
      const delay = Math.max(0, Math.min(WAIT_MS, STEP_MS - (now - this.lastDraw)));
      this.timer = setTimeout(this.onTimer, delay);
    }
  }

  private readonly onTimer = (): void => {
    this.timer = null;
    if (this.isHidden() || !this.hasInView()) return;
    this.frame = requestAnimationFrame(this.onFrame);
  };

  private readonly onFrame = (): void => {
    this.frame = 0;
    const now = performance.now();
    if (this.isHidden() || !this.hasInView()) return;
    if (now - this.lastDraw < STEP_MS) {
      this.frame = requestAnimationFrame(this.onFrame);
      return;
    }
    const past = Math.max(0, Math.min(now - this.lastStep, MAX_STEP_S * 1000)) / 1000;
    this.lastStep = now;
    this.lastDraw = now;

    const awake = now - this.lastActivity < REST_MS;
    const goal = awake ? 1 : 0;
    this.speed += (goal - this.speed) * (1 - Math.exp(-past / SPEED_TAU_S));
    if (!awake && this.speed < STOP_SPEED) this.speed = 0;
    this.time += past * this.speed;

    let anyWaves = false;
    for (const entry of this.entries) {
      if (!entry.inView) continue;
      const waves = collectWaves(entry, now);
      if (waves.length > 0) anyWaves = true;
      if (this.speed > 0 || waves.length > 0 || entry.hadWaves) {
        entry.hadWaves = waves.length > 0;
        entry.view.draw(this.time, waves);
      }
    }

    if (awake || this.speed > 0 || anyWaves) {
      this.timer = setTimeout(this.onTimer, WAIT_MS);
    }
  };
}

export const sharedGroundClock = new GroundClock();

/** Registers a chat input box as a default wave origin while mounted. */
export function registerWaveBox(el: Element): () => void {
  return sharedGroundClock.registerBox(el);
}

/** Marks a registered chat input box as the most recently used one. */
export function touchWaveBox(el: Element): void {
  sharedGroundClock.touchBox(el);
}

/**
 * Starts a wave across every visible moving ground on the page.
 * `what` defaults to `'sent'` (strength 1); `'answer'` uses strength 0.7.
 * Without `from`, begins at the last-used visible `NockerlChatInput`, or at the lower edge of each ground
 * (80 % width for `'sent'`, 10 % for `'answer'`) when no chat input is in view.
 */
export function nockerlWave(what: NockerlWaveKind = 'sent', from?: Element | NockerlWavePoint | null | undefined): void {
  sharedGroundClock.wave(what, from);
}
