/**
 * StatCardDemo: what the Swift NockerlStatCard draws, and nothing else.
 *
 * The part exists on Swift only (Sources/NockerlDesign/Components/NockerlStatCard.swift). This page shows its density, its
 * two icon modes, the five tints of the sunken disc and the empty state. The tile is a flat card: surface1, the top
 * catch-light, the hairline and the second shadow rung, which is NockerlSurface at level 2.
 *
 * The label is an eyebrow in capitals, muted. The value is Outfit light, 28 or 20 when compact. The delta is an arrow and
 * a number in the good or the bad status color. The flat icon is a bare glyph in the cyan accent, or in its tint. The
 * inset icon is a disc that sinks into the card: canvasAlt, the two radial shades, the hairline, and one of five tints.
 */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

export type StatTrend = 'up' | 'down';
export type StatDensity = 'comfortable' | 'compact';
export type StatIconMode = 'flat' | 'inset';
/** The five tints of the disc, and the four that color the flat glyph. */
export type StatTint = 'accent' | 'success' | 'warning' | 'danger';

export interface StatDelta {
  /** The magnitude, ready to read, like "12.4%" or "+8". The arrow carries the direction. */
  value: string;
  /** `up` points up, `down` points down. */
  trend: StatTrend;
  /** When true, down is the good direction, as for a cost or a delay. The color turns around, not the arrow. */
  goodWhenDown?: boolean;
}

export interface StatCardProps {
  /** What the number is. It stands in capitals and muted. */
  label: string;
  /** The number, ready to read. "n/a" is the empty state, and stands in gray. */
  value: string;
  /** How it has changed. */
  delta?: StatDelta;
  /** `compact` is 20 for the number, with 32 for the plate and 12 around the tile. */
  density?: StatDensity;
  /** Colors the glyph. Without one, the flat glyph is cyan and the disc is neutral. */
  tint?: StatTint;
  /** `flat` is a bare glyph. `inset` sinks it into a disc. */
  iconMode?: StatIconMode;
  /** The leading glyph. Without one, the head keeps its height, so the numbers of a row share one line. */
  icon?: ReactNode;
}

/** The empty state, in gray. Never a misleading zero. */
const EMPTY_VALUE = 'n/a';

