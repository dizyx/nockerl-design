// Verifies watchSizes shares one ResizeObserver, uses non-zero entry sizes without querying getClientRects,
// and still checks getClientRects for a 0x0 entry (which can still be visible, like an emptied chip row).
import { afterEach, expect, test } from 'bun:test';
import { watchSizes } from './watchSizes.js';

const originalRO = globalThis.ResizeObserver;

afterEach(() => {
  globalThis.ResizeObserver = originalRO;
  document.body.replaceChildren();
});

test('many callers share one ResizeObserver and unobserve cleanly', () => {
  let constructed = 0;
  let observed = 0;
  let unobserved = 0;
  let lastCallback: ResizeObserverCallback | undefined;

  class CountingResizeObserver implements ResizeObserver {
    constructor(cb: ResizeObserverCallback) {
      constructed++;
      lastCallback = cb;
    }
    observe(): void {
      observed++;
    }
    unobserve(): void {
      unobserved++;
    }
    disconnect(): void {}
  }
  globalThis.ResizeObserver = CountingResizeObserver;

  const stops: (() => void)[] = [];
  const els: HTMLDivElement[] = [];
  let fired = 0;
  for (let i = 0; i < 20; i++) {
    const el = document.createElement('div');
    el.getClientRects = () => ({ length: 1 } as DOMRectList);
    document.body.append(el);
    els.push(el);
    stops.push(watchSizes(() => void fired++, el));
  }

  expect(constructed).toBe(1);
  expect(observed).toBe(20);
  expect(fired).toBe(20);

  // One resize entry for element 0 triggers only its listener once.
  fired = 0;
  lastCallback?.([{ target: els[0]! } as unknown as ResizeObserverEntry], {} as ResizeObserver);
  expect(fired).toBe(1);

  for (const stop of stops) stop();
  expect(unobserved).toBe(20);
});

test('uses non-zero entry size without getClientRects and still asks getClientRects on a 0x0 box', () => {
  let lastCallback: ResizeObserverCallback | undefined;
  class FakeRO implements ResizeObserver {
    constructor(cb: ResizeObserverCallback) {
      lastCallback = cb;
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = FakeRO;

  let rectReads = 0;
  let rectsLength = 1;
  let looked = 0;
  const el = document.createElement('div');
  el.getClientRects = () => {
    rectReads++;
    return { length: rectsLength } as DOMRectList;
  };
  document.body.append(el);

  const stop = watchSizes(() => void looked++, el);
  rectReads = 0;
  looked = 0;

  // Non-zero entry proves visibility directly without querying getClientRects.
  lastCallback?.(
    [{ target: el, borderBoxSize: [{ inlineSize: 320, blockSize: 44 }] } as unknown as ResizeObserverEntry],
    {} as ResizeObserver,
  );
  expect(looked).toBe(1);
  expect(rectReads).toBe(0);

  // A 0x0 box that is still rendered (e.g. an emptied chip row, getClientRects().length > 0) still runs look().
  lastCallback?.(
    [{ target: el, borderBoxSize: [{ inlineSize: 0, blockSize: 0 }] } as unknown as ResizeObserverEntry],
    {} as ResizeObserver,
  );
  expect(looked).toBe(2);
  expect(rectReads).toBe(1);

  // A 0x0 hidden box (display: none, getClientRects().length === 0) skips look().
  rectsLength = 0;
  lastCallback?.(
    [{ target: el, borderBoxSize: [{ inlineSize: 0, blockSize: 0 }] } as unknown as ResizeObserverEntry],
    {} as ResizeObserver,
  );
  expect(looked).toBe(2);
  expect(rectReads).toBe(2);

  stop();
});
