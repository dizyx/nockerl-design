/**
 * fork.tsx: interactive browser fixture for fork.browser.ts and fork-edge.browser.ts.
 * Mounts a project-like stage with faceted background, high-contrast chat behind the pill,
 * NockerlSessionChipsBar, NockerlSessionPanel ("Fork" with NockerlPanelRow + NockerlTextArea),
 * and an optional NockerlWindow above the app.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlButton,
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlIconButton,
  NockerlMessage,
  NockerlPanelRow,
  NockerlSelect,
  NockerlSessionChipsBar,
  NockerlSessionPanel,
  NockerlTextArea,
  NockerlWindow,
  type NockerlHarness,
  type NockerlSelectOption,
  type NockerlSession,
  type NockerlTool,
} from '../packages/react/src/index';
import { fonts } from './look';

const LEAF_HARNESS: NockerlHarness = {
  name: 'Leaf',
  logo: (
    <svg viewBox="0 0 16 16" fill="none" stroke="#5aa678" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13 4.5 6.5 13 3 9.5 11.5 3 13ZM3 13 10.5 5.5" />
    </svg>
  ),
};

const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const CROSS = <NockerlIcon path="M18 6 6 18M6 6l12 12" size="sm" />;

export const FORK_ACCOUNTS: NockerlSelectOption[] = [
  { value: 'p2', label: 'Personal 2', note: '38% left', secondary: '38% left' },
  { value: 'p1', label: 'Personal 1', note: '26% left', secondary: '26% left, reads the whole chat once' },
  { value: 'club', label: 'Alpine Club', note: '100% left', secondary: '100% left, reads the whole chat once' },
];

const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 3, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

export interface ForkRowDef {
  id: string;
  name: string;
  text: string;
  account?: string | undefined;
}

export interface ForkStageState {
  sessions?: NockerlSession[] | undefined;
  open?: string | undefined;
  panelOpen?: boolean | undefined;
  panelAbout?: string | undefined;
  rows?: ForkRowDef[] | undefined;
  withTools?: boolean | undefined;
  spacerBefore?: number | undefined;
  spacerAfter?: number | undefined;
  panelFreeBelow?: number | undefined;
  showStripe?: boolean | undefined;
  windowOpen?: boolean | undefined;
  theme?: 'dark' | 'light' | undefined;
  unmounted?: boolean | undefined;
  customRows?: boolean | undefined;
}

export const DEFAULT_SESSIONS: NockerlSession[] = [
  { id: 'pm', name: 'Main', state: 'works', context: 0.44, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'research', name: 'Meadow', state: 'new', context: 0.31, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'b4', name: 'North Hut', state: 'rests', context: 0.22 },
];

export const DEFAULT_ROWS: ForkRowDef[] = [
  { id: 'one', name: 'South Ridge', text: 'Check the rain gauge along the south ridge', account: 'p2' },
  { id: 'two', name: 'East Fence', text: 'Read the soil sensors by the east fence', account: 'club' },
];

export const MANY_SESSIONS: NockerlSession[] = Array.from({ length: 8 }, (_, i) => ({
  id: `s${i + 1}`,
  name: `Station ${i + 1}`,
  state: i === 1 ? 'works' : 'rests',
  context: 0.2 + i * 0.08,
}));

const STYLES = `
.fk-stage { position: relative; width: 100%; height: 100vh; overflow: hidden; background: var(--color-chat-bg); }
.fk-chat { position: absolute; inset: 0; padding: 92px 16px 24px; display: flex; flex-direction: column; gap: 14px; }
.fk-stripe { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(90deg, #ff3b30 0 24px, #00e5ff 24px 48px); }
.fk-pill { position: absolute; top: 16px; left: 0; right: 0; z-index: 1; display: flex; justify-content: center; padding: 0 12px; pointer-events: none; }
.fk-rows { display: flex; flex-direction: column; gap: 12px; }
@container nk-session-panel (width >= 600px) {
  .fk-rows { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
}
.fk-says { margin: 0; color: var(--color-on-chrome-muted); }
.fk-foot { display: flex; align-items: center; justify-content: space-between; }
`;

let setExternal: ((fn: (prev: ForkStageState) => ForkStageState) => void) | undefined;
let stateNow: ForkStageState = {};

function Stage({ initial }: { initial: ForkStageState }) {
  const [state, setState] = useState<ForkStageState>(initial);
  setExternal = setState;
  stateNow = state;

  if (state.unmounted) return <div className="fk-stage" />;

  const {
    sessions = DEFAULT_SESSIONS,
    open = sessions[1]?.id ?? sessions[0]?.id ?? 'pm',
    panelOpen = true,
    panelAbout = open,
    rows = DEFAULT_ROWS,
    withTools = false,
    spacerBefore = 0,
    spacerAfter = 0,
    panelFreeBelow = 96,
    showStripe = false,
    windowOpen = false,
    customRows = false,
  } = state;

  const startFork = (custom?: { omitFrom?: boolean; unknownFrom?: boolean; afterOpen?: boolean }): void => {
    const idx = sessions.findIndex((s) => s.id === panelAbout);
    const insertAt = idx >= 0 ? idx + 1 : sessions.length;
    const added: NockerlSession[] = rows.map((r, i) => ({
      id: `fork-${r.id}`,
      name: r.name,
      state: 'works',
      context: 0.31,
      ...(custom?.omitFrom ? {} : { from: custom?.unknownFrom ? `missing-${i}` : r.id }),
    }));
    const nextSessions = [...sessions.slice(0, insertAt), ...added, ...sessions.slice(insertAt)];
    setState((prev) => ({
      ...prev,
      sessions: nextSessions,
      panelOpen: custom?.afterOpen ? true : false,
    }));
  };

  const flyStyle = state.showStripe ? { background: 'transparent' } : undefined;
  const panelNode = panelOpen ? (
    <NockerlSessionPanel
      title="Fork"
      onStart={() => startFork()}
      startLabel="Start all"
      page="fork"
      foot={<NockerlButton variant="ghost" size="sm" text="Another one" onClick={() => {}} />}
    >
      <p className="fk-says">Each one has the whole chat until here, and goes its own way.</p>
      {spacerBefore > 0 && <div data-spacer-before style={{ height: spacerBefore, flex: '0 0 auto' }} />}
      <div className="fk-rows">
        {rows.map((r, i) => (
          <NockerlPanelRow key={r.id} id={r.id}>
            {customRows ? (
              <div
                data-custom-row={r.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid var(--color-outline-subtle)',
                  background: 'var(--color-canvas-alt)',
                }}
              >
                {r.text}
              </div>
            ) : (
              <NockerlTextArea
                id={`field-${r.id}`}
                label={`Row ${i + 1}`}
                showLabel={false}
                value={r.text}
                onChange={(next) =>
                  setState((prev) => ({
                    ...prev,
                    rows: (prev.rows ?? DEFAULT_ROWS).map((one) => (one.id === r.id ? { ...one, text: next } : one)),
                  }))
                }
                minRows={1}
                maxRows={4}
                restRows={2}
                onMic={() => {}}
                corner={rows.length > 1 ? <NockerlIconButton icon={CROSS} label={`Remove ${r.name}`} size={32} onClick={() => {}} /> : undefined}
                accessory={
                  <NockerlSelect
                    quiet
                    label={`Account for ${r.name}`}
                    options={FORK_ACCOUNTS}
                    value={r.account ?? 'p2'}
                    onChange={(next) =>
                      setState((prev) => ({
                        ...prev,
                        rows: (prev.rows ?? DEFAULT_ROWS).map((one) => (one.id === r.id ? { ...one, account: next } : one)),
                      }))
                    }
                  />
                }
              />
            )}
          </NockerlPanelRow>
        ))}
      </div>
      {spacerAfter > 0 && <div data-spacer-after style={{ height: spacerAfter, flex: '0 0 auto' }} />}
    </NockerlSessionPanel>
  ) : undefined;

  return (
    <div className="fk-stage">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      {showStripe ? (
        <div className="fk-stripe" data-stripe />
      ) : (
        <div className="fk-chat">
          <NockerlMessage from="user" status="sent" meta={['3:02 PM']}>
            How full are the cisterns after the rain?
          </NockerlMessage>
          <NockerlMessage from="agent" meta={['3:14 PM', 'Large 2.1']}>
            The south tank stands at 84 percent, and the ridge gauge logged 18 mm since dawn.
          </NockerlMessage>
        </div>
      )}
      <div className="fk-pill">
        <NockerlSessionChipsBar
          style={flyStyle}
          sessions={sessions}
          open={open}
          onOpen={(id) => setState((prev) => ({ ...prev, open: id }))}
          title="Greenhouse"
          onAdd={() => setState((prev) => ({ ...prev, panelOpen: true, panelAbout: 'new' }))}
          onHold={(id) => setState((prev) => ({ ...prev, panelOpen: true, panelAbout: id }))}
          tools={withTools ? TOOLS : undefined}
          panel={panelNode}
          panelAbout={panelAbout}
          onPanelClose={() => setState((prev) => ({ ...prev, panelOpen: false }))}
          panelFreeBelow={panelFreeBelow}
        />
      </div>
      <NockerlWindow open={windowOpen} title="Settings" onDismiss={() => setState((prev) => ({ ...prev, windowOpen: false }))}>
        <p>Window above the app.</p>
      </NockerlWindow>
    </div>
  );
}

const root = createRoot(document.getElementById('picture')!);
let mountKey = 0;

async function show(initial: ForkStageState = {}): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = initial.theme ?? 'dark';
  mountKey += 1;
  stateNow = { ...initial };
  flushSync(() => root.render(<Stage key={mountKey} initial={stateNow} />));
}

function patch(partial: Partial<ForkStageState>): void {
  flushSync(() => setExternal?.((prev) => ({ ...prev, ...partial })));
}

function triggerFork(opts?: { omitFrom?: boolean; unknownFrom?: boolean; insertAt?: number; openFirst?: boolean; withHarness?: boolean }): void {
  const sessions = stateNow.sessions ?? DEFAULT_SESSIONS;
  const rows = stateNow.rows ?? DEFAULT_ROWS;
  const about = stateNow.panelAbout ?? stateNow.open ?? sessions[1]?.id ?? sessions[0]?.id;
  const idx = opts?.insertAt ?? (() => {
    const at = sessions.findIndex((s) => s.id === about);
    return at >= 0 ? at + 1 : sessions.length;
  })();
  const added: NockerlSession[] = rows.map((r, i) => ({
    id: `fork-${r.id}`,
    name: r.name,
    state: 'works',
    context: 0.31,
    ...(opts?.withHarness ? { harness: LEAF_HARNESS } : {}),
    ...(opts?.omitFrom ? {} : { from: opts?.unknownFrom ? `unknown-${i}` : r.id }),
  }));
  const next = [...sessions.slice(0, idx), ...added, ...sessions.slice(idx)];
  patch({
    sessions: next,
    ...(opts?.openFirst && added[0] ? { open: added[0].id } : {}),
    panelOpen: false,
  });
}

function tickSessions(step: number): void {
  const sessions = stateNow.sessions ?? DEFAULT_SESSIONS;
  patch({
    sessions: sessions.map((s, i) => ({
      ...s,
      context: ((s.context ?? 0.2) + 0.03 * ((i + step) % 3 + 1)) % 0.95,
    })),
  });
}

Object.assign(globalThis, { show, patch, triggerFork, tickSessions, DEFAULT_SESSIONS, DEFAULT_ROWS, MANY_SESSIONS });
