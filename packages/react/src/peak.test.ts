// How the message box opens. Android has the same table in a test of its own, so both of them move in the same way.
import { expect, test } from 'bun:test';
import { heightAt, movePeak, outline, peakAt, type Peak } from './peak';

const SIZE = { width: 387, height: 62, lift: 142, tagLeft: 34, tagWidth: 130 };
/** So many thousandths of a second after the click. */
function after(ms: number, open = true): Peak {
  const peak = peakAt(open ? 0 : 1);
  for (let i = 0; i < ms; i++) movePeak(peak, open);
  return peak;
}
const heights = ({ tag, left, right }: Peak): number[] => [tag.at, left.at, right.at];

test.each([
  [0, [0, 0, 0]],
  [50, [0.20976852084354833, 0.02466298874159488, 0.013542341946627824]],
  [100, [0.526260045632377, 0.17370235370171458, 0.1095249110684257]],
  [160, [0.7974895218820485, 0.4641447415315539, 0.33699978182177104]],
  [240, [0.9580411543929107, 0.7870898045163592, 0.6597153627511422]],
  [350, [1.0032634933582747, 0.9694098928545141, 0.9133510044233025]],
  [600, [1.0003326643000467, 1.001280341071729, 1.0008916641129824]],
])('it opens: the tag pulls the shoulders up, %d', (ms, expected) => {
  heights(after(ms)).forEach((at, i) => expect(at).toBeCloseTo(expected[i]!, 9));
});

test.each([
  [0, [1, 1, 1]],
  [50, [0.9760674851931103, 0.7136195441679488, 0.7136195441679488]],
  [100, [0.83153764566863, 0.36916676524260966, 0.36916676524260966]],
  [160, [0.5502688337041983, 0.1376363052241098, 0.1376363052241098]],
  [240, [0.2359157873482807, 0.029690950116110518, 0.029690950116110518]],
  [350, [0.04954893333947169, 0.002438124656692141, 0.002438124656692141]],
  [600, [0.0003393373124370768, -0.000014189597394929272, -0.000014189597394929272]],
])('it closes: the shoulders fall, and the tag comes last, %d', (ms, expected) => {
  heights(after(ms, false)).forEach((at, i) => expect(at).toBeCloseTo(expected[i]!, 9));
});

test.each([
  [0, 0.75, 0, 'M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 31A30.25 30.25 0 0 1 31 0.75L34 0.75L164 0.75L356 0.75A30.25 30.25 0 0 1 386.25 31L386.25 31A30.25 30.25 0 0 1 356 61.25Z'],
  [60, 0.5, 0, 'M31 61.5A30.5 30.5 0 0 1 0.5 31L0.5 7.2A30.5 30.5 0 0 1 9.64 -14.57L31.96 -36.47A7 7 0 0 1 36.86 -38.48L163.22 -38.48A14 14 0 0 1 165.43 -38.3L360.82 -7.06A30.5 30.5 0 0 1 386.5 23.06L386.5 31A30.5 30.5 0 0 1 356 61.5Z'],
  [110, 0.75, 0, 'M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 -21.3A30.25 30.25 0 0 1 5.56 -37.67L31.93 -78.67A7 7 0 0 1 37.82 -81.88L172.3 -81.88A14 14 0 0 1 176.27 -81.31L364.57 -25.67A30.25 30.25 0 0 1 386.25 3.34L386.25 31A30.25 30.25 0 0 1 356 61.25Z'],
  [170, 0, 3, 'M31 65A31 31 0 0 1 0 34L0 -59.37A31 31 0 0 1 6.3 -78.1L31.9 -111.86A7 7 0 0 1 37.48 -114.63L223.44 -114.63A14 14 0 0 1 228.6 -113.65L367.41 -58.72A31 31 0 0 1 387 -29.89L387 34A31 31 0 0 1 356 65Z'],
  [250, 1.5, 1, 'M31 61.5A29.5 29.5 0 0 1 1.5 32L1.5 -97.45A29.5 29.5 0 0 1 14.66 -122.01L32.24 -133.7A7 7 0 0 1 36.12 -134.88L308.22 -134.88A14 14 0 0 1 314.75 -133.26L369.77 -104.22A29.5 29.5 0 0 1 385.5 -78.13L385.5 32A29.5 29.5 0 0 1 356 61.5Z'],
  [650, 0.75, 0, 'M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 -111.02A30.25 30.25 0 0 1 31.07 -141.27L33.99 -141.26L355.23 -141.26L355.9 -141.27A30.25 30.25 0 0 1 386.25 -111.02L386.25 31A30.25 30.25 0 0 1 356 61.25Z'],
])('its outline, %d', (ms, inset, down, expected) => {
  expect(outline(after(ms), SIZE, inset, down)).toBe(expected);
});

test('a box that is lower than usual keeps its own corners', () => {
  expect(corners(outline(peakAt(1), { ...SIZE, height: 50 }, 0))).toEqual([25, 25, 25, 25]);
});

