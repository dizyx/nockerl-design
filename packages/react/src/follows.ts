/**
 * follows.ts: the numbers of a drawing, each on a spring of its own. As soon as others are wanted, they move there from where they are.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';

export interface Wish {
  at: number;
  /** Where the number comes from when it is new, and where it goes when nobody wants it any more. */
  out?: number | undefined;
}
export type Wishes = Readonly<Record<string, Wish>>;
export type Numbers = Readonly<Record<string, number>>;

interface Following {
  /** How many pixels a number moves from 0 to 1. */
  pixels?: number | undefined;
  /** When this is another one, too, the numbers are simply there. The window got wider, for example, and a drawing should not limp behind it. */
  unless?: unknown;
}

const arrived = (wishes: Wishes): Numbers => Object.fromEntries(Object.entries(wishes).map(([name, { at }]) => [name, at]));

/** Whatever is new or gone is among the numbers until all of them have come to rest. */
export function useFollows(wishes: Wishes, spring: Spring, { pixels = 1, unless }: Following = {}): Numbers {
  const [moment, setMoment] = useState<Numbers>();
  const all = useRef(new Map<string, Moving & { out?: number | undefined }>());
  const stop = useRef<(() => void) | undefined>(undefined);
  const key = JSON.stringify(wishes);
  const before = useRef({ key, wishes, unless });

  useLayoutEffect(() => {
    const was = before.current;
    before.current = { key, wishes, unless };
    if (was.key === key) return;
    const numbers = all.current;
    if (!stop.current) {
      if (was.unless !== unless || wantsLessMotion()) return;
      for (const [name, { at, out }] of Object.entries(was.wishes)) numbers.set(name, { at, speed: 0, out });
    }
    for (const [name, { at, out }] of Object.entries(wishes)) {
      const one = numbers.get(name);
      if (one) one.out = out;
      else numbers.set(name, { at: out ?? at, speed: 0, out });
    }
    const draw = (): void => setMoment(Object.fromEntries([...numbers].map(([name, { at }]) => [name, at])));
    const step = (): boolean => {
      let still = true;
      for (const [name, one] of numbers) {
        const to = before.current.wishes[name]?.at ?? one.out ?? one.at;
        pull(one, to, spring);
        still &&= isStill(one, to, pixels);
      }
      return still;
    };
    const end = (): void => {
      stop.current = undefined;
      numbers.clear();
      setMoment(undefined);
    };
    // Before the screen shows anything of it, so nobody sees where it goes until it gets there.
    draw();
    stop.current ??= play(step, draw, end);
  });
  useEffect(() => () => stop.current?.(), []);

  return moment ?? arrived(wishes);
}
