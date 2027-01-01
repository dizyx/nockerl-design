/**
 * StatCardDemo draws what NockerlStatCard of the Swift package draws, and nothing else, because the web package has no such part. Its numbers come from
 * Sources/NockerlDesign/Components/NockerlStatCard.swift: when something changes there, it changes here, too.
 */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

export type StatTrend = 'up' | 'down';
export type StatDensity = 'comfortable' | 'compact';
export type StatIconMode = 'flat' | 'inset';
/** The color of the icon, and of its disc. */
export type StatTint = 'accent' | 'success' | 'warning' | 'danger';

export interface StatDelta {
  /** How much, ready to read, like "12.4%". The arrow says in which direction. */
  value: string;
  /** Where the arrow points. */
  trend: StatTrend;
  /** Less is better, as for a cost. Then the colors are the other way around, and the arrow stays. */
  goodWhenDown?: boolean;
}

export interface StatCardProps {
  /** What the number is. It stands in capitals and muted. */
  label: string;
  /** The number, ready to read. "n/a" is the empty state, and stands in gray. */
  value: string;
  /** How it has changed. */
  delta?: StatDelta;
  /** `compact` is the small one. */
  density?: StatDensity;
  /** Without one, the icon is cyan, and gray in a disc. */
  tint?: StatTint;
  /** `flat` is only the icon, and `inset` has a sunken disc around it. */
  iconMode?: StatIconMode;
  /** Without one, the head stays as high, so the numbers beside each other stand on one line. */
  icon?: ReactNode;
}

/** No number yet. A 0 would be wrong. */
const EMPTY_VALUE = 'n/a';

const STYLES = `
.nk-sc-demo { font-family: var(--font-family-sans); color: var(--color-on-card); }
.nk-sc-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-sc-grid { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); align-items: stretch; }

.nk-sc { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); color: var(--color-on-card); }
.nk-sc--compact { gap: var(--space-2); padding: var(--space-3); }

/* The icon and the name. This row is as high as a disc, also without one. */
.nk-sc__head { display: flex; align-items: center; gap: var(--space-3); min-width: 0; min-height: var(--space-10); }
.nk-sc--compact .nk-sc__head { gap: var(--space-2); min-height: var(--space-8); }
.nk-sc__label { flex: 1 1 auto; min-width: 0; font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans);
  letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* An icon alone stands at the top of its row. */
.nk-sc__flat { flex: 0 0 auto; display: flex; align-items: flex-start; height: var(--space-10);
  color: var(--nk-sc-tint, var(--color-accent-primary)); }
.nk-sc--compact .nk-sc__flat { height: var(--space-8); }
.nk-sc__flat svg { display: block; width: var(--icon-md); height: var(--icon-md); }
.nk-sc--compact .nk-sc__flat svg { width: var(--icon-sm); height: var(--icon-sm); }

/* A sunken disc: dark at the top, light at the bottom, and gray as long as it has no color. */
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

/* The number, and how it has changed. */
.nk-sc__body { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-2); min-width: 0; }
.nk-sc__value { font: var(--font-weight-light) var(--font-size-28)/var(--font-line-height-36) var(--font-family-sans);
  color: var(--color-on-card); font-variant-numeric: tabular-nums; }
.nk-sc--compact .nk-sc__value { font-size: var(--font-size-20); line-height: var(--font-line-height-28); }
.nk-sc__value--none { color: var(--color-on-card-muted); }

.nk-sc__delta { display: inline-flex; align-items: center; gap: var(--space-0-5);
  font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-sc__delta-glyph { display: inline-flex; align-items: center; font-size: var(--font-size-10); line-height: 1; }
`;

const IconWords = <NockerlIcon path="M4 7h16M4 12h16M4 17h10" />;
const IconSessions = (
  <NockerlIcon>
    <rect x="3" y="4" width="18" height="14" rx="2" />
    <path d="M8 21h8M12 18v3" />
  </NockerlIcon>
);
const IconClock = (
  <NockerlIcon>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 13V9M12 5V3M9 3h6" />
  </NockerlIcon>
);

/** Good is up, unless the value is one that should go down. */
const deltaTone = (delta: StatDelta): string =>
  (delta.goodWhenDown ? delta.trend === 'down' : delta.trend === 'up') ? 'var(--color-status-success)' : 'var(--color-status-error)';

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

export default function StatCardDemo() {
  return (
    <div className="nk-sc-demo">
      <style>{STYLES}</style>

      <p className="nk-sc-demo__lbl">Small, with the icon in a disc</p>
      <div className="nk-sc-grid">
        <StatCard label="Notes" value="1,204" icon={IconWords} density="compact" tint="accent" iconMode="inset" />
        <StatCard label="Words" value="86,310" icon={IconWords} density="compact" tint="accent" iconMode="inset" />
        <StatCard label="Total time" value="9h 12m" icon={IconClock} density="compact" tint="accent" iconMode="inset" />
      </div>

      <p className="nk-sc-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        Large, with only the icon, and with how the number has changed
      </p>
      <div className="nk-sc-grid">
        <StatCard label="Tokens" value="1.2M" icon={IconWords} delta={{ value: '12%', trend: 'up' }} />
        <StatCard label="Latency" value="640ms" icon={IconClock} delta={{ value: '8%', trend: 'down', goodWhenDown: true }} />
        <StatCard label="Cost · 7d" value="$184" delta={{ value: '14%', trend: 'up', goodWhenDown: true }} />
      </div>

      <p className="nk-sc-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        The colors of a disc, and no number yet
      </p>
      <div className="nk-sc-grid">
        <StatCard label="Sessions" value="42" icon={IconSessions} iconMode="inset" />
        <StatCard label="Tokens" value="1.2M" icon={IconWords} iconMode="inset" tint="accent" />
        <StatCard label="Uptime" value="99.9%" icon={IconSessions} iconMode="inset" tint="success" />
        <StatCard label="Waiting" value="7" icon={IconClock} iconMode="inset" tint="warning" />
        <StatCard label="Errors" value="3" icon={IconSessions} iconMode="inset" tint="danger" />
        <StatCard label="Errors" value={EMPTY_VALUE} icon={IconSessions} iconMode="inset" />
      </div>
    </div>
  );
}
