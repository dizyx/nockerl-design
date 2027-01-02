/**
 * lineRoom.ts: how much room everything on the line of the message box needs, and what gives way when there is little of it. It
 * only measures and sets what the style sheets of the parts read. lineDrawing.ts puts everything into its place.
 */
import type { Moment, Wanted } from './lineMoment.js';

/** Free above what stands in the box, and how high a row of the list is with one line of words. */
export const [TOP, ROW] = [10, 44];
/** So many rows of the list are seen at once. Half of the next one shows that there are more. */
const MOST = 5.5;
/** Where the first tag begins, where "Stop" ends, how high all of them are, and how far they are apart. */
export const [FROM_LEFT, FROM_RIGHT, TAG_HIGH, BETWEEN_TAGS] = [34, 62, 22, 8];
/** In a tag: free at both of its ends and before the time, how much wider it is with an arrow in the place of the time or of the cross, and with a small cross. */
const ENDS = 11;
export const [BEFORE_TIME, WITH_ARROW] = [9, 23];
const WITH_CROSS = 19;
/** With less than this for its sign and its words, a tag shows only its sign, which is so wide. */
const [LEAST, SIGN] = [52, 12];

/** With its fractions, and without what the app does around it, like making everything smaller. What is not shown has no width. */
export const sizeOf = (element: Element, side: 'width' | 'height'): number => parseFloat(getComputedStyle(element)[side]) || 0;
export const find = <T extends Element = HTMLElement>(name: string, within: Element): T | null => within.querySelector<T>(`.nk-ci-${name}`);

/** How much one sees of the window, without the keyboard of a phone. */
const windowHigh = (): number => window.visualViewport?.height ?? window.innerHeight;
/** The most that a list or a notice may stand above the row. With it, the box is never higher than half of the window. A question has its room from `fitQuestion`. */
export const mostOf = (name: string, row: number): number => (name === 'question' ? Infinity : Math.max(TOP + ROW, Math.min(TOP + MOST * ROW, windowHigh() / 2 - row)));

/** How much higher the box is with what is open, as soon as it rests. A row that goes counts for nothing any more. */
export function heightOf(host: HTMLElement, { open, rows }: Wanted): number {
  const content = open && host.querySelector(`.nk-ci-line__content[data-content="${open}"]`);
  if (!content) return 0;
  const going = new Set(rows.filter(({ gone }) => gone).map(({ item }) => item.id));
  const stay = [...content.querySelectorAll<HTMLElement>('.nk-ci-line__row')].filter((row) => !going.has(row.dataset['row']!));
  const all = stay.reduce((sum, row) => sum + (row.firstElementChild as HTMLElement).offsetHeight, TOP);
  return Math.min(all, mostOf(open, sizeOf(host, 'height')));
}

/** All tags, and how wide they have to be for what they say. While something moves, their words take as much room as they want, so that is measured then. */
export function measured(host: HTMLElement) {
  host.setAttribute('data-moves', '');
  return [...host.querySelectorAll<HTMLElement>('.nk-ci-tag')].map((tag) => {
    const first = tag.firstElementChild as HTMLElement;
    const [time, arrow, its] = [find('tag__words', tag) && find('tag__time', tag), find('tag__arrow', tag), find('tag__cross', tag)];
    // Of a notice that opens, the cross gives its place to the arrow, as the time of what still runs does.
    const [behind, cross] = arrow && its ? [its, null] : [time, its];
    const long = behind ? sizeOf(behind, 'width') : 0;
    const id = tag.dataset['tag']!;
    const signEl = id === 'plan' ? find('tag__sign', first) : null;
    return {
      tag,
      first,
      behind,
      arrow,
      cross,
      id,
      sign: signEl ? sizeOf(signEl, 'width') : SIGN,
      gone: tag.hasAttribute('inert'),
      onRight: tag.parentElement!.classList.contains('nk-ci-line__right'),
      hasRoom: host.dataset['tight'] !== 'none' || !first.dataset['number'],
      hasArrow: !tag.hasAttribute('data-no-arrow'),
      words: 2 * ENDS + sizeOf(first, 'width') + (cross ? WITH_CROSS : 0),
      time: behind === its && its ? WITH_CROSS : long && BEFORE_TIME + long,
    };
  });
}

/**
 * Gives the tags less to say as long as they have no room beside each other. First the time goes, then all words but the number:
 * "2 running" is a dot and "2". And then that goes, too. A question and "Stop" keep their words. When it is still too much, the longest
 * one ends with "…", like a notice. It says whether something has to move for all of that.
 */
