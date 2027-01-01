/**
 * session-panel.tsx: interactive browser fixture for session-panel.browser.ts.
 * Mounts NockerlSessionChipsBar with NockerlSessionPanel and exposes `show`, `patch`, and `heard` to Playwright.
 */
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlButton,
  NockerlIcon,
  NockerlLogo,
  NockerlRadioGroup,
  NockerlSegmentedControl,
  NockerlSessionChipsBar,
  NockerlSessionPanel,
  type NockerlSession,
  type NockerlTool,
} from '../packages/react/src/index';
import { fonts } from './look';

const STAR = <NockerlIcon size={17} strokeWidth={2} path="M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6" />;
const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 5, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

export const BASE_SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.6 } },
  { id: 'pm', name: 'Greenhouse', state: 'new', context: 0.22 },
  { id: 'b1', name: 'South Ridge', state: 'works', context: 0.72, subagents: 2 },
  { id: 'b2', name: 'Rain Gauge', state: 'rests', context: 0.12 },
];

export const TWELVE_SESSIONS: NockerlSession[] = Array.from({ length: 12 }, (_, i) => ({
  id: `s${i + 1}`,
  name: `Station ${i + 1}`,
  state: i === 0 ? 'works' : i === 5 ? 'asks' : 'rests',
  context: ((i + 1) * 0.07) % 1,
}));

export interface Shown {
  sessions?: NockerlSession[] | undefined;
  only?: number | undefined;
  open?: string | undefined;
  panelOpen?: boolean | undefined;
  panelAbout?: string | undefined;
  isNew?: boolean | undefined;
  title?: string | undefined;
  page?: 'main' | 'confirm' | 'tall' | undefined;
  panelFreeBelow?: number | undefined;
  startDisabled?: boolean | undefined;
  withTools?: boolean | undefined;
}

let heard: string[] = [];
const hear = (msg: string): void => void heard.push(msg);

let currentState: Shown = {};
let setExternal: ((update: (prev: Shown) => Shown) => void) | undefined;

