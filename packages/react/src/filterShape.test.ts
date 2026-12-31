import { expect, test } from 'bun:test';
import { cornersOf, FILTER_TRIANGLES, outlineOf, PILL_HIGH, seenIn, trianglesOf, type FilterForm, type FilterPoint } from './filterShape.js';

/** The same list is in the test on Android: what it is in that moment, where its corners want to be, and the line around it. */
const CASES: [what: string, form: FilterForm, outline: string][] = [
  ['the pill at rest', { bottom: 70, top: 70, corner: 52, shoulder: 44, high: 52, tipX: 0, tip: 52, radius: 26 }, 'M-44 0A26 26 0 0 1 -70 -26L-70 -26A26 26 0 0 1 -44 -52L-44 -52L0 -52L44 -52L44 -52A26 26 0 0 1 70 -26L70 -26A26 26 0 0 1 44 0Z'],
  ['a short pill', { bottom: 40, top: 40, corner: 52, shoulder: 14, high: 52, tipX: 0, tip: 52, radius: 26 }, 'M-14 0A26 26 0 0 1 -40 -26L-40 -26A26 26 0 0 1 -14 -52L-14 -52L0 -52L14 -52L14 -52A26 26 0 0 1 40 -26L40 -26A26 26 0 0 1 14 0Z'],
  ['the card at rest', { bottom: 210, top: 210, corner: 288, shoulder: 109, high: 288, tipX: 0, tip: 288, radius: 16 }, 'M-194 0A16 16 0 0 1 -210 -16L-210 -272A16 16 0 0 1 -194 -288L-109 -288L0 -288L109 -288L194 -288A16 16 0 0 1 210 -272L210 -16A16 16 0 0 1 194 0Z'],
  ['a tap at its left opens it', { bottom: 80, top: 72, corner: 54, shoulder: 60, high: 110, tipX: -40, tip: 200, radius: 25 }, 'M-54.07 0A25 25 0 0 1 -79.06 -25.91L-78.06 -53.44A25 25 0 0 1 -78.02 -54.56L-76 -110L-40 -200L44 -110L70.22 -57.57A25 25 0 0 1 72.58 -50.05L76 -27A23.55 23.55 0 0 1 52.71 0Z'],
  ['a moment later', { bottom: 160, top: 130, corner: 120, shoulder: 92, high: 230, tipX: -12, tip: 296, radius: 20 }, 'M-134.38 0A20 20 0 0 1 -153.79 -24.85L-130.12 -119.53A20 20 0 0 1 -129.86 -120.46L-96.8 -230L-12 -296L87.2 -230L129.54 -121.18A20 20 0 0 1 130.31 -118.78L153.79 -24.85A20 20 0 0 1 134.38 0Z'],
  ['it closes', { bottom: 150, top: 140, corner: 120, shoulder: 70, high: 120, tipX: 0, tip: 164, radius: 16 }, 'M-132.61 0A16 16 0 0 1 -148.56 -17.33L-141.22 -105.33A16 16 0 0 1 -125.28 -120L-70 -120L0 -164L70 -120L125.28 -120A16 16 0 0 1 141.22 -105.33L148.56 -17.33A16 16 0 0 1 132.61 0Z'],
];

for (const [what, form, outline] of CASES) test(what, () => expect(outlineOf(cornersOf(form), form.radius)).toBe(outline));

/** Forms from everywhere in between, always the same ones. */
function* forms(): Generator<FilterForm> {
  let seed = 7;
  const next = (from: number, to: number): number => from + ((seed = (seed * 48271) % 2147483647) / 2147483647) * (to - from);
  for (let i = 0; i < 500; i++) {
    const [bottom, corner] = [next(60, 500), next(PILL_HIGH, 400)];
    const high = corner + next(0, 200);
    yield { bottom, top: bottom * next(0.7, 1), corner, shoulder: bottom * next(0.3, 0.6), high, tipX: next(-60, 60), tip: high + next(0, 200), radius: next(16, 26) };
  }
}
/** Twice the size of what lies between these points. It is negative when they go around it against the clock. */
const around = (points: readonly FilterPoint[]): number => points.reduce((all, [x, y], i) => all + x * points[(i + 1) % points.length]![1] - y * points[(i + 1) % points.length]![0], 0);

test('a side never bends inwards, so its foot never sticks out below the mountain', () => {
  for (const form of forms()) {
    const corners = cornersOf(form);
    const [lowLeft, highLeft, left, , right, highRight, lowRight] = corners;
    // Going around with the clock, one always turns to the right there, or goes straight on.
    expect(around([lowLeft, highLeft, left])).toBeGreaterThan(-0.01);
    expect(around([right, highRight, lowRight])).toBeGreaterThan(-0.01);
  }
});

test('eleven triangles cover all of it, and none of them lies on another one', () => {
  for (const [, form] of CASES) {
    const corners = cornersOf(form);
    const triangles = trianglesOf(corners, 0).map((d) => (d.match(/-?[\d.]+ -?[\d.]+/g) ?? []).map((one) => one.split(' ').map(Number) as [number, number]));
    expect(triangles).toHaveLength(FILTER_TRIANGLES.length);
    const sizes = triangles.map(around);
    expect(Math.min(...sizes)).toBeGreaterThan(-0.5);
    expect(sizes.reduce((all, one) => all + one, 0) / around(corners)).toBeCloseTo(1, 3);
  }
});

test('something in the card is seen as soon as the edge has gone over all of it', () => {
  const corners = cornersOf({ bottom: 200, top: 200, corner: 100, shoulder: 100, high: 100, tipX: 0, tip: 200 });
  const at = (x: number, y: number): number => seenIn(corners, { x, y, wide: 40, high: 40 });
  expect([at(0, 50), at(0, 150), at(-150, 40), at(-150, 55), at(-150, 60), at(-190, 0)]).toEqual([1, 0, 1, 0.5, 0, 0]);
});
