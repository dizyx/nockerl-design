/**
 * SessionPanelForkDemo: live interactive example of a fork. Two rows stand in the open panel; pressing the start arrow
 * adds both sessions with `from` and closes the panel in one update so each row flies into its chip in the pill.
 */
import { useEffect, useRef, useState } from 'react';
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
} from '@dizyx/nockerl-react';

const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const CROSS = <NockerlIcon path="M18 6 6 18M6 6l12 12" size="sm" />;
const PLUS = <NockerlIcon name="plus" size="sm" />;

const STAGE_HEIGHT = 540;
const STAGE_HEIGHT_PHONE = 760;
/** As many rows as the stage has room for. */
const MOST = 4;
const PANEL_WIDE = 600;

const STYLES = `
.nk-fkdemo { position: relative; overflow: hidden; height: ${STAGE_HEIGHT}px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); background: var(--color-chat-bg); }
.nk-fkdemo__feed { position: absolute; inset: 0; overflow-y: auto; scrollbar-width: none; padding: calc(var(--space-12) * 2) var(--space-4) var(--space-6); display: flex; flex-direction: column; gap: var(--space-3); }
.nk-fkdemo__float { position: absolute; top: var(--space-3); left: 0; right: 0; z-index: 1; display: flex; justify-content: center; padding: 0 var(--space-3); pointer-events: none; }
.nk-fkdemo__says { margin: 0; color: var(--color-on-chrome-muted); }
.nk-fkdemo__rows { display: flex; flex-direction: column; gap: var(--space-3); }
@container nk-session-panel (width >= ${PANEL_WIDE}px) {
  .nk-fkdemo__rows { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
}
.nk-fkdemo__again { align-self: flex-start; margin-top: var(--space-2); }
@media (width < ${PANEL_WIDE}px) { .nk-fkdemo { height: ${STAGE_HEIGHT_PHONE}px; } }
`;

interface DraftRow {
  id: string;
  name: string;
  text: string;
  account: string;
}

const ACCOUNTS: NockerlSelectOption[] = [
  { value: 'p2', label: 'Personal 2', note: '38% left', secondary: '38% left' },
  { value: 'p1', label: 'Personal 1', note: '26% left', secondary: '26% left, reads the whole chat once' },
  { value: 'club', label: 'Alpine Club', note: '100% left', secondary: '100% left, reads the whole chat once' },
];

const INITIAL_SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.44, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'meadow', name: 'Meadow', state: 'new', context: 0.31, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'hut', name: 'North Hut', state: 'rests', context: 0.22 },
];

const INITIAL_ROWS: DraftRow[] = [
  { id: 'south', name: 'South Ridge', text: 'Check the rain gauge along the south ridge', account: 'p2' },
  { id: 'east', name: 'East Fence', text: 'Read the soil sensors by the east fence', account: 'club' },
];

const EXTRA_NAMES = ['West Cistern', 'Pine Trail', 'Wind Vane'];

export default function SessionPanelForkDemo() {
  const [sessions, setSessions] = useState<NockerlSession[]>(INITIAL_SESSIONS);
  const [open, setOpen] = useState('meadow');
  const [panelOpen, setPanelOpen] = useState(true);
  const [rows, setRows] = useState<DraftRow[]>(INITIAL_ROWS);
  const [round, setRound] = useState(1);

  const canStart = rows.some((r) => r.text.trim().length > 0);

  const startFork = (): void => {
    const ready = rows.filter((r) => r.text.trim().length > 0);
    if (ready.length === 0) return;
    const at = sessions.findIndex((s) => s.id === 'meadow');
    const insertAt = at >= 0 ? at + 1 : sessions.length;
    const created: NockerlSession[] = ready.map((r) => ({
      id: `fork-${round}-${r.id}`,
      name: r.name,
      state: 'works',
      context: 0.31,
      from: r.id,
    }));
    setSessions((prev) => [...prev.slice(0, insertAt), ...created, ...prev.slice(insertAt)]);
    setPanelOpen(false);
    setRound((n) => n + 1);
  };

  const resetDemo = (): void => {
    setSessions(INITIAL_SESSIONS);
    setOpen('meadow');
    setRows(INITIAL_ROWS);
    setPanelOpen(true);
  };

  const addRow = (): void => {
    const idx = rows.length;
    const name = EXTRA_NAMES[(idx - 2) % EXTRA_NAMES.length] ?? `Station ${idx + 1}`;
    setRows((prev) => [...prev, { id: `row-${Date.now()}-${idx}`, name, text: '', account: 'p2' }]);
  };

  // A new row stands at the end, where the last line of the page may cover it, so it comes into view. A NockerlPanelRow has no box of its own, and what it holds has one.
  const rowsBox = useRef<HTMLDivElement>(null);
  const before = useRef(rows.length);
  useEffect(() => {
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (rows.length > before.current) rowsBox.current?.lastElementChild?.firstElementChild?.scrollIntoView({ block: 'nearest', behavior });
    before.current = rows.length;
  }, [rows.length]);

  const panel = panelOpen ? (
    <NockerlSessionPanel
      title="Fork"
      onStart={startFork}
      startDisabled={!canStart}
      startLabel="Start all"
      page="fork"
      // With nothing in it, the line and its arrow stay where they are.
      foot={rows.length < MOST ? <NockerlButton variant="ghost" size="sm" leadingIcon={PLUS} text="Another one" onClick={addRow} /> : <></>}
    >
      <p className="nk-fkdemo__says">Each one has the whole chat until here, and goes its own way.</p>
      <div ref={rowsBox} className="nk-fkdemo__rows">
        {rows.map((r, i) => (
          <NockerlPanelRow key={r.id} id={r.id}>
            <NockerlTextArea
              label={`Fork ${i + 1}`}
              showLabel={false}
              value={r.text}
              placeholder="What should this session do?"
              onChange={(next) => setRows((prev) => prev.map((one) => (one.id === r.id ? { ...one, text: next } : one)))}
              minRows={1}
              maxRows={4}
              restRows={2}
              onMic={() => {}}
              corner={
                rows.length > 1 ? (
                  <NockerlIconButton
                    icon={CROSS}
                    label={`Remove ${r.name}`}
                    size={32}
                    onClick={() => setRows((prev) => prev.filter((one) => one.id !== r.id))}
                  />
                ) : undefined
              }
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
  ) : undefined;

  return (
    <>
      <style>{STYLES}</style>
      <div className="nk-fkdemo">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <div className="nk-fkdemo__feed">
          <NockerlMessage from="user" status="sent" meta={['3:02 PM']}>
            Which sensors need a check after the rain?
          </NockerlMessage>
          <NockerlMessage from="agent" meta={['3:14 PM', 'Large 2.1']}>
            The south ridge rain gauge and the east fence soil sensors both reported spikes at dawn.
          </NockerlMessage>
          {!panelOpen && (
            <div className="nk-fkdemo__again">
              <NockerlButton variant="secondary" size="sm" text="Fork again" onClick={resetDemo} />
            </div>
          )}
        </div>
        <div className="nk-fkdemo__float">
          <NockerlSessionChipsBar
            sessions={sessions}
            open={open}
            onOpen={setOpen}
            title="Greenhouse"
            onAdd={() => setPanelOpen(true)}
            onHold={() => setPanelOpen(true)}
            panel={panel}
            panelAbout="meadow"
            onPanelClose={() => setPanelOpen(false)}
          />
        </div>
      </div>
    </>
  );
}
