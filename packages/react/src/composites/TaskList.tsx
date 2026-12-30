/**
 * NockerlTaskList is the list of tasks of a project: the whole of it as one line, and below that a row for each task. It has the order of the
 * app. When a task gets another place its row slides there, a new one unfolds, and one that is gone folds up.
 */
import { forwardRef, memo, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlTaskRow } from '../behaviors/TaskRow.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import { NockerlTaskRange } from '../primitives/TaskRange.js';
import { useRow, useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { countOf, isWaiting, sameTask, type NockerlTask, type NockerlTaskCounts } from '../tasks.js';
import type { NockerlHoldPlace } from '../useHold.js';

export const NOCKERL_TASK_LIST_STYLES = `
.nk-tl__rows { margin: 0; padding: 0; list-style: none; }
/* A browser draws only what one sees, and there can be hundreds. That cuts off whatever stands out, so a row has room for what lights up beside it. */
.nk-tl__row { box-sizing: border-box; margin: 0 calc(-1 * var(--space-2)); padding: 0 var(--space-2); content-visibility: auto; contain-intrinsic-block-size: auto 58px; }
/* One that comes later unfolds from nothing, and a browser that has not seen it yet would keep the room for all of it free. */
.nk-tl__row--late { content-visibility: visible; }
.nk-tl__row > div { display: flow-root; }
`;

export interface NockerlTaskListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What a screen reader calls the list, like "Tasks of the mountain hut". */
  label: string;
  /** The tasks, in the order in which they stand. */
  tasks: readonly NockerlTask[];
  /** How many more there are that the list does not show, like `{ done: 240 }`. The line of the project counts them, too. */
  more?: NockerlTaskCounts | undefined;
  /** The `id` of the task that is open beside the list. Its name is cyan. */
  open?: string | undefined;
  /** Called with the `id` of a task on a tap. */
  onOpen?: ((id: string) => void) | undefined;
  /** Called with the `id` of a task on a long press, on the right button of the mouse, and on the menu key. The second value says where a menu belongs, for `openAt` of `NockerlMenu`. Without it, the browser shows its own menu. */
  onHold?: ((id: string, at: NockerlHoldPlace) => void) | undefined;
}

/** With fewer tasks than that, the rows say the same as the line above them. */
const ENOUGH = 3;

type Calls = Pick<NockerlTaskListProps, 'onOpen' | 'onHold'>;
interface PlaceProps {
  task: NockerlTask;
  comes: boolean;
  goes: boolean;
  open: boolean;
  opens: boolean;
  holds: boolean;
  calls: RefObject<Calls>;
  onDone: (id: string) => void;
}

/** One row. As long as nothing about its task has changed, it is not drawn again, also when the app has asked its server and has all tasks anew. */
const Place = memo(
  function Place({ task, comes, goes, open, opens, holds, calls, onDone }: PlaceProps) {
    const { row, box, there } = useRow({ id: task.id, comes, goes, onDone });
    return (
      <li ref={row} className={comes ? 'nk-tl__row nk-tl__row--late' : 'nk-tl__row'} inert={goes}>
        {there && (
          <div ref={box}>
            <NockerlTaskRow task={task} open={open} onOpen={opens ? (id) => calls.current.onOpen?.(id) : undefined} onHold={holds ? (id, at) => calls.current.onHold?.(id, at) : undefined} />
          </div>
        )}
      </li>
    );
  },
  (one, other) => sameTask(one.task, other.task) && (['goes', 'open', 'opens', 'holds'] as const).every((name) => one[name] === other[name]),
);

/**
 * The tasks of a project.
 *
 * @example
 * <NockerlTaskList label="Tasks of the mountain hut" tasks={tasks} open={openTask} onOpen={setOpenTask} />
 */
export const NockerlTaskList = forwardRef<HTMLDivElement, NockerlTaskListProps>(function NockerlTaskList({ label, tasks, more, open, onOpen, onHold, className, ...rest }, ref) {
  const [rows, onDone] = useRows(tasks);
  const calls = useRef<Calls>({ onOpen, onHold });
  useLayoutEffect(() => void (calls.current = { onOpen, onHold }));
  const list = useRef<HTMLUListElement>(null);
  const { cancelled: _cancelled, ...counts } = countOf(tasks, more);
  const all = Object.values(counts).reduce((sum, some) => sum + some, 0);

  return (
    <div {...rest} ref={ref} className={['nk-tl', className].filter(Boolean).join(' ')}>
      <Unfolds open={all >= ENOUGH}>{() => <NockerlTaskRange tasks={tasks} more={more} />}</Unfolds>
      {/* A hand takes some room from the name beside it. That can need one line more then, and the rows below it slide. */}
      <Slides order={JSON.stringify(rows.map(({ item, comes }) => [item.id, comes, isWaiting(item)]))} list={list}>
        <ul ref={list} className="nk-tl__rows" aria-label={label}>
          {rows.map(({ item, comes, goes }) => (
            <Place key={`${comes} ${item.id}`} task={item} comes={comes} goes={goes} open={item.id === open} opens={Boolean(onOpen)} holds={Boolean(onHold)} calls={calls} onDone={onDone} />
          ))}
        </ul>
      </Slides>
      <ComponentStyles name="task-list" css={NOCKERL_TASK_LIST_STYLES} />
    </div>
  );
});

/** CONTAINER of its own rows. Nobody puts anything else into it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlTaskList;
