/**
 * filterShape.ts: what the filter at the lower edge of a page looks like in each moment. At rest it is a pill, and open it is a card. In between it is a
 * mountain that comes out of the upper edge of the pill: its tip rises first, then its shoulders, then the corners of the card.
 *
 * It always has the same seven corners. While it moves, it is made of eleven flat triangles between them, and at rest it is one even ground.
 *
 * Everything here is in pixels. The middle of its lower edge is 0, 0, and up is negative, as in every drawing. Android has the same numbers, and both have
 * the same tests.
 */

/** So high the pill is. */
export const PILL_HIGH = 52;

/** Where its corners want to be. What is on both sides is given once, as how far it is away from the middle. */
export interface FilterForm {
  /** The two lower corners. */
  bottom: number;
  /** The two upper corners, and how high they are. */
  top: number;
  corner: number;
  /** The two shoulders between a corner and the tip, and how high they are. */
  shoulder: number;
  high: number;
  /** The tip. It begins where somebody has tapped, and that can be beside the middle. */
  tipX: number;
  tip: number;
  /** How round the four outer corners are. A tip and a shoulder never are. */
  radius: number;
}

export type FilterPoint = readonly [x: number, y: number];
/** From the lower left corner with the clock: lower left, upper left, shoulder, tip, shoulder, upper right, lower right. */
export type FilterCorners = readonly [FilterPoint, FilterPoint, FilterPoint, FilterPoint, FilterPoint, FilterPoint, FilterPoint];

/** One that is not higher than the corner lies on the upper edge, and has no slope down to it. */
const HIGHER = 0.01;

/**
 * The seven corners.
 *
 * A side never bends inwards. While a shoulder rises faster than the corner below it, that corner lies on the straight way down from the shoulder, or from
 * the tip. Otherwise the round end of the pill would stick out below it, like the foot of a bell.
 */
export function cornersOf({ bottom, top, corner, shoulder, high, tipX, tip }: Omit<FilterForm, 'radius'>): FilterCorners {
  const sideOf = (way: 1 | -1): [low: FilterPoint, corner: FilterPoint, shoulder: FilterPoint] => {
    const low = way * bottom;
    const beside: FilterPoint = [way * shoulder + tipX * 0.4, -high];
    /** Where the straight way from up there down to the lower corner is as high as the upper corner. */
    const onTheWay = ([x, y]: FilterPoint): number => low + (corner / -y) * (x - low);
    const all = [way * top, ...(high > corner + HIGHER ? [onTheWay(beside)] : []), ...(tip > corner + HIGHER ? [onTheWay([tipX, -tip])] : [])];
    return [[low, 0], [way * Math.max(...all.map((x) => way * x)), -corner], beside];
  };
  const [left, right] = [sideOf(-1), sideOf(1)];
  return [left[0], left[1], left[2], [tipX, -tip], right[2], right[1], right[0]];
}

/** All of them somewhere else. */
export const movedBy = (corners: FilterCorners, right: number, down: number): FilterCorners => corners.map(([x, y]): FilterPoint => [x + right, y + down]) as unknown as FilterCorners;

/** A round corner: where the round part begins, its middle, where it ends, and how round it is. */
interface Round {
  from: FilterPoint;
  middle: FilterPoint;
  to: FilterPoint;
  radius: number;
}

const IS_ROUND = [true, true, false, false, false, true, true];

/** All corners. One that is not round is the same point three times. A side that is too short for two round corners is shared by both. */
function roundsOf(corners: FilterCorners, radius: number): Round[] {
  return corners.map((at, i): Round => {
    if (!IS_ROUND[i] || radius <= 0) return { from: at, middle: at, to: at, radius: 0 };
    const last = corners.length - 1;
    const [before, after] = [i === 0 ? last : i - 1, i === last ? 0 : i + 1];
    const wayTo = (other: number): { x: number; y: number; room: number } => {
      const [x, y] = [corners[other]![0] - at[0], corners[other]![1] - at[1]];
      const long = Math.hypot(x, y) || 1;
      return { x: x / long, y: y / long, room: IS_ROUND[other] ? long / 2 : long };
    };
    const [back, on] = [wayTo(before), wayTo(after)];
    const cos = Math.min(0.999, Math.max(-0.999, back.x * on.x + back.y * on.y));
    const half = Math.acos(cos) / 2;
    const far = Math.min(radius / Math.tan(half), back.room, on.room);
    const its = far * Math.tan(half);
    // Its middle lies on the line that halves the corner.
    const [x, y] = [back.x + on.x, back.y + on.y];
    const deep = (its / Math.sin(half) - its) / (Math.hypot(x, y) || 1);
    return { from: [at[0] + back.x * far, at[1] + back.y * far], middle: [at[0] + x * deep, at[1] + y * deep], to: [at[0] + on.x * far, at[1] + on.y * far], radius: its };
  });
}

