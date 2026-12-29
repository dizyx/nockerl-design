/**
 * lineMoment.ts: one moment of the cyan line of the message box, with the tags on it and what opens out of it. What moves,
 * one step further, and how it is drawn. MessageLine renders the pieces and says what is wanted, and nothing here knows
 * of React.
 */
import { heightAt, movePeak, outline, peakAt, type BoxSize, type Peak } from '../peak.js';
import { isStill, pull, rises, type Moving, type Spring } from '../spring.js';

/** Something that can come and go. */
export interface Kept<T> {
  item: T;
  /** It is no longer wanted, and is on its way out. */
  gone: boolean;
}

/** What is seen after a change. What is gone keeps its place until it has really gone. */
export function keepGone<T extends { id: string }>(seen: Kept<T>[], wanted: T[]): Kept<T>[] {
  const next: Kept<T>[] = wanted.map((item) => ({ item, gone: false }));
  const at = (id: string): number => next.findIndex(({ item }) => item.id === id);
  seen.forEach(({ item }, i) => {
    if (at(item.id) >= 0) return;
    const before = seen.slice(0, i).reverse().find((one) => at(one.item.id) >= 0);
    next.splice(before ? at(before.item.id) + 1 : 0, 0, { item, gone: true });
  });
  return next;
}

/** What it is on its way to. */
export interface Wanted {
  /** The tag for which the box is open. */
  open: string | undefined;
  tags: Kept<{ id: string; words?: string | undefined; time?: string | undefined }>[];
  rows: Kept<{ id: string }>[];
}

/** How much of its height a row has. One that comes or goes fades, and one that shows more words does not. */
export type Part = Moving & { fades: boolean };

/** How wide a tag is: with its words alone, and what the time behind them adds. */
interface Width<T> {
  words: T;
  time: T;
}

export interface Moment {
  peak: Peak;
  /** The tag that pulls the line up, or that has done it last. */
  puller: string | undefined;
  /** How much of each tag has come out of the line, and how much of its height each row has. Only of the ones that move. */
  tags: Map<string, Moving>;
  rows: Map<string, Part>;
  /** How wide each tag is right now. So "Stop" grows when it becomes "Stopping", and does not jump. */
  widths: Map<string, Width<Moving>>;
}

export const momentAt = ({ open }: Wanted): Moment => ({ peak: peakAt(open ? 1 : 0), puller: open, tags: new Map(), rows: new Map(), widths: new Map() });

/** What a moment has to know of the page to go on. */
export interface Drawn {
  /** How high the open box is above the row. */
  lift: number;
  /** How wide each tag has to be for what it says now. */
  widths: Map<string, Width<number>>;
}

/** Free above the first row, and how high a row is with one line of words. */
const [TOP, ROW] = [10, 44];
/** So many rows are seen at once. Half of the next one shows that there are more. */
const MOST = 5.5;
/** Where the first tag begins, where "Stop" ends, and how high all of them are. */
const [FROM_LEFT, FROM_RIGHT, TAG_HIGH] = [34, 62, 22];
const BETWEEN_TAGS = 8;
/** In a tag: free at both of its ends and before the time, and how much wider it is with an arrow in the place of the time. */
const [ENDS, BEFORE_TIME, WITH_ARROW] = [11, 9, 23];

/** A row, or a tag, comes and goes. */
const COMES: Spring = { stiffness: 300, damping: 0.92 };
const GOES: Spring = { stiffness: 420, damping: 1 };

/** One thousandth of a second further, from what was drawn last. It says whether everything has come to rest. */
export function moveOn(moment: Moment, { open, tags, rows }: Wanted, { lift, widths }: Drawn): boolean {
  const { peak, puller } = moment;
  movePeak(peak, open !== undefined);
  const still = [peak.tag, peak.left, peak.right].map((one) => isStill(one, open ? 1 : 0, Math.max(lift, ROW)));
  const move = (one: Moving | undefined, gone: boolean, pixels: number): void => {
    if (!one) return;
    pull(one, gone ? 0 : 1, gone ? GOES : COMES);
    still.push(isStill(one, gone ? 0 : 1, pixels));
  };
  for (const { item, gone } of rows) move(moment.rows.get(item.id), gone, ROW);
  for (const { item, gone } of tags) {
    // When the tag goes for which the box is open, the box closes first, and the tag goes after it.
    if (gone && item.id === puller && peak.tag.at >= 0.05) still.push(false);
    else move(moment.tags.get(item.id), gone, 2 * TAG_HIGH);
  }
  for (const [id, to] of widths) {
    const now = moment.widths.get(id)!;
    for (const one of ['words', 'time'] as const) {
      pull(now[one], to[one], COMES);
      still.push(isStill(now[one], to[one], 1));
    }
  }
  return still.every(Boolean);
}

