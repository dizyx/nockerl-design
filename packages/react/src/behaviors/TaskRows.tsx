/**
 * TaskRows is a list of tasks, one row for each. When a task gets another place its row slides there, a new one unfolds, and one that is gone folds up where it
 * stood. It is an inner part of the tasks of one project and of all projects, and it is not published.
 */
import { memo, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useRow, useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { isWaiting, sameTask, type NockerlTask } from '../tasks.js';
import type { NockerlHoldPlace } from '../useHold.js';
import { NockerlTaskRow } from './TaskRow.js';

export const NOCKERL_TASK_LIST_STYLES = `
.nk-tl__rows { margin: 0; padding: 0; list-style: none; }
/* A browser draws only what one sees, and there can be hundreds. That cuts off whatever stands out, so a row has room for what lights up beside it. */
.nk-tl__row { box-sizing: border-box; margin: 0 calc(-1 * var(--space-2)); padding: 0 var(--space-2); content-visibility: auto; contain-intrinsic-block-size: auto 58px; }
/* One that comes later unfolds from nothing, and a browser that has not seen it yet would keep the room for all of it free. */
.nk-tl__row--late { content-visibility: visible; }
.nk-tl__row > div { display: flow-root; }
`;

export interface TaskRowsProps {
  /** What a screen reader calls the list. */
  label: string;
  tasks: readonly NockerlTask[];
  /** The `id` of the task that is open beside the list. */
  open?: string | undefined;
  onOpen?: ((id: string) => void) | undefined;
  onHold?: ((id: string, at: NockerlHoldPlace) => void) | undefined;
}

type Calls = Pick<TaskRowsProps, 'onOpen' | 'onHold'>;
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

export function TaskRows({ label, tasks, open, onOpen, onHold }: TaskRowsProps) {
  const [rows, onDone] = useRows(tasks);
  const calls = useRef<Calls>({ onOpen, onHold });
  useLayoutEffect(() => void (calls.current = { onOpen, onHold }));
  const list = useRef<HTMLUListElement>(null);
  return (
    <>
      {/* A hand takes some room from the name beside it. That can need one line more then, and the rows below it slide. */}
      <Slides order={JSON.stringify(rows.map(({ item, comes }) => [item.id, comes, isWaiting(item)]))} list={list}>
        <ul ref={list} className="nk-tl__rows" aria-label={label}>
          {rows.map(({ item, comes, goes }) => (
            <Place key={`${comes} ${item.id}`} task={item} comes={comes} goes={goes} open={item.id === open} opens={Boolean(onOpen)} holds={Boolean(onHold)} calls={calls} onDone={onDone} />
          ))}
        </ul>
      </Slides>
      <ComponentStyles name="task-list" css={NOCKERL_TASK_LIST_STYLES} />
    </>
  );
}

/** CONTAINER of its own rows. Nobody puts anything else into it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default TaskRows;
