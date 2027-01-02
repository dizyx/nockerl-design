/**
 * CardDemo: the live, interactive NockerlCard showcase for the web platform.
 * Shows the four elevation rungs (level 1 to 4), a pressable card, and a borderless card.
 */
import { useState } from 'react';
import { NockerlCard, type NockerlSurfaceLevel } from '@dizyx/nockerl-react';

const STYLES = `
.nk-card-demo {
  font-family: var(--font-family-sans);
  background: var(--color-canvas);
  padding: var(--space-8);
  border-radius: var(--radius-panel);
}
.nk-card-demo__eyebrow {
  font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-accent-primary); font-weight: var(--font-weight-label); margin: 0 0 var(--space-2);
}
.nk-card-demo__title { font-size: var(--font-size-14); font-weight: var(--font-weight-label); margin: 0 0 var(--space-1); color: var(--color-on-card); }
.nk-card-demo__body { font-size: var(--font-size-12); line-height: var(--font-line-height-20); color: var(--color-on-card-muted); margin: 0; }
.nk-card-demo__ladder {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--space-4);
}
.nk-card-demo__lbl {
  font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3);
}
.nk-card-demo__count { font-size: var(--font-size-12); color: var(--color-on-card-muted); margin-top: var(--space-5); }
.nk-card-demo__count b { color: var(--color-accent-primary); }
.nk-card-demo__rung { font-size: var(--font-size-28); font-weight: var(--font-weight-semibold); color: var(--color-on-card); line-height: 1; margin: 0; }
.nk-card-demo__rung span { font-size: var(--font-size-12); color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin-left: var(--space-1); }
.nk-card-demo__hint { font-size: var(--font-size-12); color: var(--color-accent-primary); margin: var(--space-2) 0 0; font-weight: var(--font-weight-label); }
`;

const RUNGS: { level: NockerlSurfaceLevel; label: string; px: string; use: string }[] = [
  { level: 1, label: 'L1', px: '1px', use: 'Buttons, cards in a chat' },
  { level: 2, label: 'L2', px: '1.5px', use: 'Most cards' },
  { level: 3, label: 'L3', px: '3px', use: 'Menus, message box' },
  { level: 4, label: 'L4', px: '5px', use: 'Dialogs, toasts' },
];

export default function CardDemo() {
  const [clicks, setClicks] = useState(0);
  return (
    <div className="nk-card-demo">
      <style>{STYLES}</style>

      <p className="nk-card-demo__lbl">Four heights: the higher, the longer its shadow</p>
      <div className="nk-card-demo__ladder">
        {RUNGS.map((r) => (
          <NockerlCard key={r.label} level={r.level}>
            <p className="nk-card-demo__rung">
              {r.label}
              <span>{r.px}</span>
            </p>
            <p className="nk-card-demo__body" style={{ marginTop: '10px' }}>{r.use}</p>
          </NockerlCard>
        ))}
      </div>

      <p className="nk-card-demo__lbl" style={{ marginTop: '26px' }}>
        One that somebody can press, and one without a line around it
      </p>
      <div className="nk-card-demo__ladder">
        <NockerlCard
          level={2}
          ariaLabel="Open session nockerl-cli"
          onSelect={() => setClicks((c) => c + 1)}
        >
          <p className="nk-card-demo__eyebrow">Session</p>
          <p className="nk-card-demo__title">nockerl-cli</p>
          <p className="nk-card-demo__body">The whole card is one button.</p>
          <p className="nk-card-demo__hint">Press it</p>
        </NockerlCard>
        <NockerlCard level={2} flat>
          <p className="nk-card-demo__eyebrow">Project</p>
          <p className="nk-card-demo__title">nockerl-design</p>
          <p className="nk-card-demo__body">Without a line. Its shadow and the light at its top show where it ends.</p>
        </NockerlCard>
      </div>

      <p className="nk-card-demo__count">
        Pressed <b>{clicks}</b> {clicks === 1 ? 'time' : 'times'}
      </p>
    </div>
  );
}
