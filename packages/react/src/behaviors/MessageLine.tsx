/**
 * MessageLine is the cyan line at the upper edge of the message box, with the tags on it: what still runs, and "Stop"
 * while a reply is written. It is an inner part of NockerlChatInput, and it is not published.
 *
 * A tag can open. Then it pulls the line up, and the line becomes the edge of a box with whatever belongs to the tag. The
 * box opens over the page and pushes nothing away. So it stays as high as the row where somebody writes, and he can go
 * on writing. Closed and at rest, nothing is drawn here: the message box is the one that it always was, with tags on it.
 * For everything else lineMoment.ts has the movement, and this part renders the pieces.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { hasLayers, spend } from '../layers.js';
import { hasRing } from '../opening.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { spokenTime } from '../spokenTime.js';
import { play, wantsLessMotion } from '../spring.js';
import { draw, fit, keepGone, momentAt, moveOn, type Drawn, type Wanted } from './lineMoment.js';
import { LineTag, type LineTagProps } from './LineTag.js';
import { RunningJob, type NockerlRunningJob } from './RunningJob.js';

/** What still runs, also after the reply, and what comes later. */
export interface NockerlRunning {
  /** The words of the tag: "2 running". Leave them out when there are only timers, and the tag says just the time. */
  line?: string | undefined;
  /** When the next one goes on, ready to read: "3:30 PM". */
  time?: string | undefined;
  /** What stands in the list. Without any of them, there is no tag. */
  jobs: NockerlRunningJob[];
  /** Whether the list is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when somebody opens or closes the list, and when it closes because the last job is gone. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export interface MessageLineProps {
  running?: NockerlRunning | undefined;
  /** Shows "Stop" on the line. */
  onStop?: (() => void) | undefined;
  /** Somebody has stopped it, and it has not answered yet. */
  stopping?: boolean | undefined;
  /** The row where somebody writes. */
  children: ReactNode;
}

export const MESSAGE_LINE_STYLES = `
/* Without a tag, it is as if it were not there. */
.nk-ci-line--tagged { position: relative; isolation: isolate; }
/* What stands above the box stays as far away from the tags as it was from the box. */
.nk-ci-host > .nk-ci-line--tagged:not(:first-child) { margin-top: calc(var(--space-3) - var(--space-px)); }

/* While the box is open, one drawing has the ground, the edge, the light and the shadow of all of it. The edge of the row below it keeps its room. Its color would fade, so an empty picture hides it. */
.nk-ci-line.nk-ci-line--open > .nk-ci.nk-ci { position: relative; background: none; box-shadow: none; border-image: linear-gradient(transparent, transparent) 1; }
.nk-ci-line__draw { position: absolute; z-index: -1; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.nk-ci-line__draw--edge { z-index: 1; }
.nk-ci-line__shadow { transform: translateY(var(--elevation-level3)); fill: color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-level3) * 100%), transparent); }
.nk-ci-line__ground { fill: var(--color-chrome-surface); }
.nk-ci-line__light { fill: var(--color-surface-highlight); fill-rule: evenodd; }
.nk-ci-line__edge { fill: none; stroke: var(--color-accent-primary); stroke-linejoin: round; transition: stroke .12s var(--motion-easing-standard); }
.nk-ci-line:has(.nk-ci__field:focus) .nk-ci-line__edge { stroke: var(--color-accent-primary-hi); }

/* The list comes out behind the row where somebody writes. Nothing of it is seen below the upper edge of that row. */
.nk-ci-line__slot { position: absolute; left: 0; right: 0; bottom: 100%; overflow: clip; pointer-events: none; }
.nk-ci-line__list { box-sizing: border-box; position: absolute; left: calc(var(--space-2) + var(--space-0-5)); right: calc(var(--space-2) + var(--space-0-5)); bottom: 0; margin: 0; padding: calc(var(--space-2) + var(--space-0-5)) var(--space-2) 0; list-style: none; overflow: hidden; overscroll-behavior: contain; scrollbar-width: thin; pointer-events: auto; }
.nk-ci-line__item { position: relative; margin: 0; padding: 0; }
.nk-ci-line__item::before, .nk-ci-line__above { content: ""; position: absolute; top: 0; left: 0; right: 0; height: var(--space-px); background: var(--color-card-hairline); }
.nk-ci-line__item::before { opacity: var(--nk-ci-hair, 1); }
.nk-ci-line__item:first-child::before { opacity: var(--nk-ci-hair, 0); }
.nk-ci-line__above { left: calc(var(--space-4) + var(--space-0-5)); right: calc(var(--space-4) + var(--space-0-5)); }

/* What says something stands at the left, and "Stop" at the right, beside the round button. */
.nk-ci-line__left, .nk-ci-line__right { position: absolute; z-index: 2; top: calc(var(--space-px) - var(--space-3)); display: flex; gap: var(--space-2); }
.nk-ci-line__left { left: calc(var(--space-8) + var(--space-0-5)); }
.nk-ci-line__right { right: calc(var(--space-16) - var(--space-0-5)); }
/* While they move, each tag has a place of its own on the line. */
.nk-ci-line[data-moves] > :is(.nk-ci-line__left, .nk-ci-line__right) { display: contents; }
.nk-ci-line[data-moves] .nk-ci-tag { z-index: 2; }
@media (prefers-reduced-motion: reduce) { .nk-ci-line__edge { transition: none; } }
`;

