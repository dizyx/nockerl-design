/**
 * TaskRows is a list of tasks, one row for each. When a task gets another place its row slides there, a new one unfolds, and one that is gone folds up where it
 * stood. One with tasks below it has an arrow, and that shows and hides them. It is an inner part of the tasks of one project and of all projects, and it is not
 * published.
 */
import { memo, useId, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { useRow, useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { countOpen, countWaiting, isWaiting, projectSaid, sameTask, type NockerlTask } from '../tasks.js';
import type { NockerlHoldPlace } from '../useHold.js';
import type { Unfolded } from '../useUnfolded.js';
import { ABOVE, BETWEEN, NockerlTaskRow, SIGN } from './TaskRow.js';
import { Unfolds } from './Unfolds.js';

/** How high a row with both lines is, and how far the tasks below another one are moved in. */
const [ROW, STEP] = [50, 28];

export const NOCKERL_TASK_LIST_STYLES = `
.nk-tl__rows { margin: 0; padding: 0; list-style: none; }
/* A browser draws only what one sees, and there can be hundreds. That cuts off whatever stands out, so a row has room for what lights up beside it. */
.nk-tl__row { box-sizing: border-box; margin: 0 calc(-1 * var(--space-2)); padding: 0 var(--space-2); content-visibility: auto; contain-intrinsic-block-size: auto ${ROW}px; }
/* One that comes later unfolds from nothing, and a browser that has not seen it yet would keep the room for all of it free. And one with its tasks below it is higher than a row. */
.nk-tl__row--late, .nk-tl__row--unfolded { content-visibility: visible; }
.nk-tl__row > div { display: flow-root; }
/* The arrow lies over the end of the row, and the words keep away from it. A finger hits more than one sees. */
.nk-tl__head { position: relative; }
.nk-tl__head--epic > .nk-tr { padding-inline-end: calc(var(--space-5) + ${BETWEEN}px); }
.nk-tl__arrow { position: absolute; inset-block: 0; inset-inline-end: 0; display: grid; justify-items: center; align-items: start; width: var(--space-5); margin: 0; padding: 0;
  border: 0; background: transparent; color: var(--color-on-card-muted); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: color .12s; }
.nk-tl__arrow::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--space-2)) 0 calc(-1 * var(--space-4)); }
/* It stands beside the first line of the name and the small one, as the signs do. */
.nk-tl__arrow svg { display: block; width: var(--space-5); height: var(--space-5); margin-block-start: calc(${ABOVE}px + (var(--font-line-height-20) + var(--space-0-5) + var(--font-line-height-16) - var(--space-5)) / 2); border-radius: var(--radius-small); stroke-width: 1.5; transition: transform var(--motion-duration-fast); }
.nk-tl__arrow[aria-expanded="true"] svg { transform: rotate(180deg); }
.nk-tl__arrow:hover { color: var(--color-on-card); }
.nk-tl__arrow:focus-visible { outline: 0; }
.nk-tl__arrow:focus-visible svg { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* The tasks below hang on a thin line, which comes down from the middle of the sign. What unfolds cuts off whatever is above it, so the first piece of the line belongs to the row. */
.nk-tl__below { box-sizing: border-box; position: relative; padding-inline-start: ${STEP}px; }
.nk-tl__below::before, .nk-tl__head--epic::after { content: ""; position: absolute; inset-inline-start: ${(SIGN - 1) / 2}px; width: var(--space-px); background: var(--color-divider); }
.nk-tl__below::before { inset-block: 0 var(--space-3); }
.nk-tl__head--epic::after { inset-block-end: 0; height: var(--space-1); opacity: 0; transition: opacity .12s; }
.nk-tl__row--unfolded > div > .nk-tl__head--epic::after { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .nk-tl__arrow, .nk-tl__arrow svg, .nk-tl__head--epic::after { transition: none; } }
`;

export interface TaskRowsProps {
  /** What a screen reader calls the list. */
  label: string;
  tasks: readonly NockerlTask[];
  /** Which of them show the tasks below them. */
  unfolded: Unfolded;
  /** The `id` of the task that is open beside the list. */
  open?: string | undefined;
  onOpen?: ((id: string) => void) | undefined;
  onHold?: ((id: string, at: NockerlHoldPlace) => void) | undefined;
}

type Calls = Pick<TaskRowsProps, 'onOpen' | 'onHold'>;
interface PlaceProps extends Pick<TaskRowsProps, 'open' | 'unfolded'> {
  task: NockerlTask;
  comes: boolean;
  goes: boolean;
  opens: boolean;
  holds: boolean;
  calls: RefObject<Calls>;
  onDone: (id: string) => void;
}

const hasBelow = ({ tasks }: NockerlTask): boolean => Boolean(tasks?.length);

/** As long as nobody sees the tasks below it, a task also waits when one of them does. */
const waitsHere = (task: NockerlTask, { shown }: Unfolded): boolean => isWaiting(task) || (hasBelow(task) && !shown.has(task.id) && countWaiting(task.tasks!) > 0);

/** One row, and the tasks below it. As long as nothing about them has changed, it is not drawn again, also when the app has asked its server and has all tasks anew. */
const Place = memo(
  function Place({ task, comes, goes, open, opens, holds, calls, unfolded, onDone }: PlaceProps) {
    const { row, box, there } = useRow({ id: task.id, comes, goes, onDone });
    const inside = useId();
    const { id, name, tasks = [] } = task;
    const isEpic = hasBelow(task);
    const isUnfolded = isEpic && unfolded.shown.has(id);
    const its = { onOpen: opens ? (which: string) => calls.current.onOpen?.(which) : undefined, onHold: holds ? (which: string, at: NockerlHoldPlace) => calls.current.onHold?.(which, at) : undefined };
    return (
      <li ref={row} className={['nk-tl__row', comes ? 'nk-tl__row--late' : '', isUnfolded ? 'nk-tl__row--unfolded' : ''].filter(Boolean).join(' ')} inert={goes}>
        {there && (
          <div ref={box}>
            <div className={isEpic ? 'nk-tl__head nk-tl__head--epic' : 'nk-tl__head'}>
              <NockerlTaskRow {...its} task={waitsHere(task, unfolded) ? { ...task, waits: true } : task} open={id === open} />
              {isEpic && (
                <button
                  type="button"
                  className="nk-tl__arrow"
                  aria-expanded={isUnfolded}
                  aria-controls={isUnfolded ? inside : undefined}
                  aria-label={projectSaid(`Tasks of ${name}`, countOpen(tasks), countWaiting(tasks))}
                  onClick={() => unfolded.onToggle(id)}
                >
                  <NockerlIcon name="chevronDown" />
                </button>
              )}
            </div>
            <Unfolds open={isUnfolded}>
              {() => (
                <div id={inside} className="nk-tl__below">
                  <TaskRows {...its} label={`Tasks of ${name}`} tasks={tasks} unfolded={unfolded} open={open} />
                </div>
              )}
            </Unfolds>
          </div>
        )}
      </li>
    );
  },
  (one, other) =>
    sameTask(one.task, other.task) &&
    (['goes', 'opens', 'holds'] as const).every((name) => one[name] === other[name]) &&
    // Which task is open beside the list, and which ones are unfolded, matters to a row alone, or to one with others below it.
    (hasBelow(one.task) ? one.open === other.open && one.unfolded.shown === other.unfolded.shown : (one.open === one.task.id) === (other.open === other.task.id)),
);

export function TaskRows({ label, tasks, unfolded, open, onOpen, onHold }: TaskRowsProps) {
  const [rows, onDone] = useRows(tasks);
  const calls = useRef<Calls>({ onOpen, onHold });
  useLayoutEffect(() => void (calls.current = { onOpen, onHold }));
  const list = useRef<HTMLUListElement>(null);
  return (
    <>
      {/* A hand takes some room from the name beside it. That can need one line more then, and the rows below it slide. */}
      <Slides order={JSON.stringify(rows.map(({ item, comes }) => [item.id, comes, waitsHere(item, unfolded), hasBelow(item)]))} list={list}>
        <ul ref={list} className="nk-tl__rows" aria-label={label}>
          {rows.map(({ item, comes, goes }) => (
            <Place key={`${comes} ${item.id}`} task={item} comes={comes} goes={goes} open={open} unfolded={unfolded} opens={Boolean(onOpen)} holds={Boolean(onHold)} calls={calls} onDone={onDone} />
          ))}
        </ul>
      </Slides>
      <ComponentStyles name="task-list" css={NOCKERL_TASK_LIST_STYLES} />
    </>
  );
}

/** CONTAINER of its own rows. OWNS button: the arrow of a task with others below it. Nobody puts anything else into it. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default TaskRows;
