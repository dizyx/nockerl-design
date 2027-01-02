// Behavior tests for NockerlFacetedBackground, GroundCanvas, GroundClock, and nockerlWave.
//
// happy-dom has no WebGL 2, no OffscreenCanvas, and no layout engine, so the harness supplies a controllable
// fake OffscreenCanvas + WebGL 2 + bitmaprenderer stack (or disables it for the no-chip tests), controllable
// IntersectionObserver / ResizeObserver / MutationObserver / matchMedia, and a deterministic clock that steps
// at 60, 120, or 144 Hz.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlChatInput } from '../composites/ChatInput.js';
import { resetGroundChip } from '../ground/chip.js';
import { CLOCK_START, nockerlWave, sharedGroundClock } from '../ground/clock.js';
import { GROUNDS, NOCKERL_GROUNDS, STILL, type NockerlGround } from '../ground/grounds.js';
import { Shapes, SIZE, WAVE_LASTS, type Wave } from '../ground/shapes.js';
import { GroundCanvas, hearGround, NOCKERL_FACETED_BACKGROUND_STYLES, NockerlFacetedBackground } from './FacetedBackground.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

// ─── controllable media queries ───────────────────────────────────────────────
type Listener = () => void;

let mediaListeners: { query: string; cb: Listener }[] = [];
let prefersReduced = false;
let originalMatchMedia: typeof window.matchMedia | undefined;

function notifyMedia(feature: string): void {
  act(() => {
    for (const l of [...mediaListeners]) if (l.query.includes(feature)) l.cb();
  });
}

function setSystemReducedMotion(value: boolean): void {
  prefersReduced = value;
  notifyMedia('prefers-reduced-motion');
}

function installMatchMedia(): void {
  originalMatchMedia = window.matchMedia;
  (window as unknown as { matchMedia: (q: string) => unknown }).matchMedia = (query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion: reduce') ? prefersReduced : false;
    },
    media: query,
    addEventListener: (_t: string, cb: Listener) => {
      mediaListeners.push({ query, cb });
    },
    removeEventListener: (_t: string, cb: Listener) => {
      mediaListeners = mediaListeners.filter((l) => l.query !== query || l.cb !== cb);
    },
  });
}

// ─── deterministic clock + fake timers ────────────────────────────────────────
interface PendingFrame {
  handle: number;
  cb: FrameRequestCallback;
  cancelled: boolean;
}

let frames: PendingFrame[] = [];
let nextFrameHandle = 1;
let clockMs = 0;
let originalNow: typeof performance.now;
let originalRaf: typeof globalThis.requestAnimationFrame;
let originalCaf: typeof globalThis.cancelAnimationFrame;

const waitingFrames = (): number => frames.filter((f) => !f.cancelled).length;

/** Advances simulated time at a display refresh rate (`hz`: 60, 120, 144) and returns how many chip draws occurred. */
function advance(ms: number, { hz = 60, hidden = false } = {}): number {
  const before = chipDraws.length;
  const step = 1000 / hz;
  let remaining = ms;
  while (remaining > 0.001) {
    const dt = Math.min(step, remaining);
    clockMs += dt;
    remaining -= dt;
    act(() => void jest.advanceTimersByTime(dt));
    if (hidden) continue;
    const ready = frames.filter((f) => !f.cancelled);
    frames = [];
    act(() => {
      for (const f of ready) f.cb(clockMs);
    });
  }
  return chipDraws.length - before;
}

// ─── controllable DOM, WebGL 2 OffscreenCanvas, 2D fallback, observers ────────
const LIGHT = '#d5dae1';
const DARK = '#181b20';
const TOKENS = `:root { --color-surface-facet-base: ${LIGHT}; }
.dark, :root[data-theme='dark'] { --color-surface-facet-base: ${DARK}; }`;

interface ChipDraw {
  canvas: HTMLCanvasElement;
  pw: number;
  ph: number;
  dpr: number;
  base: string;
  vertices: number;
  firstVertex: number[];
}

interface FallbackDraw {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  firstPixel: [number, number, number];
}

let tokensEl: HTMLStyleElement;
let chipEnabled = true;
let hasDevicePixelBox = true;
let chipDraws: ChipDraw[] = [];
let fallbackDraws: FallbackDraw[] = [];
let colorReads = 0;
let lastOffscreenDraw: { pw: number; ph: number; dpr: number; base: string; vertices: number; firstVertex: number[] } | null = null;
let offscreenEvents = new Map<string, Set<(e: Event) => void>>();
let offscreenLost = false;
let resizeCallbacks = new Map<HTMLCanvasElement, (entries: ResizeObserverEntry[]) => void>();
let intersectionCallbacks = new Map<Element, (entry: IntersectionObserverEntry) => void>();
let mutationObservers = new Set<MutationObserver>();
let windowListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
let documentListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
let canvasRects = new WeakMap<Element, DOMRect>();
let defaultRect = { left: 0, top: 0, width: 600, height: 320 };
let visibility: DocumentVisibilityState = 'visible';
let restoreEnv: () => void;

const toHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

const rectOf = (el: Element): DOMRect => {
  const custom = canvasRects.get(el);
  if (custom) return custom;
  const { left, top, width, height } = defaultRect;
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
};

