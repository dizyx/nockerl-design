/**
 * NockerlSkeleton is a gray shape in place of something that is still loading. Several of them have the shape of what
 * comes, so nothing on the page moves when it is there. For something without a known shape there is NockerlSpinner.
 *
 * A shape is a little sunken, so nobody takes it for a card or for a button. With less motion, it stands still.
 */
import { createContext, forwardRef, useContext } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export type NockerlSkeletonShape = 'line' | 'heading' | 'avatar' | 'thumb' | 'button' | 'chip';
export type NockerlSkeletonMotion = 'pulse' | 'shimmer';

export interface NockerlSkeletonProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /**
   * What comes in its place. Each has the corners and the height of the real one: a `line` of text, a `heading`, which is higher, a round
   * `avatar`, a `thumb` for a picture, a `button` and a `chip`.
   */
  shape?: NockerlSkeletonShape | undefined;
  /** How wide it is, in pixels or as a length in CSS, like `"60%"`. */
  width?: number | string | undefined;
  /** How high it is, in the same way. */
  height?: number | string | undefined;
  /** Its width and its height in one, for an `avatar`. */
  size?: number | string | undefined;
  /** Several lines below each other. The last one is shorter, as in a real text. */
  lines?: number | undefined;
  /** `pulse` fades out and in, and with `shimmer` a light band runs across. Without it, the one of the group counts, or `pulse`. */
  motion?: NockerlSkeletonMotion | undefined;
}

export interface NockerlSkeletonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** What is loading, like "Loading the sessions". A screen reader hears that once, and none of the shapes. */
  label: string;
  /** How everything in it moves. */
  motion?: NockerlSkeletonMotion | undefined;
  /** The shapes. How they stand to each other is up to you, with `className` or `style`. */
  children: ReactNode;
}

export const NOCKERL_SKELETON_STYLES = `
.nk-sk { position: relative; box-sizing: border-box; display: block; overflow: hidden; width: 100%; height: var(--font-size-12); border-radius: var(--radius-track);
  background: color-mix(in srgb, var(--color-card-surface1) 62%, var(--color-canvas)); box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 40%, transparent); }
.nk-sk--heading { height: var(--font-size-16); }
.nk-sk--avatar { flex: 0 0 auto; width: var(--space-10); height: var(--space-10); border-radius: var(--radius-pill); }
.nk-sk--thumb { height: 132px; border-radius: var(--radius-card); }
.nk-sk--button { width: var(--space-16); height: var(--space-10); border-radius: var(--radius-control); }
.nk-sk--chip { width: var(--space-16); height: var(--space-6); border-radius: var(--radius-pill); }
.nk-sk-lines { display: flex; flex-direction: column; gap: var(--space-2); width: 100%; }
/* Only the opacity moves, or only a band above the shape. The shape itself keeps its color. */
.nk-sk--pulse { animation: nk-sk-pulse 1.6s ease-in-out infinite; }
@keyframes nk-sk-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
.nk-sk--shimmer::after { content: ""; position: absolute; inset-block: 0; inset-inline-start: 0; width: 60%; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-on-card) 14%, transparent), transparent); transform: translateX(-120%); animation: nk-sk-sweep 1.6s cubic-bezier(.4,0,.2,1) infinite; }
@keyframes nk-sk-sweep { 0% { transform: translateX(-120%); } 100% { transform: translateX(280%); } }
.nk-sk-group { position: relative; }
.nk-sk-group__said { position: absolute; width: var(--space-px); height: var(--space-px); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) {
  .nk-sk--pulse { animation: none; opacity: .85; }
  .nk-sk--shimmer::after { animation: none; opacity: 0; }
}
`;

/** How everything in a group moves. */
const GroupMotion = createContext<NockerlSkeletonMotion>('pulse');

/**
 * One gray shape, or several lines of them.
 *
 * @example
 * <NockerlSkeleton shape="avatar" size={28} />
 * <NockerlSkeleton lines={3} />
 */
export const NockerlSkeleton = forwardRef<HTMLSpanElement, NockerlSkeletonProps>(function NockerlSkeleton({ shape = 'line', width, height, size, lines = 1, motion, className, style, ...rest }, ref) {
  const ofGroup = useContext(GroupMotion);
  const look = `nk-sk nk-sk--${shape} nk-sk--${motion ?? ofGroup}`;
  const wide = width ?? size;
  const high = height ?? size;
  const styles = <ComponentStyles name="skeleton" css={NOCKERL_SKELETON_STYLES} />;
  // A shape without a word says nothing, so a screen reader finds none of them.
  if (lines > 1)
    return (
      <span {...rest} ref={ref} aria-hidden="true" className={['nk-sk-lines', className].filter(Boolean).join(' ')} style={{ width: wide, ...style }}>
        {Array.from({ length: lines }, (_, at) => (
          <span key={at} className={look} style={{ width: at === lines - 1 ? '58%' : undefined, height: high }} />
        ))}
        {styles}
      </span>
    );
  return (
    <span {...rest} ref={ref} aria-hidden="true" className={[look, className].filter(Boolean).join(' ')} style={{ width: wide, height: high, ...style }}>
      {styles}
    </span>
  );
});

/**
 * The shapes for one thing that is loading, with the words for a screen reader.
 *
 * @example
 * <NockerlSkeletonGroup label="Loading the sessions">
 *   <NockerlSkeleton lines={3} />
 * </NockerlSkeletonGroup>
 */
export const NockerlSkeletonGroup = forwardRef<HTMLDivElement, NockerlSkeletonGroupProps>(function NockerlSkeletonGroup({ label, motion = 'pulse', children, className, ...rest }, ref) {
  return (
    <div {...rest} ref={ref} className={['nk-sk-group', className].filter(Boolean).join(' ')}>
      <span role="status" className="nk-sk-group__said">
        {label}
      </span>
      <GroupMotion.Provider value={motion}>{children}</GroupMotion.Provider>
      <ComponentStyles name="skeleton" css={NOCKERL_SKELETON_STYLES} />
    </div>
  );
});

/** CONTAINER: the group takes the shapes, and whatever stands around them. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlSkeleton;
