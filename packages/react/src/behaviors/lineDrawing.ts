/**
 * lineDrawing.ts: how one moment of the line of the message box is drawn, with the tags on it and what stands in the box. MessageLine
 * renders the pieces, and at rest the style sheets put them into their places. Only what depends on how high the box is stands here
 * at rest, too.
 */
import { heightAt, outline, type BoxSize } from '../peak.js';
import { rises } from '../spring.js';
import type { Drawn, Moment } from './lineMoment.js';
import { BEFORE_TIME, BETWEEN_TAGS, find, FROM_LEFT, FROM_RIGHT, measured, mostOf, sizeOf, TAG_HIGH, TOP, WITH_ARROW } from './lineRoom.js';

export function draw(host: HTMLElement, moment: Moment, rests: boolean): Drawn {
  // Without a tag there is nothing to draw, unless the last one has just gone.
  if (!find('tag', host) && !host.hasAttribute('data-moves')) return { lift: 0, tags: new Map(), rows: new Map() };
  const { peak, puller, shares, widths, arrows } = moment;
  // At rest, nothing is on its way.
  if (rests) {
    for (const all of [shares, moment.tags, moment.rows, widths, arrows]) all.clear();
    for (const tag of host.querySelectorAll<HTMLElement>('.nk-ci-tag:not(.nk-ci-tag--open)')) tag.removeAttribute('data-no-arrow');
  }

  // First everything is read, and then everything is written. Otherwise the browser measures the page again for each piece.
  const tags = measured(host);
  // One that has just come has its width at once.
  for (const { id, words, time } of tags) if (!widths.has(id)) widths.set(id, { words: { at: words, speed: 0 }, time: { at: time, speed: 0 } });
  const size = { width: sizeOf(host, 'width'), height: sizeOf(host, 'height') };
  // A browser makes an edge as wide as whole pixels of the screen allow. The drawing has to have the same width, or the line would change when it opens.
  const line = parseFloat(getComputedStyle(host.querySelector('.nk-ci')!).borderTopWidth) || 1.5;
  const share = (id: string): number => Math.max(0, shares.get(id)?.at ?? (id === puller ? 1 : 0));
  const partOf = (row: string): number => Math.max(0, moment.rows.get(row)?.at ?? 1);
  const contents = [...host.querySelectorAll<HTMLElement>('.nk-ci-line__content')].map((content) => {
    const name = content.dataset['content']!;
    const rows = [...content.querySelectorAll<HTMLElement>('.nk-ci-line__row')].map((row) => ({ row, id: row.dataset['row']!, high: (row.firstElementChild as HTMLElement).offsetHeight }));
    const full = rows.reduce((sum, { id, high }) => sum + high * partOf(id), TOP);
    return { content, rows, full, high: Math.min(full, mostOf(name, size.height)), part: share(name) };
  });
  const above = [...host.parentElement!.children].filter((other): other is HTMLElement => other !== host && other instanceof HTMLElement && other.tagName !== 'STYLE');

  // The rows. While one content takes the place of another one, the box is as high as one sees of both.
  const lift = contents.reduce((sum, { high, part }) => sum + high * part, 0);
  for (const { rows } of contents) {
    let highest = 0;
    for (const { row, id, high } of rows) {
      const part = partOf(id);
      // The words of a row are gone when it has half of its height. The line above it stays as long as something stands above that.
      Object.assign(row.style, rests ? { height: '', overflow: '', opacity: '' } : { height: `${high * part}px`, overflow: 'clip', opacity: moment.rows.get(id)?.fades ? `${rises(part, 0.45, 1)}` : '' });
      row.style.setProperty('--nk-ci-hair', rests ? '' : `${Math.min(highest, part)}`);
      highest = Math.max(highest, part);
    }
  }

  // The tags stand beside each other, and the ones at the right come last. Each one grows out of the line: first a dot, then a pill, and the words come
  // when they have room.
  let left = FROM_LEFT;
  let room = 0;
  const placed = tags.map(({ id, onRight, hasRoom, hasArrow, words, time, ...rest }) => {
    const now = widths.get(id)!;
    const out = Math.min(1, Math.max(0, moment.tags.get(id)?.at ?? (hasRoom ? 1 : 0)));
    const up = share(id) * Math.max(0, peak.tag.at);
    const shown = up * Math.min(1, Math.max(0, arrows.get(id)?.at ?? (hasArrow ? 1 : 0)));
    const [closed, grown] = [now.words.at + now.time.at, rises(out, 0.15, 0.95)];
    // Closed, the time stands behind the words, and open an arrow does when it has room.
    const wide = TAG_HIGH + (closed + (WITH_ARROW - now.time.at) * rises(shown, 0.05, 0.85) - TAG_HIGH) * grown;
    // How far the time is away from the words. It hangs at the right end, and one sees it as soon as it does not lie on them any more.
    const apart = TAG_HIGH + (closed - TAG_HIGH) * grown - words - time + BEFORE_TIME;
    const high = Math.max(line, TAG_HIGH * rises(out, 0, 0.6));
    const from = onRight ? size.width - FROM_RIGHT - wide : left;
    // The next one makes room for it as soon as it is higher than the line.
    left += (wide + BETWEEN_TAGS) * rises(out, 0, 0.3);
    room = Math.max(room, high / 2 - (line / 2) * (1 - out));
    return { ...rest, out, shown, wide, high, from, apart, part: share(id) };
  });
  // The summit is as wide as the tag that pulls. While another one takes over, it goes over there.
  const together = placed.reduce((sum, { part }) => sum + part, 0) || 1;
  const middle = (what: 'from' | 'wide'): number => placed.reduce((sum, tag) => sum + tag[what] * tag.part, 0) / together;
  const box: BoxSize = { ...size, lift, tagLeft: middle('from'), tagWidth: middle('wide') };
  for (const { tag, first, behind, arrow, cross, out, shown, wide, high, from, apart } of placed) {
    Object.assign(tag.style, rests ? { width: '', height: '', left: '', top: '', visibility: '' } : { width: `${wide}px`, height: `${high}px`, left: `${from}px`, top: `${(line / 2) * (1 - out) - high / 2}px`, visibility: out < 0.01 ? 'hidden' : 'visible' });
    const rides = heightAt(from + wide / 2, peak, box);
    tag.style.transform = rides ? `translateY(${-rides}px)` : '';
    for (const words of [first, cross]) if (words) words.style.opacity = rests ? '' : `${rises(out, 0.6, 1)}`;
    if (behind) behind.style.opacity = rests ? '' : `${(1 - rises(shown, 0.02, 0.3)) * rises(apart, 0, BEFORE_TIME)}`;
    if (arrow) arrow.style.opacity = rests ? '' : `${rises(shown, 0.55, 0.95)}`;
  }

  // What stands above the box makes room for the upper half of the tags, and goes up with the highest place of the line, so it never lies on it.
  host.parentElement!.style.setProperty('--nk-ci-room', rests ? '' : `${room}px`);
  for (const other of above) other.style.transform = lift && peak.tag.at ? `translateY(${-lift * peak.tag.at}px)` : '';

  host.toggleAttribute('data-moves', !rests);
  if (contents.length > 0) {
    // What stands in the box hangs below the shoulder that is lower. It comes out behind the row where somebody writes.
    const low = Math.min(peak.tag.at, peak.left.at, peak.right.at);
    for (const { content, full, high, part } of contents)
      Object.assign(content.style, { height: `${high}px`, overflowY: (rests || (low >= 0.99 && shares.size === 0)) && full > high ? 'auto' : '', transform: rests ? '' : `translateY(${high - low * lift}px)`, opacity: shares.size > 0 ? `${rises(part, 0.5, 1)}` : '' });
    // A little more than that, because the box goes a little too far when it opens.
    find('line__slot', host)!.style.height = `${lift + 6}px`;
    find('line__above', host)!.style.opacity = rests ? '' : `${rises(low, 0.01, 0.16)}`;
    const shape = (name: string, path: string): void => find(`line__${name}`, host)!.setAttribute('d', path);
    shape('shadow', outline(peak, box, 0));
    shape('ground', outline(peak, box, 0.5));
    shape('light', outline(peak, box, line) + outline(peak, box, line, 1));
    shape('edge', outline(peak, box, line / 2));
    find('line__edge', host)!.style.strokeWidth = `${line}px`;
  }
  return { lift, tags: new Map(tags.map(({ id, words, time, hasRoom, hasArrow }) => [id, { words, time, hasRoom, hasArrow }])), rows: new Map(contents.flatMap(({ rows }) => rows.map(({ id, high }) => [id, high] as const))) };
}