const STYLES = `
.nk-sc-demo { font-family: var(--font-family-sans); color: var(--color-on-card); }
.nk-sc-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-sc-grid { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); align-items: stretch; }

/* The tile: a card that lifts, with the stack of the Swift part. */
.nk-sc { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); color: var(--color-on-card); }
.nk-sc--compact { gap: var(--space-2); padding: var(--space-3); }

/* HEAD: the glyph and the label. The band is as high as the plate, with or without a glyph. */
.nk-sc__head { display: flex; align-items: center; gap: var(--space-3); min-width: 0; min-height: var(--space-10); }
.nk-sc--compact .nk-sc__head { gap: var(--space-2); min-height: var(--space-8); }
.nk-sc__label { flex: 1 1 auto; min-width: 0; font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans);
  letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* FLAT: a bare glyph pinned to the top left, cyan or the tint. */
.nk-sc__flat { flex: 0 0 auto; display: flex; align-items: flex-start; height: var(--space-10);
  color: var(--nk-sc-tint, var(--color-accent-primary)); }
.nk-sc--compact .nk-sc__flat { height: var(--space-8); }
.nk-sc__flat svg { display: block; width: var(--icon-md); height: var(--icon-md); }
.nk-sc--compact .nk-sc__flat svg { width: var(--icon-sm); height: var(--icon-sm); }

/* INSET: the sunken disc. Fill and border come from the tint, and fall back to the neutral well. */
.nk-sc__disc { flex: 0 0 auto; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
  width: var(--space-10); height: var(--space-10); border-radius: var(--radius-pill);
  border: var(--space-px) solid var(--nk-sc-disc-border, var(--color-card-hairline));
  color: var(--nk-sc-disc-glyph, var(--color-on-card-muted));
  background:
    radial-gradient(ellipse 90% 90% at 50% 18%, transparent, var(--color-surface-highlight)),
    radial-gradient(ellipse 60% 60% at 50% 78%, transparent, color-mix(in srgb, var(--color-shadow-tint) 15%, transparent)),
    var(--nk-sc-disc-fill, var(--color-canvas-alt)); }
.nk-sc--compact .nk-sc__disc { width: var(--space-8); height: var(--space-8); }
.nk-sc__disc svg { display: block; width: var(--icon-md); height: var(--icon-md); }
.nk-sc--compact .nk-sc__disc svg { width: var(--icon-sm); height: var(--icon-sm); }

/* The tint colors the flat glyph and the disc. */
.nk-sc--accent { --nk-sc-tint: var(--color-accent-primary);
  --nk-sc-disc-fill: color-mix(in srgb, var(--color-accent-primary) 13%, transparent);
  --nk-sc-disc-border: color-mix(in srgb, var(--color-accent-primary) 24%, transparent);
  --nk-sc-disc-glyph: var(--color-accent-primary); }
.nk-sc--success { --nk-sc-tint: var(--color-status-success);
  --nk-sc-disc-fill: color-mix(in srgb, var(--color-status-success) 12%, transparent);
  --nk-sc-disc-border: color-mix(in srgb, var(--color-status-success) 30%, transparent);
  --nk-sc-disc-glyph: var(--color-status-success); }
.nk-sc--warning { --nk-sc-tint: var(--color-status-warning);
  --nk-sc-disc-fill: color-mix(in srgb, var(--color-status-warning) 12%, transparent);
  --nk-sc-disc-border: color-mix(in srgb, var(--color-status-warning) 30%, transparent);
  --nk-sc-disc-glyph: var(--color-status-warning); }
.nk-sc--danger { --nk-sc-tint: var(--color-status-error);
  --nk-sc-disc-fill: color-mix(in srgb, var(--color-status-error) 12%, transparent);
  --nk-sc-disc-border: color-mix(in srgb, var(--color-status-error) 30%, transparent);
  --nk-sc-disc-glyph: var(--color-status-error); }

/* VALUE: the big number and the delta on one baseline. */
.nk-sc__body { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-2); min-width: 0; }
.nk-sc__value { font: var(--font-weight-light) var(--font-size-28)/var(--font-line-height-36) var(--font-family-sans);
  color: var(--color-on-card); font-variant-numeric: tabular-nums; }
.nk-sc--compact .nk-sc__value { font-size: var(--font-size-20); line-height: var(--font-line-height-28); }
.nk-sc__value--none { color: var(--color-on-card-muted); }

/* DELTA: the arrow and the number in one status color, never color alone. */
.nk-sc__delta { display: inline-flex; align-items: center; gap: var(--space-0-5);
  font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-sc__delta-glyph { display: inline-flex; align-items: center; font-size: var(--font-size-10); line-height: 1; }
`;

const IconTokens = <NockerlIcon path="M4 7h16M4 12h16M4 17h10" />;
const IconSessions = (
  <NockerlIcon>
    <rect x="3" y="4" width="18" height="14" rx="2" />
    <path d="M8 21h8M12 18v3" />
  </NockerlIcon>
);
const IconCost = <NockerlIcon path="M12 3v18M8 7h6a2.5 2.5 0 0 1 0 5H9a2.5 2.5 0 0 0 0 5h7" />;
const IconLatency = (
  <NockerlIcon>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 13V9M12 5V3M9 3h6" />
  </NockerlIcon>
);

/** Good is up, unless the value is one that should go down. The bad tone is the error ink of a card, which reads on both themes. */
const deltaTone = (delta: StatDelta): string =>
  (delta.goodWhenDown ? delta.trend === 'down' : delta.trend === 'up') ? 'var(--color-status-success)' : 'var(--color-on-card-error)';

