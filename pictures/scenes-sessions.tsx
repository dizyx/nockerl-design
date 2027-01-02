/**
 * scenes-sessions.tsx: the sessions of a project, alone and in one pill. The Android package has the same example, "Greenhouse".
 */
import {
  NockerlButton,
  NockerlIcon,
  NockerlLogo,
  NockerlProductMark,
  NockerlRadioGroup,
  NockerlSegmentedControl,
  NockerlSessionChip,
  NockerlSessionChipsBar,
  NockerlSessionPanel,
  NockerlSwitch,
  type NockerlHarness,
  type NockerlSession,
  type NockerlSessionChipsBarProps,
  type NockerlTool,
} from '../packages/react/src/index';
import { SCREENS, type Scene } from './scene';

const nothing = (): void => undefined;
const cloud = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const star = <NockerlIcon size={17} strokeWidth={2} path="M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6" />;
const chipIcon = (
  <NockerlIcon>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <rect x="8" y="8" width="8" height="8" rx="1" />
    <path d="M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2" />
  </NockerlIcon>
);

export const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34 },
  { id: 'pm', name: 'PM', state: 'new', context: 0.22 },
  { id: 'b1', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2 },
  { id: 'b2', name: 'Builder 2', state: 'asks', context: 0.12 },
  { id: 'review', name: 'Review', state: 'rests', context: 0.91 },
  { id: 'night', name: 'Night', state: 'failed', context: 0.5 },
];
/** All of them run on the same account, and so much of its budget is left. */
export const on = (left: number): NockerlSession[] => SESSIONS.map((one) => ({ ...one, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: cloud, left, until: '7 AM' } }));
export const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 5, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

const Pill = (props: NockerlSessionChipsBarProps) => <NockerlSessionChipsBar open="main" title="Greenhouse" onTitle={nothing} onOpen={nothing} onAdd={nothing} onHold={nothing} tools={TOOLS} {...props} />;

const pill: Scene = {
  name: 'pill',
  widths: SCREENS.slice(0, 2),
  on: 'chat',
  show: () => (
    <div className="column">
      <Pill sessions={SESSIONS} />
      <Pill sessions={on(0.12).slice(0, 3)} open="pm" tool="tasks" />
      <Pill sessions={on(0.8)} />
      <Pill sessions={on(0).slice(0, 1)} />
      <NockerlSessionChipsBar sessions={SESSIONS.slice(0, 2)} open="pm" />
    </div>
  ),
};

/** How a session can be doing, and how full its context can be. */
const chips: Scene = {
  name: 'session-chips',
  widths: [850],
  show: () => (
    <div className="row">
      {SESSIONS.map(({ name, state, context, subagents }) => (
        <NockerlSessionChip key={name} active={name === 'Main'} dot={({ asks: 'attention', failed: 'failed', works: 'streaming', new: 'unread', rests: 'idle' } as const)[state!]} name={name} subagents={subagents} ratio={context!} />
      ))}
      <NockerlSessionChip active={false} dot="idle" name="An old one" ratio={null} />
      <NockerlSessionChip active={false} dot="streaming" name="Everything about the rain of last summer" subagents={12} ratio={0.6} href="#rain" />
    </div>
  ),
};

const PANEL_SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34 },
  { id: 'pm', name: 'Meadow', state: 'new', context: 0.72, subagents: 2 },
  { id: 'b1', name: 'Hut 4', state: 'rests', context: 0.22 },
];

const HARNESS_SEGMENTS = [
  { value: 'cloud', label: 'Cloud agent', icon: star },
  { value: 'nockerl', label: 'Nockerl AI', icon: <NockerlLogo size={13} ariaLabel={null} /> },
];

const ACCOUNTS = [
  { value: 'p1', label: 'Personal 1', used: 0.96, description: '4% left', note: 'empty by 4 PM' },
  { value: 'p2', label: 'Personal 2', used: 0.62, description: '38% left', note: 'until Sun 11 PM' },
  { value: 'w', label: 'Alpine Club', disabledBecause: 'Login refused' },
];

const PLACES = [
  { value: 'local', label: 'Local', icon: chipIcon, description: 'Nothing is loaded', note: 'Idle profile' },
  { value: 'router', label: 'Cloud router', icon: cloud, description: '338 models', note: 'billed per use' },
];

