/**
 * comesAndGoes.ts: an entry of a row or of a column that comes or goes. What comes grows into its place, what goes gives its place back, and whatever
 * stands behind it moves along. So nothing jumps, and whoever changes his mind in between sees it turn around.
 *
 * Nothing gets built around an entry for that, and it keeps its size. What follows comes closer and covers it up.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepGone, type Kept } from './kept.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from './spring.js';
import { UNFOLDS } from './unfolds.js';

interface Row {
  /** The elements of the entries, in the same order. Something else can stand behind them. */
  elements: () => ArrayLike<Element> | null | undefined;
  /** They stand beside each other, and not below each other. */
  across?: boolean | undefined;
  /** Called with the `id` of one that has gone. */
  onGone?: ((id: string) => void) | undefined;
  /** Entries whose movement is driven elsewhere (such as rows flying into the pill). */
  skip?: ((id: string) => boolean) | undefined;
}

/** Further than any shadow reaches. */
const AROUND = '-99px';
const numberOf = (length: string): number => parseFloat(length) || 0;

function atRest({ style }: HTMLElement): void {
  for (const one of ['margin-inline-end', 'margin-block-end', 'clip-path', 'opacity']) style.removeProperty(one);
}

/** Draws one that has only so much of its room, from 0 to 1. It says how much room it needs at rest. */
function draw(one: HTMLElement, part: number, across: boolean): number {
  atRest(one);
  const at = Math.min(1, Math.max(0, part));
  const [its, around, box] = [getComputedStyle(one), getComputedStyle(one.parentElement!), one.getBoundingClientRect()];
  const start = numberOf(across ? its.marginInlineStart : its.marginBlockStart);
  const end = numberOf(across ? its.marginInlineEnd : its.marginBlockEnd);
  const hasGap = /flex|grid/.test(around.display) && one.parentElement!.childElementCount > 1;
  const gap = hasGap ? numberOf(across ? around.columnGap : around.rowGap) : 0;
  const room = start + (across ? box.width : box.height) + end + gap;
  const less = room * (1 - at);
  // It is cut off where the next one begins, and its shadow stays.
  const cut = `${less - end - gap}px`;
  const sides = across ? (its.direction === 'rtl' ? [AROUND, AROUND, AROUND, cut] : [AROUND, cut, AROUND, AROUND]) : [AROUND, AROUND, cut, AROUND];
  one.style.setProperty(across ? 'margin-inline-end' : 'margin-block-end', `${end - less}px`);
  one.style.clipPath = `inset(${sides.join(' ')})`;
  one.style.opacity = `${at}`;
  return room;
}

/**
 * What is to be drawn of the entries that an app wants: also what is gone, in its old place, until it has given that back. So long, nobody can click
 * on it. The entries of the beginning are simply there.
 */
export function useComesAndGoes<T extends { id: string }>(wanted: readonly T[], { elements, across = false, onGone, skip }: Row): readonly Kept<T>[] {
  const [state, setState] = useState(() => ({ wanted, seen: keepGone<T>([], wanted) }));
  let { seen } = state;
  if (state.wanted !== wanted) setState({ wanted, seen: (seen = keepGone(seen, wanted)) });

  const moving = useRef(new Map<string, Moving>());
  const stop = useRef<(() => void) | undefined>(undefined);
  const before = useRef(seen);
  const heard = useRef(onGone);
  const skipRef = useRef(skip);
  useLayoutEffect(() => {
    heard.current = onGone;
    skipRef.current = skip;
  });
  useLayoutEffect(() => {
    const [was, all, those] = [before.current, moving.current, elements() ?? []];
    before.current = seen;
    const moves = seen.flatMap(({ item: { id }, gone }, i) => {
      const one = those[i] as HTMLElement | undefined;
      if (!one) return [];
      one.toggleAttribute('inert', gone);
      if (skipRef.current?.(id)) return [];
      const isNew = !was.some((other) => other.item.id === id && !other.gone);
      if (!all.has(id) && (isNew || gone)) all.set(id, { at: isNew ? 0 : 1, speed: 0 });
      const its = all.get(id);
      return its ? [{ one, its, to: gone ? 0 : 1 }] : [];
    });
    if (moves.length === 0) return;
    stop.current?.();
    let rooms: number[] = [];
    const picture = (): void => void (rooms = moves.map(({ one, its }) => draw(one, its.at, across)));
    const end = (): void => {
      stop.current = undefined;
      all.clear();
      // React takes away what is gone a moment later, and it has no room any more until then.
      for (const { one, to } of moves) {
        if (to) atRest(one);
        else draw(one, 0, across);
      }
      setState((now) => ({ ...now, seen: now.seen.filter(({ gone }) => !gone) }));
      for (const { item, gone } of seen) if (gone) heard.current?.(item.id);
    };
    if (wantsLessMotion()) return end();
    picture();
    if (!rooms.some((room) => room > 0)) return end(); // nothing to see, for example in a tab that is hidden
    const step = (): boolean => {
      for (const { its, to } of moves) pull(its, to, UNFOLDS);
      return moves.every(({ its, to }, i) => isStill(its, to, rooms[i]!));
    };
    stop.current = play(step, picture, end);
    // Only when an entry comes or goes. Everything else it reads from the page.
  }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      if (!stop.current) return;
      stop.current();
      // Whoever has closed something has done that, also when all of it is taken away in between.
      for (const { item, gone } of before.current) if (gone) heard.current?.(item.id);
    },
    [],
  );
  return seen;
}
