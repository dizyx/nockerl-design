// Behavior tests: NockerlFacetedBackground must read prefers-reduced-motion
// ITSELF, follow it live, and treat the `reduced` prop as a one-way override.
// Moving or not, it must stay current when the theme or its size changes. And it
// lies behind a page that stays open all day, so it paints only as often as somebody
// can see.
//
// The bug: the header comment promised the freeze was "observed live", but the
// component only looked at `reduced`, which defaults to false. A site that did
// not know the prop existed animated the field at everybody, including people
// whose system had asked for no motion.
//
// happy-dom has no layout engine and no 2D canvas context, so nothing here looks
// at pixels. Each paint is written down with the color of its ground, the color of
// its first triangle, and the size of the canvas. The motion tests let time go by
// and count the paints.
import { test, expect, beforeEach, afterEach, jest } from 'bun:test';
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

// ─── time that a test lets go by ──────────────────────────────────────────────
interface Frame { handle: number; cb: FrameRequestCallback; cancelled: boolean }

let frames: Frame[] = [];
let nextHandle = 1;
let clock = 0;
let originalNow: typeof performance.now;

const waitingFrames = (): number => frames.filter((f) => !f.cancelled).length;

/** Lets time go by on a screen with 125 pictures a second, and says how often the ground was painted. Nobody sees the page while it is `hidden`, so there are no pictures then. */
function paintsIn(ms: number, { hidden = false } = {}): number {
  const before = paints.length;
  for (let gone = 0; gone < ms; gone += 8) {
    clock += 8;
    act(() => void jest.advanceTimersByTime(8));
    if (hidden) continue;
    const pending = frames.filter((f) => !f.cancelled);
    frames = [];
    act(() => {
      for (const f of pending) f.cb(clock);
    });
  }
  return paints.length - before;
}

const moves = (): boolean => paintsIn(400) > 0;

// ─── the page a still frame is painted from ───────────────────────────────────
// The token rules are real CSS, on the two selectors the shipped tokens.css uses,
// and the test DOM matches them itself. It lacks three things a browser has, so
// each is supplied: custom properties that inherit, a 2D context, and layout.
const LIGHT = '#d5dae1';
const DARK = '#181b20';
const TOKENS = `:root { --color-surface-facet-base: ${LIGHT}; }
.dark, :root[data-theme='dark'] { --color-surface-facet-base: ${DARK}; }`;

let tokens: HTMLStyleElement;
let box = { width: 600, height: 320 };
/** One entry per paint: the color of the ground, the one of the first triangle, and the size of the canvas. */
let paints: { ground: string; first?: string | undefined; size: string }[] = [];
let resizeObservers = new Set<() => void>();
let themeObservers = new Set<MutationObserver>();
let hasDevicePixelBox = true;
let restorePage: () => void;

