// Behavior tests: NockerlFacetedBackground must read prefers-reduced-motion
// ITSELF, follow it live, and treat the `reduced` prop as a one-way override.
// The still frame it freezes to must then stay current, because it has no next
// frame in which to notice that the theme or its size changed.
//
// The bug: the header comment promised the freeze was "observed live", but the
// component only looked at `reduced`, which defaults to false. A site that did
// not know the prop existed animated the field at everybody, including people
// whose system had asked for no motion.
//
// happy-dom has no layout engine and no 2D canvas context, so nothing here looks
// at pixels. The motion tests count requestAnimationFrame scheduling: a moving
// field drives a rAF loop, a frozen one schedules nothing. The still-frame tests
// record the ground color and canvas size of each paint.
import { test, expect, beforeEach, afterEach } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlFacetedBackground } from './FacetedBackground.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

// ─── a controllable prefers-reduced-motion ────────────────────────────────────
type Listener = () => void;

interface FakeQuery {
  matches: boolean;
  media: string;
  addEventListener: (type: string, cb: Listener) => void;
  removeEventListener: (type: string, cb: Listener) => void;
}

let listeners: { query: string; cb: Listener }[] = [];
let prefersReduced = false;
let originalMatchMedia: typeof window.matchMedia | undefined;

/** Flip the system setting and notify, the way a real OS change does. */
function setSystemReducedMotion(value: boolean): void {
  prefersReduced = value;
  notify('prefers-reduced-motion');
}

/** Tell only the listeners of the media queries that mention `feature`. */
function notify(feature: string): void {
  act(() => {
    for (const l of [...listeners]) if (l.query.includes(feature)) l.cb();
  });
}

function installMatchMedia(): void {
  originalMatchMedia = window.matchMedia;
  (window as unknown as { matchMedia: (q: string) => FakeQuery }).matchMedia = (query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion: reduce') ? prefersReduced : false;
    },
    media: query,
    addEventListener: (_t: string, cb: Listener) => { listeners.push({ query, cb }); },
    removeEventListener: (_t: string, cb: Listener) => {
      listeners = listeners.filter((l) => l.query !== query || l.cb !== cb);
    },
  });
}

// ─── a driveable requestAnimationFrame ────────────────────────────────────────
// Counting scheduling calls alone is too weak: after a live change the old loop
// can simply sit there, scheduling nothing new that tick, and a counter reset
// would read that as "stopped". So frames are actually pumped. A live loop
// reschedules itself when its callback runs, and a cancelled one does not, which
// is the real difference between a moving field and a frozen one.
interface Frame { handle: number; cb: FrameRequestCallback; cancelled: boolean }

let frames: Frame[] = [];
let nextHandle = 1;
let rafCalls = 0;
let originalRaf: typeof globalThis.requestAnimationFrame;
let originalCaf: typeof globalThis.cancelAnimationFrame;

/** Run every pending, uncancelled frame callback once. A live loop reschedules. */
function pumpFrame(now = 16): void {
  const pending = frames.filter((f) => !f.cancelled);
  frames = [];
  act(() => {
    for (const f of pending) f.cb(now);
  });
}

/** True when a rAF loop is actually running: pumping a frame schedules another. */
function loopIsAlive(): boolean {
  rafCalls = 0;
  pumpFrame();
  return rafCalls > 0;
}

// ─── the page a still frame is painted from ───────────────────────────────────
// The token rules are real CSS, on the two selectors the shipped tokens.css uses,
// and the test DOM matches them itself. It lacks three things a browser has, so
// each is supplied: custom properties that inherit, a 2D context, and layout.
const LIGHT = '#c9ced5';
const DARK = '#181b20';
const TOKENS = `:root { --color-surface-facet-base: ${LIGHT}; }
.dark, :root[data-theme='dark'] { --color-surface-facet-base: ${DARK}; }`;

let tokens: HTMLStyleElement;
let box = { width: 600, height: 320 };
/** One entry per paint: the ground color and the canvas size it used. */
let paints: { ground: string; size: string }[] = [];
let resizeObservers = new Set<() => void>();
let themeObservers = new Set<MutationObserver>();
let hasDevicePixelBox = true;
let restorePage: () => void;

