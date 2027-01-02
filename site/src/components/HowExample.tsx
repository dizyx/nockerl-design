/**
 * HowExample: the small examples on the page "How it's designed", one for each sentence. They are made of the real parts, except for the
 * last one, which shows what never happens.
 */
import { useState, type ReactNode } from 'react';
import {
  NockerlButton, NockerlChatInput, NockerlFacetedBackground, NockerlIcon, NockerlIconButton, NockerlLockup, NockerlMessage, NockerlRadioGroup, NockerlSegmentedControl, NockerlSessionChipsBar, NockerlSurface,
  NockerlTextField, type NockerlSession,
} from '@dizyx/nockerl-react';

const nothing = (): void => {};

const STYLES = `
.nk-how { position: relative; isolation: isolate; min-height: 11rem; display: flex; align-items: center; justify-content: center; gap: var(--space-6); flex-wrap: wrap; font-family: var(--font-family-sans); font-weight: var(--font-weight-light); }
.nk-how__facets { position: absolute; inset: calc(-1 * var(--space-6)) calc(-1 * var(--space-5)); z-index: -1; overflow: hidden; border-radius: var(--radius-card); }
.nk-how__facets > * { height: 100%; }
.nk-how__geo { width: 100%; max-width: 28rem; display: flex; flex-direction: column; align-items: center; gap: var(--space-3); }
.nk-how__work { width: 100%; }
.nk-how__one { display: flex; flex-direction: column; align-items: center; gap: var(--space-3); font-size: var(--font-size-12); color: var(--color-on-card-muted); }
.nk-how__block { width: clamp(5rem, 26%, 7rem); height: 5.25rem; display: grid; place-items: center; font-size: var(--font-size-16); font-weight: var(--font-weight-light); color: var(--color-on-card); }
.nk-how__hollow { width: var(--space-12); height: var(--space-12); display: grid; place-items: center; border-radius: var(--radius-pill); color: var(--color-on-card-muted); background: var(--color-canvas-alt); border: var(--space-px) solid var(--color-card-hairline); box-shadow: inset 0 var(--space-0-5) var(--space-1) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent); }
.nk-how__hollow svg { width: var(--icon-xl); height: var(--icon-xl); }
.nk-how__page { position: absolute; inset: 0 0 auto; display: grid; gap: var(--space-3); opacity: .35; }
.nk-how__page i { height: var(--space-3); border-radius: var(--radius-pill); background: var(--color-on-canvas-muted); }
.nk-how__over { width: min(100%, 30rem); align-self: flex-end; }
.nk-how__bar { display: flex; width: 100%; height: 5.5rem; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-control); overflow: hidden; }
.nk-how__letters { display: grid; gap: var(--space-4); width: 100%; }
.nk-how__letters b { font-size: 3.75rem; line-height: 1; font-weight: var(--font-weight-thin); letter-spacing: var(--font-tracking-snug); }
.nk-how__letters s { font: 700 1.5rem/1.2 Arial, sans-serif; color: var(--color-on-card-muted); text-decoration-color: var(--color-status-error); text-decoration-thickness: var(--space-0-5); }
.nk-how__choice { width: min(100%, 20rem); display: grid; gap: var(--space-4); justify-items: center; }
.nk-how__no { position: relative; width: 4.75rem; height: 5.75rem; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--color-card-surface1); font-size: var(--font-size-12); overflow: visible; }
.nk-how__no::after { content: ""; position: absolute; left: 6%; right: 6%; top: 50%; height: var(--space-0-5); background: var(--color-status-error); transform: rotate(-38deg); }
.nk-how__no--stripe { border-left: var(--space-1) solid var(--color-accent-primary); }
.nk-how__no--glow { background: var(--color-canvas-alt); box-shadow: 0 0 var(--space-6) var(--space-1) color-mix(in srgb, var(--color-accent-primary) 65%, transparent); }
.nk-how__no--glass { background: linear-gradient(135deg, color-mix(in srgb, var(--color-on-card) 30%, transparent), color-mix(in srgb, var(--color-on-card) 6%, transparent)); border: var(--space-px) solid color-mix(in srgb, var(--color-on-card) 35%, transparent); }
.nk-how__no--wide, .nk-how__no--red { font-weight: bold; }   /* on purpose not one of the weights */
.nk-how__no--wide { color: var(--color-on-card-muted); }
.nk-how__no--red { background: var(--color-status-error); color: var(--color-on-accent); }
.nk-how__no--red::after { background: var(--color-on-accent); }
`;

const Facets = (): ReactNode => <div className="nk-how__facets"><NockerlFacetedBackground bare>{null}</NockerlFacetedBackground></div>;
const info = <NockerlIcon path="M12 11v5M12 8h.01" />;

const GEO_SESSIONS: readonly NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34 },
  { id: 'pm', name: 'PM', state: 'new', context: 0.22 },
  { id: 'b1', name: 'Builder 1', state: 'rests', context: 0.65 },
];

function Geometry(): ReactNode {
  const [open, setOpen] = useState('main');
  return (
    <>
      <Facets />
      <div className="nk-how__geo not-content">
        <NockerlLockup size={32} />
        <NockerlSessionChipsBar sessions={GEO_SESSIONS} open={open} onOpen={setOpen} onAdd={nothing} />
        <div className="nk-how__work">
          <NockerlMessage from="agent" status="working" />
        </div>
      </div>
    </>
  );
}