const lastPaint = (): (typeof paints)[number] | undefined => paints[paints.length - 1];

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
    const nothing = (): void => {};
    const context = {
      fillStyle: '',
      setTransform: nothing, beginPath: nothing, moveTo: nothing, lineTo: nothing,
      closePath: nothing, stroke: nothing,
      fill: (): void => {
        lastPaint()!.first ??= context.fillStyle;
      },
      // Only the ground is a rect, so this is called exactly once per paint.
      fillRect: (): void => {
        const rgb = context.fillStyle.match(/[\d.]+/g)!.map((v) => Math.round(Number(v)));
        const ground = `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        paints.push({ ground, size: `${this.width}x${this.height}` });
      },
    };
    return context;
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

  clock = 0;
  originalNow = performance.now;
  performance.now = () => clock;
});

afterEach(() => {
  // A test that failed half way never reached its own unmount. Left mounted, it
  // would go on painting into the next test and make that one fail as well.
  for (const unmount of mounted.splice(0)) unmount();
  restorePage();
  jest.useRealTimers();
  performance.now = originalNow;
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

/** As above, on a clock that only `paintsIn` moves. */
function mountInTime(node: ReactNode): ReturnType<typeof mount> {
  jest.useFakeTimers();
  // The fake timers bring frames of their own, which also come while nobody sees the page. The real ones are back after useRealTimers.
  frames = [];
  nextHandle = 1;
  globalThis.requestAnimationFrame = (cb) => {
    frames.push({ handle: nextHandle, cb, cancelled: false });
    return nextHandle++;
  };
  globalThis.cancelAnimationFrame = (handle) => {
    const frame = frames.find((one) => one.handle === handle);
    if (frame) frame.cancelled = true;
  };
  return mount(node);
}

// ─── the cases ────────────────────────────────────────────────────────────────

test('no preference and no prop: it moves, and ten times a second is enough', () => {
  mountInTime(<NockerlFacetedBackground />);
  expect(paints.length).toBe(1);         // it is there at once
  expect(paintsIn(1000)).toBeWithin(8, 11);
  expect(paintsIn(10_000)).toBeWithin(80, 101);
});

test('one wave takes 18 seconds, and there is no seam at its end', () => {
  mountInTime(<NockerlFacetedBackground />);
  const red = (): number => Number(/[\d.]+/.exec(lastPaint()!.first!)![0]);
  const [begin, seen] = [red(), new Set<number>()];
  for (let i = 0; i < 180; i++) {
    const before = red();
    paintsIn(104);
    // The most that one triangle changes from one picture to the next. The colors have 255 steps.
    expect(Math.abs(red() - before)).toBeLessThan(0.5);
    seen.add(Math.round(red()));
  }
  expect([...seen].length).toBeGreaterThan(20);
  paintsIn(18_000 * 2 - clock);
  expect(red()).toBeCloseTo(begin, 0);
});

test('in a tab in the background it rests, and goes on when somebody comes back', () => {
  mountInTime(<NockerlFacetedBackground />);
  paintsIn(400);
  expect(paintsIn(5000, { hidden: true })).toBe(0);
  expect(waitingFrames()).toBe(1);
  expect(paintsIn(16)).toBe(1);
  expect(moves()).toBe(true);
});

test('system asks for reduced motion: it freezes WITHOUT the consumer passing anything', () => {
  prefersReduced = true;
  mountInTime(<NockerlFacetedBackground />);
  expect(moves()).toBe(false);           // the media query is the only thing that asked
});

test('reduced={false} CANNOT force motion on somebody who asked for none', () => {
  prefersReduced = true;
  // A host may already compute this prop itself, so an explicit false has to stay safe.
  mountInTime(<NockerlFacetedBackground reduced={false} />);
  expect(moves()).toBe(false);
});

test('reduced={true} freezes even with no system preference (the override still works)', () => {
  prefersReduced = false;
  mountInTime(<NockerlFacetedBackground reduced />);
  expect(moves()).toBe(false);
});

test('the preference is followed LIVE: turning it on mid-session stops the motion', () => {
  mountInTime(<NockerlFacetedBackground />);
  expect(moves()).toBe(true);

  setSystemReducedMotion(true);          // no remount, no reload
  expect(moves()).toBe(false);
});

test('the preference is followed LIVE in the other direction too', () => {
  prefersReduced = true;
  mountInTime(<NockerlFacetedBackground />);
  expect(moves()).toBe(false);

  setSystemReducedMotion(false);
  expect(moves()).toBe(true);
});

test('reduced={true} stays frozen across a live system change (the prop is one way)', () => {
  mountInTime(<NockerlFacetedBackground reduced />);
  expect(moves()).toBe(false);

  setSystemReducedMotion(true);
  expect(moves()).toBe(false);
  setSystemReducedMotion(false);
  expect(moves()).toBe(false);           // the prop still holds it still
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
    expect(m.host.querySelectorAll('.nk-fb-surface').length).toBe(1);
    expect(m.host.querySelectorAll('canvas.nk-fb-canvas').length).toBe(1);
    m.unmount();
  } finally {
    (window as unknown as { matchMedia: typeof window.matchMedia }).matchMedia = saved;
  }
});

test('the surface still renders its chrome, canvas and overlay children', () => {
  const m = mount(<NockerlFacetedBackground><span>on the field</span></NockerlFacetedBackground>);
  expect(m.host.querySelectorAll('.nk-fb-surface').length).toBe(1);
  expect(m.host.querySelectorAll('canvas.nk-fb-canvas').length).toBe(1);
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
  jest.useFakeTimers();
  expect(moves()).toBe(false);
  m.unmount();
});

test('a moving one does not wait for its next picture either: a theme and a size are there at once', async () => {
  const m = mount(<NockerlFacetedBackground />);
  clock = 4000;                          // the light has moved on
  resizeElement(1000, 320);
  expect(lastPaint()).toMatchObject({ ground: LIGHT, size: '1000x320' });
  const { first } = lastPaint()!;
  resizeElement(1000, 320);
  expect(lastPaint()!.first).toBe(first!);

  document.documentElement.dataset.theme = 'dark';
  await settle();
  expect(lastPaint()).toMatchObject({ ground: DARK, size: '1000x320' });
  m.unmount();
});

test('when the page is resized, the light does not jump to another place and back', () => {
  mountInTime(<NockerlFacetedBackground />);
  paintsIn(5000);
  while (paintsIn(8) === 0);             // painted in this very moment
  const { first } = lastPaint()!;
  resizeElement(600, 320);
  act(() => void window.dispatchEvent(new Event('resize')));
  expect(lastPaint()!.first).toBe(first!);
});

for (const reduced of [true, false]) {
  test(`unmounting a ${reduced ? 'still' : 'moving'} one lets go of everything`, () => {
    const m = mountInTime(<NockerlFacetedBackground reduced={reduced} />);
    const watching = (): number[] => [
      themeObservers.size,
      resizeObservers.size,
      listeners.filter((l) => l.query.includes('prefers-color-scheme')).length,
    ];
    paintsIn(104);
    expect(watching()).toEqual([1, 1, 1]);
    m.unmount();
    expect([...watching(), waitingFrames()]).toEqual([0, 0, 0, 0]);
    expect(moves()).toBe(false);
  });
}
