/**
 * RunningBox shows what still runs, in the edge of the message box: a tag on its cyan line, and a list that comes out of
 * it. It is an inner part of NockerlChatInput, and it is not published.
 *
 * The box opens over whatever stands above it and pushes nothing away. So it stays as high as the row where somebody
 * writes, and he can go on writing. Closed and at rest, nothing is drawn here: the box is the one that it always was,
 * with a tag on it. For everything else peak.ts has the movement and the outline, and this part draws them.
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
import { unseen, unseenSaid } from '../unseen.js';
import { RunningJob, type NockerlRunningJob } from './RunningJob.js';
import { draw, momentAt, moveOn, rowsAfter, type Wanted } from './runningMoment.js';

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

export interface RunningBoxProps {
  running: NockerlRunning | undefined;
  /** The message box as it is without a tag. */
  children: ReactNode;
}

export const RUNNING_BOX_STYLES = `
/* Without a tag, it is as if it were not there. */
.nk-run--tagged { position: relative; isolation: isolate; }
/* What stands above the box stays as far away from the tag as it was from the box. */
.nk-ci-host > .nk-run--tagged:not(:first-child) { margin-top: calc(var(--space-3) - var(--space-px)); }

/* While the list is there, one drawing has the ground, the edge, the light and the shadow of the whole box. The edge of the row below it keeps its room. Its color would fade, so an empty picture hides it. */
.nk-run.nk-run--there > .nk-ci.nk-ci { position: relative; background: none; box-shadow: none; border-image: linear-gradient(transparent, transparent) 1; }
.nk-run__draw { position: absolute; z-index: -1; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.nk-run__draw--edge { z-index: 1; }
.nk-run__shadow { transform: translateY(var(--elevation-level3)); fill: color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-level3) * 100%), transparent); }
.nk-run__ground { fill: var(--color-chrome-surface); }
.nk-run__light { fill: var(--color-surface-highlight); fill-rule: evenodd; }
.nk-run__line { fill: none; stroke: var(--color-accent-primary); stroke-linejoin: round; transition: stroke .12s var(--motion-easing-standard); }
.nk-run:has(.nk-ci__field:focus) .nk-run__line { stroke: var(--color-accent-primary-hi); }

/* The list comes out behind the row where somebody writes. Nothing of it is seen below the upper edge of that row. */
.nk-run__slot { position: absolute; left: 0; right: 0; bottom: 100%; overflow: clip; pointer-events: none; }
.nk-run__list { box-sizing: border-box; position: absolute; left: calc(var(--space-2) + var(--space-0-5)); right: calc(var(--space-2) + var(--space-0-5)); bottom: 0; margin: 0; padding: calc(var(--space-2) + var(--space-0-5)) var(--space-2) 0; list-style: none; overflow: hidden; overscroll-behavior: contain; scrollbar-width: thin; pointer-events: auto; }
.nk-run__item { position: relative; margin: 0; padding: 0; }
.nk-run__item::before, .nk-run__above { content: ""; position: absolute; top: 0; left: 0; right: 0; height: var(--space-px); background: var(--color-card-hairline); }
.nk-run__item::before { opacity: var(--nk-run-hair, 1); }
.nk-run__item:first-child::before { opacity: var(--nk-run-hair, 0); }
.nk-run__above { left: calc(var(--space-4) + var(--space-0-5)); right: calc(var(--space-4) + var(--space-0-5)); }

/* The tag lies on the line, and covers the piece behind it. */
.nk-run__tag { all: unset; box-sizing: border-box; position: absolute; z-index: 2; left: calc(var(--space-8) + var(--space-0-5)); top: calc(var(--space-px) - var(--space-3)); max-width: calc(100% - var(--space-16) - var(--space-1)); display: flex; align-items: center; height: calc(var(--space-5) + var(--space-0-5)); padding: 0 calc(var(--space-3) - var(--space-px));
  border-radius: var(--radius-pill); background: var(--color-chrome-surface); color: var(--color-on-chrome); font: var(--font-weight-regular) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); white-space: nowrap; cursor: pointer; }
/* A finger needs 48. Open, the first row begins right below it, so it reaches further up. */
.nk-run__tag::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-2) - var(--space-0-5)) calc(-1 * var(--space-2) - var(--space-0-5)); }
.nk-run__tag[aria-expanded="true"]::before { top: calc(-1 * var(--space-6) - var(--space-0-5)); bottom: 0; }
.nk-run__tag::after { content: ""; box-sizing: border-box; position: absolute; inset: 0; border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: inherit; pointer-events: none; }
.nk-run__tag:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(var(--space-0-5) + var(--space-px)); }
.nk-run__words { display: flex; align-items: center; min-width: 0; }
.nk-run__text { overflow: hidden; text-overflow: ellipsis; }
.nk-run__dot { flex: 0 0 auto; width: calc(var(--space-2) - var(--space-px)); height: calc(var(--space-2) - var(--space-px)); margin-right: var(--space-2); border-radius: var(--radius-pill); background: var(--color-accent-primary); }
.nk-run__time { flex: 0 0 auto; color: var(--color-on-chrome-muted); font-family: var(--font-family-mono); }
.nk-run__words + .nk-run__time { margin-left: calc(var(--space-2) + var(--space-px)); }
.nk-run__arrow { display: none; flex: 0 0 auto; color: var(--color-on-chrome-muted); }
.nk-run__arrow svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
/* Open, an arrow stands in the place of the time. */
.nk-run__tag[aria-expanded="true"] { padding-right: calc(var(--space-2) + var(--space-px)); }
.nk-run__tag[aria-expanded="true"] .nk-run__arrow { display: block; margin-left: calc(var(--space-3) + var(--space-px)); }
.nk-run__tag[aria-expanded="true"] .nk-run__words + .nk-run__time { display: none; }
/* While it moves both are there, and hang on its right end. */
.nk-run__tag[data-moves][data-moves] { padding: 0; overflow: hidden; }
.nk-run__tag[data-moves][data-moves] > :first-child { position: absolute; left: calc(var(--space-3) - var(--space-px)); }
.nk-run__tag[data-moves][data-moves] .nk-run__words + .nk-run__time { display: block; position: absolute; right: calc(var(--space-3) - var(--space-px)); margin: 0; }
.nk-run__tag[data-moves][data-moves] .nk-run__arrow { display: block; position: absolute; right: calc(var(--space-2) + var(--space-px)); margin: 0; }
@media (prefers-reduced-motion: reduce) { .nk-run__line { transition: none; } }
`;

