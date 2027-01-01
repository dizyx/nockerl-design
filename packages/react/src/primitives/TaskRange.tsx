/**
 * NockerlTaskRange is a whole project as one line: mountains for what is done, a peak for each task that somebody works on, and the flat line
 * for what lies ahead. It is a picture. One can't press anything in it.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows, type Wish } from '../follows.js';
import { rises } from '../spring.js';
import { HIGH, MOUNTAIN, PEAK, rangeOf, type Running } from '../taskRange.js';
import { allOf, countOf, countsSaid, countWaiting, isWaiting, itsSteps, riseOf, type NockerlTask, type NockerlTaskCounts, type NockerlTaskState } from '../tasks.js';
import { useWide } from '../useWide.js';
import { PEAKS } from './TaskSign.js';

const BASE = 58;

export const NOCKERL_TASK_RANGE_STYLES = `
.nk-trg { height: ${HIGH}px; margin-bottom: var(--space-3); }
.nk-trg svg { display: block; overflow: visible; fill: none; stroke-width: 1.6; stroke-miterlimit: 8; }
/* Mountains lie in front of each other, so their sides are solid. The light comes from the left, so that side is the lighter one in both themes. */
.nk-trg__light { fill: color-mix(in srgb, var(--color-on-card-muted) 50%, var(--color-card-surface1)); }
.nk-trg__shade { fill: color-mix(in srgb, var(--color-on-card-muted) 78%, var(--color-card-surface1)); }
:where(.dark, :root[data-theme='dark']) .nk-trg__light { fill: color-mix(in srgb, var(--color-on-card-muted) 85%, var(--color-card-surface1)); }
:where(.dark, :root[data-theme='dark']) .nk-trg__shade { fill: color-mix(in srgb, var(--color-on-card-muted) 48%, var(--color-card-surface1)); }
.nk-trg__worked, .nk-trg__later { stroke: var(--color-on-card-muted); transition: stroke .25s var(--motion-easing-standard); }
.nk-trg__worked--runs { stroke: var(--color-accent-primary); }
.nk-trg__todo { stroke: var(--color-on-card); }
.nk-trg__waits { stroke: var(--color-status-warning); }
.nk-trg__dot { fill: var(--color-accent-primary); transition: fill .25s var(--motion-easing-standard); }
.nk-trg__dot--waits { fill: var(--color-status-warning); }
@media (prefers-reduced-motion: reduce) { .nk-trg__worked, .nk-trg__dot { transition: none; } }
`;

export interface NockerlTaskRangeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The tasks, and the ones below them. Cancelled ones are not on the line. */
  tasks: readonly NockerlTask[];
  /** How many more there are that `tasks` does not have, like `{ done: 240 }`. */
  more?: NockerlTaskCounts | undefined;
}

/** Whoever works on something, and then whatever waits for a look. The ones that nobody has listed come last. */
function runningOf(tasks: readonly NockerlTask[], more: NockerlTaskCounts): Running[] {
  const running = (state: NockerlTaskState): Running[] => [
    ...allOf(tasks).filter((task) => task.state === state).map((task) => ({ id: `task ${task.id}`, rise: riseOf(state, itsSteps(task)), review: state === 'inReview', waits: isWaiting(task) })),
    ...Array.from({ length: Math.max(0, Math.trunc(more[state] ?? 0)) }, (_, i) => ({ id: `${state} ${i}`, rise: riseOf(state), review: state === 'inReview' })),
  ];
  return [...running('inProgress'), ...running('inReview')];
}

const short = (value: number): number => Math.round(value * 100) / 100;

/**
 * The line of a project. From three tasks on it says something, so an app shows it from there on. `NockerlTaskList` does that by itself.
 *
 * @example
 * <NockerlTaskRange tasks={tasks} more={{ done: 240 }} />
 */
export const NockerlTaskRange = forwardRef<HTMLDivElement, NockerlTaskRangeProps>(function NockerlTaskRange({ tasks, more = {}, className, ...rest }, ref) {
  const [box, width] = useWide<HTMLDivElement>();
  const counts = countOf(tasks, more);
  const running = runningOf(tasks, more);
  const range = rangeOf(running, counts, width);

  // Each number has a letter for what it is, and behind it whose it is. A mountain is known by its place, and a peak by its task.
  const wishes: Record<string, Wish> = { small: { at: range.small }, worked: { at: range.worked }, todo: { at: counts.backlog ? range.todo : width } };
  range.mountains.forEach(({ x, high }, i) => Object.assign(wishes, { [`x mountain ${i}`]: { at: x }, [`h mountain ${i}`]: { at: high, out: 0 } }));
  // How yellow a peak is counts in percent, so that nothing of it is left to jump when everything else has come to rest.
  for (const { id, x, high, review, waits } of range.peaks) Object.assign(wishes, { [`x peak ${id}`]: { at: x }, [`h peak ${id}`]: { at: high, out: 0 }, [`d peak ${id}`]: { at: review ? 1 : 0, out: 0 }, [`y peak ${id}`]: { at: waits ? 100 : 0, out: 0 } });
  const now = useFollows(wishes, PEAKS, { unless: width });

  const standing = (kind: string): { key: string; x: number; high: number }[] =>
    Object.keys(now)
      .filter((key) => key.startsWith(`h ${kind}`))
      .map((key) => ({ key: key.slice(2), x: now[`x${key.slice(1)}`]!, high: Math.max(0, now[key]!) }))
      .sort((one, other) => one.x - other.x);
  const peaks = standing('peak').map((peak) => ({ ...peak, yellow: Math.min(1, Math.max(0, (now[`y ${peak.key}`] ?? 0) / 100)) }));
  const { small = 1, worked = 0, todo = 0 } = now;
  const over = (x: number, high: number): string => `L${short(x)} ${short(BASE - high)}L${short(x + PEAK * high)} ${BASE}`;
  // It leaves out a peak that is yellow, because at the edges of a line one sees what lies below it.
  const line = peaks.map(({ x, high, yellow }) => `H${short(x - PEAK * high)}${yellow === 1 ? `M${short(x + PEAK * high)} ${BASE}` : over(x, high)}`).join('');

  return (
    <div {...rest} ref={ref} className={['nk-trg', className].filter(Boolean).join(' ')}>
      <div ref={box}>
        <svg role="img" aria-label={countsSaid(counts, countWaiting(tasks))} width={width} height={HIGH} viewBox={`0 0 ${width} ${HIGH}`}>
          {standing('mountain').map(({ key, x, high }) => (
            <g key={key}>
              <path className="nk-trg__light" d={`M${short(x - MOUNTAIN * high)} ${BASE}L${short(x)} ${short(BASE - high)}L${short(x + 0.26 * MOUNTAIN * high)} ${BASE}Z`} />
              <path className="nk-trg__shade" d={`M${short(x + 0.26 * MOUNTAIN * high)} ${BASE}L${short(x)} ${short(BASE - high)}L${short(x + MOUNTAIN * high)} ${BASE}Z`} />
            </g>
          ))}
          {counts.backlog > 0 && <path className="nk-trg__later" d={`M${short(todo)} ${BASE}H${width}`} strokeDasharray="3 3.2" />}
          {todo - worked > 0.05 && <path className="nk-trg__todo" d={`M${short(worked)} ${BASE}H${short(todo)}`} />}
          {worked > 0 && <path className={running.length ? 'nk-trg__worked nk-trg__worked--runs' : 'nk-trg__worked'} d={`M0 ${BASE}${line}H${short(worked)}`} />}
          {peaks.map(({ key, x, high, yellow }) => {
            const radius = Math.max(1.5, 2.4 * small) * (now[`d ${key}`] ?? 0) * rises(high / (49 * small), 0.5, 0.95);
            return (
              <g key={key}>
                {/* Its feet lie on the line, one wide, so that nothing is open where both meet. */}
                {yellow > 0 && <path className="nk-trg__waits" opacity={short(yellow)} d={`M${short(x - PEAK * high - 1)} ${BASE}h1${over(x, high)}h1`} />}
                {radius > 0.05 && <circle className={yellow > 0.5 ? 'nk-trg__dot nk-trg__dot--waits' : 'nk-trg__dot'} cx={short(x)} cy={short(BASE - 9 * Math.max(0.62, small))} r={short(radius)} />}
              </g>
            );
          })}
        </svg>
      </div>
      <ComponentStyles name="task-range" css={NOCKERL_TASK_RANGE_STYLES} />
    </div>
  );
});

/** LEAF: a drawing. It owns nothing and has no slot. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlTaskRange;