function Raised(): ReactNode {
  const [name, setName] = useState('');
  return (
    <>
      <div className="nk-how__one"><NockerlButton text="Start" onClick={nothing} />a thing</div>
      <div className="nk-how__one"><span className="nk-how__hollow">{info}</span>it informs</div>
      <div style={{ width: '12rem' }}><NockerlTextField label="Name" value={name} placeholder="A few words" onChange={setName} /></div>
    </>
  );
}

function Chosen(): ReactNode {
  const [view, setView] = useState('chat');
  const [size, setSize] = useState('large');
  return (
    <div className="nk-how__choice not-content">
      <NockerlSegmentedControl
        label="View" value={view} onChange={setView}
        segments={[{ value: 'chat', label: 'Chat' }, { value: 'tasks', label: 'Tasks' }, { value: 'files', label: 'Files' }]}
      />
      <NockerlRadioGroup
        label="Size" variant="card" orientation="horizontal" value={size} onChange={setSize}
        options={[{ value: 'small', label: 'Small' }, { value: 'large', label: 'Large' }]}
      />
    </div>
  );
}

function Floats(): ReactNode {
  const [text, setText] = useState('');
  return (
    <>
      <Facets />
      <div className="nk-how__page not-content" aria-hidden="true"><i style={{ width: '82%' }} /><i style={{ width: '64%' }} /><i style={{ width: '74%' }} /><i style={{ width: '91%' }} /><i style={{ width: '58%' }} /></div>
      <div className="nk-how__over"><NockerlChatInput value={text} onValueChange={setText} onSend={nothing} onMic={nothing} placeholder="Message Nockerl" /></div>
    </>
  );
}

/** The message box in the middle of its movement. */
const Opens = (): ReactNode => (
  <svg width="372" height="186" viewBox="0 0 372 186" fill="none" role="img" aria-label="The edge of the message box rises to a peak on its way to becoming a list">
    <path d="M12 146V92A29 29 0 0 1 17 76L44 38A8 8 0 0 1 50 34H196A14 14 0 0 1 201 35L336 80A31 31 0 0 1 358 109V146A29 29 0 0 1 329 175H41A29 29 0 0 1 12 146Z" fill="var(--color-chrome-surface)" stroke="var(--color-accent-primary)" strokeWidth="1.5" />
    <rect x="46" y="23.5" width="124" height="22" rx="11" fill="var(--color-chrome-surface)" stroke="var(--color-accent-primary)" strokeWidth="1.5" />
    <circle cx="60" cy="34.5" r="3.5" fill="var(--color-accent-primary)" />
    <text x="72" y="38.5" fontSize="12" fill="var(--color-on-chrome)" fontWeight="400">2 running</text>
    <text x="40" y="150" fontSize="14" fill="var(--color-on-chrome-muted)">Message Nockerl</text>
    <circle cx="329" cy="145" r="22" fill="var(--color-accent-primary)" />
    <path d="M329 152v-13m0 0-5 5m5-5 5 5" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** How much of a screen each color takes, more or less. */
const COLORS = [
  ['--color-canvas', 24], ['--color-chrome-surface', 20], ['--color-card-surface1', 18], ['--color-card-surface2', 12], ['--color-on-card-muted', 7], ['--color-on-card', 7],
  ['--color-accent-primary', 10], ['--color-accent-warm', 2],
] as const;

const SIGNS = [
  ['Copy', 'M9 9h11v11H9zM5 15H4V4h11v1'], ['Send', 'M12 19V5M5 12l7-7 7 7'], ['Close', 'M18 6 6 18M6 6l12 12'], ['Search', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4'],
  ['Stop', 'M6 6h12v12H6z'],
] as const;

const EXAMPLES = {
  ground: Geometry,
  light: () => (
    <>
      {([['a card', 2], ['a menu', 3], ['a dialog', 4]] as const).map(([name, level]) => <NockerlSurface key={name} level={level} className="nk-how__block">{name}</NockerlSurface>)}
    </>
  ),
  raised: Raised,
  floats: Floats,
  opens: Opens,
  colors: () => <div className="nk-how__bar" role="img" aria-label="Mostly gray, a tenth cyan, and a narrow line of orange">{COLORS.map(([name, share]) => <span key={name} style={{ background: `var(${name})`, flex: share }} />)}</div>,
  letters: () => <div className="nk-how__letters not-content"><b>Sessions</b><s>Sessions</s></div>,
  chosen: Chosen,
  signs: () => <>{SIGNS.map(([name, path]) => <NockerlIconButton key={name} label={name} icon={<NockerlIcon path={path} />} size={48} onClick={nothing} />)}</>,
  others: () => (
    <>
      {([['a stripe', 'stripe', ''], ['a glow', 'glow', ''], ['glass', 'glass', ''], ['wide capitals', 'wide', 'M E N U'], ['a red box', 'red', 'Error']] as const).map(([name, kind, word]) => (
        <div key={kind} className="nk-how__one"><span className={`nk-how__no nk-how__no--${kind}`}>{word}</span>{name}</div>
      ))}
    </>
  ),
} satisfies Record<string, () => ReactNode>;

export function HowExample({ show }: { show: keyof typeof EXAMPLES }): ReactNode {
  const Its = EXAMPLES[show];
  return (
    <div className="nk-how not-content">
      <style>{STYLES}</style>
      <Its />
    </div>
  );
}
