/**
 * scenes-signs.tsx: how far something is, how it is doing, and what keeps two things apart.
 */
import type { ReactNode } from 'react';
import {
  NockerlCircularProgress,
  NockerlDivider,
  NockerlIcon,
  NockerlPageDots,
  NockerlProgressSegments,
  NockerlProgressTrack,
  NockerlRangeSlider,
  NockerlSlider,
  NockerlSpinner,
  NockerlStatusDisc,
  NockerlStatusDot,
  NockerlSurface,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const Column = ({ children }: { children: ReactNode }) => <div className="column">{children}</div>;
const Row = ({ children }: { children: ReactNode }) => <div className="row">{children}</div>;
const Card = ({ children }: { children: ReactNode }) => (
  <NockerlSurface level={2} style={{ padding: 16 }}>
    {children}
  </NockerlSurface>
);

const TONES = ['accent', 'success', 'warning', 'error'] as const;
const progress: Scene = {
  name: 'progress',
  widths: [560],
  show: () => (
    <Column>
      {TONES.map((tone, at) => (
        <NockerlProgressTrack key={tone} tone={tone} value={90 - at * 20} size="thick" />
      ))}
      <NockerlProgressTrack value={0} />
      <NockerlProgressTrack value={40} buffer={70} />
      <NockerlProgressTrack value={100} />
      <NockerlProgressTrack indeterminate size="thick" />
      <NockerlProgressSegments total={5} filled={3} />
      <Row>
        {TONES.map((tone, at) => (
          <NockerlCircularProgress key={tone} tone={tone} value={90 - at * 20} label={tone} showValue />
        ))}
        <NockerlCircularProgress value={60} size={96} thickness={6} label="Three of five" centerContent="3/5" />
        <NockerlCircularProgress value={0} size={24} label="Not begun" />
        <NockerlCircularProgress value={40} size={24} label="Small" />
      </Row>
      <Row>
        {(['xs', 'sm', 'md', 'lg'] as const).map((size) => (
          <NockerlSpinner key={size} size={size} track={size === 'lg'} />
        ))}
        <span style={{ color: 'var(--color-status-error)' }}>
          <NockerlSpinner tone="currentColor" />
        </span>
        <span style={{ background: 'var(--color-accent-primary)', padding: 8 }}>
          <NockerlSpinner tone="onAccent" />
        </span>
      </Row>
    </Column>
  ),
};

const STATES = ['success', 'warning', 'error', 'info', 'neutral'] as const;
const INTENTS = ['info', 'success', 'warning', 'error', 'notice'] as const;
const check = <NockerlIcon path="M5 12l5 5 9-10" />;
const status: Scene = {
  name: 'status',
  widths: [560],
  show: () => (
    <Column>
      <Row>
        {STATES.map((state) => (
          <NockerlStatusDot key={state} status={state} label={state} />
        ))}
      </Row>
      <Row>
        {STATES.map((state) => (
          <NockerlStatusDot key={state} status={state} ariaLabel={state} size="md" />
        ))}
        {STATES.map((state) => (
          <NockerlStatusDot key={state} status={state} ariaLabel={state} size="md" outline />
        ))}
        <NockerlStatusDot status="info" size="xs" label="Small" pulse />
        <NockerlStatusDot status="error" size="md" label="Louder" pulse ping />
      </Row>
      <Card>
        <Row>
          {INTENTS.map((intent) => (
            <NockerlStatusDisc key={intent} intent={intent}>
              {check}
            </NockerlStatusDisc>
          ))}
          {INTENTS.map((intent) => (
            <NockerlStatusDisc key={intent} intent={intent} inset>
              {check}
            </NockerlStatusDisc>
          ))}
          <NockerlStatusDisc intent="info" color="var(--color-on-card)">
            {check}
          </NockerlStatusDisc>
        </Row>
      </Card>
    </Column>
  ),
};

const divider: Scene = {
  name: 'divider',
  widths: [560],
  show: () => (
    <Card>
      <Column>
        {(['default', 'alt', 'status', 'accent', 'warm'] as const).map((tone) => (
          <NockerlDivider key={tone} tone={tone} />
        ))}
        <NockerlDivider inset="var(--space-8)" />
        <NockerlDivider label="or" />
        <NockerlDivider label="A warning" tone="status" />
        <NockerlDivider label="New" tone="warm" />
        <NockerlDivider label="Sessions" sectionLabel />
        <Row>
          Running
          <NockerlDivider orientation="vertical" />
          2 tools
          <NockerlDivider orientation="vertical" tone="accent" />
          12m ago
        </Row>
        <Row>
          <NockerlPageDots page={0} count={4} onChange={nothing} />
          <NockerlPageDots page={2} count={4} onChange={nothing} />
        </Row>
      </Column>
    </Card>
  ),
};

const slider: Scene = {
  name: 'slider',
  widths: [560],
  // The number above the handle comes out under the mouse.
  mouse: '.nk-sl__thumb',
  show: () => (
    <Column>
      <NockerlSlider label="Volume" value={40} unit="%" onChange={nothing} style={{ marginTop: 32 }} />
      <NockerlSlider label="Small" value={70} size="sm" onChange={nothing} />
      <NockerlSlider label="In steps" value={2} min={0} max={5} ticks onChange={nothing} />
      <NockerlSlider label="Turned off" value={50} disabled onChange={nothing} style={{ marginTop: 16 }} />
      <NockerlSlider label="At the beginning" value={0} onChange={nothing} />
      <NockerlSlider label="At the end" value={100} onChange={nothing} />
      <NockerlRangeSlider label="From and to" low={20} high={70} onChange={nothing} />
    </Column>
  ),
};

export const SIGNS: Scene[] = [progress, status, divider, slider];
