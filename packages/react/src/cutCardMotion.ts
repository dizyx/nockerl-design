/**
 * cutCardMotion.ts: geometry and spring physics for `NockerlCutCard`.
 *
 * One angle (3 degrees) sets the slanted cut everywhere. Below 980 wide the parts stack below each
 * other; from 980 on they stand beside each other. Strip resizing and stacked translation run on a
 * critically damped spring (~0.46s), stacked rotation on a lightly underdamped spring (damping 0.55,
 * ~0.7s) with the sign trailing 60ms behind the name, and side-by-side translation + rotation move
 * together on a gentler spring (damping 0.82, ~0.62s).
 */
import { STRIP_GAP, slantedCut } from './slantedStrips.js';
import { isStill, pull, rises, type Moving, type Spring } from './spring.js';

/** Own width at which parts switch from stacked to side-by-side. */
export const CUT_AT_THE_SIDE = 980;
/** Slant angle everywhere, 3 degrees in radians. */
export const CUT_ANGLE = (3 * Math.PI) / 180;
/** Minimum height when parts stand beside each other. */
export const CUT_BESIDE_HIGH = 500;
/** Minimum head height when stacked, and when side-by-side. */
export const CUT_HEAD_STACK = 96;
export const CUT_HEAD_BESIDE = 108;
/** Minimum closed strip height (plus cut) when stacked. */
export const CUT_LEAST_STACK = 74;
/** Closed strip width when side-by-side and another part is open. */
export const CUT_CLOSED_BESIDE = 104;
/** Breathing room below open content when side-by-side. */
export const CUT_BOTTOM_BESIDE = 34;
/** Sign box size (48px). */
export const CUT_SIGN_SIZE = 48;

/** Strip resize & stacked head translation: matches ~0.46s cubic-bezier(.3, 0, .1, 1) with no overshoot. */
export const CUT_GOES: Spring = { stiffness: 260, damping: 1.0 };
/** Stacked name/sign rotation: damping 0.55, settles in ~0.7s with a gentle overshoot. */
export const CUT_TURNS: Spring = { stiffness: 205, damping: 0.55 };
/** Side-by-side name/sign translation + rotation: damping 0.82, settles in ~0.62s. */
export const CUT_LAYS: Spring = { stiffness: 172, damping: 0.82 };

/** Sign rotation trails the name by 60ms in stacked mode, like something hanging on a nail. */
export const CUT_SIGN_DELAY_MS = 60;
/** Open content waits 120ms, then fades in over 360ms; closing content fades out in 200ms. */
export const CUT_COMES_WAIT_MS = 120;
export const CUT_COMES_MS = 360;
export const CUT_GOES_MS = 200;

export interface HeadPose {
  wx: number;
  wy: number;
  wr: number;
  sx: number;
  sy: number;
  sr: number;
}

export interface StripLayoutInput {
  index: number;
  count: number;
  isBeside: boolean;
  isOpen: boolean;
  isRtl: boolean;
  wide: number;
  high: number;
  stripSize: number;
  cut: number;
  headHigh: number;
  wordsW: number;
  wordsH: number;
}

/** Cut depth for the card at `wide` pixels. */
export const cutDepthFor = (wide: number, isBeside: boolean): number =>
  slantedCut(CUT_ANGLE, isBeside ? CUT_BESIDE_HIGH : Math.max(1, wide));

/** How far a line comes down on a phone, where the card is 419 wide. The name of an open part has the right distance to it there. */
const CUT_ON_A_PHONE = cutDepthFor(419, false);
/**
 * By how much the head of an open part is lower than on a phone, so that its name keeps the distance to the line above it.
 * The wider the card, the further that line comes down at the side of the name. The first part has a straight edge above it,
 * and parts beside each other have their lines at the sides.
 */
export const cutHeadLower = (index: number, cut: number, isBeside: boolean): number =>
  isBeside || index === 0 ? 0 : Math.max(0, cut - CUT_ON_A_PHONE);