/** The radius of each corner, from the lower left one on, all around. */
const corners = (path: string): number[] => [...path.matchAll(/A([\d.]+)/g)].map(([, radius]) => Number(radius));

test('with several lines it begins as round as the closed box is, and only the upper corners change', () => {
  const tall = { ...SIZE, height: 102 };
  expect(corners(outline(peakAt(0), tall, 0))).toEqual([51, 51, 51, 51]);
  expect(corners(outline(peakAt(1), tall, 0))).toEqual([51, 31, 31, 51]);
  // The tag begins within the curve of the corner then. The peak begins where the curve ends.
  expect(outline(peakAt(0), tall, 0)).toBe('M51 102A51 51 0 0 1 0 51L0 51A51 51 0 0 1 51 0L51 0L164 0L336 0A51 51 0 0 1 387 51L387 51A51 51 0 0 1 336 102Z');
});

test('with five lines, both upper corners get as round as with one line in the first part of the way, as on Android', () => {
  const at = [0, 16, 33, 50, 80, 300].map((ms) => corners(outline(after(ms), { ...SIZE, height: 142 }, 0)));
  expect(at.map((all) => [all[1], all.at(-2)].map((one) => Math.round(one! * 10) / 10))).toEqual([[71, 71], [69.8, 69.8], [59.2, 59.2], [39.7, 39.7], [31, 31], [31, 31]]);
});

test.each([82, 142, 242])('no corner jumps when the box begins to open, with a field that is %d high', (height) => {
  const tall = { ...SIZE, height };
  // The two upper ones: the second one, and the last but one.
  const upper = (ms: number): [number, number] => {
    const all = corners(outline(after(ms), tall, 0));
    return [all[1]!, all.at(-2)!];
  };
  let last = upper(0);
  expect(last).toEqual([height / 2, height / 2]);
  for (let ms = 1; ms <= 300; ms++) {
    const now = upper(ms);
    // They only get less round, and a little at a time.
    for (const i of [0, 1] as const) expect(last[i] - now[i], `${ms}`).toBeWithin(-0.2, height / 40);
    last = now;
  }
  expect(last).toEqual([31, 31]);
});

test('what stands on the line rides along with it, on the summit and on both slopes', () => {
  // Closed it lies on the line, and open on the upper edge, wherever it stands.
  for (const x of [10, 34, 100, 290, 380]) expect([heightAt(x, peakAt(0), SIZE), heightAt(x, peakAt(1), SIZE)]).toEqual([0, 142]);
  const peak = after(100);
  const { tag, left, right } = peak;
  // On the tag that pulls the line up, and beside it.
  expect(heightAt(100, peak, SIZE)).toBeCloseTo(142 * tag.at, 6);
  expect(heightAt(0, peak, SIZE)).toBeCloseTo(142 * left.at, 6);
  expect(heightAt(17, peak, SIZE)).toBeCloseTo((142 * (left.at + tag.at)) / 2, 6);
  expect(heightAt(387, peak, SIZE)).toBeCloseTo(142 * right.at, 6);
  // From the left to the right it goes up once and down once, and nowhere it jumps.
  const line = Array.from({ length: 388 }, (_, x) => heightAt(x, peak, SIZE));
  const highest = line.indexOf(Math.max(...line));
  for (const [x, high] of line.entries()) if (x > 0) expect(x <= highest ? high >= line[x - 1]! : high <= line[x - 1]! + 1e-9, `${x}`).toBe(true);
  expect(Math.max(...line.map((high, x) => Math.abs(high - (line[x - 1] ?? high))))).toBeLessThan(2);
});

// In the last one, the tag has only a number and ends within the curve of the corner.
test.each([[62, 130], [102, 130], [142, 130], [242, 44]])('from the left to the right it never turns back, with a field that is %d high', (height, tagWidth) => {
  for (const open of [true, false]) {
    for (let ms = 0; ms <= 600; ms += 4) {
      const path = outline(after(ms, open), { ...SIZE, height, tagWidth }, 0.75);
      // The points from the lower left corner up and over the box, to the right side.
      const across = [...path.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 0 [01] )(-?[\d.]+) -?[\d.]+/g)].map(([, x]) => Number(x)).slice(1, -2);
      for (const [i, x] of across.entries()) expect(x, `${ms}: ${path}`).toBeGreaterThanOrEqual((across[i - 1] ?? 0) - 0.02);
    }
  }
});

test('its sides are straight at every moment, and it never leaves its width', () => {
  for (let ms = 0; ms <= 600; ms += 10) {
    for (const open of [true, false]) {
      const path = outline(after(ms, open), SIZE, 0.75);
      expect(path).toMatch(/^M[-\d. ]+(?:[LA][-\d. ]+)+Z$/);
      const across = [...path.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 0 [01] )(-?[\d.]+) -?[\d.]+/g)].map(([, x]) => Number(x));
      expect(Math.min(...across)).toBeGreaterThanOrEqual(0.75);
      expect(Math.max(...across)).toBeLessThanOrEqual(386.25);
    }
  }
});