/** The most that may stand above the row. The whole box is never higher than half of the window. */
const mostHigh = (row: number): number => Math.max(TOP + ROW, Math.min(TOP + MOST * ROW, (window.visualViewport?.height ?? window.innerHeight) / 2 - row));

/** With its fractions, and without what the app does around it, like making everything smaller. What is not shown has no width. */
const sizeOf = (element: Element, side: 'width' | 'height'): number => parseFloat(getComputedStyle(element)[side]) || 0;

const find = <T extends Element = HTMLElement>(name: string, within: Element): T | null => within.querySelector<T>(`.nk-ci-${name}`);

/** All tags, and how wide they have to be for what they say. While something moves, their words take as much room as they want, so that is measured then. */
function measured(host: HTMLElement) {
  host.setAttribute('data-moves', '');
  return [...host.querySelectorAll<HTMLElement>('.nk-ci-tag')].map((tag) => {
    const first = tag.firstElementChild as HTMLElement;
    const time = find('tag__words', tag) && find('tag__time', tag);
    const long = time ? sizeOf(time, 'width') : 0;
    const width: Width<number> = { words: 2 * ENDS + sizeOf(first, 'width'), time: long && BEFORE_TIME + long };
    return { tag, first, time, arrow: find('tag__arrow', tag), id: tag.dataset['tag']!, gone: tag.hasAttribute('inert'), onRight: tag.parentElement!.classList.contains('nk-ci-line__right'), width };
  });
}

/**
 * Gives the tags less to say as long as they have no room beside each other. First the time goes, and then all words
 * but the number: "2 running" is a dot and "2". Words without a number end with "…". "Stop" always keeps its word. It says
 * whether a tag has another width now.
 */
export function fit(host: HTMLElement, { open }: Wanted, { widths }: Moment): boolean {
  // What is not shown has no width. It is measured when it is.
  if (sizeOf(host, 'width') === 0) return false;
  const room = sizeOf(host, 'width') - FROM_LEFT;
  let tags = measured(host);
  for (const { first } of tags) first.style.removeProperty('--nk-ci-most');
  let [stay, tooWide] = [tags, 0];
  for (const tight of ['', 'no-time', 'number']) {
    host.dataset['tight'] = tight;
    tags = measured(host);
    // Only the ones that stay need room.
    stay = tags.filter(({ gone }) => !gone);
    const wide = stay.reduce((sum, { id, width: { words, time } }) => sum + words + (id === open ? WITH_ARROW : time) + BETWEEN_TAGS, -BETWEEN_TAGS);
    tooWide = wide + (stay.some(({ onRight }) => onRight) ? FROM_RIGHT : FROM_LEFT) - room;
    if (tooWide <= 0) break;
  }
  if (tooWide > 0 && stay.length > 0) {
    const { first } = stay.reduce((longest, one) => (one.width.words > longest.width.words ? one : longest));
    first.style.setProperty('--nk-ci-most', `${Math.max(0, sizeOf(first, 'width') - tooWide)}px`);
    tags = measured(host);
  }
  return tags.some(({ id, width }) => {
    const now = widths.get(id);
    return now && Math.abs(now.words.at - width.words) + Math.abs(now.time.at - width.time) >= 1;
  });
}

