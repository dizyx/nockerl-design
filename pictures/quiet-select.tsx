/**
 * quiet-select.tsx: browser fixture for quiet-select.browser.ts and visual comparisons.
 * Hosts side-by-side ghost button vs quiet select, narrow truncation containers, bottom-edge flip,
 * normal select with note, and a full interactive Fork session panel (including fork flight).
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
  type NockerlSelectOption,
  type NockerlSession,
} from '../packages/react/src/index';
import { fonts } from './look';

const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const CROSS = <NockerlIcon path="M18 6 6 18M6 6l12 12" size="sm" />;
const CHEV = <NockerlIcon path="m6 9 6 6 6-6" size="xs" />;
const PLUS = <NockerlIcon name="plus" size="sm" />;

const ACCOUNTS: NockerlSelectOption[] = [
  { value: 'p2', label: 'Personal 2', note: '38% left', secondary: '38% left' },
  { value: 'p1', label: 'Personal 1', note: '26% left', secondary: '26% left, reads the whole chat once' },
  { value: 'club', label: 'Alpine Club', note: '100% left', secondary: '100% left, reads the whole chat once' },
];

const SHORT_OPTIONS: NockerlSelectOption[] = [
  { value: 'a', label: 'Off' },
  { value: 'b', label: 'Low' },
  { value: 'c', label: 'High' },
];

const BASE_SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.44, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'meadow', name: 'Meadow', state: 'new', context: 0.31, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'hut', name: 'North Hut', state: 'rests', context: 0.22 },
];

const BASE_ROWS = [
  { id: 'one', name: 'South Ridge', text: 'Check the rain gauge along the south ridge', account: 'p2' },
  { id: 'two', name: 'East Fence', text: 'Read the soil sensors by the east fence', account: 'club' },
];

const STYLES = `
.qs-stage { position: relative; min-height: 100vh; box-sizing: border-box; background: var(--color-chat-bg); color: var(--color-on-card); font-family: var(--font-family-sans); }
.qs-chat { position: absolute; inset: 0; padding: 92px 16px 24px; display: flex; flex-direction: column; gap: 14px; }
.qs-pill { position: absolute; top: 16px; left: 0; right: 0; z-index: 1; display: flex; justify-content: center; padding: 0 12px; pointer-events: none; }
.qs-rows { display: flex; flex-direction: column; gap: 12px; }
@container nk-session-panel (width >= 600px) {
  .qs-rows { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
}
.qs-says { margin: 0; color: var(--color-on-chrome-muted); }
.qs-lab { padding: 24px; display: flex; flex-direction: column; gap: 20px; align-items: flex-start; }
.qs-pair { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; padding: 16px; background: var(--color-canvas-alt); border: 1px solid var(--color-outline-subtle); border-radius: var(--radius-control); }
.qs-line { display: flex; align-items: center; gap: 8px; }
.qs-narrow { display: flex; overflow: hidden; border: 1px dashed var(--color-card-hairline); }
.qs-bottom { position: fixed; left: 24px; bottom: 24px; }
`;

export type QuietMode = 'fork' | 'lab' | 'compare';

export interface QuietState {
  mode?: QuietMode | undefined;
  theme?: 'dark' | 'light' | undefined;
  panelOpen?: boolean | undefined;
  extraRows?: number | undefined;
  narrowWidth?: number | undefined;
}

let setExternal: ((fn: (prev: QuietState) => QuietState) => void) | undefined;
let triggerForkFn: (() => void) | undefined;

function ForkView({ initialPanelOpen = true, extraRows = 0 }: { initialPanelOpen?: boolean; extraRows?: number }) {
  const [sessions, setSessions] = useState<NockerlSession[]>(BASE_SESSIONS);
  const [panelOpen, setPanelOpen] = useState(initialPanelOpen);
  const [rows, setRows] = useState(() => [
    ...BASE_ROWS,
    ...Array.from({ length: extraRows }, (_, i) => ({
      id: `extra-${i}`,
      name: `Station ${i + 3}`,
      text: `Inspect sensor group ${i + 3} after rain`,
      account: 'p2',
    })),
  ]);

  const startFork = (): void => {
    const added: NockerlSession[] = rows.map((r) => ({
      id: `fork-${r.id}`,
      name: r.name,
      state: 'works',
      context: 0.31,
      from: r.id,
    }));
    setSessions((prev) => [...prev.slice(0, 2), ...added, ...prev.slice(2)]);
    setPanelOpen(false);
  };
  triggerForkFn = () => flushSync(startFork);

  return (
    <div className="qs-stage">
      <NockerlFacetedBackground bare aria-hidden="true" />
      <div className="qs-chat">
        <NockerlMessage from="user" status="sent" meta={['3:02 PM']}>
          How full are the cisterns after the rain?
        </NockerlMessage>
        <NockerlMessage from="agent" meta={['3:14 PM', 'Large 2.1']}>
          The south tank stands at 84 percent, and the ridge gauge logged 18 mm since dawn.
        </NockerlMessage>
      </div>
      <div className="qs-pill">
        <NockerlSessionChipsBar
          sessions={sessions}
          open="meadow"
          onOpen={() => {}}
          title="Greenhouse"
          onAdd={() => setPanelOpen(true)}
          onHold={() => setPanelOpen(true)}
          panelAbout="meadow"
          onPanelClose={() => setPanelOpen(false)}
          panel={
            panelOpen ? (
              <NockerlSessionPanel
                title="Fork"
                onStart={startFork}
                startLabel="Start all"
                page="fork"
                foot={<NockerlButton variant="ghost" size="sm" leadingIcon={PLUS} text="Another one" onClick={() => {}} />}
              >
                <p className="qs-says">Each one has the whole chat until here, and goes its own way.</p>
                <div className="qs-rows">
                  {rows.map((r, i) => (
                    <NockerlPanelRow key={r.id} id={r.id}>
                      <NockerlTextArea
                        id={`field-${r.id}`}
                        label={`Idea ${i + 1}`}
                        showLabel={false}
                        value={r.text}
                        onChange={(next) => setRows((prev) => prev.map((one) => (one.id === r.id ? { ...one, text: next } : one)))}
                        minRows={1}
                        maxRows={4}
                        restRows={2}
                        onMic={() => {}}
                        corner={<NockerlIconButton icon={CROSS} label={`Remove ${r.name}`} size={32} onClick={() => {}} />}
                        accessory={
                          <NockerlSelect
                            quiet
                            label={`Account for ${r.name}`}
                            options={ACCOUNTS}
                            value={r.account}
                            onChange={(next) => setRows((prev) => prev.map((one) => (one.id === r.id ? { ...one, account: next } : one)))}
                          />
                        }
                      />
                    </NockerlPanelRow>
                  ))}
                </div>
              </NockerlSessionPanel>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}

function LabView({ narrowWidth = 140 }: { narrowWidth?: number }) {
  const [account, setAccount] = useState<string | null>('p2');
  const [shortVal, setShortVal] = useState<string | null>('a');
  const [normalVal, setNormalVal] = useState<string | null>('p2');
  const [bottomVal, setBottomVal] = useState<string | null>('p2');

  return (
    <div className="qs-stage qs-lab">
      <div className="qs-pair" id="compare-box">
        <div className="qs-line" id="ghost-line">
          <NockerlButton id="ghost-btn" variant="ghost" size="sm" text="Personal 2" trailingIcon={CHEV} onClick={() => {}} />
        </div>
        <div className="qs-line" id="quiet-line">
          <NockerlSelect quiet label="Quiet plain" options={[{ value: 'p2', label: 'Personal 2' }, { value: 'p1', label: 'Personal 1' }]} value="p2" onChange={() => {}} />
        </div>
        <div className="qs-line" id="quiet-note-line">
          <NockerlSelect quiet label="Quiet account" options={ACCOUNTS} value={account} onChange={setAccount} />
        </div>
      </div>

      <div className="qs-narrow" id="narrow-box" style={{ width: narrowWidth }}>
        <NockerlSelect quiet label="Narrow account" options={ACCOUNTS} value={account} onChange={setAccount} />
      </div>

      <div id="short-box">
        <NockerlSelect quiet label="Short list" options={SHORT_OPTIONS} value={shortVal} onChange={setShortVal} />
      </div>

      <div id="normal-box" style={{ width: 280 }}>
        <NockerlSelect label="Normal with note" options={ACCOUNTS} value={normalVal} onChange={setNormalVal} />
      </div>

      <div className="qs-bottom" id="bottom-box">
        <NockerlSelect quiet label="Bottom account" options={ACCOUNTS} value={bottomVal} onChange={setBottomVal} />
      </div>
    </div>
  );
}

function CompareView() {
  return (
    <div className="qs-stage qs-lab" style={{ padding: 24, gap: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--color-on-chrome-muted)' }}>Small ghost button (before) vs quiet select (new)</div>
      <div className="qs-pair" style={{ width: 360 }}>
        <NockerlButton variant="ghost" size="sm" text="Personal 2" trailingIcon={CHEV} onClick={() => {}} />
        <NockerlSelect quiet label="Account without note" options={[{ value: 'p2', label: 'Personal 2' }]} value="p2" onChange={() => {}} />
        <NockerlSelect quiet label="Account with note" options={ACCOUNTS} value="p2" onChange={() => {}} />
      </div>
    </div>
  );
}

function Stage({ initial }: { initial: QuietState }) {
  const [state, setState] = useState<QuietState>(initial);
  setExternal = setState;
  return (
    <>
      <style>{STYLES}</style>
      {state.mode === 'lab' ? (
        <LabView narrowWidth={state.narrowWidth ?? 140} />
      ) : state.mode === 'compare' ? (
        <CompareView />
      ) : (
        <ForkView initialPanelOpen={state.panelOpen ?? true} extraRows={state.extraRows ?? 0} />
      )}
    </>
  );
}

const root = createRoot(document.getElementById('picture')!);
let mountKey = 0;

async function show(initial: QuietState = {}): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = initial.theme ?? 'dark';
  mountKey += 1;
  flushSync(() => root.render(<Stage key={mountKey} initial={initial} />));
}

function patch(partial: Partial<QuietState>): void {
  flushSync(() => setExternal?.((prev) => ({ ...prev, ...partial })));
}

function triggerFork(): void {
  triggerForkFn?.();
}

Object.assign(globalThis, { show, patch, triggerFork });
