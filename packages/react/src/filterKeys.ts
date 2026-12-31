/** filterKeys.ts: where an arrow of the keyboard goes, from one thing in a row to the next one. */

/** Where something is, as the browser says it. */
export type KeyBox = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

const middleOf = ({ left, right }: KeyBox): number => (left + right) / 2;
/** Both stand in the same line. */
const isBeside = (one: KeyBox, other: KeyBox): boolean => Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > (one.bottom - one.top) / 2;

/**
 * The number of the one that comes next. Left and right go through a line, and at its end to the line before or after it. Up and down go to the nearest one
 * there. Home and End go to the first one and to the last one. Without an answer, the key is not for these, or nobody is there.
 */
export function nextStop(boxes: readonly KeyBox[], from: number, key: string, isMirrored = false): number | undefined {
  const own = boxes[from];
  if (!own) return;
  if (key === 'Home') return 0;
  if (key === 'End') return boxes.length - 1;
  const others = boxes.map((box, i) => ({ box, i, aside: middleOf(box) - middleOf(own) })).filter(({ i }) => i !== from);
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const way = key === 'ArrowRight' ? 1 : -1;
    const beside = others.filter(({ box, aside }) => isBeside(own, box) && aside * way > 0);
    if (beside.length > 0) return beside.reduce((one, other) => (Math.abs(other.aside) < Math.abs(one.aside) ? other : one)).i;
    const next = from + (isMirrored ? -way : way);
    return boxes[next] && !isBeside(own, boxes[next]) ? next : undefined;
  }
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return;
  const farTo = (box: KeyBox): number => (key === 'ArrowDown' ? box.top - own.top : own.top - box.top);
  const there = others.filter(({ box }) => farTo(box) > 0 && !isBeside(own, box));
  if (there.length === 0) return;
  // First the nearest line, and then whoever stands closest in it.
  const line = Math.min(...there.map(({ box }) => farTo(box)));
  const [first, ...more] = there.filter(({ box }) => farTo(box) - line < (own.bottom - own.top) / 2);
  return more.reduce((one, other) => (Math.abs(other.aside) < Math.abs(one.aside) ? other : one), first!).i;
}