const STOP = (
  <NockerlIcon>
    <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" />
  </NockerlIcon>
);

const idsOf = (all: { item: { id: string } }[]): string[] => all.map(({ item }) => item.id);
/** What a change is worth a movement for: which one is open, and what stays. That the time of a job goes on is no reason. */
const keyOf = ({ open, tags, rows }: Wanted): string => JSON.stringify([open, ...[tags, rows].map((all) => idsOf(all.filter(({ gone }) => !gone)))]);

/**
 * Moves the line to what is wanted, from where it is and with the speed that it has. When all of it has come to rest it
 * calls `onRest`, and that takes away what is gone.
 */
function useMovement(host: RefObject<HTMLDivElement | null>, wanted: Wanted, there: boolean, onRest: () => void): void {
  const moment = useRef(momentAt(wanted));
  const stop = useRef<(() => void) | undefined>(undefined);
  const now = useRef({ wanted, onRest });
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
    const picture = (): Drawn => draw(host.current!, now.current.wanted, moment.current, false);
    let drawn = picture();
    stop.current = play(
      () => moveOn(moment.current, now.current.wanted, drawn),
      () => void (drawn = picture()),
      rest,
    );
  }).current;

  const key = keyOf(wanted);
  const before = useRef({ key, there, tags: idsOf(wanted.tags), rows: idsOf(wanted.rows) });
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { key, there, tags: idsOf(wanted.tags), rows: idsOf(wanted.rows) };
    now.current = { wanted, onRest };
    if (was.key === key) return;
    fit(host.current!, wanted, moment.current);
    const { tags, rows } = moment.current;
    if (wanted.open) moment.current.puller = wanted.open;
    // What comes grows out of nothing. When the list only opens, all of its rows are there.
    for (const id of idsOf(wanted.tags)) if (!tags.has(id)) tags.set(id, { at: was.tags.includes(id) ? 1 : 0, speed: 0 });
    if (was.there) for (const id of idsOf(wanted.rows)) if (!rows.has(id)) rows.set(id, { at: was.rows.includes(id) ? 1 : 0, speed: 0, fades: true });
    go();
  });
  useEffect(() => () => stop.current?.(), []);

  // At rest, the drawing follows whatever gets larger or smaller: the window, the field while somebody writes, a row that shows all of its words, and a
  // tag whose font arrives.
  const pieces = `${idsOf(wanted.tags).join()} ${idsOf(wanted.rows).join()}`;
  const hasTags = wanted.tags.length > 0;
  useLayoutEffect(() => {
    const box = host.current!;
    if (!stop.current) draw(box, now.current.wanted, moment.current, true);
    if (!hasTags) return;
    const heights = new Map<Element, number>();
    let wide = box.offsetWidth;
    const look = (): void => {
      const { rows } = now.current.wanted;
      const sameWidth = wide === box.offsetWidth;
      wide = box.offsetWidth;
      if (!stop.current) fit(box, now.current.wanted, moment.current);
      let grows = false;
      box.querySelectorAll('.nk-job').forEach((job, i) => {
        const [was, high] = [heights.get(job), (job as HTMLElement).offsetHeight];
        heights.set(job, high);
        if (stop.current || !sameWidth || !was || was === high || !rows[i]) return;
        moment.current.rows.set(rows[i].item.id, { at: was / high, speed: 0, fades: false });
        grows = true;
      });
      if (grows) go();
      else if (!stop.current) draw(box, now.current.wanted, moment.current, true);
    };
    look();
    const sizes = new ResizeObserver(look);
    for (const part of [box, ...box.querySelectorAll('.nk-ci-tag, .nk-job')]) sizes.observe(part);
    const windows = [window, window.visualViewport].filter((one) => !!one);
    for (const one of windows) one.addEventListener('resize', look);
    return () => {
      sizes.disconnect();
      for (const one of windows) one.removeEventListener('resize', look);
    };
  }, [go, hasTags, host, pieces, rested, there]);

  // A tag that says something else gets as wide as its words. And what comes above the box while it is open, like a picture, stands on the line, too.
  const words = JSON.stringify(wanted.tags.map(({ item }) => [item.words, item.time]));
  const said = useRef(words);
  useLayoutEffect(() => {
    if (stop.current || !hasTags || (said.current === words && !there)) return;
    said.current = words;
    if (fit(host.current!, now.current.wanted, moment.current)) go();
    else draw(host.current!, now.current.wanted, moment.current, true);
  });
}