/** What a change of the jobs, or a click on the tag, is worth a movement for. That the time of a job counts, is not. */
const keyOf = ({ open, some, rows }: Wanted): string => JSON.stringify([open, some, rows.map(({ job, gone }) => [job.id, gone])]);

/**
 * Moves the box to what is wanted, from where it is and with the speed that it has. When all of it has come to rest it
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
    let lift = 0;
    const picture = (): void => void (lift = draw(host.current!, now.current.wanted.rows, moment.current, false));
    picture();
    stop.current = play(() => moveOn(moment.current, now.current.wanted, lift), picture, rest);
  }).current;

  const key = keyOf(wanted);
  const before = useRef({ key, there, ids: wanted.rows.map(({ job }) => job.id) });
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { key, there, ids: wanted.rows.map(({ job }) => job.id) };
    now.current = { wanted, onRest };
    if (was.key === key) return;
    // A row that comes while somebody looks at the list grows out of nothing. When the list only opens, all of them are there.
    const { rows } = moment.current;
    if (was.there) for (const { job } of wanted.rows) if (!rows.has(job.id)) rows.set(job.id, { at: was.ids.includes(job.id) ? 1 : 0, speed: 0, fades: true });
    go();
  });
  useEffect(() => () => stop.current?.(), []);

  // At rest, the drawing follows whatever gets larger or smaller: the window, the field while somebody writes, a row that shows all of its words.
  const count = wanted.rows.length;
  useLayoutEffect(() => {
    const box = host.current!;
    if (!stop.current) draw(box, now.current.wanted.rows, moment.current, true);
    if (!there) return;
    const heights = new Map<Element, number>();
    let wide = box.offsetWidth;
    const look = (): void => {
      const { rows } = now.current.wanted;
      const sameWidth = wide === box.offsetWidth;
      wide = box.offsetWidth;
      let grows = false;
      box.querySelectorAll('.nk-job').forEach((job, i) => {
        const [was, high] = [heights.get(job), (job as HTMLElement).offsetHeight];
        heights.set(job, high);
        if (stop.current || !sameWidth || !was || was === high || !rows[i]) return;
        moment.current.rows.set(rows[i].job.id, { at: was / high, speed: 0, fades: false });
        grows = true;
      });
      if (grows) go();
      else if (!stop.current) draw(box, rows, moment.current, true);
    };
    look();
    const sizes = new ResizeObserver(look);
    for (const part of [box, ...box.querySelectorAll('.nk-job')]) sizes.observe(part);
    const windows = [window, window.visualViewport].filter((one) => !!one);
    for (const one of windows) one.addEventListener('resize', look);
    return () => {
      sizes.disconnect();
      for (const one of windows) one.removeEventListener('resize', look);
    };
  }, [count, go, host, rested, there]);
}

const NOTHING: NockerlRunning = { jobs: [] };

export function RunningBox({ running = NOTHING, children }: RunningBoxProps) {
  const { jobs, expanded, onExpandedChange } = running;
  const some = jobs.length > 0;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = some && (expanded ?? ownOpen);
  // The list is there until the box has closed, and the tag until it has gone back into the line.
  const [there, setThere] = useState(open);
  const [tagged, setTagged] = useState(some);
  if (open && !there) setThere(true);
  if (some && !tagged) setTagged(true);
  // While the last ones go, the tag and the list still show what they had.
  const [shown, setShown] = useState({ from: running, last: running, rows: rowsAfter([], jobs) });
  if (shown.from !== running) setShown({ from: running, last: some ? running : shown.last, rows: some ? rowsAfter(there ? shown.rows : [], jobs) : shown.rows });
  const { last, rows } = shown;

  const host = useRef<HTMLDivElement>(null);
  useMovement(host, { open, some, rows }, there, () => {
    if (rows.some(({ gone }) => gone)) setShown((was) => ({ ...was, rows: was.rows.filter(({ gone }) => !gone) }));
    if (!open) setThere(false);
    if (!some) setTagged(false);
  });

  const change = (next: boolean): void => {
    setOwnOpen(next);
    onExpandedChange?.(next);
  };
  // When the last job is gone, the list closes. And it stays closed when the next one comes.
  const had = useRef(some);
  useEffect(() => {
    const went = had.current && !some;
    had.current = some;
    if (went && (expanded ?? ownOpen)) change(false);
  });

  // Whoever is with the keyboard in something that goes, is in the tag then, and without a tag in the field.
  const goes = rows.map(({ gone }) => gone || !some);
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (!at || !hasRing(at)) return;
    const box = host.current!;
    const isIn = (names: string): boolean => [...box.querySelectorAll(names)].some((one) => one.contains(at));
    if (!some && isIn('.nk-run__tag, .nk-run__list')) box.querySelector<HTMLElement>('.nk-ci__field')?.focus({ preventScroll: true });
    else if ([...box.querySelectorAll('.nk-run__item')].some((item, i) => goes[i] && item.contains(at))) box.querySelector<HTMLElement>('.nk-run__tag')?.focus({ preventScroll: true });
  });

  // Escape closes the list, and nobody else hears that key then: from inside, and when the focus is nowhere.
  const onKeyDown = (event: ReactKeyboardEvent): void => {
    if (!open || event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    spend(event);
    change(false);
  };
  const close = useRef(change);
  useEffect(() => void (close.current = change));
  useEffect(() => {
    if (!open) return;
    const hear = (event: KeyboardEvent): void => {
      const isNowhere = event.target === document.body || event.target === document.documentElement;
      if (event.key !== 'Escape' || event.defaultPrevented || !isNowhere || hasLayers()) return;
      spend(event);
      close.current(false);
    };
    window.addEventListener('keydown', hear, true);
    return () => window.removeEventListener('keydown', hear, true);
  }, [open]);

  const id = useId();
  const { line, time } = last;
  const said = [line, time && `${line ? 'next' : 'Next'} at ${spokenTime(time)}`].filter(Boolean).join(', ') || `${last.jobs.length} running`;
  return (
    <div ref={host} className={['nk-run', there ? 'nk-run--there' : '', tagged ? 'nk-run--tagged' : ''].filter(Boolean).join(' ')} onKeyDown={onKeyDown}>
      {tagged && (
        // Whoever writes goes on writing: a click takes no focus away from the field, and the keyboard of a phone stays.
        <button type="button" className="nk-run__tag" aria-expanded={open} aria-controls={there ? id : undefined} aria-label={unseenSaid(said)} inert={!some} onMouseDown={(event) => event.preventDefault()} onClick={() => change(!open)}>
          {(line || !time) && (
            <span className="nk-run__words">
              <span className="nk-run__dot" />
              <span className="nk-run__text">{unseen(line || said)}</span>
            </span>
          )}
          {time && <span className="nk-run__time">{time}</span>}
          <span className="nk-run__arrow">
            <NockerlIcon name="chevronDown" />
          </span>
        </button>
      )}
      {there && (
        <>
          <svg className="nk-run__draw" aria-hidden="true">
            <path className="nk-run__shadow" />
            <path className="nk-run__ground" />
            <path className="nk-run__light" />
          </svg>
          <div className="nk-run__slot" inert={!open}>
            <ul id={id} className="nk-run__list" role="list" aria-label="What still runs">
              {rows.map(({ job, gone }) => (
                <li key={job.id} className="nk-run__item" inert={gone}>
                  <RunningJob {...job} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {children}
      {there && (
        <>
          <div className="nk-run__above" />
          <svg className="nk-run__draw nk-run__draw--edge" aria-hidden="true">
            <path className="nk-run__line" />
          </svg>
        </>
      )}
      <ComponentStyles name="running-box" css={RUNNING_BOX_STYLES} />
    </div>
  );
}

/** CONTAINER: the message box stands in it. OWNS button: the tag lies on a line and has the edge of the box. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default RunningBox;
