/**
 * LinePlan is the plan of a session on the line of the message box: its tag ("3 of 5" with a small peak) and the list of
 * steps that opens out of the line. It is an inner part of NockerlChatInput, and it is not published.
 *
 * Each step uses the same row as a running job, with a NockerlTaskSign in the place of the round tile. A plan with the
 * same steps draws nothing anew. When there are more steps than have room, it opens with the running step in view and
 * follows when the next one begins, until somebody scrolls in it.
 */
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlTodoItem, NockerlTodoState } from '../todo.js';
import type { Kept } from '../kept.js';
import { NockerlTaskSign } from '../primitives/TaskSign.js';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from '../spring.js';
import type { NockerlTaskState, NockerlTaskSteps } from '../tasks.js';
import { TOP } from './lineRoom.js';
import { RunningJob } from './RunningJob.js';

/** What a session has planned for itself, and how far it is. */
export interface NockerlPlan {
  /** The steps, from the first to the last. Without any of them, there is no tag. */
  items: readonly NockerlTodoItem[];
  /** Whether the list is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when somebody opens or closes the list, and when it closes because the plan is gone. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

/** A step with a stable key of its own, so its row and its sign stay while its state changes. */
export interface PlanStepItem {
  id: string;
  item: NockerlTodoItem;
}

/** What the tag on the line shows for a plan, and which step is active for scrolling. */
export interface PlanSummary {
  words: string;
  said: string;
  signState: NockerlTaskState;
  steps?: NockerlTaskSteps | undefined;
  waits: boolean;
  /** Index of the running step, or of the first blocked step when none runs, or -1. */
  activeIndex: number;
}

/** Whether two steps look and sound the same. */
export const sameStep = (one: NockerlTodoItem, other: NockerlTodoItem): boolean =>
  one === other || (one.id === other.id && one.label === other.label && one.state === other.state && one.detail === other.detail);

/** Whether two plans have the same steps in the same order. */
export const sameSteps = (one: readonly NockerlTodoItem[] = [], other: readonly NockerlTodoItem[] = []): boolean =>
  one === other || (one.length === other.length && one.every((step, i) => sameStep(step, other[i]!)));

/** Gives each step a stable key: its own `id`, or its label when `id` is omitted. */
export function planStepsOf(items: readonly NockerlTodoItem[]): PlanStepItem[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = item.id ?? item.label;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return { id: count === 0 ? base : `${base}\0${count}`, item };
  });
}

/** Counts the steps and derives the tag's sign, words, and spoken label. */
export function planSummaryOf(items: readonly NockerlTodoItem[]): PlanSummary {
  const total = items.length;
  const done = items.filter((item) => item.state === 'done').length;
  const runningAt = items.findIndex((item) => item.state === 'running');
  if (runningAt >= 0) {
    const step = items[runningAt]!;
    return {
      words: `${runningAt + 1} of ${total}`,
      said: `Plan, step ${runningAt + 1} of ${total}: ${step.label}`,
      signState: 'inProgress',
      steps: { done: runningAt + 1, of: total },
      waits: false,
      activeIndex: runningAt,
    };
  }
  const blockedAt = items.findIndex((item) => item.state === 'blocked');
  if (blockedAt >= 0) {
    const step = items[blockedAt]!;
    return {
      words: `${blockedAt + 1} of ${total}`,
      said: `Plan, step ${blockedAt + 1} of ${total}, blocked: ${step.label}`,
      signState: 'inProgress',
      steps: { done: blockedAt + 1, of: total },
      waits: true,
      activeIndex: blockedAt,
    };
  }
  if (done === total) {
    return {
      words: `${total} of ${total}`,
      said: `Plan, ${total} of ${total} done`,
      signState: 'done',
      waits: false,
      activeIndex: -1,
    };
  }
  return {
    words: `${done} of ${total}`,
    said: `Plan, ${done} of ${total} done`,
    signState: 'todo',
    waits: false,
    activeIndex: -1,
  };
}

const STATE_WORD: Record<NockerlTodoState, string> = {
  done: 'Done',
  running: 'In progress',
  pending: 'Pending',
  blocked: 'Blocked',
};

const SIGN_STATE: Record<NockerlTodoState, { state: NockerlTaskState; waits: boolean }> = {
  done: { state: 'done', waits: false },
  running: { state: 'inProgress', waits: false },
  pending: { state: 'todo', waits: false },
  blocked: { state: 'inProgress', waits: true },
};

/** A step has no steps of its own, so a running or blocked row always stands at 0.62 of a mountain high (0.2 + 0.7 * 3/5). */
const STEP_PEAK: NockerlTaskSteps = { done: 3, of: 5 };

const PlanRow = memo(
  function PlanRow({ id, item }: PlanStepItem) {
    const { state, waits } = SIGN_STATE[item.state];
    const muted = item.state === 'done' || item.state === 'pending';
    const said = [`${STATE_WORD[item.state]}: ${item.label}`, item.detail].filter(Boolean).join(', ');
    return (
      <RunningJob
        id={id}
        line={item.label}
        detail={item.detail}
        icon={<NockerlTaskSign state={state} steps={state === 'inProgress' ? STEP_PEAK : undefined} waits={waits} size="sm" ariaLabel={null} />}
        bareSign
        muted={muted}
        said={said}
      />
    );
  },
  (before, next) => before.id === next.id && sameStep(before.item, next.item),
);

export interface LinePlanProps {
  id: string;
  rows: readonly Kept<PlanStepItem>[];
  gone: boolean;
}