/** Not `-0`, because that is another text than `0`. */
const written = (value: number): string => `${Number(value.toFixed(2)) || 0}`;
const point = ([x, y]: FilterPoint): string => `${written(x)} ${written(y)}`;
const arc = (radius: number, to: FilterPoint): string => (radius > 0 ? `A${written(radius)} ${written(radius)} 0 0 1 ${point(to)}` : '');

/** The line around it. Only the four outer corners are round. */
export function outlineOf(corners: FilterCorners, radius: number): string {
  return `${roundsOf(corners, radius)
    .map((one, i) => `${i === 0 ? 'M' : 'L'}${point(one.from)}${arc(one.radius, one.to)}`)
    .join('')}Z`;
}

/** Three points inside, each as a part of the way from the left to the right, and from the lower edge to the upper one. */
const INSIDE: readonly FilterPoint[] = [
  [0.29, 0.52],
  [0.7, 0.62],
  [0.56, 0.2],
];

/** Each triangle: its three corners, and how much light falls on it, from 1 when it is turned to the light, to -1. From 0 to 6 they are the corners of the outline with the clock, and then the three inside. */
export const FILTER_TRIANGLES: readonly { corners: readonly [number, number, number]; light: number }[] = [
  { corners: [0, 1, 7], light: 0.42 },
  { corners: [1, 2, 7], light: 0.95 },
  { corners: [2, 3, 7], light: 0.6 },
  { corners: [3, 8, 7], light: 0.12 },
  { corners: [3, 4, 8], light: -0.35 },
  { corners: [4, 5, 8], light: 0.3 },
  { corners: [5, 6, 8], light: -0.85 },
  { corners: [6, 9, 8], light: -0.5 },
  { corners: [7, 8, 9], light: -0.12 },
  { corners: [0, 7, 9], light: 0.22 },
  { corners: [6, 0, 9], light: -0.68 },
];

/** The triangles, in the order of `FILTER_TRIANGLES`. At a round corner, a triangle ends on the round line and not beyond it, so nothing has to be cut off. */
export function trianglesOf(corners: FilterCorners, radius: number): string[] {
  const rounds = roundsOf(corners, radius);
  const [lowLeft, highLeft, , , , highRight, lowRight] = corners;
  const inside = INSIDE.map(([x, y]): FilterPoint => {
    const [low, high] = [lowLeft[0] + (lowRight[0] - lowLeft[0]) * x, [highLeft[0] + (highRight[0] - highLeft[0]) * x, highLeft[1] + (highRight[1] - highLeft[1]) * x] as const];
    return [low + (high[0] - low) * y, high[1] * y];
  });
  const at = (corner: number): FilterPoint => rounds[corner]?.middle ?? inside[corner - rounds.length]!;
  return FILTER_TRIANGLES.map(({ corners: [first, second, third] }) => {
    const [one, other] = [rounds[first], rounds[second]];
    // Between two neighbors, its side is the outline itself.
    const isOutside = one && other && second === (first + 1) % rounds.length;
    const side = isOutside ? `${arc(one.radius, one.to)}L${point(other.from)}${arc(other.radius, other.middle)}` : `L${point(at(second))}`;
    return `M${point(at(first))}${side}L${point(at(third))}Z`;
  });
}

/** Where something stands in the card: its middle beside the middle of the card, how far its lower edge is above the one of the card, and its size. */
export interface FilterBox {
  x: number;
  y: number;
  wide: number;
  high: number;
}

/** How high the outline is there. */
function highAt(corners: FilterCorners, x: number): number {
  let most = 0;
  for (let i = 1; i < corners.length; i++) {
    const [[fromX, fromY], [toX, toY]] = [corners[i - 1]!, corners[i]!];
    if (x < Math.min(fromX, toX) || x > Math.max(fromX, toX)) continue;
    most = Math.max(most, fromX === toX ? Math.max(-fromY, -toY) : -(fromY + ((toY - fromY) * (x - fromX)) / (toX - fromX)));
  }
  return most;
}

/** Something is all there when so much is free above it. */
const FREE_ABOVE = 10;

/**
 * How much one sees of something in the card, from 0 to 1. It comes as soon as the outline has gone over all of it, so nothing is ever seen beside the
 * mountain, and nothing has to be cut off.
 */
export function seenIn(corners: FilterCorners, { x, y, wide, high }: FilterBox): number {
  const above = Math.min(highAt(corners, x - wide / 2), highAt(corners, x + wide / 2)) - y - high;
  return Math.min(1, Math.max(0, above / FREE_ABOVE));
}
