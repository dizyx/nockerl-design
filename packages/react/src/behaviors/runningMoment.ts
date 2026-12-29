/**
 * runningMoment.ts: one moment of the message box with what still runs. What moves in it, one step further, and how it
 * is drawn. RunningBox renders the pieces and says what is wanted, and nothing here knows of React.
 */
import type { NockerlRunningJob } from './RunningJob.js';
import { movePeak, outline, peakAt, type Peak } from '../peak.js';
import { isStill, pull, rises, type Moving, type Spring } from '../spring.js';

export interface Row {
  job: NockerlRunningJob;
  /** It is no longer there, and its row closes up. */
  gone: boolean;
}

/** The rows after the jobs have changed. One that is gone keeps its place until its row has closed. */
export function rowsAfter(rows: Row[], jobs: NockerlRunningJob[]): Row[] {
  const next: Row[] = jobs.map((job) => ({ job, gone: false }));
  const at = (id: string): number => next.findIndex(({ job }) => job.id === id);
  rows.forEach(({ job }, i) => {
    if (at(job.id) >= 0) return;
    const before = rows.slice(0, i).reverse().find((one) => at(one.job.id) >= 0);
    next.splice(before ? at(before.job.id) + 1 : 0, 0, { job, gone: true });
  });
  return next;
}

/** What it is on its way to. */
export interface Wanted {
  open: boolean;
  /** Whether there is a job at all. Without one, there is no tag. */
  some: boolean;
  rows: Row[];
}

/** How much of its height a row has. One that comes or goes fades, and one that shows more words does not. */
export type Part = Moving & { fades: boolean };

export interface Moment {
  peak: Peak;
  /** How much of the tag has come out of the line. */
  tag: Moving;
  /** Only the ones that move. Every other row has its whole height. */
  rows: Map<string, Part>;
}

export const momentAt = ({ open, some }: Pick<Wanted, 'open' | 'some'>): Moment => ({ peak: peakAt(open ? 1 : 0), tag: { at: some ? 1 : 0, speed: 0 }, rows: new Map() });

/** Free above the first row, and how high a row is with one line of words. */
const [TOP, ROW] = [10, 44];
/** So many rows are seen at once. Half of the next one shows that there are more. */
const MOST = 5.5;
/** Where the tag begins, and how high it is. */
const [TAG_LEFT, TAG_HIGH] = [34, 22];
/** In the tag: free at both of its ends, before the time, and around the arrow that takes its place. */
const [ENDS, BEFORE_TIME, BEFORE_ARROW, ARROW, AFTER_ARROW] = [11, 9, 13, 12, 9];

/** A row, or the tag, comes and goes. */
const COMES: Spring = { stiffness: 300, damping: 0.92 };
const GOES: Spring = { stiffness: 420, damping: 1 };

/** One thousandth of a second further. It says whether everything has come to rest. `lift` is how high the list is. */
export function moveOn({ peak, tag, rows: parts }: Moment, { open, some, rows }: Wanted, lift: number): boolean {
  movePeak(peak, open);
  const still = [peak.tag, peak.left, peak.right].map((one) => isStill(one, open ? 1 : 0, Math.max(lift, ROW)));
  for (const { job, gone } of rows) {
    const part = parts.get(job.id);
    if (!part) continue;
    pull(part, gone ? 0 : 1, gone ? GOES : COMES);
    still.push(isStill(part, gone ? 0 : 1, ROW));
  }
  // When the last job goes, the box closes first, and the tag goes after it.
  if (some || peak.tag.at < 0.05) pull(tag, some ? 1 : 0, some ? COMES : GOES);
  return still.every(Boolean) && isStill(tag, some ? 1 : 0, 2 * TAG_HIGH);
}

/** The most that the list may be high. The box with the row below it is never higher than half of the window. */
const mostHigh = (below: number): number => Math.max(TOP + ROW, Math.min(TOP + MOST * ROW, (window.visualViewport?.height ?? window.innerHeight) / 2 - below));

/** With its fractions, and without what the app does around it, like making everything smaller. What is not shown has no width. */
const sizeOf = (element: Element, side: 'width' | 'height'): number => parseFloat(getComputedStyle(element)[side]) || 0;

/**
 * Draws one moment, and says how high the list is. At rest, the style sheet puts everything into its place that does not
 * depend on how high the list is.
 */
