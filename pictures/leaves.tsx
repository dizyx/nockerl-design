/**
 * leaves.tsx: the page for leaves.browser.ts. Each scene of the pictures comes, and another page takes its place.
 *
 * In the moment after that, the refs of a part are empty already, and what its `useEffect` has begun still runs. A browser may use that moment: it says that a box has no
 * size any more, a frame comes, the page scrolls to its top. This page makes that moment by hand, each time, and says who cannot take it.
 */
import { startTransition, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { fonts } from './look';
import { SCENES } from './scenes';

/** Whatever could still be called, each with its name. */
const waiting = new Map<unknown, { what: string; comes: () => void }>();

const nothing = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => '' };
const sizeOf = (target: Element): ResizeObserverEntry => {
  const contentRect = target.isConnected ? target.getBoundingClientRect() : nothing;
  const size = [{ inlineSize: contentRect.width, blockSize: contentRect.height }];
  return { target, contentRect, borderBoxSize: size, contentBoxSize: size, devicePixelContentBoxSize: size };
};
const Sizes = window.ResizeObserver;
window.ResizeObserver = class extends Sizes {
  readonly #boxes = new Set<Element>();
  readonly #says: ResizeObserverCallback;
  constructor(says: ResizeObserverCallback) {
    super(says);
    this.#says = says;
  }
  override observe(one: Element, options?: ResizeObserverOptions): void {
    super.observe(one, options);
    this.#boxes.add(one);
    waiting.set(this, { what: 'a size', comes: () => this.#says([...this.#boxes].map(sizeOf), this) });
  }
  override unobserve(one: Element): void {
    super.unobserve(one);
    this.#boxes.delete(one);
  }
  override disconnect(): void {
    super.disconnect();
    waiting.delete(this);
  }
};

const Places = window.IntersectionObserver;
window.IntersectionObserver = class extends Places {
  readonly #boxes = new Set<Element>();
  readonly #says: IntersectionObserverCallback;
  constructor(says: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    super(says, options);
    this.#says = says;
  }
  override observe(one: Element): void {
    super.observe(one);
    this.#boxes.add(one);
    const gone = (target: Element): IntersectionObserverEntry => ({ target, time: 0, isIntersecting: false, intersectionRatio: 0, boundingClientRect: nothing, intersectionRect: nothing, rootBounds: null });
    waiting.set(this, { what: 'a place', comes: () => this.#says([...this.#boxes].map(gone), this) });
  }
  override disconnect(): void {
    super.disconnect();
    waiting.delete(this);
  }
};

const [frames, noFrame] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
window.requestAnimationFrame = (draw) => {
  const id = frames((now) => {
    waiting.delete(`frame ${id}`);
    draw(now);
  });
  waiting.set(`frame ${id}`, { what: 'a frame', comes: () => (noFrame(id), waiting.delete(`frame ${id}`), draw(performance.now())) });
  return id;
};
window.cancelAnimationFrame = (id) => {
  noFrame(id);
  waiting.delete(`frame ${id}`);
};

const [timers, noTimer] = [window.setTimeout.bind(window), window.clearTimeout.bind(window)];
const later = (calls: () => void, after?: number): number => {
  const id = timers(() => {
    waiting.delete(`timer ${id}`);
    calls();
  }, after);
  waiting.set(`timer ${id}`, { what: 'a timer', comes: () => (noTimer(id), waiting.delete(`timer ${id}`), calls()) });
  return id;
};
window.setTimeout = later as typeof window.setTimeout;
window.clearTimeout = ((id?: number) => {
  noTimer(id);
  waiting.delete(`timer ${id}`);
}) as typeof window.clearTimeout;

const faults = new Set<string>();
let scene = '';
const says = (what: string, error: unknown): void => void faults.add(`${scene}, ${what}: ${error instanceof Error ? (error.stack ?? error.message).split('\n').slice(0, 4).join(' ') : String(error)}`);
// A browser says it like an error when a box gets another size while it still tells the sizes of others. They hear theirs one picture later, and nothing is wrong.
const IS_ONLY_LATER = /^ResizeObserver loop/;
window.addEventListener('error', ({ error, message }) => IS_ONLY_LATER.test(message) || says('later', error ?? message));
window.addEventListener('unhandledrejection', ({ reason }) => says('later', reason));

/** The page that comes next. As soon as it is there, everything that still waits comes at once. */
function Next() {
  useLayoutEffect(() => {
    for (const { what, comes } of [...waiting.values()])
      try {
        comes();
      } catch (error) {
        says(what, error);
      }
    for (const type of ['resize', 'scroll', 'pointermove', 'pointerup', 'click', 'keydown', 'focusin'] as const) window.dispatchEvent(new Event(type));
  }, []);
  return <p>The next page</p>;
}

const root = createRoot(document.getElementById('picture')!);
/** Two frames, and everything that React still has to do after them. */
const settled = async (): Promise<void> => {
  for (let i = 0; i < 2; i++) await new Promise<void>((done) => void frames(() => timers(done)));
};

async function leave(name: string): Promise<void> {
  await fonts;
  scene = name;
  root.render(<div key={name}>{SCENES.find((one) => one.name === name)!.show()}</div>);
  await settled();
  startTransition(() => root.render(<Next key={`after ${name}`} />));
  await settled();
}

Object.assign(globalThis, { leave, scenes: SCENES.map(({ name, widths }) => ({ name, wide: widths[0]! })), faults: () => [...faults] });
