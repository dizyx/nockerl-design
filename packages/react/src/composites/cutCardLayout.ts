import {
  CUT_BESIDE_HIGH,
  CUT_CLOSED_BESIDE,
  CUT_HEAD_BESIDE,
  CUT_HEAD_STACK,
  CUT_LEAST_STACK,
  CUT_SIGN_SIZE,
  contentOpacity,
  cutDepthFor,
  headPose,
  type HeadPose,
  type StripMotion,
} from '../cutCardMotion.js';
import { STRIP_GAP } from '../slantedStrips.js';

export interface CutCardNodes {
  box: HTMLDivElement;
  strips: (HTMLElement | null)[];
  words: (HTMLSpanElement | null)[];
  signs: (HTMLSpanElement | null)[];
  rows: (HTMLDivElement | null)[];
}

export interface CutCardTargets {
  cut: number;
  cardHigh: number;
  sizes: number[];
  poses: HeadPose[];
  headHighs: number[];
  openIdx: number;
  openTop: number;
  openBottom: number;
  boxTop: number;
}

/** Applies exact resting flex/size styles and measures each strip's target size and head pose. */
export function measureCutCardTargets(
  nodes: CutCardNodes,
  partIds: readonly string[],
  open: string | null,
  isBeside: boolean,
  wide: number,
  isRtl: boolean,
): CutCardTargets | null {
  const { box } = nodes;
  if (wide <= 0) return null;
  const cut = cutDepthFor(wide, isBeside);
  box.style.setProperty('--cut', `${cut}px`);

  box.style.removeProperty('height');
  const openIdx = partIds.findIndex((id) => id === open);
  const count = partIds.length;
  const overlap = Math.max(0, cut - STRIP_GAP);
  const closedCount = Math.max(0, count - 1);
  const closedW = isBeside && closedCount > 0
    ? Math.min(CUT_CLOSED_BESIDE, Math.max(64, (wide + closedCount * overlap - 200) / closedCount))
    : CUT_CLOSED_BESIDE;
  const openBesideW = isBeside ? Math.max(200, wide + closedCount * overlap - closedCount * closedW) : 0;

  const headHighs: number[] = [];
  const wordSizes: { w: number; h: number }[] = [];

  for (let i = 0; i < count; i++) {
    const strip = nodes.strips[i];
    const words = nodes.words[i];
    const rows = nodes.rows[i];
    if (!strip || !words) {
      headHighs.push(isBeside ? CUT_HEAD_BESIDE : CUT_HEAD_STACK);
      wordSizes.push({ w: 0, h: 34 });
      continue;
    }
    const isOpen = i === openIdx;
    if (isBeside) {
      const maxW = isOpen
        ? Math.max(120, openBesideW - 2 * cut - 18 - 42 - CUT_SIGN_SIZE / 2 - 16)
        : Math.max(120, CUT_BESIDE_HIGH - 124);
      words.style.maxWidth = `${maxW}px`;
    } else {
      words.style.maxWidth = `${Math.max(80, wide - 104)}px`;
    }
    const w = words.offsetWidth;
    const h = words.offsetHeight || 34;
    wordSizes.push({ w, h });
    const headH = isBeside ? Math.max(CUT_HEAD_BESIDE, h + 44) : Math.max(CUT_HEAD_STACK, h + 32);
    headHighs.push(headH);
    strip.style.setProperty('--nk-cc-head', `${headH}px`);
    if (isBeside) {
      strip.style.removeProperty('height');
      strip.style.removeProperty('width');
      strip.style.removeProperty('flex');
      strip.style.removeProperty('min-height');
      if (openIdx >= 0 && !isOpen) strip.style.flex = `0 0 ${closedW}px`;
    } else {
      strip.style.removeProperty('width');
      strip.style.removeProperty('flex');
      if (!isOpen) strip.style.removeProperty('height');
      strip.style.minHeight = isOpen ? `${headH + cut}px` : `${Math.max(CUT_LEAST_STACK, h + 24) + cut}px`;
    }
    if (rows) {
      if (isBeside) {
        const innerW = Math.max(120, openBesideW - 2 * cut - 4);
        rows.style.width = `${innerW}px`;
      } else {
        rows.style.removeProperty('width');
      }
    }
  }

  let cardHigh: number;
  if (isBeside) {
    const openRows = openIdx >= 0 ? nodes.rows[openIdx] : null;
    const openHead = openIdx >= 0 ? headHighs[openIdx]! : CUT_HEAD_BESIDE;
    const rowsH = openRows ? openRows.offsetHeight : 0;
    cardHigh = Math.max(CUT_BESIDE_HIGH, openIdx >= 0 ? openHead + rowsH : 0);
    box.style.height = `${cardHigh}px`;
  } else {
    if (openIdx >= 0) {
      const openStrip = nodes.strips[openIdx];
      const openRows = nodes.rows[openIdx];
      const openHead = headHighs[openIdx]!;
      const rowsH = openRows ? openRows.offsetHeight : 0;
      if (openStrip) openStrip.style.height = `${openHead + rowsH}px`;
    }
    cardHigh = box.offsetHeight;
  }

  const sizes: number[] = [];
  const poses: HeadPose[] = [];
  const boxRect = box.getBoundingClientRect();
  let openTop = 0;
  let openBottom = 0;

  for (let i = 0; i < count; i++) {
    const strip = nodes.strips[i];
    const size = strip ? (isBeside ? strip.offsetWidth : strip.offsetHeight) : 0;
    sizes.push(size);
    if (i === openIdx && strip) {
      const sr = strip.getBoundingClientRect();
      openTop = sr.top;
      openBottom = sr.bottom;
    }
    const { w: wordsW, h: wordsH } = wordSizes[i]!;
    poses.push(
      headPose({
        index: i,
        count,
        isBeside,
        isOpen: i === openIdx,
        isRtl,
        wide,
        high: cardHigh,
        stripSize: size,
        cut,
        headHigh: headHighs[i]!,
        wordsW,
        wordsH,
      }),
    );
  }

  return { cut, cardHigh, sizes, poses, headHighs, openIdx, openTop, openBottom, boxTop: boxRect.top };
}

