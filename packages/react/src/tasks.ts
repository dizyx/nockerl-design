/**
 * tasks.ts: what a task is, how high its peak stands, and how it sounds. The four parts of the list of tasks share it.
 */

/** Where a task stands. */
export type NockerlTaskState = 'backlog' | 'todo' | 'inProgress' | 'inReview' | 'done' | 'cancelled';

/** How much of a task is done. */
export interface NockerlTaskSteps {
  done: number;
  of: number;
}

export interface NockerlTask {
  /** `onOpen` and `onHold` are called with it. */
  id: string;
  /** What there is to do. It has two lines at most in the list. */
  name: string;
  /** Where it stands. The sign before the name shows it. */
  state: NockerlTaskState;
  /** How many of its steps are done, and how many there are. The more are done, the higher its peak is. */
  steps?: NockerlTaskSteps | undefined;
  /** A task that matters more than others. `urgent` is red, `high` is orange. */
  flag?: 'high' | 'urgent' | undefined;
  /** Its number, as the app writes it, like "#12". */
  number?: string | undefined;
  /** One more short text at the end, like a day, or who works on it. */
  note?: string | undefined;
  /** Its address. With it the row is a real link, which also opens in a new tab. */
  href?: string | undefined;
}

/** How many tasks there are of each state, for those that the list does not have. */
export type NockerlTaskCounts = Partial<Record<NockerlTaskState, number | undefined>>;

export const STATE_SAID: Record<NockerlTaskState, string> = {
  backlog: 'in the backlog',
  todo: 'to do',
  inProgress: 'in progress',
  inReview: 'in review',
  done: 'done',
  cancelled: 'cancelled',
};

/** Which part of the steps is done, from 0 to 1. Without any steps nobody knows. */
export const shareOf = (steps: NockerlTaskSteps | undefined): number | undefined => (steps && steps.of > 0 ? Math.min(1, Math.max(0, steps.done / steps.of)) : undefined);

/** How high the line stands, from 0 to 1. Whatever has begun can be seen, and only a task in review reaches the top. */
export const riseOf = (state: NockerlTaskState, steps?: NockerlTaskSteps): number => (state === 'inReview' || state === 'done' ? 1 : state === 'inProgress' ? 0.2 + 0.7 * (shareOf(steps) ?? 0.3) : 0);

/** "3 of 5", as long as it says more than the state does. */
export const stepsOf = ({ state, steps }: Pick<NockerlTask, 'state' | 'steps'>): string | undefined => (steps && steps.of > 0 && !(state === 'done' && steps.done >= steps.of) ? `${steps.done} of ${steps.of}` : undefined);

const capital = (words: string): string => words[0]!.toUpperCase() + words.slice(1);

/** The sign alone, in words. */
export function signSaid(state: NockerlTaskState, steps?: NockerlTaskSteps): string {
  const some = stepsOf({ state, steps });
  return capital(STATE_SAID[state]) + (some ? `, ${some} done` : '');
}

const IN_ORDER = ['done', 'inProgress', 'inReview', 'todo', 'backlog'] as const;

/** How many there are of each state, in the list and besides. */
export function countOf(tasks: readonly Pick<NockerlTask, 'state'>[], more: NockerlTaskCounts = {}): Record<NockerlTaskState, number> {
  const all = { backlog: 0, todo: 0, inProgress: 0, inReview: 0, done: 0, cancelled: 0 };
  for (const state of Object.keys(all) as NockerlTaskState[]) all[state] = Math.max(0, Math.trunc(more[state] ?? 0));
  for (const { state } of tasks) all[state]++;
  return all;
}

/** All of them in one sentence, like "4 done, 2 in progress, 7 to do". */
export const countsSaid = (counts: Record<NockerlTaskState, number>): string =>
  IN_ORDER.filter((state) => counts[state])
    .map((state) => `${counts[state]} ${STATE_SAID[state]}`)
    .join(', ');

/** Whether a row would look the same with both. An app that asks its server gets every task anew, and most of them say what they said before. */
export const sameTask = (one: NockerlTask, other: NockerlTask): boolean =>
  one === other || ((['id', 'name', 'state', 'flag', 'number', 'note', 'href'] as const).every((name) => one[name] === other[name]) && one.steps?.done === other.steps?.done && one.steps?.of === other.steps?.of);