function setRect(el: Element, rect: { left?: number | undefined; top?: number | undefined; width: number; height: number }): void {
  const left = rect.left ?? 0;
  const top = rect.top ?? 0;
  canvasRects.set(el, {
    left,
    top,
    width: rect.width,
    height: rect.height,
    right: left + rect.width,
    bottom: top + rect.height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

function fireResize(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  devBox?: { inlineSize: number; blockSize: number },
  rectSize?: { width: number; height: number },
): void {
  setRect(canvas, rectSize ?? { width, height });
  const cb = resizeCallbacks.get(canvas);
  if (!cb) return;
  const contentBoxSize = [{ inlineSize: width, blockSize: height }];
  const contentRect = { width, height };
  const entry = (
    devBox ? { target: canvas, contentBoxSize, contentRect, devicePixelContentBoxSize: [devBox] } : { target: canvas, contentBoxSize, contentRect }
  ) as unknown as ResizeObserverEntry;
  act(() => cb([entry]));
}

function setIntersecting(canvas: HTMLCanvasElement, isIntersecting: boolean): void {
  const cb = intersectionCallbacks.get(canvas);
  if (cb) act(() => cb({ target: canvas, isIntersecting } as unknown as IntersectionObserverEntry));
}

function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
}

function triggerContextLost(): void {
  offscreenLost = true;
  const ev = new Event('webglcontextlost', { cancelable: true });
  for (const fn of [...(offscreenEvents.get('webglcontextlost') ?? [])]) fn(ev);
}

function triggerContextRestored(): void {
  offscreenLost = false;
  const ev = new Event('webglcontextrestored');
  act(() => {
    for (const fn of [...(offscreenEvents.get('webglcontextrestored') ?? [])]) fn(ev);
  });
}

/** Counts corners a ground produces for a given view, so tests can verify which ground was drawn. */
function expectedVertices(name: NockerlGround, w: number, h: number, dpr: number, time = STILL, waves: readonly Wave[] = []): number {
  const s = new Shapes();
  s.begin(dpr);
  GROUNDS[name](s, { w, h, dpr, time, waves });
  return s.many;
}

const settle = (): Promise<void> => new Promise((done) => void setTimeout(done, 0));

function installEnv(): void {
  tokensEl = document.createElement('style');
  tokensEl.textContent = TOKENS;
  document.head.appendChild(tokensEl);
  chipDraws = [];
  fallbackDraws = [];
  colorReads = 0;
  lastOffscreenDraw = null;
  offscreenEvents = new Map();
  offscreenLost = false;
  resizeCallbacks = new Map();
  intersectionCallbacks = new Map();
  mutationObservers = new Set();
  windowListeners = new Map();
  documentListeners = new Map();
  canvasRects = new WeakMap();
  defaultRect = { left: 0, top: 0, width: 600, height: 320 };
  visibility = 'visible';

  const proto = HTMLCanvasElement.prototype;
  const saved = {
    getContext: proto.getContext,
    getBoundingClientRect: proto.getBoundingClientRect,
    htmlGetBoundingClientRect: HTMLElement.prototype.getBoundingClientRect,
    getComputedStyle: globalThis.getComputedStyle,
    MutationObserver: globalThis.MutationObserver,
    ResizeObserver: globalThis.ResizeObserver,
    IntersectionObserver: globalThis.IntersectionObserver,
    OffscreenCanvas: globalThis.OffscreenCanvas,
    ImageData: globalThis.ImageData,
    winAdd: window.addEventListener.bind(window),
    winRemove: window.removeEventListener.bind(window),
    docAdd: document.addEventListener.bind(document),
    docRemove: document.removeEventListener.bind(document),
    dpr: Object.getOwnPropertyDescriptor(window, 'devicePixelRatio'),
    vis: Object.getOwnPropertyDescriptor(document, 'visibilityState'),
  };

  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, writable: true, value: 1 });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });

  window.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    const set = windowListeners.get(type) ?? new Set();
    set.add(listener);
    windowListeners.set(type, set);
    saved.winAdd(type, listener, options);
  }) as typeof window.addEventListener;

  window.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
    windowListeners.get(type)?.delete(listener);
    saved.winRemove(type, listener, options);
  }) as typeof window.removeEventListener;

  document.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    const set = documentListeners.get(type) ?? new Set();
    set.add(listener);
    documentListeners.set(type, set);
    saved.docAdd(type, listener, options);
  }) as typeof document.addEventListener;

  document.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
    documentListeners.get(type)?.delete(listener);
    saved.docRemove(type, listener, options);
  }) as typeof document.removeEventListener;

  proto.getBoundingClientRect = function getBoundingClientRect(this: Element) {
    return rectOf(this);
  };
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element) {
    return rectOf(this);
  };

  globalThis.ImageData = class FakeImageData {
    readonly data: Uint8ClampedArray;
    readonly width: number;
    readonly height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  } as unknown as typeof ImageData;

  globalThis.OffscreenCanvas = class FakeOffscreenCanvas {
    width: number;
    height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }
    addEventListener(type: string, fn: (e: Event) => void): void {
      const set = offscreenEvents.get(type) ?? new Set();
      set.add(fn);
      offscreenEvents.set(type, set);
    }
    removeEventListener(type: string, fn: (e: Event) => void): void {
      offscreenEvents.get(type)?.delete(fn);
    }
    getContext(kind: string): unknown {
      if (kind !== 'webgl2' || !chipEnabled) return null;
      let pw = 1;
      let ph = 1;
      let dpr = 1;
      let base = '#000000';
      let lastBuf: Float32Array = new Float32Array(0);
      const noop = (): void => {};
      return {
        VERTEX_SHADER: 1,
        FRAGMENT_SHADER: 2,
        COMPILE_STATUS: 3,
        LINK_STATUS: 4,
        ARRAY_BUFFER: 5,
        FLOAT: 6,
        BLEND: 7,
        FUNC_ADD: 8,
        ONE: 9,
        ONE_MINUS_SRC_ALPHA: 10,
        COLOR_BUFFER_BIT: 11,
        STREAM_DRAW: 12,
        TRIANGLES: 13,
        isContextLost: () => offscreenLost,
        createProgram: () => ({}),
        createShader: () => ({}),
        shaderSource: noop,
        compileShader: noop,
        getShaderParameter: () => true,
        attachShader: noop,
        bindAttribLocation: noop,
        linkProgram: noop,
        deleteShader: noop,
        deleteProgram: noop,
        getProgramParameter: () => true,
        createVertexArray: () => ({}),
        createBuffer: () => ({}),
        bindVertexArray: noop,
        bindBuffer: noop,
        enableVertexAttribArray: noop,
        vertexAttribPointer: noop,
        useProgram: noop,
        enable: noop,
        blendEquation: noop,
        blendFunc: noop,
        getUniformLocation: (_p: unknown, name: string) => name,
        viewport: (_x: number, _y: number, w: number, h: number) => {
          pw = w;
          ph = h;
        },
        clearColor: noop,
        clear: noop,
        uniform2f: noop,
        uniform1f: (loc: string, v: number) => {
          if (loc === 'dpr') dpr = v;
        },
        uniform3f: (loc: string, r: number, g: number, b: number) => {
          if (loc === 'base') base = toHex(r, g, b);
        },
        bufferData: (_target: number, data: Float32Array, _usage: number, offset = 0, length = data.length) => {
          lastBuf = data.slice(offset, offset + length);
        },
        drawArrays: (_mode: number, _first: number, count: number) => {
          lastOffscreenDraw = {
            pw,
            ph,
            dpr,
            base,
            vertices: count,
            firstVertex: [...lastBuf.subarray(0, SIZE)],
          };
        },
      };
    }
    transferToImageBitmap(): unknown {
      return { snap: lastOffscreenDraw };
    }
  } as unknown as typeof OffscreenCanvas;

  proto.getContext = function getContext(this: HTMLCanvasElement, kind: string) {
    if (kind === 'bitmaprenderer') {
      if (!chipEnabled) return null;
      return {
        transferFromImageBitmap: (bitmap: { snap: typeof lastOffscreenDraw }) => {
          if (!bitmap.snap) return;
          chipDraws.push({ canvas: this, ...bitmap.snap });
        },
      };
    }
    if (kind === '2d') {
      return {
        putImageData: (img: ImageData) => {
          fallbackDraws.push({
            canvas: this,
            width: img.width,
            height: img.height,
            firstPixel: [img.data[0]!, img.data[1]!, img.data[2]!],
          });
        },
      };
    }
    return null;
  } as unknown as typeof proto.getContext;

  globalThis.getComputedStyle = ((el: Element) => ({
    getPropertyValue: (name: string): string => {
      if (name === '--color-surface-facet-base') colorReads++;
      for (let at: Element | null = el; at; at = at.parentElement) {
        const value = saved.getComputedStyle(at).getPropertyValue(name);
        if (value) return value;
      }
      return '';
    },
  })) as unknown as typeof globalThis.getComputedStyle;

  globalThis.MutationObserver = class extends saved.MutationObserver {
    override observe(target: Node, options?: MutationObserverInit): void {
      mutationObservers.add(this);
      super.observe(target, options);
    }
    override disconnect(): void {
      mutationObservers.delete(this);
      super.disconnect();
    }
  };

  globalThis.ResizeObserver = class {
    private readonly cb: (entries: ResizeObserverEntry[]) => void;
    private target: HTMLCanvasElement | null = null;
    constructor(cb: (entries: ResizeObserverEntry[]) => void) {
      this.cb = cb;
    }
    observe(el: Element, options?: ResizeObserverOptions): void {
      if (options?.box === 'device-pixel-content-box' && !hasDevicePixelBox) {
        throw new TypeError('device-pixel-content-box is not a valid enum value');
      }
      this.target = el as HTMLCanvasElement;
      resizeCallbacks.set(this.target, this.cb);
    }
    unobserve(el: Element): void {
      resizeCallbacks.delete(el as HTMLCanvasElement);
    }
    disconnect(): void {
      if (this.target) resizeCallbacks.delete(this.target);
    }
  } as unknown as typeof globalThis.ResizeObserver;

  globalThis.IntersectionObserver = class {
    private readonly cb: (entries: IntersectionObserverEntry[]) => void;
    private readonly targets = new Set<Element>();
    constructor(cb: (entries: IntersectionObserverEntry[]) => void) {
      this.cb = cb;
    }
    observe(el: Element): void {
      this.targets.add(el);
      intersectionCallbacks.set(el, (entry) => this.cb([entry]));
    }
    unobserve(el: Element): void {
      this.targets.delete(el);
      intersectionCallbacks.delete(el);
    }
    disconnect(): void {
      for (const el of this.targets) intersectionCallbacks.delete(el);
      this.targets.clear();
    }
  } as unknown as typeof globalThis.IntersectionObserver;

  restoreEnv = () => {
    proto.getContext = saved.getContext;
    proto.getBoundingClientRect = saved.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = saved.htmlGetBoundingClientRect;
    globalThis.getComputedStyle = saved.getComputedStyle;
    globalThis.MutationObserver = saved.MutationObserver;
    globalThis.ResizeObserver = saved.ResizeObserver;
    globalThis.IntersectionObserver = saved.IntersectionObserver;
    if (saved.OffscreenCanvas === undefined) delete (globalThis as unknown as { OffscreenCanvas?: unknown }).OffscreenCanvas;
    else globalThis.OffscreenCanvas = saved.OffscreenCanvas;
    if (saved.ImageData === undefined) delete (globalThis as unknown as { ImageData?: unknown }).ImageData;
    else globalThis.ImageData = saved.ImageData;
    window.addEventListener = saved.winAdd;
    window.removeEventListener = saved.winRemove;
    document.addEventListener = saved.docAdd;
    document.removeEventListener = saved.docRemove;
    if (saved.dpr) Object.defineProperty(window, 'devicePixelRatio', saved.dpr);
    if (saved.vis) Object.defineProperty(document, 'visibilityState', saved.vis);
    tokensEl.remove();
    document.documentElement.removeAttribute('class');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-ground');
  };
}