/** Paints current `StripMotion` values onto DOM elements. */
export function paintCutCard(
  nodes: CutCardNodes,
  partIds: readonly string[],
  motions: ReadonlyMap<string, StripMotion>,
  cardHighAt: number,
  isBeside: boolean,
  lockSizes: boolean,
): void {
  if (isBeside) nodes.box.style.height = `${Math.max(CUT_BESIDE_HIGH, cardHighAt)}px`;

  for (let i = 0; i < partIds.length; i++) {
    const m = motions.get(partIds[i]!);
    const strip = nodes.strips[i];
    const words = nodes.words[i];
    const sign = nodes.signs[i];
    const rows = nodes.rows[i];
    if (!m || !strip || !words || !sign) continue;

    if (lockSizes) {
      strip.style.flex = 'none';
      if (isBeside) strip.style.width = `${Math.max(1, m.size.at)}px`;
      else strip.style.height = `${Math.max(1, m.size.at)}px`;
    }
    words.style.translate = `${m.wx.at.toFixed(2)}px ${m.wy.at.toFixed(2)}px`;
    words.style.rotate = `${m.wr.at.toFixed(5)}rad`;
    sign.style.translate = `${(m.sx.at - CUT_SIGN_SIZE / 2).toFixed(2)}px ${(m.sy.at - CUT_SIGN_SIZE / 2).toFixed(2)}px`;
    sign.style.rotate = `${m.sr.at.toFixed(5)}rad`;
    if (rows) {
      rows.style.opacity = String(contentOpacity(m.content));
    }
  }
}