const sameKeptRows = (one: readonly Kept<PlanStepItem>[], other: readonly Kept<PlanStepItem>[]): boolean =>
  one === other || (one.length === other.length && one.every((row, i) => row.gone === other[i]!.gone && row.item.id === other[i]!.item.id && sameStep(row.item.item, other[i]!.item.item)));

/** The list of steps inside the open message box. Memoized so unchanged steps draw nothing anew. */
export const LinePlan = memo(
  function LinePlan({ id, rows, gone }: LinePlanProps) {
    return (
      <ul id={id} className="nk-ci-line__content nk-ci-line__list" data-content="plan" role="list" aria-label="Plan" inert={gone}>
        {rows.map(({ item: step, gone: goes }) => (
          <li key={step.id} className="nk-ci-line__row nk-ci-line__item" data-row={`plan ${step.id}`} inert={goes}>
            <PlanRow id={step.id} item={step.item} />
          </li>
        ))}
      </ul>
    );
  },
  (before, next) => before.id === next.id && before.gone === next.gone && sameKeptRows(before.rows, next.rows),
);

/** Smoothly glides to the next running step without overshooting. */
const FOLLOW: Spring = { stiffness: 300, damping: 1 };

/** Resting scroll target so the active step stands in view with one step above it, ignoring outgoing rows. */
function targetScrollOf(list: HTMLElement, activeIndex: number): number | undefined {
  if (activeIndex < 0) return undefined;
  const rows = [...list.querySelectorAll<HTMLElement>('.nk-ci-line__row:not([inert])')];
  const above = Math.max(0, activeIndex - 1);
  if (!rows[above]) return undefined;
  const highOf = (row: HTMLElement): number => (row.firstElementChild as HTMLElement).offsetHeight;
  const top = rows.slice(0, above).reduce((sum, row) => sum + highOf(row), 0);
  const total = rows.reduce((sum, row) => sum + highOf(row), TOP);
  return Math.min(Math.max(0, total - list.clientHeight), top);
}

/**
 * Keeps the active step in view with one step above it when the plan opens and as the next step begins.
 * As soon as somebody scrolls the list, it stops following until the list closes and opens again.
 * Browser clamping when a plan gets shorter does not count as scrolling by hand.
 */
export function usePlanScroll(host: RefObject<HTMLDivElement | null>, isOpen: boolean, activeIndex: number): void {
  const was = useRef({ open: false, active: -1 });
  const userScrolled = useRef(false);
  const expected = useRef(0);
  const lastMax = useRef(0);
  const stop = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => stop.current?.(), []);

  useEffect(() => {
    const list = host.current?.querySelector<HTMLElement>('.nk-ci-line__content[data-content="plan"]');
    if (!isOpen || !list) return;
    const onScroll = (): void => {
      const max = Math.max(0, list.scrollHeight - list.clientHeight);
      const clamped = max < lastMax.current - 0.5 && list.scrollTop >= max - 1.5 && list.scrollTop < expected.current;
      lastMax.current = max;
      if (Math.abs(list.scrollTop - expected.current) <= 1.5 || clamped) {
        expected.current = list.scrollTop;
        return;
      }
      userScrolled.current = true;
      stop.current?.();
      stop.current = undefined;
    };
    list.addEventListener('scroll', onScroll, { passive: true });
    return () => list.removeEventListener('scroll', onScroll);
  }, [host, isOpen]);

  // Runs after useLineMovement's layout effect, so the list already has its capped height before paint.
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { open: isOpen, active: activeIndex };
    if (!isOpen) {
      stop.current?.();
      stop.current = undefined;
      userScrolled.current = false;
      return;
    }
    const list = host.current?.querySelector<HTMLElement>('.nk-ci-line__content[data-content="plan"]');
    if (!list) return;
    if (!before.open) {
      userScrolled.current = false;
      const to = targetScrollOf(list, activeIndex) ?? 0;
      list.scrollTop = to;
      expected.current = list.scrollTop;
      lastMax.current = Math.max(0, list.scrollHeight - list.clientHeight);
      return;
    }
    if (activeIndex === before.active || userScrolled.current) return;
    const to = targetScrollOf(list, activeIndex);
    if (to === undefined || Math.abs(to - list.scrollTop) < 1) return;
    stop.current?.();
    if (wantsLessMotion()) {
      list.scrollTop = to;
      expected.current = list.scrollTop;
      lastMax.current = Math.max(0, list.scrollHeight - list.clientHeight);
      return;
    }
    const moving: Moving = { at: list.scrollTop, speed: 0 };
    expected.current = list.scrollTop;
    lastMax.current = Math.max(0, list.scrollHeight - list.clientHeight);
    stop.current = play(
      () => {
        pull(moving, to, FOLLOW);
        return isStill(moving, to, 1);
      },
      () => {
        const max = Math.max(0, list.scrollHeight - list.clientHeight);
        const clamped = max < lastMax.current - 0.5 && list.scrollTop >= max - 1.5 && list.scrollTop < expected.current;
        if (Math.abs(list.scrollTop - expected.current) > 1.5 && !clamped) {
          userScrolled.current = true;
          stop.current?.();
          stop.current = undefined;
          return;
        }
        list.scrollTop = moving.at;
        expected.current = list.scrollTop;
        lastMax.current = max;
      },
      () => {
        stop.current = undefined;
        list.scrollTop = to;
        expected.current = list.scrollTop;
        lastMax.current = Math.max(0, list.scrollHeight - list.clientHeight);
      },
    );
  });
}

/** LEAF: a list of plan steps using the shared row and NockerlTaskSign. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default LinePlan;
