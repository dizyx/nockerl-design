// Behavior tests for #3800: NockerlFacetedBackground must read
// prefers-reduced-motion ITSELF, follow it live, and treat the `reduced` prop as
// a one-way override.
//
// The bug: the header comment promised the freeze was "observed live", but the
// component only looked at `reduced`, which defaults to false. A site that did
// not know the prop existed animated the field at everybody, including people
// whose system had asked for no motion.
//
// What is asserted here is the MOTION DECISION, not pixels: happy-dom has no
// layout engine and no real 2D canvas context, so these tests count
// requestAnimationFrame scheduling. A moving field drives a rAF loop; a frozen
// one paints once and schedules nothing.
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

let listeners: Listener[] = [];
let prefersReduced = false;
let originalMatchMedia: typeof window.matchMedia | undefined;

/** Flip the system setting and notify, the way a real OS change does. */
function setSystemReducedMotion(value: boolean): void {
  prefersReduced = value;
  act(() => {
    for (const cb of [...listeners]) cb();
  });
}

function installMatchMedia(): void {
  originalMatchMedia = window.matchMedia;
  (window as unknown as { matchMedia: (q: string) => FakeQuery }).matchMedia = (query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion: reduce') ? prefersReduced : false;
    },
    media: query,
    addEventListener: (_t: string, cb: Listener) => { listeners.push(cb); },
    removeEventListener: (_t: string, cb: Listener) => {
      listeners = listeners.filter((l) => l !== cb);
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

beforeEach(() => {
  listeners = [];
  prefersReduced = false;
  installMatchMedia();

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
  frames = [];
  globalThis.requestAnimationFrame = originalRaf;
  globalThis.cancelAnimationFrame = originalCaf;
  if (originalMatchMedia) {
    (window as unknown as { matchMedia: typeof window.matchMedia }).matchMedia = originalMatchMedia;
  }
  listeners = [];
});

function mount(node: ReactNode): { host: HTMLElement; root: Root; render: (n: ReactNode) => void; unmount: () => void } {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(node));
  return {
    host, root,
    render: (n) => act(() => root.render(n)),
    unmount: () => { act(() => root.unmount()); host.remove(); },
  };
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
  expect(scheduledAFrame()).toBe(false);   // this is the bug the ticket is about
  m.unmount();
});

test('reduced={false} CANNOT force motion on somebody who asked for none', () => {
  prefersReduced = true;
  // nockerl-web passes this prop today, so an explicit false has to stay safe.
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