const mounted: (() => void)[] = [];

function mount(
  node: ReactNode,
  { attached = true } = {},
): { host: HTMLElement; root: Root; render: (n: ReactNode) => void; unmount: () => void } {
  const host = document.createElement('div');
  if (attached) document.body.appendChild(host);
  const root = createRoot(host);
  const unmount = (): void => {
    act(() => root.unmount());
    host.remove();
  };
  mounted.push(unmount);
  act(() => root.render(node));
  return { host, root, render: (n) => act(() => root.render(n)), unmount };
}

function useClock(): void {
  jest.useFakeTimers();
  frames = [];
  nextFrameHandle = 1;
  globalThis.requestAnimationFrame = (cb) => {
    frames.push({ handle: nextFrameHandle, cb, cancelled: false });
    return nextFrameHandle++;
  };
  globalThis.cancelAnimationFrame = (handle) => {
    const f = frames.find((one) => one.handle === handle);
    if (f) f.cancelled = true;
  };
}

beforeEach(() => {
  mediaListeners = [];
  prefersReduced = false;
  chipEnabled = true;
  hasDevicePixelBox = true;
  clockMs = 0;
  originalNow = performance.now;
  originalRaf = globalThis.requestAnimationFrame;
  originalCaf = globalThis.cancelAnimationFrame;
  performance.now = () => clockMs;
  installMatchMedia();
  installEnv();
  resetGroundChip();
  sharedGroundClock.reset();
});

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
  sharedGroundClock.reset();
  resetGroundChip();
  restoreEnv();
  jest.useRealTimers();
  globalThis.requestAnimationFrame = originalRaf;
  globalThis.cancelAnimationFrame = originalCaf;
  performance.now = originalNow;
  if (originalMatchMedia) {
    (window as unknown as { matchMedia: typeof window.matchMedia }).matchMedia = originalMatchMedia;
  }
  mediaListeners = [];
});