export function draw(host: HTMLElement, rows: Row[], { peak, tag, rows: parts }: Moment, rests: boolean): number {
  const one = <T extends Element = HTMLElement>(name: string): T | null => host.querySelector<T>(`.nk-run__${name}`);
  const button = one('tag');
  if (!button) return 0;
  button.toggleAttribute('data-moves', !rests);

  // First everything is read, and then everything is written. Otherwise the browser measures the page again for each piece.
  const size = { width: sizeOf(host, 'width'), height: sizeOf(host, 'height') };
  // A browser makes an edge as wide as whole pixels of the screen allow. The drawing has to have the same width, or the line would change when it opens.
  const line = parseFloat(getComputedStyle(host.querySelector('.nk-ci')!).borderTopWidth) || 1.5;
  const items = [...host.querySelectorAll<HTMLElement>('.nk-run__item')];
  const heights = items.map((item) => (item.firstElementChild as HTMLElement).offsetHeight);
  const first = button.firstElementChild as HTMLElement;
  const time = one('words') && one('time');
  const words = 2 * ENDS + sizeOf(first, 'width');
  // Closed, the time stands behind the words, and open an arrow does. It is never wider than the straight piece of the line.
  const [closed, open] = [words + (time ? BEFORE_TIME + sizeOf(time, 'width') : 0), words - ENDS + BEFORE_ARROW + ARROW + AFTER_ARROW].map((wide) => Math.min(wide, size.width - 2 * TAG_LEFT)) as [number, number];

  const part = (i: number): number => Math.max(0, parts.get(rows[i]!.job.id)?.at ?? 1);
  const all = heights.reduce((sum, high, i) => sum + high * part(i), TOP);
  const lift = Math.min(all, mostHigh(size.height));
  const low = Math.min(peak.tag.at, peak.left.at, peak.right.at);
  const came = Math.min(1, Math.max(0, tag.at));

  let above = 0;
  items.forEach((item, i) => {
    const fades = parts.get(rows[i]!.job.id)?.fades ?? false;
    // The words of a row are gone when it has half of its height. The line above it stays as long as something stands above that.
    const style = rests ? { height: '', overflow: '', opacity: '' } : { height: `${heights[i]! * part(i)}px`, overflow: 'clip', opacity: fades ? `${rises(part(i), 0.45, 1)}` : '' };
    Object.assign(item.style, style);
    item.style.setProperty('--nk-run-hair', rests ? '' : `${Math.min(above, part(i))}`);
    above = Math.max(above, part(i));
  });

  // It grows out of the line: first a dot, then a pill, and the words come last, when they have room.
  const wide = TAG_HIGH + (closed + (open - closed) * rises(peak.tag.at, 0.05, 0.85) - TAG_HIGH) * rises(came, 0.15, 0.95);
  const high = Math.max(line, TAG_HIGH * rises(came, 0, 0.6));
  // What stands above the box makes room for the upper half of it.
  host.style.marginTop = rests || !host.previousElementSibling ? '' : `${high / 2 - (line / 2) * (1 - came)}px`;
  Object.assign(button.style, rests ? { width: '', height: '', top: '', visibility: '' } : { width: `${wide}px`, height: `${high}px`, top: `${(line / 2) * (1 - came) - high / 2}px`, visibility: came < 0.01 ? 'hidden' : 'visible' });
  button.style.transform = items.length > 0 ? `translateY(${-lift * peak.tag.at}px)` : '';
  first.style.opacity = rests ? '' : `${rises(came, 0.6, 1)}`;
  if (time) time.style.opacity = rests ? '' : `${(1 - rises(peak.tag.at, 0.02, 0.3)) * rises(came, 0.86, 1)}`;
  one('arrow')!.style.opacity = rests ? '' : `${rises(peak.tag.at, 0.55, 0.95)}`;

  if (items.length === 0) return 0;
  // A little more than the list, because the box goes a little too far when it opens.
  one('slot')!.style.height = `${lift + 6}px`;
  Object.assign(one('list')!.style, { height: `${lift}px`, overflowY: rests && all > lift ? 'auto' : '', transform: rests ? '' : `translateY(${(1 - low) * lift}px)` });
  one('above')!.style.opacity = rests ? '' : `${rises(low, 0.01, 0.16)}`;
  const box = { ...size, lift, tagLeft: TAG_LEFT, tagWidth: wide };
  const shape = (name: string, path: string): void => one(name)!.setAttribute('d', path);
  shape('shadow', outline(peak, box, 0));
  shape('ground', outline(peak, box, 0.5));
  shape('light', outline(peak, box, line) + outline(peak, box, line, 1));
  shape('line', outline(peak, box, line / 2));
  one('line')!.style.strokeWidth = `${line}px`;
  return lift;
}
