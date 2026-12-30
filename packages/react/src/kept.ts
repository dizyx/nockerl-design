/** kept.ts: a list in which one still sees for a moment what is gone, because it goes away and does not vanish. */

/** Something that can come and go. */
export interface Kept<T> {
  item: T;
  /** It is no longer wanted, and is on its way out. */
  gone: boolean;
}

/** What is seen after a change. What is gone keeps its place until it has really gone. */
export function keepGone<T extends { id: string }>(seen: readonly Kept<T>[], wanted: readonly T[]): Kept<T>[] {
  const next: Kept<T>[] = wanted.map((item) => ({ item, gone: false }));
  const at = (id: string): number => next.findIndex(({ item }) => item.id === id);
  seen.forEach(({ item }, i) => {
    if (at(item.id) >= 0) return;
    const before = seen.slice(0, i).reverse().find((one) => at(one.item.id) >= 0);
    next.splice(before ? at(before.item.id) + 1 : 0, 0, { item, gone: true });
  });
  return next;
}