/** One stat tile, as the Swift part draws it. */
export function StatCard({ label, value, delta, density = 'comfortable', tint, iconMode = 'flat', icon }: StatCardProps) {
  const cls = ['nk-sc', density === 'compact' ? 'nk-sc--compact' : '', tint ? `nk-sc--${tint}` : ''].filter(Boolean).join(' ');
  const empty = value === EMPTY_VALUE;
  const glyph = icon !== undefined && (iconMode === 'inset' ? <span className="nk-sc__disc">{icon}</span> : <span className="nk-sc__flat">{icon}</span>);
  return (
    <NockerlSurface level={2} className={cls} role="group" aria-label={`${label}: ${empty ? 'no data' : value}${delta && !empty ? `, ${delta.trend} ${delta.value}` : ''}`}>
      <div className="nk-sc__head">
        {glyph}
        <span className="nk-sc__label">{label}</span>
      </div>
      <div className="nk-sc__body">
        <span className={`nk-sc__value${empty ? ' nk-sc__value--none' : ''}`}>{value}</span>
        {delta && !empty && (
          <span className="nk-sc__delta" style={{ color: deltaTone(delta) }}>
            <span className="nk-sc__delta-glyph" aria-hidden="true">{delta.trend === 'up' ? '▲' : '▼'}</span>
            <span>{delta.value}</span>
          </span>
        )}
      </div>
    </NockerlSurface>
  );
}

export const compose = { tier: 'leaf' } satisfies ComposeContract;

/** Every state of the Swift part: the name, the number, the delta, both icon modes, five disc tints, compact, and n/a. */
export default function StatCardDemo() {
  return (
    <div className="nk-sc-demo">
      <style>{STYLES}</style>

      <p className="nk-sc-demo__lbl">The number, how it has changed, and the bare glyph in cyan</p>
      <div className="nk-sc-grid">
        <StatCard label="Active sessions" value="42" icon={IconSessions} />
        <StatCard label="Tokens today" value="1.2M" icon={IconTokens} delta={{ value: '12%', trend: 'up' }} />
        <StatCard label="Avg latency" value="640ms" icon={IconLatency} delta={{ value: '8%', trend: 'down' }} />
        <StatCard label="Cost · 7d" value="$184" icon={IconCost} delta={{ value: '14%', trend: 'up', goodWhenDown: true }} />
      </div>

      <p className="nk-sc-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        The flat glyph takes a tint: cyan, green, yellow or red
      </p>
      <div className="nk-sc-grid">
        <StatCard label="Sessions" value="42" icon={IconSessions} />
        <StatCard label="Uptime" value="99.9%" icon={IconSessions} tint="success" />
        <StatCard label="Queue" value="7" icon={IconLatency} tint="warning" />
        <StatCard label="Errors · 24h" value="3" icon={IconLatency} tint="danger" />
      </div>

      <p className="nk-sc-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        Sunk into a disc, with its five tints: neutral, cyan, green, yellow and red
      </p>
      <div className="nk-sc-grid">
        <StatCard label="Sessions" value="42" icon={IconSessions} iconMode="inset" />
        <StatCard label="Tokens" value="1.2M" icon={IconTokens} iconMode="inset" tint="accent" />
        <StatCard label="Uptime" value="99.9%" icon={IconSessions} iconMode="inset" tint="success" />
        <StatCard label="Queue" value="7" icon={IconLatency} iconMode="inset" tint="warning" />
        <StatCard label="Errors · 24h" value="3" icon={IconLatency} iconMode="inset" tint="danger" />
      </div>

      <p className="nk-sc-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        Comfortable and compact, without a glyph, and without a number
      </p>
      <div className="nk-sc-grid">
        <StatCard label="Tokens today" value="1.2M" icon={IconTokens} delta={{ value: '12%', trend: 'up' }} />
        <StatCard label="Tokens today" value="1.2M" icon={IconTokens} density="compact" delta={{ value: '12%', trend: 'up' }} />
        <StatCard label="Tokens today" value="1.2M" density="compact" icon={IconTokens} iconMode="inset" tint="accent" />
        <StatCard label="Active sessions" value="42" delta={{ value: '6', trend: 'down' }} />
        <StatCard label="Errors · 24h" value={EMPTY_VALUE} icon={IconLatency} iconMode="inset" />
      </div>
    </div>
  );
}
