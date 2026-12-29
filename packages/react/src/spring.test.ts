// What moves like on a spring: how far it goes too far, that it turns around without a jump, and when it begins and ends.
import { afterEach, expect, test } from 'bun:test';
import { isStill, play, pull, type Moving, type Spring } from './spring';

/** Lets it go until it is still, or for so many thousandths of a second. */
function run(one: Moving, to: number, spring: Spring, { pixels = 100, most = 5000 } = {}): { took: number; places: number[] } {
  const places: number[] = [];
  let took = 0;
  while (took < most && !isStill(one, to, pixels)) {
    pull(one, to, spring);
    places.push(one.at);
    took++;
  }
  return { took, places };
}

test('with a damping of 1 it never goes too far, and below that only a little', () => {
  const farthest = (damping: number): number => Math.max(...run({ at: 0, speed: 0 }, 1, { stiffness: 300, damping }).places);
  expect(farthest(1)).toBeLessThanOrEqual(1);
  expect(farthest(0.9)).toBeGreaterThan(1);
  expect(farthest(0.9)).toBeLessThan(1.005);
  expect(farthest(0.5)).toBeGreaterThan(1.1);
});

test('one that is four times as hard gets there in half of the time', () => {
  const halfway = (stiffness: number): number => run({ at: 0, speed: 0 }, 1, { stiffness, damping: 1 }).places.findIndex((at) => at >= 0.5);
  expect(halfway(300) / halfway(1200)).toBeCloseTo(2, 1);
});

test('turned around in the middle, it first goes on the way that it went, and never jumps', () => {
  const one = { at: 0, speed: 0 };
  run(one, 1, { stiffness: 300, damping: 0.9 }, { most: 80 });
  const { at, speed } = one;
  expect(speed).toBeGreaterThan(5);
  const { places } = run(one, 0, { stiffness: 460, damping: 0.96 });
  expect(Math.max(...places)).toBeGreaterThan(at);
  const steps = [at, ...places].map((place, i, all) => Math.abs(place - (all[i - 1] ?? place)));
  // No further in one step than its speed allows, and that never gets much higher than it was.
  expect(Math.max(...steps)).toBeLessThan((speed / 1000) * 1.5);
  expect(one.at).toBeCloseTo(0, 2);
});

test('it ends when less than a quarter of a pixel is left, however large the box is', () => {
  // One that goes a little too far stands still for a moment out there, and that is not its end.
  const left = (pixels: number, damping: number): number => Math.abs(1 - run({ at: 0, speed: 0 }, 1, { stiffness: 300, damping }, { pixels }).places.at(-1)!) * pixels;
  for (const pixels of [20, 130, 4000]) for (const damping of [0.9, 1]) expect(left(pixels, damping)).toBeLessThan(0.25);
});

const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = globalThis;
afterEach(() => void Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel }));
/** Plays it with a screen that shows its pictures at these times, and says how many steps each of them had. */
function stepsAt(times: number[], { stopsAfter = Infinity, endsAfter = Infinity } = {}): (number | string)[] {
  let waiting: FrameRequestCallback | undefined;
  Object.assign(globalThis, { requestAnimationFrame: (run: FrameRequestCallback) => ((waiting = run), 1), cancelAnimationFrame: () => void (waiting = undefined) });
  const all: (number | string)[] = [];
  let steps = 0;
  let total = 0;
  const stop = play(() => (steps++, ++total >= endsAfter), () => all.push(steps), () => all.push('end'));
  for (const [i, time] of times.entries()) {
    if (i === stopsAfter) stop();
    steps = 0;
    const next = waiting;
    waiting = undefined;
    next?.(time);
  }
  return all;
}

test('it takes a thousand steps for each second, begins with the first picture, and leaves out a long pause', () => {
  expect(stepsAt([5000, 5016, 5024, 5041, 9000])).toEqual([16, 16, 8, 17, 64]);
  // What is left of a step counts for the next picture.
  expect(stepsAt([0, 16.6, 33.2, 49.8])).toEqual([16, 16, 17, 16]);
});

test('it draws nothing after its end, and nothing after somebody has stopped it', () => {
  expect(stepsAt([0, 16, 32, 48], { endsAfter: 40 })).toEqual([16, 16, 'end']);
  expect(stepsAt([0, 16, 32, 48], { stopsAfter: 2 })).toEqual([16, 16]);
});