const lastChip = (): ChipDraw | undefined => chipDraws[chipDraws.length - 1];
const lastFallback = (): FallbackDraw | undefined => fallbackDraws[fallbackDraws.length - 1];

// ─── ground selection: prop, data-ground, fallback ────────────────────────────

test('defaults to plates, follows data-ground on the nearest ancestor live, and falls back on unknown names', async () => {
  const m = mount(
    <div data-ground="lines">
      <NockerlFacetedBackground reduced />
    </div>,
  );
  const linesCount = expectedVertices('lines', 600, 320, 1);
  const platesCount = expectedVertices('plates', 600, 320, 1);
  const twistCount = expectedVertices('twist', 600, 320, 1);
  expect(lastChip()?.vertices).toBe(linesCount);

  const wrapper = m.host.firstElementChild as HTMLElement;
  wrapper.dataset.ground = 'twist';
  await settle();
  expect(lastChip()?.vertices).toBe(twistCount);

  // Unknown name falls back to plates.
  wrapper.dataset.ground = 'not-a-ground';
  await settle();
  expect(lastChip()?.vertices).toBe(platesCount);

  // Removing data-ground falls back to an outer ancestor (<html>), then plates.
  document.documentElement.dataset.ground = 'lines';
  wrapper.removeAttribute('data-ground');
  await settle();
  expect(lastChip()?.vertices).toBe(linesCount);

  delete document.documentElement.dataset.ground;
  await settle();
  expect(lastChip()?.vertices).toBe(platesCount);
});

test('explicit ground prop chooses each of the eight grounds and overrides data-ground', () => {
  document.documentElement.dataset.ground = 'twist';
  const m = mount(<NockerlFacetedBackground ground="plates" reduced />);
  for (const name of NOCKERL_GROUNDS) {
    m.render(<NockerlFacetedBackground ground={name} reduced />);
    expect(lastChip()?.vertices).toBe(expectedVertices(name, 600, 320, 1));
  }
  m.render(<NockerlFacetedBackground ground={'future' as NockerlGround} reduced />);
  expect(lastChip()?.vertices).toBe(expectedVertices('plates', 600, 320, 1));
});

// ─── theme, color caching, size, device pixels, zoom ──────────────────────────

test('follows data-theme, .dark on ancestors, prefers-color-scheme, and detached mount', async () => {
  const m = mount(<div className="shell"><NockerlFacetedBackground reduced /></div>);
  expect(lastChip()?.base).toBe(LIGHT);

  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(lastChip()?.base).toBe(DARK);

  delete document.documentElement.dataset.theme;
  await settle();
  expect(lastChip()?.base).toBe(LIGHT);

  const shell = m.host.querySelector('.shell')!;
  shell.classList.add('dark');
  await settle();
  expect(lastChip()?.base).toBe(DARK);
  shell.classList.remove('dark');
  await settle();
  expect(lastChip()?.base).toBe(LIGHT);

  tokensEl.textContent = `:root { --color-surface-facet-base: ${DARK}; }`;
  notifyMedia('prefers-color-scheme');
  expect(lastChip()?.base).toBe(DARK);
  m.unmount();

  // Mounted detached, then appended: resize re-attaches ancestor observer so later theme switches apply.
  tokensEl.textContent = TOKENS;
  const detached = mount(<NockerlFacetedBackground reduced />, { attached: false });
  document.body.appendChild(detached.host);
  fireResize(detached.host.querySelector('canvas')!, 600, 320);
  expect(lastChip()?.base).toBe(LIGHT);
  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(lastChip()?.base).toBe(DARK);
});

