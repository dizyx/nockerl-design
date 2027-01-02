/**
 * NockerlNodeCell, one CLUSTER NODE as a dashboard tile (the
 * agent-console epic). The unit of the ClusterStatusGrid mosaic: a lifted card
 * composing only shipped parts, with no new visual grammar:
 *
 *   • header: the shared NockerlStatusDot ladder (node health: success = online,
 *     warning = degraded, error = down, neutral = draining/idle) + the node NAME +
 *     an optional soft role NockerlBadge ("GPU · prod");
 *   • metrics: label/value rows, each optionally carrying a viz UNDER the row:
 *     a NockerlSparkline trend (util over time) or a NockerlProgressTrack pressure
 *     bar whose tone follows the gauge band ladder (cyan < .60 → amber
 *     < .85 → red, the same thresholds as the context line / NockerlGauge);
 *   • footer: an open slot (chips, a models-loaded count, an action).
 *
 * What it keeps to: cards lift (neutral shadow + catch-light, no glow); status lives in the DOT,
 * never a rail or a tinted card; values read in the mono family with tabular
 * numerals so a scanning wall of nodes doesn't jitter.
 *
 * TOKEN-REACTIVE; literals are pure geometry (sparkline coordinate space).
 * No backticks in STYLES.
 */
import type { ReactNode } from 'react';
import { NockerlStatusDot, type StatusKind } from '../primitives/StatusDot.js';
import { NockerlBadge } from '../primitives/Badge.js';
import { NockerlSparkline } from '../primitives/Sparkline.js';
import { NockerlProgressTrack, type ProgressTone } from '../primitives/ProgressTrack.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';

export interface NockerlNodeMetric {
  /** What is measured, like "Memory". */
  label: string;
  /** The value, ready to read: "87 / 119 GB". */
  value: string;
  /** The last values, from the oldest to the newest. They become a small line below. */
  series?: number[] | undefined;
  /** How full it is, between 0 and 1. It becomes a bar, which is cyan at first, yellow from 0.6 and red from 0.85. With a `series` there is no bar. */
  ratio?: number | undefined;
}

export interface NockerlNodeCellProps {
  /** The name of the computer. */
  name: string;
  /** How it is doing. That is the color of the dot, and nothing else in the card gets it. */
  status: StatusKind;
  /** The same in words, beside the name: "online". */
  statusLabel?: string | undefined;
  /** What it is for, in a small badge. */
  badge?: string | undefined;
  /** What is measured on it, one below the other. */
  metrics?: NockerlNodeMetric[] | undefined;
  /** What stands at the bottom, like badges or a button. */
  footer?: ReactNode;
  /** A class for the card. */
  className?: string | undefined;
}

// The gauge band ladder (the context-line thresholds) → the ProgressTrack tone.
const pressureTone = (ratio: number): ProgressTone => (ratio >= 0.85 ? 'error' : ratio >= 0.6 ? 'warning' : 'accent');

// A lifted card cell. Status stays in the dot; the card surface is neutral.
export const NOCKERL_NODE_CELL_STYLES = `
.nk-nc {
  ${IS_SOLID}
  box-sizing: border-box;
  display: flex; flex-direction: column; gap: var(--space-3); min-width: 0;
  background: var(--color-card-surface1);
  border: var(--space-px) solid var(--color-card-hairline);
  border-radius: var(--radius-card);
  padding: var(--space-4);
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight),
              ${dropShadow('level2')};
}
.nk-nc__head { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.nk-nc__name { font-size: var(--font-size-14); font-weight: var(--font-weight-label);
  color: var(--color-on-card); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-nc__state { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); }
.nk-nc__head-gap { flex: 1 1 auto; }
.nk-nc__metrics { display: flex; flex-direction: column; gap: var(--space-3); }
.nk-nc__metric { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
.nk-nc__mrow { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); }
.nk-nc__mlabel { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); }
.nk-nc__mvalue { font-family: var(--font-family-mono); font-variant-numeric: tabular-nums;
  font-size: var(--font-size-12); color: var(--color-on-card); white-space: nowrap; }
.nk-nc__spark { display: block; width: 100%; height: var(--space-6); color: var(--color-accent-primary); }
.nk-nc__foot { overflow-wrap: anywhere; display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
`;

/**
 * One cluster node tile: health dot + name + role badge over metric rows (mono
 * values; sparkline trends or gauge-band pressure bars) + an open footer slot.
 */
export function NockerlNodeCell({ name, status, statusLabel, badge, metrics, footer, className }: NockerlNodeCellProps) {
  return (
    <div className={['nk-nc', className].filter(Boolean).join(' ')}>
      <div className="nk-nc__head">
        <NockerlStatusDot status={status} size="sm" />
        <span className="nk-nc__name">{name}</span>
        {statusLabel && <span className="nk-nc__state">{statusLabel}</span>}
        <span className="nk-nc__head-gap" />
        {badge && <NockerlBadge label={badge} tone="neutral" variant="soft" />}
      </div>
      {metrics && metrics.length > 0 && (
        <div className="nk-nc__metrics">
          {metrics.map((m) => (
            <div key={m.label} className="nk-nc__metric">
              <div className="nk-nc__mrow">
                <span className="nk-nc__mlabel">{m.label}</span>
                <span className="nk-nc__mvalue">{m.value}</span>
              </div>
              {m.series ? (
                <NockerlSparkline className="nk-nc__spark" data={m.series} width={120} height={24} pad={2} showLast />
              ) : typeof m.ratio === 'number' ? (
                <NockerlProgressTrack value={m.ratio * 100} size="thin" tone={pressureTone(m.ratio)} aria-hidden="true" />
              ) : null}
            </div>
          ))}
        </div>
      )}
      {footer && <div className="nk-nc__foot">{footer}</div>}
      <ComponentStyles name="node-cell" css={NOCKERL_NODE_CELL_STYLES} />
    </div>
  );
}

// A fixed composition of NockerlStatusDot + NockerlBadge + NockerlSparkline +
// NockerlProgressTrack with one open slot (footer) for chips / counts / actions.
export const compose = {
  slots: { footer: { accepts: '*', required: false } },
} satisfies ComposeContract;

export default NockerlNodeCell;