const NOTHING: NockerlRunning = { jobs: [] };
type Tag = Omit<LineTagProps, 'gone' | 'open' | 'controls'> & { opens: boolean; onRight: boolean };

export function MessageLine({ running = NOTHING, onStop, stopping = false, children }: MessageLineProps) {
  const { line, time, jobs, expanded, onExpandedChange } = running;
  const some = jobs.length > 0;
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = some && (expanded ?? ownOpen);
  const change = (next: boolean): void => {
    setOwnOpen(next);
    onExpandedChange?.(next);
  };

  const wantedTags: Tag[] = [];
  if (some) {
    const said = [line, time && `${line ? 'next' : 'Next'} at ${spokenTime(time)}`].filter(Boolean).join(', ') || `${jobs.length} running`;
    wantedTags.push({ id: 'running', sign: 'dot', words: line || (time ? undefined : said), time, said, opens: true, onRight: false, onClick: () => change(!isOpen) });
  }
  if (onStop) wantedTags.push({ id: 'stop', sign: STOP, words: stopping ? 'Stopping' : 'Stop', said: stopping ? 'Stopping the reply' : 'Stop the reply', off: stopping, opens: false, onRight: true, onClick: onStop });

  // The list is there until the box has closed. A tag and a row that are gone are seen until they have gone, with what they had.
  const [there, setThere] = useState(isOpen);
  if (isOpen && !there) setThere(true);
  const [seen, setSeen] = useState({ running, onStop, stopping, isOpen, tags: keepGone([], wantedTags), rows: keepGone([], jobs) });
  if (seen.running !== running || seen.onStop !== onStop || seen.stopping !== stopping || seen.isOpen !== isOpen)
    setSeen({ running, onStop, stopping, isOpen, tags: keepGone(seen.tags, wantedTags), rows: some ? keepGone(there ? seen.rows : [], jobs) : seen.rows });
  const { tags, rows } = seen;

  const host = useRef<HTMLDivElement>(null);
  useMovement(host, { open: isOpen ? 'running' : undefined, tags, rows }, there, () => {
    if ([...tags, ...rows].some(({ gone }) => gone)) setSeen((was) => ({ ...was, tags: was.tags.filter(({ gone }) => !gone), rows: was.rows.filter(({ gone }) => !gone) }));
    if (!isOpen) setThere(false);
  });

  // When the last job is gone, the list closes. And it stays closed when the next one comes.
  const had = useRef(some);
  useEffect(() => {
    const went = had.current && !some;
    had.current = some;
    if (went && (expanded ?? ownOpen)) change(false);
  });

  // Whoever is with the keyboard in something that closes or goes, is at its tag then, and in the field when the tag goes, too.
  useLayoutEffect(() => {
    const at = document.activeElement;
    const box = host.current!;
    if (!at || !box.contains(at) || !hasRing(at) || !at.closest('.nk-ci-line [inert]')) return;
    const tag = at.closest('.nk-ci-line__slot') && box.querySelector<HTMLElement>('.nk-ci-tag:not([inert])[aria-controls]');
    (tag || box.querySelector<HTMLElement>('.nk-ci__field'))?.focus({ preventScroll: true });
  });

  // Escape closes the box, and nobody else hears that key then: from inside, and when the focus is nowhere.
  const onKeyDown = (event: ReactKeyboardEvent): void => {
    if (!isOpen || event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    spend(event);
    change(false);
  };
  const close = useRef(change);
  useEffect(() => void (close.current = change));
  useEffect(() => {
    if (!isOpen) return;
    const hear = (event: KeyboardEvent): void => {
      const isNowhere = event.target === document.body || event.target === document.documentElement;
      if (event.key !== 'Escape' || event.defaultPrevented || !isNowhere || hasLayers()) return;
      spend(event);
      close.current(false);
    };
    window.addEventListener('keydown', hear, true);
    return () => window.removeEventListener('keydown', hear, true);
  }, [isOpen]);

  const id = useId();
  const show = (right: boolean) =>
    tags.filter(({ item }) => item.onRight === right).map(({ item: { opens, onRight: _, ...tag }, gone }) => <LineTag key={tag.id} {...tag} open={opens ? isOpen : undefined} controls={opens && there ? id : undefined} gone={gone} />);
  return (
    <div ref={host} className={['nk-ci-line', there ? 'nk-ci-line--open' : '', tags.length > 0 ? 'nk-ci-line--tagged' : ''].filter(Boolean).join(' ')} onKeyDown={onKeyDown}>
      {tags.length > 0 && <div className="nk-ci-line__left">{show(false)}</div>}
      {there && (
        <>
          <svg className="nk-ci-line__draw" aria-hidden="true">
            <path className="nk-ci-line__shadow" />
            <path className="nk-ci-line__ground" />
            <path className="nk-ci-line__light" />
          </svg>
          <div className="nk-ci-line__slot" inert={!isOpen}>
            <ul id={id} className="nk-ci-line__list" role="list" aria-label="What still runs">
              {rows.map(({ item, gone }) => (
                <li key={item.id} className="nk-ci-line__item" inert={gone}>
                  <RunningJob {...item} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {children}
      {there && (
        <>
          <div className="nk-ci-line__above" />
          <svg className="nk-ci-line__draw nk-ci-line__draw--edge" aria-hidden="true">
            <path className="nk-ci-line__edge" />
          </svg>
        </>
      )}
      {/* The last one with the keyboard: first what somebody writes, then what he stops. */}
      {tags.length > 0 && <div className="nk-ci-line__right">{show(true)}</div>}
      <ComponentStyles name="message-line" css={MESSAGE_LINE_STYLES} />
    </div>
  );
}

/** CONTAINER: the row where somebody writes stands in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default MessageLine;
