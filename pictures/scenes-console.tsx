/**
 * scenes-console.tsx: what stands around a session, the state of a cluster, and numbers that are drawn.
 */
import type { ReactNode } from 'react';
import {
  NockerlBarChart,
  NockerlClusterGrid,
  NockerlContextChip,
  NockerlDevStatusBar,
  NockerlDevStatusSegment,
  NockerlGauge,
  NockerlIcon,
  NockerlJobRow,
  NockerlLineChart,
  NockerlNodeCell,
  NockerlSessionChip,
  NockerlSessionChipsBar,
  NockerlSparkline,
  NockerlSurface,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const Column = ({ children }: { children: ReactNode }) => <div className="column">{children}</div>;
const engine = <NockerlIcon path="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" size="sm" />;

const check = <NockerlIcon name="check" size="sm" />;
const CHIPS = [
  { name: 'nockerl-design', dot: 'streaming', ratio: 0.3 },
  { name: 'nockerl-cli', dot: 'attention', ratio: 0.7 },
  { name: 'laurin', dot: 'unread', ratio: 0.95 },
  { name: 'dueydo', dot: 'active', ratio: 0 },
  { name: 'a session with a very long name', dot: 'idle', ratio: null },
] as const;
const consoles: Scene = {
  name: 'console',
  widths: [850],
  show: () => (
    <Column>
      <NockerlSessionChipsBar onAdd={nothing}>
        {CHIPS.map((chip, at) => (
          <NockerlSessionChip key={chip.name} {...chip} active={at === 0} mark={check} engineGlyph={engine} onSelect={nothing} />
        ))}
      </NockerlSessionChipsBar>
      <div className="row">
        <NockerlContextChip name="Large" ratio={0.62} engineGlyph={engine} />
        <NockerlContextChip name="Nothing known" ratio={null} engineGlyph={engine} />
      </div>
      <NockerlSurface level={2} style={{ overflow: 'hidden' }}>
        <NockerlJobRow title="Build" detail="Running for two minutes" state="running" time="now" unread />
        <NockerlJobRow title="Tests" detail="Two of them" state="error" time="3m" unread count={2} />
        <NockerlJobRow title="Pictures" detail="One is different" state="warning" time="5m" unread />
        <NockerlJobRow title="Notes" detail="Waits for an answer" state="needsAnswer" time="6m" unread />
        <NockerlJobRow title="Types" state="success" time="8m" />
        <NockerlJobRow title="Website" detail="Waits for the others" state="queued" />
        <NockerlJobRow title="Release" state="queued" disabled />
      </NockerlSurface>
      <NockerlDevStatusBar
        start={
          <>
            <NockerlDevStatusSegment label="main" icon={engine} onSelect={nothing} />
            <NockerlDevStatusSegment label="Connected" dot="success" />
          </>
        }
        end={
          <>
            <NockerlDevStatusSegment label="Find" kbd={['⌘', 'K']} onSelect={nothing} />
            <NockerlDevStatusSegment label="UTF-8" />
          </>
        }
      />
    </Column>
  ),
};

const LOAD = [3, 5, 4, 8, 6, 9, 7, 12];
const cluster: Scene = {
  name: 'cluster',
  widths: [850],
  show: () => (
    <NockerlClusterGrid>
      <NockerlNodeCell
        name="node-1"
        status="success"
        statusLabel="online"
        badge="head"
        metrics={[
          { label: 'Memory', value: '58 / 119 GB', ratio: 0.49 },
          { label: 'GPU', value: '71 %', ratio: 0.71 },
          { label: 'Disk', value: '3.6 / 4 TB', ratio: 0.9 },
        ]}
      />
      <NockerlNodeCell name="node-2" status="warning" statusLabel="slow" metrics={[{ label: 'Load', value: '12', series: LOAD }, { label: 'Temperature', value: '71 °C' }]} footer="Up for 4 days" />
      <NockerlNodeCell name="node-3" status="error" statusLabel="away" />
      <NockerlNodeCell name="node-4" status="neutral" />
    </NockerlClusterGrid>
  ),
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SERIES = [
  { key: 'large', label: 'Large', color: 'var(--color-accent-primary)', data: [4, 6, 5, 9, 12] },
  { key: 'small', label: 'Small', color: 'var(--color-family-agent)', data: [2, 3, 3, 4, 4] },
];
const SOLD = [
  { label: 'Large', value: 40, color: 'var(--color-accent-primary)' },
  { label: 'With a longer name', value: 30, color: 'var(--color-family-agent)' },
  { label: 'Small', value: 20, color: 'var(--color-family-scheduling)' },
  { label: 'Coder', value: 10, color: 'var(--color-family-external)' },
  { label: 'Off', value: 0, color: 'var(--color-family-default)' },
];
const charts: Scene = {
  name: 'charts',
  widths: [850],
  show: () => (
    <div className="grid">
      <NockerlLineChart series={SERIES} xLabels={DAYS} valuePrefix="$" />
      <NockerlLineChart series={SERIES} xLabels={DAYS} area />
      <Column>
        {[0.41, 0.72, 0.93].map((part) => (
          <NockerlGauge key={part} shape="bar" value={part * 200} max={200} label="Context" showTicks />
        ))}
        <div className="row">
          {[0.41, 0.72, 0.93].map((part) => (
            <NockerlGauge key={part} shape="ring" value={part * 100} label="Context" centerPrimary={`${Math.round(part * 100)}%`} centerSecondary="CTX" />
          ))}
        </div>
        <div className="row">
          <NockerlSparkline data={LOAD} />
          <NockerlSparkline data={LOAD} width={160} height={40} pad={3} stroke="var(--color-family-agent)" />
          <NockerlSparkline data={[4, 4, 4]} showLast={false} />
        </div>
      </Column>
      <NockerlBarChart bars={SOLD} valueFormat={(value) => `${value}k`} />
    </div>
  ),
};

export const CONSOLE: Scene[] = [consoles, cluster, charts];