const lastPaint = (): { ground: string; size: string } | undefined => paints[paints.length - 1];

/** Mutation records are delivered after the current task's microtasks. */
const settle = (): Promise<void> => new Promise((done) => { setTimeout(done, 0); });

/** Change the element's own size. The window does not resize and says nothing. */
function resizeElement(width: number, height: number): void {
  box = { width, height };
  for (const fire of [...resizeObservers]) fire();
}

function installPage(): void {
  tokens = document.createElement('style');
  tokens.textContent = TOKENS;
  document.head.appendChild(tokens);
  box = { width: 600, height: 320 };
  paints = [];
  resizeObservers = new Set();
  themeObservers = new Set();
  hasDevicePixelBox = true;

  const proto = HTMLCanvasElement.prototype;
  const saved = {
    getContext: proto.getContext,
    getBoundingClientRect: proto.getBoundingClientRect,
    getComputedStyle: globalThis.getComputedStyle,
    MutationObserver: globalThis.MutationObserver,
    ResizeObserver: globalThis.ResizeObserver,
  };

  proto.getBoundingClientRect = () => ({ ...box }) as DOMRect;
  proto.getContext = function getContext(this: HTMLCanvasElement) {
    const canvas = this;
    const nothing = (): void => {};
    return {
      fillStyle: '',
      setTransform: nothing, beginPath: nothing, moveTo: nothing, lineTo: nothing,
      closePath: nothing, fill: nothing, stroke: nothing,
      // Only the ground is a rect, so this is called exactly once per paint.
      fillRect: function fillRect(this: { fillStyle: string }) {
        const rgb = this.fillStyle.match(/[\d.]+/g)!.map((v) => Math.round(Number(v)));
        const ground = `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        paints.push({ ground, size: `${canvas.width}x${canvas.height}` });
      },
    };
  } as unknown as typeof proto.getContext;

  globalThis.getComputedStyle = ((el: Element) => ({
    getPropertyValue: (name: string): string => {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const value = saved.getComputedStyle(at).getPropertyValue(name);
        if (value) return value;
      }
      return '';
    },
  })) as unknown as typeof globalThis.getComputedStyle;

  // The real one, counted: a leaked observer paints nothing once the ref is gone,
  // so the only way to see the leak is to ask who is still connected.
  globalThis.MutationObserver = class extends saved.MutationObserver {
    override observe(target: Node, options?: MutationObserverInit): void {
      themeObservers.add(this);
      super.observe(target, options);
    }
    override disconnect(): void {
      themeObservers.delete(this);
      super.disconnect();
    }
  };

  globalThis.ResizeObserver = class {
    private readonly fire: () => void;
    constructor(cb: () => void) { this.fire = cb; }
    observe(_el: Element, options?: ResizeObserverOptions): void {
      if (options?.box === 'device-pixel-content-box' && !hasDevicePixelBox) {
        throw new TypeError('device-pixel-content-box is not a valid enum value');
      }
      resizeObservers.add(this.fire);
    }
    unobserve(): void {}
    disconnect(): void { resizeObservers.delete(this.fire); }
  } as unknown as typeof globalThis.ResizeObserver;

  restorePage = () => {
    proto.getContext = saved.getContext;
    proto.getBoundingClientRect = saved.getBoundingClientRect;
    globalThis.getComputedStyle = saved.getComputedStyle;
    globalThis.MutationObserver = saved.MutationObserver;
    globalThis.ResizeObserver = saved.ResizeObserver;
    tokens.remove();
    document.documentElement.removeAttribute('class');
    document.documentElement.removeAttribute('data-theme');
  };
}

beforeEach(() => {
  listeners = [];
  prefersReduced = false;
  installMatchMedia();
  installPage();

  frames = [];
  nextHandle = 1;
  rafCalls = 0;
  originalRaf = globalThis.requestAnimationFrame;
  originalCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    rafCalls += 1;
    const handle = nextHandle++;
    frames.push({ handle, cb, cancelled: false });
    return handle;
  }) as typeof globalThis.requestAnimationFrame;
  globalThis.cancelAnimationFrame = ((handle: number) => {
    const f = frames.find((x) => x.handle === handle);
    if (f) f.cancelled = true;
  }) as typeof globalThis.cancelAnimationFrame;
});

afterEach(() => {
  // A test that failed half way never reached its own unmount. Left mounted, it
  // would go on painting into the next test and make that one fail as well.
  for (const unmount of mounted.splice(0)) unmount();
  restorePage();
  frames = [];
  globalThis.requestAnimationFrame = originalRaf;
  globalThis.cancelAnimationFrame = originalCaf;
  if (originalMatchMedia) {
    (window as unknown as { matchMedia: typeof window.matchMedia }).matchMedia = originalMatchMedia;
  }
  listeners = [];
});

const mounted: (() => void)[] = [];

function mount(
  node: ReactNode,
  { attached = true } = {},
): { host: HTMLElement; root: Root; render: (n: ReactNode) => void; unmount: () => void } {
  const host = document.createElement('div');
  if (attached) document.body.appendChild(host);
  const root = createRoot(host);
  const unmount = (): void => { act(() => root.unmount()); host.remove(); };
  mounted.push(unmount);
  act(() => root.render(node));
  return { host, root, render: (n) => act(() => root.render(n)), unmount };
}

/** True when the component scheduled a frame at all on this mount. */
const scheduledAFrame = (): boolean => rafCalls > 0;

// ─── the cases ────────────────────────────────────────────────────────────────

test('no preference and no prop: the field animates (the default look is unchanged)', () => {
  const m = mount(<NockerlFacetedBackground />);
  expect(loopIsAlive()).toBe(true);
  m.unmount();
});

test('system asks for reduced motion: it freezes WITHOUT the consumer passing anything', () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  expect(scheduledAFrame()).toBe(false);   // the media query is the only thing that asked
  m.unmount();
});

test('reduced={false} CANNOT force motion on somebody who asked for none', () => {
  prefersReduced = true;
  // A host may already compute this prop itself, so an explicit false has to stay safe.
  const m = mount(<NockerlFacetedBackground reduced={false} />);
  expect(scheduledAFrame()).toBe(false);
  m.unmount();
});

test('reduced={true} freezes even with no system preference (the override still works)', () => {
  prefersReduced = false;
  const m = mount(<NockerlFacetedBackground reduced />);
  expect(scheduledAFrame()).toBe(false);
  m.unmount();
});

test('the preference is followed LIVE: turning it on mid-session stops the motion', () => {
  const m = mount(<NockerlFacetedBackground />);
  expect(loopIsAlive()).toBe(true);

  setSystemReducedMotion(true);          // no remount, no reload
  expect(loopIsAlive()).toBe(false);     // the loop is really gone, not just idle

  m.unmount();
});

test('the preference is followed LIVE in the other direction too', () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  expect(scheduledAFrame()).toBe(false);

  setSystemReducedMotion(false);
  expect(loopIsAlive()).toBe(true);

  m.unmount();
});

test('reduced={true} stays frozen across a live system change (the prop is one way)', () => {
  const m = mount(<NockerlFacetedBackground reduced />);
  expect(scheduledAFrame()).toBe(false);

  setSystemReducedMotion(true);
  expect(loopIsAlive()).toBe(false);
  setSystemReducedMotion(false);
  expect(loopIsAlive()).toBe(false);     // the prop still holds it still

  m.unmount();
});

test('the media-query listener is removed on unmount (no leak per instance)', () => {
  const before = listeners.length;
  const m = mount(<NockerlFacetedBackground />);
  expect(listeners.length).toBeGreaterThan(before);
  m.unmount();
  expect(listeners.length).toBe(before);
});

test('a host without matchMedia renders instead of throwing (server-rendered markup rehydrates)', () => {
  // Deliberately remove the API: this is the shape of a non-browser host, and
  // the component must treat "cannot ask" as "no preference" rather than crash.
  const saved = window.matchMedia;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (window as any).matchMedia;
  try {
    const m = mount(<NockerlFacetedBackground />);
    expect(m.host.querySelector('.nk-fb-surface')).not.toBeNull();
    expect(m.host.querySelector('canvas.nk-fb-canvas')).not.toBeNull();
    m.unmount();
  } finally {
    (window as unknown as { matchMedia: typeof window.matchMedia }).matchMedia = saved;
  }
});

test('the surface still renders its chrome, canvas and overlay children', () => {
  const m = mount(<NockerlFacetedBackground><span>on the field</span></NockerlFacetedBackground>);
  expect(m.host.querySelector('.nk-fb-surface')).not.toBeNull();
  expect(m.host.querySelector('canvas.nk-fb-canvas')).not.toBeNull();
  expect(m.host.querySelector('.nk-fb-overlay')!.textContent).toContain('on the field');
  m.unmount();
});

// ─── a still frame stays current ──────────────────────────────────────────────

test('a still frame follows the theme when data-theme switches, there and back', async () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  expect(lastPaint()?.ground).toBe(LIGHT);

  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(lastPaint()?.ground).toBe(DARK);

  delete document.documentElement.dataset.theme;
  await settle();
  expect(lastPaint()?.ground).toBe(LIGHT);
  m.unmount();
});

test('a still frame follows a .dark class on any ancestor, or on the surface itself', async () => {
  const m = mount(<div className="shell"><NockerlFacetedBackground reduced /></div>);
  const surface = m.host.querySelector('.nk-fb-surface')!;
  for (const el of [document.documentElement, m.host, m.host.querySelector('.shell')!, surface]) {
    expect(lastPaint()?.ground).toBe(LIGHT);
    el.classList.add('dark');
    await settle();
    expect(lastPaint()?.ground).toBe(DARK);
    el.classList.remove('dark');
    await settle();
  }
  m.unmount();
});

test('a still frame follows the system color scheme, for CSS that switches tokens on it', () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  // What a `@media (prefers-color-scheme: dark)` rule does: new values, no attribute touched.
  tokens.textContent = `:root { --color-surface-facet-base: ${DARK}; }`;
  notify('prefers-color-scheme');
  expect(lastPaint()?.ground).toBe(DARK);
  m.unmount();
});

test('a still frame follows its own size, with no window resize: mounted hidden, then shown', () => {
  box = { width: 0, height: 0 };
  const m = mount(<NockerlFacetedBackground reduced />);
  expect(lastPaint()?.size).toBe('1x1');
  resizeElement(600, 320);               // the panel opens
  expect(lastPaint()?.size).toBe('600x320');
  resizeElement(1000, 320);              // a sidebar collapses
  expect(lastPaint()?.size).toBe('1000x320');
  m.unmount();
});

test('an engine without the device-pixel box still follows size instead of throwing', () => {
  hasDevicePixelBox = false;
  const m = mount(<NockerlFacetedBackground reduced />);
  resizeElement(1000, 320);
  expect(lastPaint()?.size).toBe('1000x320');
  m.unmount();
});

test('mounted before its container is attached, it still follows a later theme switch', async () => {
  // A modal often renders into a detached node and appends it afterwards, so at
  // mount the ancestors end at that node and <html> is not among them.
  const m = mount(<NockerlFacetedBackground reduced />, { attached: false });
  document.body.appendChild(m.host);
  resizeElement(600, 320);
  expect(lastPaint()?.ground).toBe(LIGHT);

  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(lastPaint()?.ground).toBe(DARK);
  m.unmount();
});

test('waking a still frame paints once: it never becomes a loop', async () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  const before = paints.length;
  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(paints.length).toBe(before + 1);
  expect(scheduledAFrame()).toBe(false);
  m.unmount();
});

test('unmounting a still frame lets go of everything it watched', () => {
  prefersReduced = true;
  const m = mount(<NockerlFacetedBackground />);
  const watching = (): number[] => [
    themeObservers.size,
    resizeObservers.size,
    listeners.filter((l) => l.query.includes('prefers-color-scheme')).length,
  ];
  expect(watching()).toEqual([1, 1, 1]);
  m.unmount();
  expect(watching()).toEqual([0, 0, 0]);
});

test('a field that is moving watches none of it: every frame already reads it all', () => {
  mount(<NockerlFacetedBackground />);
  expect(themeObservers.size + resizeObservers.size).toBe(0);
});