/** Draws one moment. At rest, the style sheet puts everything into its place that does not depend on how high the box is. */
export function draw(host: HTMLElement, { rows }: Wanted, moment: Moment, rests: boolean): Drawn {
  const { peak, puller, tags: came, rows: parts } = moment;
  // Without a tag there is nothing to draw, unless the last one has just gone.
  if (!find('tag', host) && !host.hasAttribute('data-moves')) return { lift: 0, widths: new Map() };

  // First everything is read, and then everything is written. Otherwise the browser measures the page again for each piece.
  const all = measured(host);
  const widths = new Map(all.map(({ id, width }) => [id, width]));
  // One that has just come has its width at once, and at rest all of them have it.
  for (const [id, { words, time }] of widths) if (rests || !moment.widths.has(id)) moment.widths.set(id, { words: { at: words, speed: 0 }, time: { at: time, speed: 0 } });
  const size = { width: sizeOf(host, 'width'), height: sizeOf(host, 'height') };
  // A browser makes an edge as wide as whole pixels of the screen allow. The drawing has to have the same width, or the line would change when it opens.
  const line = parseFloat(getComputedStyle(host.querySelector('.nk-ci')!).borderTopWidth) || 1.5;
  const items = [...host.querySelectorAll<HTMLElement>('.nk-ci-line__item')];
  const heights = items.map((item) => (item.firstElementChild as HTMLElement).offsetHeight);
  const above = [...host.parentElement!.children].filter((other): other is HTMLElement => other !== host && other instanceof HTMLElement && other.tagName !== 'STYLE');

  // The rows.
  const part = (i: number): number => Math.max(0, parts.get(rows[i]!.item.id)?.at ?? 1);
  const full = heights.reduce((sum, high, i) => sum + high * part(i), TOP);
  const lift = items.length > 0 ? Math.min(full, mostHigh(size.height)) : 0;
  let highest = 0;
  items.forEach((item, i) => {
    const fades = parts.get(rows[i]!.item.id)?.fades ?? false;
    // The words of a row are gone when it has half of its height. The line above it stays as long as something stands above that.
    Object.assign(item.style, rests ? { height: '', overflow: '', opacity: '' } : { height: `${heights[i]! * part(i)}px`, overflow: 'clip', opacity: fades ? `${rises(part(i), 0.45, 1)}` : '' });
    item.style.setProperty('--nk-ci-hair', rests ? '' : `${Math.min(highest, part(i))}`);
    highest = Math.max(highest, part(i));
  });

  // The tags stand beside each other, and the ones at the right come last. Each one grows out of the line: first a dot, then a pill, and the words come
  // when they have room.
  let left = FROM_LEFT;
  let room = 0;
  const placed = all.map(({ id, onRight, width, ...rest }) => {
    const { words, time } = moment.widths.get(id)!;
    const out = Math.min(1, Math.max(0, came.get(id)?.at ?? 1));
    const up = id === puller ? Math.max(0, peak.tag.at) : 0;
    const grown = rises(out, 0.15, 0.95);
    // Closed, the time stands behind the words, and open an arrow does.
    const wide = TAG_HIGH + (words.at + time.at + (WITH_ARROW - time.at) * rises(up, 0.05, 0.85) - TAG_HIGH) * grown;
    // How far the time is away from the words. It hangs at the right end, and one sees it as soon as it does not lie on them any more.
    const apart = TAG_HIGH + (words.at + time.at - TAG_HIGH) * grown - width.words - width.time + BEFORE_TIME;
    const high = Math.max(line, TAG_HIGH * rises(out, 0, 0.6));
    const from = onRight ? size.width - FROM_RIGHT - wide : left;
    left += (wide + BETWEEN_TAGS) * rises(out);
    room = Math.max(room, high / 2 - (line / 2) * (1 - out));
    return { ...rest, id, out, up, wide, high, from, apart };
  });
  const puls = placed.find(({ id }) => id === puller) ?? { from: FROM_LEFT, wide: 0 };
  const box: BoxSize = { ...size, lift, tagLeft: puls.from, tagWidth: puls.wide };
  for (const { tag, id, out, up, wide, high, from, first, time, apart, arrow } of placed) {
    Object.assign(tag.style, rests ? { width: '', height: '', left: '', top: '', visibility: '' } : { width: `${wide}px`, height: `${high}px`, left: `${from}px`, top: `${(line / 2) * (1 - out) - high / 2}px`, visibility: out < 0.01 ? 'hidden' : 'visible' });
    const rides = id === puller ? lift * peak.tag.at : heightAt(from + wide / 2, peak, box);
    tag.style.transform = rides ? `translateY(${-rides}px)` : '';
    first.style.opacity = rests ? '' : `${rises(out, 0.6, 1)}`;
    if (time) time.style.opacity = rests ? '' : `${(1 - rises(up, 0.02, 0.3)) * rises(apart, 0, BEFORE_TIME)}`;
    if (arrow) arrow.style.opacity = rests ? '' : `${rises(up, 0.55, 0.95)}`;
  }

  // What stands above the box makes room for the upper half of the tags, and goes up with the highest place of the line, so it never lies on it.
  host.style.marginTop = rests || above.length === 0 ? '' : `${room}px`;
  for (const other of above) other.style.transform = lift && peak.tag.at ? `translateY(${-lift * peak.tag.at}px)` : '';

  host.toggleAttribute('data-moves', !rests);
  if (items.length === 0) return { lift, widths };
  const low = Math.min(peak.tag.at, peak.left.at, peak.right.at);
  // A little more than the list, because the box goes a little too far when it opens.
  find('line__slot', host)!.style.height = `${lift + 6}px`;
  Object.assign(find('line__list', host)!.style, { height: `${lift}px`, overflowY: rests && full > lift ? 'auto' : '', transform: rests ? '' : `translateY(${(1 - low) * lift}px)` });
  find('line__above', host)!.style.opacity = rests ? '' : `${rises(low, 0.01, 0.16)}`;
  const shape = (name: string, path: string): void => find(`line__${name}`, host)!.setAttribute('d', path);
  shape('shadow', outline(peak, box, 0));
  shape('ground', outline(peak, box, 0.5));
  shape('light', outline(peak, box, line) + outline(peak, box, line, 1));
  shape('edge', outline(peak, box, line / 2));
  find('line__edge', host)!.style.strokeWidth = `${line}px`;
  return { lift, widths };
}