test('reads --color-surface-facet-base about once a second while moving, not on every picture', () => {
  useClock();
  mount(<NockerlFacetedBackground />);
  expect(colorReads).toBe(1);
  const draws = advance(2500, { hz: 60 });
  expect(draws).toBeGreaterThan(60);
  // Initial read + 2 periodic refreshes (at ~1s and ~2s), far fewer than the ~75 frames drawn.
  expect(colorReads).toBeLessThanOrEqual(4);
});

test('uses exact devicePixelContentBoxSize, caps dpr at 3, falls back when unavailable, and scales by zoom', () => {
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 2;
  const m = mount(<NockerlFacetedBackground reduced />);
  const canvas = m.host.querySelector('canvas')!;
  expect(lastChip()).toMatchObject({ pw: 1200, ph: 640, dpr: 2 });

  // Exact device pixels from ResizeObserver win over CSS rect rounding.
  fireResize(canvas, 443, 900, { inlineSize: 887, blockSize: 1801 });
  expect(lastChip()).toMatchObject({ pw: 887, ph: 1801, dpr: 2 });

  // High-density screens cap at dpr 3.
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 4;
  fireResize(canvas, 400, 200, { inlineSize: 1600, blockSize: 800 });
  expect(lastChip()).toMatchObject({ pw: 1200, ph: 600, dpr: 3 });
  m.unmount();

  // Engine without device-pixel-content-box falls back to layout box without throwing.
  hasDevicePixelBox = false;
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 1.5;
  const fb = mount(<NockerlFacetedBackground reduced />);
  fireResize(fb.host.querySelector('canvas')!, 500, 300);
  expect(lastChip()).toMatchObject({ pw: 750, ph: 450, dpr: 1.5 });
  fb.unmount();

  // Half-scale zoom draws for a page twice as large at half the density.
  hasDevicePixelBox = true;
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 2;
  mount(<GroundCanvas ground="lines" reduced zoom={0.5} />);
  expect(lastChip()).toMatchObject({ pw: 1200, ph: 640, dpr: 1, vertices: expectedVertices('lines', 1200, 640, 1) });
});

test('keeps exact devicePixelContentBoxSize on real screens across all scales, and falls back to CSS * dpr when emulated size disagrees', () => {
  const m = mount(<NockerlFacetedBackground reduced />);
  const canvas = m.host.querySelector('canvas')!;
  const sizeOf = () => {
    const draw = lastChip();
    return draw && { pw: draw.pw, ph: draw.ph, dpr: draw.dpr };
  };

  // Real screens: devicePixelContentBoxSize agrees with CSS * dpr within subpixel edge rounding (at most +-1 px) and wins unchanged.
  for (const dpr of [1, 1.25, 1.5, 2, 2.625, 3]) {
    (window as unknown as { devicePixelRatio: number }).devicePixelRatio = dpr;
    const cssW = 443.4;
    const cssH = 900.2;
    const realW = Math.round(cssW * dpr) + (dpr === 1 ? 0 : 1);
    const realH = Math.round(cssH * dpr) - (dpr === 1 ? 0 : 1);
    fireResize(canvas, cssW, cssH, { inlineSize: realW, blockSize: realH });
    expect(sizeOf(), `real screen dpr=${dpr}`).toEqual({ pw: realW, ph: realH, dpr });
  }

  // Emulated deviceScaleFactor: devicePixelContentBoxSize reports CSS size (443x900) while devicePixelRatio is 2 -> CSS * dpr wins.
  for (const dpr of [1.25, 1.5, 2, 2.625, 3]) {
    (window as unknown as { devicePixelRatio: number }).devicePixelRatio = dpr;
    fireResize(canvas, 443, 900, { inlineSize: 443, blockSize: 900 });
    expect(sizeOf(), `emulated dpr=${dpr}`).toEqual({
      pw: Math.round(443 * dpr),
      ph: Math.round(900 * dpr),
      dpr,
    });
  }

  // Inside a transformed container (e.g. scale(0.9)), getBoundingClientRect shrinks while layout contentBoxSize and
  // devicePixelContentBoxSize still agree: the canvas keeps its layout backing pixels and does not jump.
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 2;
  fireResize(canvas, 400, 300, { inlineSize: 800, blockSize: 600 }, { width: 360, height: 270 });
  expect(sizeOf(), 'scaled container').toEqual({ pw: 800, ph: 600, dpr: 2 });
});

// ─── less motion ──────────────────────────────────────────────────────────────

test('reduced motion freezes at STILL, follows system preference live, and reduced={false} cannot override it', () => {
  useClock();
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground reduced={false} />);
  expect(chipDraws.length).toBe(1);
  expect(advance(1000)).toBe(0);
  expect(waitingFrames()).toBe(0);

  // Turning reduced motion off starts moving live.
  setSystemReducedMotion(false);
  expect(advance(500)).toBeGreaterThan(10);

  // Turning it back on freezes live and draws at STILL with no pending frames.
  setSystemReducedMotion(true);
  expect(advance(500)).toBe(0);
  expect(waitingFrames()).toBe(0);

  // Explicit reduced={true} stays still even when system preference turns off.
  m.render(<NockerlFacetedBackground reduced />);
  setSystemReducedMotion(false);
  expect(advance(500)).toBe(0);

  // Waves are ignored under reduced motion.
  nockerlWave('sent', { x: 300, y: 160 });
  expect(advance(500)).toBe(0);
});

