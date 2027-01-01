/**
 * useLineMovement.ts: moves the line of the message box to what is wanted, from where it is and with the speed that it has. So it can
 * turn around at any moment. When all of it has come to rest it calls `onRest`, and that takes away what is gone.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { play, wantsLessMotion } from '../spring.js';
import { draw } from './lineDrawing.js';
import { momentAt, moveOn, openFor, type Drawn, type Wanted } from './lineMoment.js';
import { fitQuestion, fitTags, heightOf } from './lineRoom.js';

const idsOf = (all: { item: { id: string } }[]): string[] => all.map(({ item }) => item.id);
/** What a change is worth a movement for: which one is open, and what stays. That the time of a job goes on is no reason. */
const keyOf = ({ open, tags, rows }: Wanted): string => JSON.stringify([open, ...[tags, rows].map((all) => idsOf(all.filter(({ gone }) => !gone)))]);

export function useLineMovement(host: RefObject<HTMLDivElement | null>, wanted: Wanted, onRest: () => void, onHeight: ((height: number) => void) | undefined): void {
  const moment = useRef(momentAt(wanted));
  const stop = useRef<(() => void) | undefined>(undefined);
  const now = useRef({ wanted, onRest, onHeight });
  /** Says how much higher the box gets, once for each height and at the beginning of the way there. */
  const told = useRef(0);
  const tell = useRef((): void => {
    const high = heightOf(host.current!, now.current.wanted);
    if (high === told.current) return;
    told.current = high;
    now.current.onHeight?.(high);
  }).current;
  const [rested, setRested] = useState(0);

  const go = useRef((): void => {
    const rest = (): void => {
      stop.current = undefined;
      moment.current = momentAt(now.current.wanted);
      now.current.onRest();
      // What is drawn stays until React has taken away what is gone.
      setRested((times) => times + 1);
    };
    stop.current?.();
    if (wantsLessMotion()) return rest();
    const picture = (): Drawn => draw(host.current!, moment.current, false);
    let drawn = picture();
    stop.current = play(
      () => moveOn(moment.current, now.current.wanted, drawn),
      () => void (drawn = picture()),
      rest,
    );
  }).current;

  const key = keyOf(wanted);
  const before = useRef({ key, wanted });
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { key, wanted };
    now.current = { wanted, onRest, onHeight };
    if (was.key === key) return;
    const { tags, rows } = moment.current;
    if (wanted.open) openFor(moment.current, wanted.open);
    // What comes grows out of nothing. When a content has only just come, all of its rows are there.
    for (const id of idsOf(wanted.tags)) if (!tags.has(id)) tags.set(id, { at: idsOf(was.wanted.tags).includes(id) ? 1 : 0, speed: 0 });
    for (const { item } of wanted.rows) if (!rows.has(item.id)) rows.set(item.id, { at: idsOf(was.wanted.rows).includes(item.id) || !idsOf(was.wanted.contents).includes(item.of) ? 1 : 0, speed: 0, fades: true });
    fitQuestion(host.current!);
    fitTags(host.current!, wanted, moment.current);
    tell();
    go();
  });
  useEffect(() => () => stop.current?.(), []);

  // At rest, the drawing follows whatever gets larger or smaller: the window, the field while somebody writes, a row that shows all of its words, another
  // question, and a tag whose font arrives.
  const pieces = [wanted.tags, wanted.contents, wanted.rows].map((all) => idsOf(all).join()).join(' ');
  const hasTags = wanted.tags.length > 0;
  /** Looks what has changed since the last time, and moves it there or draws it. `isNews` is for something that the app has said, like other words. */
  const look = useRef<(isNews: boolean) => void>(() => {});
  useLayoutEffect(() => {
    const box = host.current!;
    if (!stop.current) draw(box, moment.current, true);
    if (!hasTags) return;
    const heights = new Map<string, number>();
    let wide = box.offsetWidth;
    look.current = (isNews) => {
      // An app can hide its page for a moment. Then nothing in the box has a size, and it comes back as it was.
      if (box.getClientRects().length === 0) return;
      const sameWidth = wide === box.offsetWidth;
      wide = box.offsetWidth;
      let moves = false;
      if (!stop.current) {
        fitQuestion(box);
        moves = fitTags(box, now.current.wanted, moment.current) && isNews;
        tell();
      }
      box.querySelectorAll<HTMLElement>('.nk-ci-line__row').forEach((row) => {
        const id = row.dataset['row']!;
        const [was, high] = [heights.get(id), (row.firstElementChild as HTMLElement).offsetHeight];
        heights.set(id, high);
        if (stop.current || !sameWidth || !was || was === high) return;
        moment.current.rows.set(id, { at: was / high, speed: 0, fades: false });
        moves = true;
      });
      if (moves) go();
      else if (!stop.current) draw(box, moment.current, true);
    };
    const again = (): void => look.current(false);
    again();
    const sizes = new ResizeObserver(again);
    for (const part of [box, ...box.querySelectorAll('.nk-ci-tag, .nk-ci-line__row > :first-child, .nk-ci-ask__content > *')]) sizes.observe(part);
    const windows = [window, window.visualViewport].filter((one) => !!one);
    for (const one of windows) one.addEventListener('resize', again);
    return () => {
      look.current = () => {};
      sizes.disconnect();
      for (const one of windows) one.removeEventListener('resize', again);
    };
  }, [go, hasTags, host, pieces, rested, tell]);

  // A tag that says something else gets as wide as its words, and another question makes the box higher or lower. And what comes above the box while it is
  // open, like a picture, stands on the line, too. Unchanged content measures nothing.
  const words = JSON.stringify(wanted.tags.map(({ item }) => [item.words, item.time]));
  const said = useRef<{ words: string; watch: unknown; above: Element[] | undefined }>({ words, watch: wanted.watch, above: undefined });
  useLayoutEffect(() => {
    if (stop.current || !hasTags) return;
    const box = host.current!;
    const above = [...(box.parentElement?.children ?? [])].filter((one) => one !== box && one.tagName !== 'STYLE');
    const prev = said.current;
    const sameAbove = prev.above === undefined || (above.length === prev.above.length && above.every((one, i) => one === prev.above![i]));
    said.current = { words, watch: wanted.watch, above };
    if (prev.words === words && prev.watch === wanted.watch && sameAbove) return;
    look.current(true);
  });
}
