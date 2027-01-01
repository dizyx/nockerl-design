/**
 * SessionPanelDemo: three sessions in one pill above a small chat. The plus opens a new session panel, and a right
 * click or a long press on a session opens its own panel with accounts and a second confirmation page.
 */
import { useState } from 'react';
import {
  NockerlButton,
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlLogo,
  NockerlMessage,
  NockerlRadioGroup,
  NockerlSegmentedControl,
  NockerlSessionChipsBar,
  NockerlSessionPanel,
  NockerlSwitch,
  type NockerlSession,
  type NockerlTool,
} from '@dizyx/nockerl-react';

const STAGE_HEIGHT = 480;
const STAR_SIZE = 17;

const STYLES = `
.nk-spdemo { position: relative; overflow: hidden; height: ${STAGE_HEIGHT}px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); background: var(--color-chat-bg); }
.nk-spdemo__feed { position: absolute; inset: 0; overflow-y: auto; scrollbar-width: none; padding: calc(var(--space-12) * 2) var(--space-4) var(--space-6); display: flex; flex-direction: column; gap: var(--space-3); }
.nk-spdemo__float { position: absolute; top: var(--space-3); left: 0; right: 0; z-index: 1; display: flex; justify-content: center; padding: 0 var(--space-3); pointer-events: none; }
.nk-spdemo__harness { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-spdemo__row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding-inline: var(--space-1); }
.nk-spdemo__note { margin: 0; color: var(--color-on-chrome-muted); }
.nk-spdemo__actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
`;

const STAR = <NockerlIcon size={STAR_SIZE} strokeWidth={2} path="M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6" />;
const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 3, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

const INITIAL_SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.6 } },
  { id: 'meadow', name: 'Meadow', state: 'new', context: 0.72, subagents: 2, runsOn: { model: 'Large 2.1', account: 'Personal 1', icon: CLOUD, left: 0.04 } },
  { id: 'hut', name: 'North Hut', state: 'rests', context: 0.22, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.6 } },
];

const HARNESS_SEGMENTS = [
  { value: 'cloud', label: 'Cloud agent', icon: STAR },
  { value: 'nockerl', label: 'Nockerl AI', icon: <NockerlLogo size={13} ariaLabel={null} /> },
];

const ACCOUNTS = [
  { value: 'p1', label: 'Personal 1', used: 0.96, description: '4% left', note: 'empty by 4 PM' },
  { value: 'p2', label: 'Personal 2', used: 0.62, description: '38% left', note: 'until Sun 11 PM' },
  { value: 'club', label: 'Alpine Club', disabledBecause: 'Login refused' },
];

const MESSAGES: Record<string, ['user' | 'agent', string][]> = {
  main: [
    ['user', 'How full is the cistern after the rain?'],
    ['agent', 'At 84 percent. The valve to the lower bed stays closed until Friday.'],
  ],
  meadow: [
    ['user', 'Check the soil sensors along the east fence.'],
    ['agent', 'Two subagents are reading the logs from last night. Moisture held steady at 41 percent.'],
  ],
  hut: [
    ['user', 'What did the roof thermometer record at dawn?'],
    ['agent', 'Minus two degrees at 05:40, rising to six degrees by nine.'],
  ],
};

export default function SessionPanelDemo() {
  const [sessions, setSessions] = useState(INITIAL_SESSIONS);
  const [open, setOpen] = useState('main');
  const [about, setAbout] = useState<string | null>('new');
  const [page, setPage] = useState<'main' | 'switch'>('main');
  const [draftName, setDraftName] = useState('Rain Gauge');
  const [harness, setHarness] = useState('cloud');
  const [account, setAccount] = useState('p2');
  const [pendingAccount, setPendingAccount] = useState('p2');
  const [moveOthers, setMoveOthers] = useState(true);

  const isNew = about === 'new';
  const target = sessions.find((one) => one.id === about);

  const openNew = (): void => {
    setDraftName(`Station ${sessions.length + 1}`);
    setPage('main');
    setAbout('new');
  };

  const openExisting = (id: string): void => {
    setPage('main');
    setAbout(id);
  };

  const startSession = (): void => {
    const clean = draftName.trim();
    if (!clean) return;
    const id = `session-${sessions.length + 1}`;
    setSessions((prev) => [...prev, { id, name: clean, state: 'rests', context: 0.05, runsOn: { model: 'Large 2.1', account: account === 'p1' ? 'Personal 1' : 'Personal 2', icon: CLOUD, left: 0.6 } }]);
    setOpen(id);
    setAbout(null);
  };

  const renameSession = (next: string): void => {
    if (!about || isNew) return;
    setSessions((prev) => prev.map((one) => (one.id === about ? { ...one, name: next } : one)));
  };

  const chooseAccount = (next: string): void => {
    if (isNew) {
      setAccount(next);
      return;
    }
    if (next !== account) {
      setPendingAccount(next);
      setPage('switch');
    }
  };

  const confirmSwitch = (): void => {
    setAccount(pendingAccount);
    setPage('main');
  };

  const activeMessages = MESSAGES[open] ?? [['agent', 'Ready for the first note from the weather station.']];

  const panel = about ? (
    <NockerlSessionPanel
      isNew={isNew}
      title={isNew ? draftName : (target?.name ?? '')}
      onTitleChange={isNew ? setDraftName : renameSession}
      choice={
        isNew ? (
          <NockerlSegmentedControl label="Harness" fullWidth value={harness} onChange={setHarness} segments={HARNESS_SEGMENTS} />
        ) : undefined
      }
      trailing={!isNew ? <span className="nk-spdemo__harness">{STAR}Cloud agent</span> : undefined}
      onStart={isNew ? startSession : undefined}
      startDisabled={isNew && draftName.trim().length === 0}
      page={page}
    >
      {page === 'main' ? (
        <NockerlRadioGroup variant="tile" label="Account" showLabel={false} value={account} onChange={chooseAccount} options={ACCOUNTS} />
      ) : (
        <>
          <NockerlRadioGroup variant="tile" label="Account" showLabel={false} value={pendingAccount} onChange={setPendingAccount} options={ACCOUNTS} />
          <div className="nk-spdemo__row">
            <span>The 2 others on {account === 'p1' ? 'Personal 1' : 'Personal 2'}, too</span>
            <NockerlSwitch checked={moveOthers} onChange={setMoveOthers} ariaLabel="Move the other sessions too" />
          </div>
          <p className="nk-spdemo__note">Each running session finishes its current step and continues on the chosen account.</p>
          <div className="nk-spdemo__actions">
            <NockerlButton variant="ghost" text="Back" onClick={() => setPage('main')} />
            <NockerlButton variant="primary" text="Switch and go on" onClick={confirmSwitch} />
          </div>
        </>
      )}
    </NockerlSessionPanel>
  ) : undefined;

  return (
    <>
      <style>{STYLES}</style>
      <div className="nk-spdemo">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <div className="nk-spdemo__feed">
          {activeMessages.map(([from, text]) => (
            <NockerlMessage key={text} from={from}>
              {text}
            </NockerlMessage>
          ))}
        </div>
        <div className="nk-spdemo__float">
          <NockerlSessionChipsBar
            sessions={sessions}
            open={open}
            onOpen={setOpen}
            title="Greenhouse"
            onAdd={openNew}
            onHold={openExisting}
            tools={TOOLS}
            panel={panel}
            panelAbout={about ?? undefined}
            onPanelClose={() => setAbout(null)}
          />
        </div>
      </div>
    </>
  );
}