// ─── no graphics chip (2D fill fallback) ──────────────────────────────────────

test('without WebGL 2 or OffscreenCanvas: stands still via fill(), redraws only on change, and caps pixel count', async () => {
  useClock();
  chipEnabled = false;
  resetGroundChip();

  const m = mount(<NockerlFacetedBackground ground="plates" />);
  expect(chipDraws.length).toBe(0);
  expect(fallbackDraws.length).toBe(1);
  expect(lastFallback()).toMatchObject({ width: 600, height: 320 });
  // Never animates without a chip.
  expect(advance(2000)).toBe(0);
  expect(fallbackDraws.length).toBe(1);

  // Size change redraws once.
  const canvas = m.host.querySelector('canvas')!;
  fireResize(canvas, 300, 200);
  expect(fallbackDraws.length).toBe(2);
  expect(lastFallback()).toMatchObject({ width: 300, height: 200 });

  // Theme change redraws once with the new base color.
  const lightR = lastFallback()!.firstPixel[0];
  document.documentElement.dataset.theme = 'dark';
  await Promise.resolve();
  act(() => void jest.advanceTimersByTime(0));
  expect(fallbackDraws.length).toBe(3);
  expect(lastFallback()!.firstPixel[0]).toBeLessThan(lightR - 100);

  // Ground change redraws once.
  m.render(<NockerlFacetedBackground ground="lines" />);
  expect(fallbackDraws.length).toBe(4);

  // Very large surface scales down to keep fill() near 80 ms.
  (window as unknown as { devicePixelRatio: number }).devicePixelRatio = 2;
  fireResize(canvas, 1800, 1200, { inlineSize: 3600, blockSize: 2400 });
  expect(lastFallback()!.width * lastFallback()!.height).toBeLessThanOrEqual(1_450_000);
  expect(lastFallback()!.width).toBeLessThan(3600);
});

test('context loss keeps the last picture and restores cleanly when back', () => {
  useClock();
  mount(<NockerlFacetedBackground ground="plates" />);
  const before = chipDraws.length;
  triggerContextLost();
  expect(advance(500)).toBe(0);
  expect(chipDraws.length).toBe(before);

  triggerContextRestored();
  expect(chipDraws.length).toBeGreaterThan(before);
  expect(advance(500)).toBeGreaterThan(10);
});

// ─── clock: 30 fps across display refresh rates ───────────────────────────────

for (const hz of [60, 120, 144] as const) {
  test(`draws at most 30 pictures a second on a ${hz} Hz screen`, () => {
    useClock();
    mount(<NockerlFacetedBackground />);
    expect(chipDraws.length).toBe(1);
    const inSecond = advance(1000, { hz });
    expect(inSecond).toBeLessThanOrEqual(30);
    expect(inSecond).toBeGreaterThanOrEqual(27);
  });
}

// ─── clock: rest after 120 s, waking, ignored events ──────────────────────────

test('comes to rest after 120 seconds without activity and leaves no timer or frame running', () => {
  useClock();
  mount(<NockerlFacetedBackground />);
  // Still moving right up to 120 s.
  expect(advance(119_500, { hz: 60 })).toBeGreaterThan(3000);
  expect(advance(400, { hz: 60 })).toBeGreaterThan(5);
  // Coasts down over ~5 s (tau = 0.9 s until speed < 0.004) and then stops completely.
  advance(6500, { hz: 60 });
  expect(advance(5000, { hz: 60 })).toBe(0);
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
});

test('scroll and a stationary mouse do not wake a resting ground, while real input events each do', () => {
  useClock();
  mount(<NockerlFacetedBackground ground="twist" />);
  // Record a mouse position while awake, then let it rest.
  act(() => void window.dispatchEvent(new MouseEvent('pointermove', { screenX: 250, screenY: 180 })));
  advance(127_000, { hz: 60 });
  expect(advance(1000, { hz: 60 })).toBe(0);

  // Scroll does NOT wake it.
  act(() => void window.dispatchEvent(new Event('scroll')));
  expect(advance(500, { hz: 60 })).toBe(0);
  expect(jest.getTimerCount()).toBe(0);

  // Stationary pointermove (same screenX/screenY) does NOT wake it.
  act(() => void window.dispatchEvent(new MouseEvent('pointermove', { screenX: 250, screenY: 180 })));
  expect(advance(500, { hz: 60 })).toBe(0);
  expect(jest.getTimerCount()).toBe(0);

  // Each real wake source resumes motion, and after 127 s rests again.
  const wakes: [string, () => void][] = [
    ['pointermove', () => window.dispatchEvent(new MouseEvent('pointermove', { screenX: 260, screenY: 180 }))],
    ['pointerdown', () => window.dispatchEvent(new Event('pointerdown'))],
    ['keydown', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))],
    ['wheel', () => window.dispatchEvent(new Event('wheel'))],
    ['touchmove', () => window.dispatchEvent(new Event('touchmove'))],
    [
      'tab return',
      () => {
        setVisibility('hidden');
        setVisibility('visible');
      },
    ],
  ];

  for (const [, fire] of wakes) {
    act(() => fire());
    expect(advance(400, { hz: 60 })).toBeGreaterThan(5);
    advance(127_000, { hz: 60 });
    expect(advance(500, { hz: 60 })).toBe(0);
  }
});

// ─── waves: resting wake, real time, coordinates, ChatInput ───────────────────

