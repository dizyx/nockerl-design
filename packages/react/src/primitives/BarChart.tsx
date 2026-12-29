/**
 * NockerlBarChart, the Tier-1 categorical BAR primitive. ONE home for the token-colored
 * bar strip: the value figure, the rise-in fill with its top catch-light sheen, and the
 * category label, so the grouped bar chart every panel draws is a single edit, not a
 * copy-paste. Composes ONLY tokens + CSS geometry (no other primitive); the card chrome
 * (title / total) stays in the CONSUMER.
 *
 * Sourced from the shipped apps (never the web dashboard, never a chart library):
 *   • the Voice HomeSection chart card, a BarMark with a vertical cyan gradient fill and
 *     a small corner radius, over a baseline axis. Each bar takes a CATEGORICAL tint (a
 *     data color, never a second brand accent); brand cyan leads.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   • the bars are FLAT color inside the card, no glow; the only lift is the top
 *     catch-light sheen (a highlight gradient), never a colored shadow.
 *   • flash-free rise-in: ONLY the interpolatable transform (scaleY) animates; the fill
 *     is static and FREEZES under prefers-reduced-motion.
 *   • labels + values are muted / on-card tokens; the value is monospaced (the figure look).
 *   • the strip is a role="img" with a generated data summary.
 *
 * TOKEN-REACTIVE: every color / font / radius / spacing / type size is a var(--token). The
 * only literals are the default coordinate height + the transition curve, exactly what
 * design tokens do not cover.
 */
import { forwardRef, Fragment } from 'react';
import type { CSSProperties, HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

/** One bar: a category label, its value, and a token color (categorical tint or brand cyan). */
export type ChartBar = { label: string; value: number; color: string };

export interface NockerlBarChartProps extends HTMLAttributes<HTMLDivElement> {
  /** The bars, from left to right. Each has a `label`, a `value` and a `color`, like `var(--color-accent-primary)`. */
  bars: ChartBar[];
  /** Makes the words above a bar out of its number. */
  valueFormat?: ((v: number) => string) | undefined;
  /** The number that a bar of the full height has. Without it, that is the largest one. */
  max?: number | undefined;
  /** How high all of it is, in pixels. */
  height?: number | undefined;
  /** What a screen reader says. Without it, that is the label and the number of every bar. */
  ariaLabel?: string | undefined;
}

export const NOCKERL_BAR_CHART_STYLES = `
/* Bar chart, a flat strip over a baseline axis, flat fills inside the card. The labels have a row of their own. So all
   bars stand on one line and have the same room, also when a label needs two lines. */
.nk-bars { box-sizing: border-box; display: grid; grid: minmax(0, 1fr) auto / auto-flow 1fr; gap: var(--space-2) var(--space-3); padding-top: var(--space-2);
  border-bottom: var(--space-px) solid var(--color-outline-subtle); }
.nk-bar { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: var(--space-2); }
/* Rise-in: ONLY the interpolatable transform (scaleY) animates (the law). The top
   catch-light sheen is a static highlight gradient, never a glow. A bar takes its part of what the figure leaves over,
   so it is half as high for half the value. In percent of the whole strip, every large bar would be squeezed to the same height. */
.nk-bar__fill { flex: var(--nk-bar-part) 1 0; width: 100%; border-radius: var(--radius-track) var(--radius-track) 0 0; min-height: var(--space-1);
  position: relative; transform-origin: bottom; animation: nk-rise .5s var(--motion-easing-standard) both;
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-bar__fill::after { content: ""; position: absolute; inset: 0; border-radius: inherit;
  background: linear-gradient(180deg, color-mix(in srgb, var(--color-surface-highlight) 90%, transparent), transparent 42%); }
@keyframes nk-rise { from { transform: scaleY(0); } to { transform: scaleY(1); } }
.nk-bar__val { font-size: var(--font-size-12); font-family: var(--font-family-mono); color: var(--color-on-card); font-weight: var(--font-weight-medium); white-space: nowrap; }
.nk-bar__lbl { justify-self: center; font-size: var(--font-size-10); color: var(--color-on-card-muted); }
@media (prefers-reduced-motion: reduce) {
  .nk-bar__fill { animation: none; }
}
`;

/** How much of the full height a value gets, from 0 to 1. */
const partOf = (value: number, scale: number): number => (scale > 0 ? Math.min(1, Math.max(0, value / scale)) : 0);

/**
 * A single Nockerl bar strip, the categorical chart the spec documents. A flat row of
 * token-colored bars over a baseline axis, each with a monospaced value figure and a muted
 * label; the fills rise in via transform only (frozen under reduced-motion). The caller owns
 * the card chrome (title / total).
 */
export const NockerlBarChart = forwardRef<HTMLDivElement, NockerlBarChartProps>(function NockerlBarChart({
  bars,
  valueFormat,
  max,
  height = 148,
  ariaLabel,
  className,
  style,
  ...rest
}, ref) {
  const fmt = valueFormat ?? ((v: number) => String(v));
  const scale = max ?? Math.max(...bars.map((b) => b.value), 0);
  const summary = ariaLabel ?? `Bar chart. ${bars.map((b) => `${b.label}: ${fmt(b.value)}`).join(', ')}.`;
  const cls = ['nk-bars', className].filter(Boolean).join(' ');
  return (
    <div
      {...rest}
      ref={ref}
      className={cls}
      role="img"
      aria-label={summary}
      style={{ height: `${height}px`, ...style } as CSSProperties}
    >
      {bars.map((b) => (
        <Fragment key={b.label}>
          <div className="nk-bar" style={{ '--nk-bar-part': partOf(b.value, scale) } as CSSProperties}>
            <span className="nk-bar__val">{fmt(b.value)}</span>
            <div className="nk-bar__fill" style={{ background: b.color }} />
          </div>
          <span className="nk-bar__lbl">{b.label}</span>
        </Fragment>
      ))}
      <ComponentStyles name="bar-chart" css={NOCKERL_BAR_CHART_STYLES} />
    </div>
  );
});

/** LEAF: a flat strip of token-colored bars (div/span only). No facsimile elements,
 *  no child design-components; `bars` is a data array, not a slot. Owns nothing. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlBarChart;
