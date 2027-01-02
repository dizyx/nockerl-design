/**
 * watchSizes.ts: looks at once, and again as soon as one of these boxes gets another size. An app can hide a part for a moment, with everything around it, and
 * then none of them has a size any more. That says nothing about the part: nobody looks, and it comes back as it was.
 *
 * All callers share one ResizeObserver so a long chat with hundreds of cards, tables and photos keeps one observer instead of hundreds.
 */
type Watcher = (knownShown?: boolean) => void;

const listeners = new WeakMap<Element, Set<Watcher>>();
const activeWatchers = new Set<Watcher>();
let sharedObserver: ResizeObserver | null = null;
let sharedCtor: typeof ResizeObserver | undefined;

function entryHasSize(entry: ResizeObserverEntry): boolean | undefined {
  const box = entry.borderBoxSize?.[0];
  if (box) return box.inlineSize > 0 || box.blockSize > 0;
  if (entry.contentRect) return entry.contentRect.width > 0 || entry.contentRect.height > 0;
  return undefined;
}

function getObserver(): ResizeObserver | null {
  if (typeof ResizeObserver !== 'function') return null;
  // Unit tests may replace globalThis.ResizeObserver between runs.
  if (sharedObserver && sharedCtor === ResizeObserver) return sharedObserver;
  sharedCtor = ResizeObserver;
  sharedObserver = new ResizeObserver((entries) => {
    // Some test doubles invoke the ResizeObserver callback with no entries list.
    if (!entries) {
      for (const cb of [...activeWatchers]) cb(undefined);
      return;
    }
    const callbacks = new Map<Watcher, boolean | undefined>();
    for (const entry of entries) {
      const set = listeners.get(entry.target);
      if (!set) continue;
      const shown = entryHasSize(entry);
      for (const cb of set) {
        const prev = callbacks.get(cb);
        // Any non-zero entry proves at least one watched box is shown without querying getClientRects.
        // A 0x0 entry can still be visible (for example an emptied row of chips), so fall back to getClientRects.
        if (prev === true) continue;
        callbacks.set(cb, shown === true ? true : undefined);
      }
    }
    for (const [cb, shown] of callbacks) cb(shown);
  });
  return sharedObserver;
}

const isShown = (one: Element): boolean => one.getClientRects().length > 0;

export function watchSizes(look: () => void, ...boxes: (Element | null | undefined)[]): () => void {
  const there = boxes.filter((one): one is Element => one != null);
  const lookAtWhatIsShown: Watcher = (knownShown): void => {
    if (knownShown === true || there.some(isShown)) look();
  };
  lookAtWhatIsShown();
  const sizes = getObserver();
  if (!sizes || there.length === 0) return () => {};
  activeWatchers.add(lookAtWhatIsShown);
  for (const one of there) {
    let set = listeners.get(one);
    if (!set) {
      set = new Set();
      listeners.set(one, set);
      sizes.observe(one);
    }
    set.add(lookAtWhatIsShown);
  }
  return () => {
    activeWatchers.delete(lookAtWhatIsShown);
    for (const one of there) {
      const set = listeners.get(one);
      if (!set) continue;
      set.delete(lookAtWhatIsShown);
      if (set.size === 0) {
        listeners.delete(one);
        sizes.unobserve(one);
      }
    }
  };
}