test('a wave wakes a resting ground, runs in real time for WAVE_LASTS seconds, and lets it rest again', () => {
  useClock();
  const seenWaves: (readonly Wave[])[] = [];
  const canvas = document.createElement('canvas');
  setRect(canvas, { left: 100, top: 50, width: 600, height: 400 });
  const leave = sharedGroundClock.add({
    canvas,
    draw: (_time, waves) => {
      seenWaves.push(waves.map((w) => ({ ...w })));
    },
  });

  // Let it rest completely.
  advance(127_000, { hz: 60 });
  const timeAtRest = sharedGroundClock.currentTime();
  seenWaves.length = 0;

  // Trigger a wave from a DOM element ('sent' = 80% width, top edge, strength 1).
  const box = document.createElement('div');
  setRect(box, { left: 200, top: 350, width: 500, height: 60 });
  nockerlWave('sent', box);

  advance(2000, { hz: 60 });
  expect(seenWaves.length).toBeGreaterThan(40);
  // Coordinates are relative to the ground's canvas: (200 + 400 - 100, 350 - 50) = (500, 300).
  expect(seenWaves[0]![0]).toMatchObject({ x: 500, y: 300, much: 1 });
  // Wave age advances in real time while the ground's own clock stays at rest.
  expect(seenWaves[seenWaves.length - 1]![0]!.age).toBeGreaterThan(1.8);
  expect(sharedGroundClock.currentTime()).toBe(timeAtRest);

  // After WAVE_LASTS seconds, one clean frame with no waves is drawn and it rests again.
  advance((WAVE_LASTS - 1.5) * 1000, { hz: 60 });
  expect(seenWaves[seenWaves.length - 1]).toEqual([]);
  const settledCount = seenWaves.length;
  advance(2000, { hz: 60 });
  expect(seenWaves.length).toBe(settledCount);
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);

  // 'answer' begins at 10% width, 60 above top edge, strength 0.7.
  nockerlWave('answer', box);
  advance(100, { hz: 60 });
  expect(seenWaves[seenWaves.length - 1]![0]).toMatchObject({ x: 150, y: 240, much: 0.7 });

  // Without a message box or explicit `from`, starts at the lower edge of the ground (80% for sent, 10% for answer).
  advance(WAVE_LASTS * 1000 + 200, { hz: 60 });
  seenWaves.length = 0;
  nockerlWave();
  advance(100, { hz: 60 });
  expect(seenWaves[seenWaves.length - 1]![0]).toMatchObject({ x: 480, y: 400, much: 1 });

  advance(WAVE_LASTS * 1000 + 200, { hz: 60 });
  seenWaves.length = 0;
  nockerlWave('answer');
  advance(100, { hz: 60 });
  expect(seenWaves[seenWaves.length - 1]![0]).toMatchObject({ x: 60, y: 400, much: 0.7 });
  leave();

  // Calling nockerlWave with no grounds on the page does nothing.
  expect(() => nockerlWave('sent', { x: 10, y: 20 })).not.toThrow();
});