export function fitTags(host: HTMLElement, { open }: Wanted, { peak, puller, shares, tags: came, widths, arrows }: Moment): boolean {
  const width = sizeOf(host, 'width');
  // What is not shown has no width. It is measured when it is.
  if (width === 0) return false;
  let tags = measured(host);
  const had = new Map(tags.map(({ id, hasRoom, hasArrow }) => [id, { hasRoom, hasArrow }]));
  for (const { first } of tags) first.style.removeProperty('--nk-ci-most');
  let [stay, tooWide] = [tags, 0];
  const overflow = (list: typeof tags, withArrow: boolean): number => {
    const wide = list.reduce((sum, { id, words, time }) => sum + words + Math.max(time, withArrow && id === open ? WITH_ARROW : 0) + BETWEEN_TAGS, -BETWEEN_TAGS);
    return FROM_LEFT + wide + (list.some(({ onRight }) => onRight) ? FROM_RIGHT : FROM_LEFT) - width;
  };
  // The tag for which the box is open never goes away.
  const tights: readonly string[] = open === 'running' ? ['', 'no-time', 'number'] : ['', 'no-time', 'number', 'none'];
  let baseTight = tights[0]!;
  for (const tight of tights) {
    host.dataset['tight'] = tight;
    baseTight = tight;
    tags = measured(host);
    stay = tags.filter(({ gone, hasRoom }) => !gone && hasRoom);
    tooWide = overflow(stay, false);
    if (tooWide <= 0) break;
  }
  const openTag = open ? stay.find(({ id, arrow }) => id === open && !!arrow) : undefined;
  let hasArrow = false;
  if (tooWide <= 0) {
    if (openTag) {
      // Only show the arrow when it fits without hiding a tag that stayed or shrinking another tag.
      const start = tights.indexOf(baseTight);
      const end = baseTight === 'none' ? tights.length : tights.indexOf('number') + 1;
      for (const tight of tights.slice(start, end)) {
        host.dataset['tight'] = tight;
        tags = measured(host);
        stay = tags.filter(({ gone, hasRoom }) => !gone && hasRoom);
        if (overflow(stay, true) <= 0) {
          hasArrow = true;
          break;
        }
      }
      if (!hasArrow) {
        host.dataset['tight'] = baseTight;
        tags = measured(host);
      }
    }
  } else {
    const shrunk = new Set<string>();
    while (tooWide > 0 && stay.length > 0) {
      const left = stay.filter(({ id }) => !shrunk.has(id) && !(id === 'running' && host.dataset['tight'] === 'number'));
      if (left.length === 0) break;
      const longest = left.reduce((most, one) => (one.words > most.words ? one : most));
      const most = sizeOf(longest.first, 'width') - tooWide;
      if (most >= LEAST && longest.id !== 'plan') {
        longest.first.style.setProperty('--nk-ci-most', `${most}px`);
        shrunk.add(longest.id);
      } else {
        // Still no room: a notice gives up its words first, then the plan shows only its sign, and then whatever is longest.
        const cut = left.find(({ id }) => id === 'notice') ?? left.find(({ id }) => id === 'plan') ?? longest;
        cut.first.style.setProperty('--nk-ci-most', `${cut.sign}px`);
        shrunk.add(cut.id);
      }
      tags = measured(host);
      stay = tags.filter(({ gone, hasRoom }) => !gone && hasRoom);
      tooWide = overflow(stay, false);
    }
    hasArrow = !!openTag && overflow(stay, true) <= 0;
  }
  for (const { tag, id } of tags) {
    if (id === open) tag.toggleAttribute('data-no-arrow', !hasArrow);
    else if ((id !== puller || peak.tag.at < 0.05) && !shares.has(id)) tag.removeAttribute('data-no-arrow');
  }
  tags = measured(host);

  let moves = false;
  for (const { id, gone, hasRoom, hasArrow: nowArrow, words, time } of tags) {
    const now = widths.get(id);
    if (now && Math.abs(now.words.at - words) + Math.abs(now.time.at - time) >= 1) moves = true;
    const was = had.get(id);
    const up = (shares.get(id)?.at ?? (id === puller ? 1 : 0)) * peak.tag.at;
    if (!gone && id === open && up >= 0.05 && was && was.hasArrow !== nowArrow) {
      if (!arrows.has(id)) arrows.set(id, { at: was.hasArrow ? 1 : 0, speed: 0 });
      moves = true;
    }
    if (gone || hasRoom === was?.hasRoom) continue;
    if (!came.has(id)) came.set(id, { at: hasRoom ? 0 : 1, speed: 0 });
    moves = true;
  }
  return moves;
}

/** The last place, down to `most`, where a line of words is cut through its middle. */
function throughALine(content: HTMLElement, most: number): number {
  const { top, height } = content.getBoundingClientRect();
  // An app can make everything smaller or larger.
  const scale = height / content.offsetHeight || 1;
  const texts = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let cut = 0;
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    for (const line of range.getClientRects()) {
      const middle = (line.top + line.height / 2 - top) / scale + content.scrollTop;
      if (line.height > 0 && middle <= most) cut = Math.max(cut, middle);
    }
  }
  return cut || most;
}

/**
 * What a question is about can be long. Then that scrolls, and the title and the answers are always in view. The whole box is never
 * higher than two thirds of the window, and the last line that has room is cut through its middle, so it is clear that there is more.
 */
export function fitQuestion(host: HTMLElement): void {
  const [question, content] = [find('ask', host), find('ask__content', host)];
  if (!question || !content) return;
  const most = Math.max(ROW, (windowHigh() * 2) / 3 - sizeOf(host, 'height') - TOP - (question.offsetHeight - content.offsetHeight));
  const isLong = content.scrollHeight > most;
  content.style.maxHeight = isLong ? `${throughALine(content, most)}px` : '';
  // Only what scrolls has to be reached with the keyboard.
  if (isLong) content.tabIndex = 0;
  else content.removeAttribute('tabindex');
}
