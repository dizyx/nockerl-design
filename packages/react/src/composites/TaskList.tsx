/**
 * NockerlTaskList is the list of tasks of a project: the whole of it as one line, and below that a row for each task. It has the order of the
 * app. When a task gets another place its row slides there, a new one unfolds, and one that is gone folds up.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { TaskRows } from '../behaviors/TaskRows.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import { NockerlTaskRange } from '../primitives/TaskRange.js';
import { countOf, type NockerlTask, type NockerlTaskCounts } from '../tasks.js';
import type { NockerlHoldPlace } from '../useHold.js';

export { NOCKERL_TASK_LIST_STYLES } from '../behaviors/TaskRows.js';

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

/**
 * The tasks of a project.
 *
 * @example
 * <NockerlTaskList label="Tasks of the mountain hut" tasks={tasks} open={openTask} onOpen={setOpenTask} />
 */
export const NockerlTaskList = forwardRef<HTMLDivElement, NockerlTaskListProps>(function NockerlTaskList({ label, tasks, more, open, onOpen, onHold, className, ...rest }, ref) {
  const { cancelled: _cancelled, ...counts } = countOf(tasks, more);
  const all = Object.values(counts).reduce((sum, some) => sum + some, 0);

  return (
    <div {...rest} ref={ref} className={['nk-tl', className].filter(Boolean).join(' ')}>
      <Unfolds open={all >= ENOUGH}>{() => <NockerlTaskRange tasks={tasks} more={more} />}</Unfolds>
      <TaskRows label={label} tasks={tasks} open={open} onOpen={onOpen} onHold={onHold} />
    </div>
  );
});

/** CONTAINER of its own rows. Nobody puts anything else into it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlTaskList;