test('NockerlChatInput starts a wave on send and acts as the default origin for nockerlWave without from', () => {
  useClock();
  const seen: (readonly Wave[])[] = [];
  const canvas = document.createElement('canvas');
  setRect(canvas, { left: 0, top: 0, width: 800, height: 600 });
  const leave = sharedGroundClock.add({ canvas, draw: (_t, waves) => seen.push(waves.map((w) => ({ ...w }))) });

  let sent = 0;
  const first = mount(<NockerlChatInput value="Hello" onValueChange={() => {}} onSend={() => sent++} onMic={() => {}} />);
  const pill1 = first.host.querySelector('.nk-ci')!;
  setRect(pill1, { left: 100, top: 500, width: 400, height: 60 });
  const sendBtn = first.host.querySelector('.nk-ci__action') as HTMLButtonElement;
  act(() => sendBtn.click());
  expect(sent).toBe(1);

  advance(100, { hz: 60 });
  expect(seen.some((list) => list.some((w) => w.x === 420 && w.y === 500 && w.much === 1))).toBe(true);

  // A second chat input in view: without `from`, nockerlWave('answer') picks the one used last.
  const second = mount(<NockerlChatInput value="" onValueChange={() => {}} onSend={() => {}} onMic={() => {}} />);
  const pill2 = second.host.querySelector('.nk-ci')!;
  setRect(pill2, { left: 20, top: 400, width: 300, height: 60 });
  // Touch the first input so it becomes the last-used one.
  act(() => void pill1.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  seen.length = 0;
  nockerlWave('answer');
  advance(100, { hz: 60 });
  // pill1: 100 + 400 * 0.1 = 140, 500 - 60 = 440.
  expect(seen.some((list) => list.some((w) => w.x === 140 && w.y === 440 && w.much === 0.7))).toBe(true);

  // If the last-used input moves offscreen, it falls back to the other visible input.
  setRect(pill1, { left: 100, top: 2000, width: 400, height: 60 });
  seen.length = 0;
  nockerlWave('answer');
  advance(100, { hz: 60 });
  // pill2: 20 + 300 * 0.1 = 50, 400 - 60 = 340.
  expect(seen.some((list) => list.some((w) => w.x === 50 && w.y === 340 && w.much === 0.7))).toBe(true);

  first.unmount();
  second.unmount();
  leave();
});

// ─── hidden tab, IntersectionObserver, multiple grounds, cleanup ──────────────

test('stops completely while hidden and clamps step on tab return', () => {
  useClock();
  mount(<NockerlFacetedBackground />);
  advance(500, { hz: 60 });
  const timeBefore = sharedGroundClock.currentTime();

  setVisibility('hidden');
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
  expect(advance(10_000, { hz: 60, hidden: true })).toBe(0);

  setVisibility('visible');
  advance(100, { hz: 60 });
  // Even after 10 s hidden, a single step is clamped to 120 ms so motion never jumps.
  expect(sharedGroundClock.currentTime() - timeBefore).toBeLessThan(0.3);
  expect(advance(500, { hz: 60 })).toBeGreaterThan(10);

  // A single 5-second stalled frame while visible is also clamped to 120 ms.
  // First advance past the 24 ms timer so rAF is queued, then stall 5 s before firing rAF.
  act(() => void jest.advanceTimersByTime(30));
  const beforeStall = sharedGroundClock.currentTime();
  act(() => void jest.advanceTimersByTime(5000));
  clockMs += 5030;
  const pending = frames.filter((f) => !f.cancelled);
  frames = [];
  act(() => {
    for (const f of pending) f.cb(clockMs);
  });
  expect(sharedGroundClock.currentTime() - beforeStall).toBeGreaterThan(0.05);
  expect(sharedGroundClock.currentTime() - beforeStall).toBeLessThanOrEqual(0.125);
});

test('stops while out of view, ignores waves while offscreen, and resumes when back in view', () => {
  useClock();
  const m = mount(<NockerlFacetedBackground />);
  const canvas = m.host.querySelector('canvas')!;
  expect(advance(300, { hz: 60 })).toBeGreaterThan(5);

  setIntersecting(canvas, false);
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
  expect(advance(1000, { hz: 60 })).toBe(0);

  // Offscreen ground does not wake for a wave.
  nockerlWave('sent', { x: 200, y: 150 });
  expect(advance(500, { hz: 60 })).toBe(0);

  setIntersecting(canvas, true);
  expect(advance(400, { hz: 60 })).toBeGreaterThan(5);
});

test('two grounds share one clock; unmounting one leaves the other running, and unmounting all cleans every listener', () => {
  useClock();
  const first = mount(<NockerlFacetedBackground ground="plates" />);
  const second = mount(<NockerlFacetedBackground ground="lines" />);
  const c1 = first.host.querySelector('canvas')!;
  const c2 = second.host.querySelector('canvas')!;

  chipDraws.length = 0;
  advance(500, { hz: 60 });
  const c1Count = chipDraws.filter((d) => d.canvas === c1).length;
  const c2Count = chipDraws.filter((d) => d.canvas === c2).length;
  expect(c1Count).toBeGreaterThan(10);
  expect(c2Count).toBe(c1Count);

  // Unmounting the first keeps the second running.
  first.unmount();
  chipDraws.length = 0;
  advance(500, { hz: 60 });
  expect(chipDraws.filter((d) => d.canvas === c1).length).toBe(0);
  expect(chipDraws.filter((d) => d.canvas === c2).length).toBeGreaterThan(10);

  // If a visible ground unmounts leaving only an offscreen ground, the loop stops immediately.
  const third = mount(<NockerlFacetedBackground ground="twist" />);
  setIntersecting(c2, false);
  expect(advance(300, { hz: 60 })).toBeGreaterThan(5);
  third.unmount();
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);

  // Unmounting the last stops timers/frames and removes all listeners and observers.
  second.unmount();
  expect(waitingFrames()).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
  expect(mutationObservers.size).toBe(0);
  expect(resizeCallbacks.size).toBe(0);
  expect(intersectionCallbacks.size).toBe(0);
  for (const set of windowListeners.values()) expect(set.size).toBe(0);
  for (const set of documentListeners.values()) expect(set.size).toBe(0);
});

test('clock begins at STILL so the first moving picture matches a still one', () => {
  useClock();
  expect(sharedGroundClock.currentTime()).toBe(CLOCK_START);
  expect(CLOCK_START).toBe(STILL);
  mount(<NockerlFacetedBackground ground="plates" />);
  const movingFirst = lastChip()!.firstVertex;
  const still = mount(<NockerlFacetedBackground ground="plates" reduced />);
  expect(lastChip()!.firstVertex).toEqual(movingFirst);
  still.unmount();
});

test('paints --color-surface-facet-base behind the canvas before JS runs or during context loss', () => {
  expect(NOCKERL_FACETED_BACKGROUND_STYLES).toMatch(/\.nk-fb-canvas\s*\{[^}]*background:\s*var\(--color-surface-facet-base\)/);
});

// ─── hearing a ground ─────────────────────────────────────────────────────────

test('hearGround hears each picture of a ground, also a still one, a new theme, a new size or another ground, and stops when asked', async () => {
  const m = mount(<NockerlFacetedBackground reduced />);
  const canvas = m.host.querySelector('canvas')!;
  let heard = 0;
  const stop = hearGround(canvas, () => void heard++);
  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(heard).toBe(1);
  fireResize(canvas, 300, 200);
  expect(heard).toBe(2);
  m.render(<NockerlFacetedBackground ground="lines" reduced />);
  expect(heard).toBe(3);
  // It stands still, so nothing more is heard.
  await settle();
  expect(heard).toBe(3);
  stop();
  m.render(<NockerlFacetedBackground ground="twist" reduced />);
  expect(heard).toBe(3);
});

test('hearGround hears every picture of a ground that moves', () => {
  useClock();
  const m = mount(<NockerlFacetedBackground />);
  const canvas = m.host.querySelector('canvas')!;
  let heard = 0;
  hearGround(canvas, () => void heard++);
  chipDraws.length = 0;
  advance(1000, { hz: 60 });
  expect(heard).toBe(chipDraws.length);
  expect(heard).toBeGreaterThan(27);
  m.unmount();
});
