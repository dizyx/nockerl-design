/**
 * NockerlTaskSign is the sign of one task, and it is the line of Nockerl: flat as long as nobody has begun, a peak while somebody works, and a
 * mountain when it is done. When the state changes, the line moves there.
 */
import { forwardRef } from 'react';
import type { SVGAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import type { Spring } from '../spring.js';
import { drawSign, SIGN_HIGH, SIGN_WIDE, signOf, type SignShape } from '../taskSign.js';
import { isWaiting, signSaid, type NockerlTaskState, type NockerlTaskSteps } from '../tasks.js';
import { markA11y } from '../markA11y.js';

export type NockerlTaskSignSize = 'sm' | 'md' | 'lg';

/** How wide it is, and how thick its line is in its own box. */
const SIZES: Record<NockerlTaskSignSize, { wide: number; line: number }> = { sm: { wide: 24, line: 2 }, md: { wide: 30, line: 1.8 }, lg: { wide: 72, line: 1.4 } };
/** As fast as the peaks of the line of an app, and it goes a very little too far first. */
export const PEAKS: Spring = { stiffness: 420, damping: 0.9 };

export const NOCKERL_TASK_SIGN_STYLES = `
.nk-ts { display: block; flex: none; overflow: visible; fill: none; stroke: currentColor; stroke-miterlimit: 8; color: var(--color-on-card-muted); transition: color .25s var(--motion-easing-standard); }
.nk-ts--todo { color: var(--color-on-card); }
.nk-ts--inProgress, .nk-ts--inReview { color: var(--color-accent-primary); }
.nk-ts.nk-ts--waits { color: var(--color-status-warning); }
/* The light comes from the left, so that side of a mountain is the lighter one in both themes. */
.nk-ts__light, .nk-ts__shade, .nk-ts__dot { fill: currentColor; stroke: none; }
.nk-ts__light { opacity: .62; }
:where(.dark, :root[data-theme='dark']) .nk-ts__light { opacity: 1; }
:where(.dark, :root[data-theme='dark']) .nk-ts__shade { opacity: .62; }
@media (prefers-reduced-motion: reduce) { .nk-ts { transition: none; } }
`;

export interface NockerlTaskSignProps extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'width' | 'height' | 'viewBox'> {
  /** Where the task stands. */
  state: NockerlTaskState;
  /** How much of it is done, like `{ done: 3, of: 5 }`. The more it is, the higher the peak stands. Only a task in progress shows it. */
  steps?: NockerlTaskSteps | undefined;
  /** The task waits for whoever sees the sign, so it is yellow. One that is done or cancelled waits for nobody. */
  waits?: boolean | undefined;
  /** `sm` is 24 wide, for beside a word. `md` is 30, as in the list, and `lg` 72. */
  size?: NockerlTaskSignSize | undefined;
  /** The task has tasks of its own below it, so two short lines stand below its line. */
  hasTasks?: boolean | undefined;
  /** What a screen reader says. By default the state, such as "In progress, 3 of 5 done". `null` hides the sign, for one that stands beside these words. */
  ariaLabel?: string | null | undefined;
}

/**
 * The sign of a task.
 *
 * @example
 * <NockerlTaskSign state="inProgress" steps={{ done: 3, of: 5 }} />
 */
export const NockerlTaskSign = forwardRef<SVGSVGElement, NockerlTaskSignProps>(function NockerlTaskSign({ state, steps, waits, size = 'md', hasTasks, ariaLabel, className, ...rest }, ref) {
  const { wide, line: thick } = SIZES[size];
  const { line, ground, sides, dot, cross, below } = drawSign(useFollows(signOf(state, steps, hasTasks), PEAKS, { pixels: (20 * wide) / SIGN_WIDE }) as unknown as SignShape);
  return (
    <>
      <svg
        {...rest}
        ref={ref}
        className={['nk-ts', `nk-ts--${state}`, isWaiting({ state, waits }) ? 'nk-ts--waits' : '', className].filter(Boolean).join(' ')}
        viewBox={`0 0 ${SIGN_WIDE} ${SIGN_HIGH}`}
        width={wide}
        height={(wide * SIGN_HIGH) / SIGN_WIDE}
        strokeWidth={thick}
        {...markA11y(ariaLabel === undefined ? signSaid({ state, steps, waits, hasTasks }) : ariaLabel)}
      >
        {sides && (
          <>
            <path className="nk-ts__light" d={sides[0]} />
            <path className="nk-ts__shade" d={sides[1]} />
          </>
        )}
        {ground && <path d={ground.path} opacity={ground.opacity} />}
        {line.opacity > 0 && <path d={line.path} opacity={line.opacity} strokeDasharray={line.pieces} />}
        {below?.map((one) => <path key={one.path} className="nk-ts__below" d={one.path} opacity={one.opacity} />)}
        {dot && <circle className="nk-ts__dot" cx={dot.x} cy={dot.y} r={dot.radius} />}
        {cross && <path d={cross} />}
      </svg>
      <ComponentStyles name="task-sign" css={NOCKERL_TASK_SIGN_STYLES} />
    </>
  );
});

/** LEAF: a drawing. It owns nothing and has no slot. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlTaskSign;