/**
 * Computes the target top-left translation (`wx, wy` for name; `sx, sy` for sign center) and
 * rotation in radians for one strip's name and sign.
 */
export function headPose({
  index,
  count,
  isBeside,
  isOpen,
  isRtl,
  wide,
  high,
  stripSize,
  cut,
  headHigh,
  wordsW,
  wordsH,
}: StripLayoutInput): HeadPose {
  const isFirst = index === 0;
  const isLast = index === count - 1;
  const halfH = wordsH / 2;

  if (isBeside) {
    const headY = headHigh / 2 + 2;
    if (isOpen) {
      const wx = isRtl ? stripSize - cut - 18 - wordsW : cut + 18;
      const sx = isRtl ? cut + 42 : stripSize - cut - 42;
      return { wx, wy: headY - halfH, wr: 0, sx, sy: headY, sr: 0 };
    }
    const lean = Math.atan(cut / Math.max(1, high));
    const middle = (y: number): number => {
      const left = isFirst ? 0 : cut * (1 - y / Math.max(1, high));
      const right = isLast ? stripSize : stripSize - (cut * y) / Math.max(1, high);
      return (left + right) / 2;
    };
    const baseY = high - 28;
    const midWord = middle(baseY);
    const midSign = middle(56);
    if (isRtl) {
      return {
        wx: stripSize - midWord - wordsW,
        wy: baseY - halfH,
        wr: Math.PI / 2 - lean,
        sx: stripSize - midSign,
        sy: 56,
        sr: -lean,
      };
    }
    return {
      wx: midWord,
      wy: baseY - halfH,
      wr: lean - Math.PI / 2,
      sx: midSign,
      sy: 56,
      sr: lean,
    };
  }

  if (isOpen) {
    const headY = (headHigh + cutHeadLower(index, cut, isBeside)) / 2 + 3;
    const wx = isRtl ? wide - 20 - wordsW : 20;
    const sx = isRtl ? 44 : wide - 44;
    return { wx, wy: headY - halfH, wr: 0, sx, sy: headY, sr: 0 };
  }

  const quarter = isFirst && isLast ? 0 : isFirst ? -cut / 4 : isLast ? cut / 4 : 0;
  const middle = stripSize / 2 + quarter;
  const risesSlope = cut / Math.max(1, wide);
  const angle = Math.atan(risesSlope);
  const wordY = middle + (wide / 2 - 20) * risesSlope;
  const signY = middle - (wide / 2 - 44) * risesSlope;
  if (isRtl) {
    return {
      wx: wide - 20 - wordsW,
      wy: wordY - halfH,
      wr: angle,
      sx: 44,
      sy: signY,
      sr: angle,
    };
  }
  return {
    wx: 20,
    wy: wordY - halfH,
    wr: -angle,
    sx: wide - 44,
    sy: signY,
    sr: -angle,
  };
}

/**
 * Pure layout sizing for stacked or side-by-side strips, used both for tests and for computing
 * targets before a spring transition.
 */
export function stripSizesFor({
  count,
  openIndex,
  isBeside,
  wide,
  roomHigh,
  openContentHigh,
  headHigh,
  leastStack,
}: {
  count: number;
  openIndex: number;
  isBeside: boolean;
  wide: number;
  roomHigh: number;
  openContentHigh: number;
  headHigh: number;
  leastStack: number;
}): { cut: number; cardHigh: number; sizes: number[] } {
  if (count === 0) return { cut: 0, cardHigh: 0, sizes: [] };
  const cut = cutDepthFor(wide, isBeside);
  const overlap = Math.max(0, cut - STRIP_GAP);
  if (isBeside) {
    const most = wide + (count - 1) * overlap;
    const closedCount = count - 1;
    const closedW = closedCount > 0 ? Math.min(CUT_CLOSED_BESIDE, Math.max(64, (most - 200) / closedCount)) : most;
    const openW = Math.max(200, most - closedCount * closedW);
    const equalW = most / count;
    const cardHigh = Math.max(CUT_BESIDE_HIGH, openIndex >= 0 ? headHigh + openContentHigh + CUT_BOTTOM_BESIDE : 0);
    const sizes = Array.from({ length: count }, (_, i) =>
      openIndex < 0 ? equalW : i === openIndex ? openW : closedW,
    );
    return { cut, cardHigh, sizes };
  }
  const least = leastStack + cut;
  const openH = openIndex >= 0 ? headHigh + openContentHigh + cut : 0;
  const most = Math.max(0, roomHigh) + (count - 1) * overlap;
  const closedCount = count - 1;
  const small =
    openIndex < 0
      ? Math.max(least, most / count)
      : closedCount > 0
        ? Math.max(least, (most - openH) / closedCount)
        : 0;
  const sizes = Array.from({ length: count }, (_, i) => (i === openIndex ? openH : small));
  const cardHigh = sizes.reduce((a, b) => a + b, 0) - (count - 1) * overlap;
  return { cut, cardHigh, sizes };
}