/** The session panel in four states: a new one, an existing one, one page deeper, and with the start button off. */
const sessionPanel: Scene = {
  name: 'session-panel',
  widths: [411, 900],
  high: 2200,
  on: 'chat',
  show: () => (
    <div className="column">
      <Pill
        sessions={PANEL_SESSIONS}
        open="main"
        panelAbout="new"
        onPanelClose={nothing}
        panel={
          <NockerlSessionPanel
            isNew
            title="Rain Gauge"
            onTitleChange={nothing}
            choice={<NockerlSegmentedControl label="Harness" fullWidth value="cloud" segments={HARNESS_SEGMENTS} />}
            onStart={nothing}
            page="new"
          >
            <NockerlRadioGroup variant="tile" label="Account" showLabel={false} value="p2" options={ACCOUNTS} />
          </NockerlSessionPanel>
        }
      />
      <Pill
        sessions={PANEL_SESSIONS}
        open="main"
        panelAbout="pm"
        onPanelClose={nothing}
        panel={
          <NockerlSessionPanel
            title="Meadow"
            onTitleChange={nothing}
            trailing={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--color-on-chrome-muted)', fontSize: 'var(--font-size-14)' }}>
                {star}Cloud agent
              </span>
            }
            page="existing"
          >
            <NockerlRadioGroup variant="tile" label="Account" showLabel={false} value="p1" options={ACCOUNTS} />
          </NockerlSessionPanel>
        }
      />
      <Pill
        sessions={PANEL_SESSIONS}
        open="main"
        panelAbout="pm"
        onPanelClose={nothing}
        panel={
          <NockerlSessionPanel
            title="Meadow"
            trailing={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--color-on-chrome-muted)', fontSize: 'var(--font-size-14)' }}>
                {star}Cloud agent
              </span>
            }
            page="switch"
          >
            <NockerlRadioGroup variant="tile" label="Account" showLabel={false} value="p2" options={ACCOUNTS} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingInline: 4 }}>
              <span>The 4 others on Personal 1, too</span>
              <NockerlSwitch checked onChange={nothing} ariaLabel="The 4 others on Personal 1, too" />
            </div>
            <p style={{ color: 'var(--color-on-chrome-muted)' }}>Two of the four work. Each finishes its step and continues on the new account.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <NockerlButton variant="ghost" text="Back" onClick={nothing} />
              <NockerlButton variant="primary" text="Switch and go on" onClick={nothing} />
            </div>
          </NockerlSessionPanel>
        }
      />
      <Pill
        sessions={PANEL_SESSIONS}
        open="main"
        panelAbout="new"
        onPanelClose={nothing}
        panel={
          <NockerlSessionPanel
            isNew
            title="North Hut"
            onTitleChange={nothing}
            choice={<NockerlSegmentedControl label="Harness" fullWidth value="nockerl" segments={HARNESS_SEGMENTS} />}
            onStart={nothing}
            startDisabled
            page="new"
          >
            <NockerlRadioGroup variant="tile" label="Place" showLabel={false} value="local" options={PLACES} />
          </NockerlSessionPanel>
        }
      />
    </div>
  ),
};

/** A single short session whose pill widens so the edge label ends about where the straight part of the edge ends. */
const pillWideForLabel: Scene = {
  name: 'pill-wide-for-label',
  widths: SCREENS.slice(0, 2),
  on: 'chat',
  show: () => (
    <div className="column" style={{ paddingTop: 4 }}>
      <NockerlSessionChipsBar
        sessions={[{ id: 'primary', name: 'Primary', state: 'rests', context: 0.25, runsOn: { model: 'Large 2.1', account: 'Personal 1', icon: star } }]}
        open="primary"
        onOpen={nothing}
        onAdd={nothing}
        onHold={nothing}
      />
      <NockerlSessionChipsBar
        sessions={[{ id: 'pm', name: 'PM', state: 'rests', context: 0.25, runsOn: { model: 'Large 2.1', account: 'Personal 1', icon: star } }]}
        open="pm"
        title="Greenhouse"
        onTitle={nothing}
        onOpen={nothing}
        onAdd={nothing}
        onHold={nothing}
      />
      <NockerlSessionChipsBar
        sessions={[{ id: 'local', name: 'Local', state: 'rests', context: 0.25, runsOn: { model: 'Mountain-Fast-4.1', account: 'Personal 1', icon: star } }]}
        open="local"
        onOpen={nothing}
        onAdd={nothing}
        onHold={nothing}
      />
    </div>
  ),
};

export const SNOWFLAKE_HARNESS: NockerlHarness = {
  name: 'Flake',
  logo: (
    <svg viewBox="0 0 16 16" fill="none" stroke="#5b9bd5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75l-11.2 6.5M6.2 3.2 8 4.8l1.8-1.6M6.2 12.8 8 11.2l1.8 1.6" />
    </svg>
  ),
};

export const LEAF_HARNESS: NockerlHarness = {
  name: 'Leaf',
  logo: (
    <svg viewBox="0 0 16 16" fill="none" stroke="#5aa678" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13 4.5 6.5 13 3 9.5 11.5 3 13ZM3 13 10.5 5.5" />
    </svg>
  ),
};

export const PEAKS_HARNESS: NockerlHarness = {
  name: 'Nockerl',
  logo: <NockerlLogo ariaLabel={null} />,
};

export const VOICE_HARNESS: NockerlHarness = {
  name: 'Voice',
  logo: <NockerlProductMark product="voice" ariaLabel={null} />,
};

const HARNESS_RUNS_ON = { model: 'Large 2.1', account: 'Personal 2', icon: cloud, left: 0.7 };
export const HARNESS_SESSIONS: NockerlSession[] = [
  { id: 'pm', name: 'PM', state: 'works', context: 0.34, harness: VOICE_HARNESS, runsOn: HARNESS_RUNS_ON },
  { id: 'b1', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2, harness: LEAF_HARNESS, runsOn: HARNESS_RUNS_ON },
  { id: 'b2', name: 'Builder 2', state: 'asks', context: 0.12, harness: LEAF_HARNESS, runsOn: HARNESS_RUNS_ON },
  { id: 'local', name: 'Local', state: 'new', context: 0.5, harness: PEAKS_HARNESS, runsOn: HARNESS_RUNS_ON },
  { id: 'review', name: 'Review', state: 'rests', context: 0.2, harness: SNOWFLAKE_HARNESS, runsOn: HARNESS_RUNS_ON },
  { id: 'night', name: 'Night', state: 'failed', context: 0.5, harness: VOICE_HARNESS, runsOn: HARNESS_RUNS_ON },
];

/** All five states with a harness logo in the pill, on a closed phone and wide. */
const pillHarness: Scene = {
  name: 'pill-harness',
  widths: [443, 850],
  on: 'chat',
  show: () => (
    <div className="column">
      <Pill sessions={HARNESS_SESSIONS} open="pm" />
      <Pill sessions={HARNESS_SESSIONS} open="pm" tools={undefined} />
    </div>
  ),
};

export const SESSION_SCENES: Scene[] = [pill, pillWideForLabel, pillHarness, chips, sessionPanel];
