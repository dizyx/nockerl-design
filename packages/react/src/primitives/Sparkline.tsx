/**
 * NockerlSparkline is a small line without axes that shows how a number has moved. Its smallest number is always at the bottom and its largest at the top,
 * and a dot stands at the newest one. Android draws the same line, with the same arithmetic.
 *
 * The line is flat and never glows, and it has the color that the caller gives it. When it draws itself, only the dashes of its path move, and with less
 * motion it is there at once.
 */
import { forwardRef } from 'react';
import type { CSSProperties, SVGAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export interface NockerlSparklineProps extends Omit<SVGAttributes<SVGSVGElement>, 'width' | 'height'> {
  /** The numbers, from the oldest to the newest. The smallest one is always at the bottom, and the largest at the top. */
  data: number[];
  /** How wide it is, in pixels. */
  width?: number | undefined;
  /** How high it is, in pixels. */
  height?: number | undefined;
  /** Room around the line, in pixels, so that a thick one is not cut off. */
  pad?: number | undefined;
  /** The color of the line and of its dot, like `var(--color-accent-primary)`. */
  stroke?: string | undefined;
  /** A dot at the newest number. */
  showLast?: boolean | undefined;
  /** Draws the line from left to right when it appears. */
  draw?: boolean | undefined;
  /** What a screen reader says. Without it, it hears nothing, so the number has to stand beside it. */
  ariaLabel?: string | undefined;
}

/**
 * The own-min/max normalized polyline + the latest point (the Android `NockerlSparkline`
 * algorithm verbatim), with `pad` parameterizing the coordinate inset so each call site
 * keeps its exact geometry. Returns the path `d` and the `last` [x, y] for the dot.
 */
export function sparkPath(
  data: number[],
  w: number,
  h: number,
  pad: number,
): { d: string; last: readonly [number, number] } {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const innerW = w - 2 * pad;
  const innerH = h - 2 * pad;
  const step = innerW / (data.length - 1 || 1);
  const pts = data.map(
    (v, i) => [pad + i * step, pad + innerH - ((v - min) / range) * innerH] as const,
  );
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { d, last: pts[pts.length - 1]! };
}

export const NOCKERL_SPARKLINE_STYLES = `
/* The micro-trend glyph is a flat normalized polyline; overflow visible so the
   trailing dot + the round stroke caps never clip at the coordinate-box edge. */
.nk-spark { display: block; overflow: visible; }
.nk-spark__line { fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
/* Draw-on: only the interpolatable stroke-dashoffset animates (the law). The dash
   length is an approximation (real path length is unknown at author time), but long
   enough to cover the box; it FREEZES under reduced-motion. */
.nk-spark__line--draw { stroke-dasharray: var(--nk-len, 200); animation: nk-spark-draw .8s var(--motion-easing-standard) both; }
@keyframes nk-spark-draw { from { stroke-dashoffset: var(--nk-len, 200); } to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) { .nk-spark__line--draw { animation: none; } }
`;

/**
 * A single Nockerl sparkline is the inline micro-trend the spec documents. A flat
 * polyline normalized to its own min/max, with an optional trailing "now" dot and an
 * optional draw-on. The caller owns the stroke color, the box size, the `pad` (coordinate
 * inset), and the accessible label. The <svg> is the root, so its styles stand beside it.
 */
export const NockerlSparkline = forwardRef<SVGSVGElement, NockerlSparklineProps>(function NockerlSparkline(
  {
    data,
    width = 64,
    height = 22,
    pad = 1,
    stroke = 'var(--color-accent-primary)',
    showLast = true,
    draw = false,
    ariaLabel,
    className,
    ...rest
  },
  ref,
) {
  const { d, last } = sparkPath(data, width, height, pad);
  const cls = ['nk-spark', className].filter(Boolean).join(' ');
  const label = ariaLabel ?? rest['aria-label'];
  return (
    <>
      <svg
        {...rest}
        ref={ref}
        className={cls}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        {...(label || rest['aria-labelledby'] ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      >
        <path
          className={`nk-spark__line${draw ? ' nk-spark__line--draw' : ''}`}
          d={d}
          fill="none"
          stroke={stroke}
          style={draw ? ({ ['--nk-len' as string]: '200' } as CSSProperties) : undefined}
        />
        {showLast && <circle cx={last[0]} cy={last[1]} r={2} fill={stroke} />}
      </svg>
      <ComponentStyles name="sparkline" css={NOCKERL_SPARKLINE_STYLES} />
    </>
  );
});

/** LEAF: a pure SVG polyline + trailing dot (svg/path/circle). No facsimile elements,
 *  no child design-components; `data` is a numeric array, not a slot. Owns nothing. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlSparkline;