function Stage({ initial }: { initial: Shown }) {
  const [state, setState] = useState<Shown>(initial);
  currentState = state;
  setExternal = setState;

  const {
    only,
    sessions = only !== undefined ? BASE_SESSIONS.slice(0, only) : BASE_SESSIONS,
    open = sessions[0]?.id ?? 'main',
    panelOpen = false,
    panelAbout = 'new',
    isNew = panelAbout === 'new',
    title = isNew ? 'Weather 5' : (sessions.find((s) => s.id === panelAbout)?.name ?? 'Session'),
    page = 'main',
    panelFreeBelow,
    startDisabled = false,
    withTools = true,
  } = state;

  const [harness, setHarness] = useState('cloud');
  const [account, setAccount] = useState('p2');

  let pageContent: ReactNode;
  if (page === 'tall') {
    pageContent = (
      <div data-tall-page style={{ height: 2000, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <p data-tall="top">Top of tall page</p>
        <p data-tall="mid">Middle of tall page</p>
        <p data-tall="bot">Bottom of tall page</p>
      </div>
    );
  } else if (page === 'confirm') {
    pageContent = (
      <div data-page="confirm" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p>The 4 others on Personal 1 move along as well. Each finishes its step and continues.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <NockerlButton variant="ghost" text="Back" onClick={() => setState((s) => ({ ...s, page: 'main' }))} />
          <NockerlButton variant="primary" text="Switch and go on" onClick={() => hear('switched')} />
        </div>
      </div>
    );
  } else {
    pageContent = (
      <div data-page="main" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <NockerlRadioGroup
          variant="tile"
          label="Account"
          showLabel={false}
          value={account}
          onChange={(next) => {
            setAccount(next);
            hear(`account ${next}`);
          }}
          options={[
            { value: 'p1', label: 'Personal 1', used: 0.96, description: '4% left', note: 'empty by 4 PM' },
            { value: 'p2', label: 'Personal 2', used: 0.62, description: '38% left', note: 'until Sun 11 PM' },
            { value: 'w', label: 'Alpine Club', disabledBecause: 'Login refused' },
          ]}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <NockerlButton variant="ghost" text="Next page" onClick={() => setState((s) => ({ ...s, page: 'confirm' }))} />
        </div>
      </div>
    );
  }

  const panelNode = panelOpen ? (
    <NockerlSessionPanel
      isNew={isNew}
      title={title}
      onTitleChange={(next) => {
        hear(`title ${next}`);
        setState((s) => ({
          ...s,
          title: next,
          sessions: isNew ? s.sessions : (s.sessions ?? BASE_SESSIONS).map((one) => (one.id === panelAbout ? { ...one, name: next } : one)),
        }));
      }}
      choice={
        isNew ? (
          <NockerlSegmentedControl
            label="Harness"
            fullWidth
            value={harness}
            onChange={setHarness}
            segments={[
              { value: 'cloud', label: 'Cloud agent', icon: STAR },
              { value: 'nockerl', label: 'Nockerl AI', icon: <NockerlLogo size={13} ariaLabel={null} /> },
            ]}
          />
        ) : undefined
      }
      trailing={!isNew ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-on-chrome-muted)' }}>{STAR}Cloud agent</span> : undefined}
      onStart={isNew ? () => hear('start') : undefined}
      startDisabled={startDisabled}
      page={page}
    >
      {pageContent}
    </NockerlSessionPanel>
  ) : undefined;

  return (
    <div style={{ padding: '12px 12px 0', display: 'flex', justifyContent: 'center' }}>
      <NockerlSessionChipsBar
        sessions={sessions}
        open={open}
        onOpen={(id) => {
          hear(`open ${id}`);
          setState((s) => ({ ...s, open: id }));
        }}
        title="Greenhouse"
        onAdd={() => {
          hear('add');
          setState((s) => ({ ...s, panelOpen: true, panelAbout: 'new', isNew: true, title: 'Weather 5', page: 'main' }));
        }}
        onHold={(id) => {
          hear(`hold ${id}`);
          const found = sessions.find((s) => s.id === id);
          setState((s) => ({ ...s, panelOpen: true, panelAbout: id, isNew: false, title: found?.name ?? id, page: 'main' }));
        }}
        tools={withTools ? TOOLS : undefined}
        panel={panelNode}
        panelAbout={panelAbout}
        onPanelClose={() => {
          hear('close');
          setState((s) => ({ ...s, panelOpen: false }));
        }}
        panelFreeBelow={panelFreeBelow}
      />
    </div>
  );
}

const root = createRoot(document.getElementById('picture')!);
let mountKey = 0;

async function show(initial: Shown = {}): Promise<void> {
  await fonts;
  mountKey += 1;
  currentState = { ...initial };
  flushSync(() => root.render(<Stage key={mountKey} initial={currentState} />));
}

function patch(partial: Partial<Shown>): void {
  flushSync(() => setExternal?.((prev) => ({ ...prev, ...partial })));
}

function prependSession(id: string, name: string): void {
  const prev = currentState.sessions ?? BASE_SESSIONS;
  patch({ sessions: [{ id, name, state: 'rests', context: 0.4 }, ...prev] });
}

function startNewAndClose(id: string, name: string): void {
  const prev = currentState.sessions ?? (currentState.only !== undefined ? BASE_SESSIONS.slice(0, currentState.only) : BASE_SESSIONS);
  patch({
    only: undefined,
    sessions: [...prev, { id, name, state: 'rests', context: 0.1, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.6 } }],
    open: id,
    panelOpen: false,
  });
}

Object.assign(globalThis, { show, patch, prependSession, startNewAndClose, heard: () => heard.splice(0), TWELVE_SESSIONS, BASE_SESSIONS });
