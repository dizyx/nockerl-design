/**
 * ChangedMountains is the picture above the files that have changed: a mountain for each of them on one line, the oldest at the left, and the higher the more
 * has changed in it. What is being written right now is a cyan peak at the end of the line, and becomes a mountain when it is done. It is an inner part of
 * NockerlChanges, and it is not published.
 */
import { BASE, mountainsOf, type NockerlChangedFile } from '../changes.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows, type Wish } from '../follows.js';
import { facesOf } from '../mountains.js';
import { MOUNTAIN } from '../taskRange.js';
import { useWide } from '../useWide.js';
import { NOCKERL_TASK_RANGE_STYLES } from './TaskRange.js';
import { PEAKS } from './TaskSign.js';

const HIGH = BASE + 2;

export const CHANGED_MOUNTAINS_STYLES = `
.nk-chm { height: ${HIGH}px; }
.nk-chm svg { display: block; overflow: visible; fill: none; stroke-width: 1.6; stroke-miterlimit: 8; }
.nk-chm__line { stroke: var(--color-on-card-muted); transition: stroke .25s var(--motion-easing-standard); }
.nk-chm__line--writes { stroke: var(--color-accent-primary); }
@media (prefers-reduced-motion: reduce) { .nk-chm__line { transition: none; } }
`;

const short = (value: number): number => Math.round(value * 100) / 100;

export function ChangedMountains({ files }: { files: readonly NockerlChangedFile[] }) {
  const [box, width] = useWide<HTMLDivElement>();
  const { done, writing, slope } = mountainsOf(files, width);
  // Where it stands, how high it is, and how much of it is a peak, in percent. So the same file stays where it is while the line around it sinks and its mountain rises.
  const wishes: Record<string, Wish> = { slope: { at: 100 * slope } };
  for (const [all, peak] of [[done, 0], [writing, 100]] as const) for (const { id, x, high } of all) Object.assign(wishes, { [`x ${id}`]: { at: x }, [`h ${id}`]: { at: high, out: 0 }, [`p ${id}`]: { at: peak } });
  const now = useFollows(wishes, PEAKS, { unless: width });

  const all = Object.keys(now)
    .filter((key) => key.startsWith('h '))
    .map((key) => {
      const [id, high, peak] = [key.slice(2), Math.max(0, now[key]!), Math.min(1, Math.max(0, now[`p${key.slice(1)}`]! / 100))];
      return { id, x: now[`x ${id}`]!, mountain: high * (1 - peak), peak: high * peak };
    });
  const line = all
    .filter(({ peak }) => peak > 0.05)
    .sort((one, other) => one.x - other.x)
    .map(({ x, peak }) => ({ x, peak, half: (peak * now['slope']!) / 100 }))
    .map(({ x, peak, half }) => `H${short(x - half)}L${short(x)} ${short(BASE - peak)}L${short(x + half)} ${BASE}`)
    .join('');

  return (
    <div ref={box} className="nk-chm" aria-hidden="true">
      <svg width={width} height={HIGH}>
        {/* A low one stands in front of a high one, or nobody would see it. */}
        {all
          .filter(({ mountain }) => mountain > 0.05)
          .sort((one, other) => other.mountain - one.mountain)
          .map(({ id, x, mountain }) => {
            const { light, shade } = facesOf(x, mountain, BASE, MOUNTAIN);
            return (
              <g key={id}>
                <path className="nk-trg__shade" d={shade} />
                <path className="nk-trg__light" d={light} />
              </g>
            );
          })}
        <path className={files.some((file) => file.isWriting) ? 'nk-chm__line nk-chm__line--writes' : 'nk-chm__line'} d={`M0 ${BASE}${line}H${width}`} />
      </svg>
      <ComponentStyles name="task-range" css={NOCKERL_TASK_RANGE_STYLES} />
      <ComponentStyles name="changed-mountains" css={CHANGED_MOUNTAINS_STYLES} />
    </div>
  );
}

/** LEAF: a drawing. It owns nothing and has no slot. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default ChangedMountains;