export interface StripMotion {
  size: Moving;
  wx: Moving;
  wy: Moving;
  wr: Moving;
  sx: Moving;
  sy: Moving;
  sr: Moving;
  signWait: number;
  /** Content opacity progress (0..1). */
  content: number;
  contentWait: number;
  /** Target state during this motion. */
  sizeTo: number;
  poseTo: HeadPose;
  isOpen: boolean;
  hasContent: boolean;
}

export const still = (at: number): Moving => ({ at, speed: 0 });

export function createStripMotion(size: number, pose: HeadPose, isOpen: boolean): StripMotion {
  return {
    size: still(size),
    wx: still(pose.wx),
    wy: still(pose.wy),
    wr: still(pose.wr),
    sx: still(pose.sx),
    sy: still(pose.sy),
    sr: still(pose.sr),
    signWait: 0,
    content: isOpen ? 1 : 0,
    contentWait: 0,
    sizeTo: size,
    poseTo: pose,
    isOpen,
    hasContent: isOpen,
  };
}

/** Advances one strip's springs and content fade by 1 millisecond. Returns whether it has come to rest. */
export function stepStripMotion(m: StripMotion, isBeside: boolean): boolean {
  const posSpring = isBeside ? CUT_LAYS : CUT_GOES;
  const rotSpring = isBeside ? CUT_LAYS : CUT_TURNS;

  pull(m.size, m.sizeTo, CUT_GOES);
  pull(m.wx, m.poseTo.wx, posSpring);
  pull(m.wy, m.poseTo.wy, posSpring);
  pull(m.wr, m.poseTo.wr, rotSpring);
  pull(m.sx, m.poseTo.sx, posSpring);
  pull(m.sy, m.poseTo.sy, posSpring);
  if (m.signWait > 0) {
    m.signWait -= 1;
  } else {
    pull(m.sr, m.poseTo.sr, rotSpring);
  }

  if (m.isOpen) {
    if (m.contentWait > 0) m.contentWait -= 1;
    else m.content = Math.min(1, m.content + 1 / CUT_COMES_MS);
  } else if (m.hasContent) {
    m.content = Math.max(0, m.content - 1 / CUT_GOES_MS);
  }

  const contentDone = m.isOpen ? m.content >= 1 : !m.hasContent || m.content <= 0;
  // Angle threshold scaled to ~120px lever arm so 0.002 rad (~0.1 deg) counts as still.
  const LEVER = 120;
  return (
    m.signWait === 0 &&
    contentDone &&
    isStill(m.size, m.sizeTo, 1) &&
    isStill(m.wx, m.poseTo.wx, 1) &&
    isStill(m.wy, m.poseTo.wy, 1) &&
    isStill(m.wr, m.poseTo.wr, LEVER) &&
    isStill(m.sx, m.poseTo.sx, 1) &&
    isStill(m.sy, m.poseTo.sy, 1) &&
    isStill(m.sr, m.poseTo.sr, LEVER)
  );
}

/** Smoothly eased opacity for opening or closing content. */
export const contentOpacity = (progress: number): number => rises(progress, 0, 1);
