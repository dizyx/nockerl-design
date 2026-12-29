/**
 * spring.ts: something that moves like on a spring. It can turn around at any moment, and goes on from there with the
 * speed that it has. So whoever closes a box while it still opens sees one movement, and no jump. A transition with a
 * duration can't do that. The parts on Android move with the same numbers.
 */
export interface Spring {
  /** How hard it pulls. */
  stiffness: number;
  /** With 1 it comes to rest without going too far. Below 1 it goes a little too far first. */
  damping: number;
}

export interface Moving {
  at: number;
  /** For each second. */
  speed: number;
}

/** Pulls it to `to`, for a thousandth of a second. */
export function pull(one: Moving, to: number, { stiffness, damping }: Spring): void {
  one.speed += (stiffness * (to - one.at) - 2 * damping * Math.sqrt(stiffness) * one.speed) / 1000;
  one.at += one.speed / 1000;
}

/** 0 up to `from`, 1 from `to` on, and a soft way up in between. For what follows a movement, like how much one sees of something. */
export const rises = (value: number, from = 0, to = 1): number => {
  const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};

/** Whether nobody can see it move any more. `pixels` is how far it is from 0 to 1. */
export const isStill = (one: Moving, to: number, pixels: number): boolean => Math.abs(one.at - to) * pixels < 0.25 && Math.abs(one.speed) * pixels < 2.5;

/**
 * Calls `step` a thousand times for each second, and `draw` once for each picture of the screen. As soon as `step` says
 * that it is over, it calls `end` instead. What it returns stops it.
 */
export function play(step: () => boolean, draw: () => void, end: () => void): () => void {
  let before: number | undefined;
  let left = 0;
  let frame = 0;
  const next = (now: number): void => {
    // However long the page needs until its first picture, it begins from there. And a tab in the background draws
    // nothing, so back in front it goes on from where it was.
    left += before === undefined ? 16 : Math.min(64, now - before);
    before = now;
    for (; left >= 1; left--) if (step()) return end();
    draw();
    frame = requestAnimationFrame(next);
  };
  frame = requestAnimationFrame(next);
  return () => cancelAnimationFrame(frame);
}

/** Whether somebody has asked their system for less motion. */
export const wantsLessMotion = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
