/**
 * useAtOnce.ts: a number that the browser says after it has laid out the page, such as how wide something is. What hangs on it is drawn anew before anybody sees the
 * next picture. With a plain `useState` that would come one picture later, and a drawing would limp behind its room.
 */
import { useReducer, useState, useSyncExternalStore } from 'react';

export function useAtOnce<T>(first: T): [now: T, set: (next: T) => void] {
  const [, again] = useReducer((times: number) => times + 1, 0);
  const [kept] = useState(() => {
    let now = first;
    const hears = new Set<() => void>();
    return {
      get: () => now,
      set(next: T): void {
        if (Object.is(now, next)) return;
        now = next;
        // React begins to listen a little later than it draws. Until then it has to hear of it in the plain way.
        if (hears.size === 0) return again();
        for (const hear of hears) hear();
      },
      hear(one: () => void): () => void {
        hears.add(one);
        return () => void hears.delete(one);
      },
    };
  });
  return [useSyncExternalStore(kept.hear, kept.get, kept.get), kept.set];
}
