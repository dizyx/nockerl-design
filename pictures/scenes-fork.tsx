/**
 * scenes-fork.tsx: the Fork page of NockerlSessionPanel with two rows, and one frame from the middle of the flight (x around 0.45).
 */
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  NockerlButton,
  NockerlIcon,
  NockerlIconButton,
  NockerlPanelRow,
  NockerlSelect,
  NockerlSessionChipsBar,
  NockerlSessionPanel,
  NockerlTextArea,
  type NockerlSelectOption,
  type NockerlSession,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const CLOUD = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const CROSS = <NockerlIcon path="M18 6 6 18M6 6l12 12" size="sm" />;
const PLUS = <NockerlIcon name="plus" size="sm" />;

const FORK_ACCOUNTS: NockerlSelectOption[] = [
  { value: 'p2', label: 'Personal 2', note: '38% left', secondary: '38% left' },
  { value: 'p1', label: 'Personal 1', note: '26% left', secondary: '26% left, reads the whole chat once' },
  { value: 'club', label: 'Alpine Club', note: '100% left', secondary: '100% left, reads the whole chat once' },
];

const FORK_BASE: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.44, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'meadow', name: 'Meadow', state: 'new', context: 0.31, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: CLOUD, left: 0.71 } },
  { id: 'hut', name: 'North Hut', state: 'rests', context: 0.22 },
];

const FORK_ROWS = [
  { id: 'one', name: 'South Ridge', text: 'Check the rain gauge along the south ridge', account: 'p2' },
  { id: 'two', name: 'East Fence', text: 'Read the soil sensors by the east fence', account: 'club' },
];

const FORK_SCENE_STYLES = `
.nk-fk-rows { display: flex; flex-direction: column; gap: var(--space-3); }
@container nk-session-panel (width >= 600px) {
  .nk-fk-rows { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
}
.nk-fk-says { margin: 0; color: var(--color-on-chrome-muted); }
.nk-fk-slot { display: flex; justify-content: center; width: 100%; }
.nk-fk-mid { min-height: 260px; align-items: flex-start; }
`;

function ForkPanel() {
  return (
    <NockerlSessionPanel
      title="Fork"
      onStart={nothing}
      startLabel="Start all"
      page="fork"
      foot={<NockerlButton variant="ghost" size="sm" leadingIcon={PLUS} text="Another one" onClick={nothing} />}
    >
      <p className="nk-fk-says">Each one has the whole chat until here, and goes its own way.</p>
      <div className="nk-fk-rows">
        {FORK_ROWS.map((r, i) => (
          <NockerlPanelRow key={r.id} id={r.id}>
            <NockerlTextArea
              label={`Idea ${i + 1}`}
              showLabel={false}
              value={r.text}
              onChange={nothing}
              minRows={1}
              maxRows={4}
              restRows={2}
              onMic={nothing}
              corner={<NockerlIconButton icon={CROSS} label={`Remove ${r.name}`} size={32} onClick={nothing} />}
              accessory={
                <NockerlSelect
                  quiet
                  label={`Account for ${r.name}`}
                  options={FORK_ACCOUNTS}
                  value={r.account}
                  onChange={nothing}
                />
              }
            />
          </NockerlPanelRow>
        ))}
      </div>
    </NockerlSessionPanel>
  );
}

/** Runs the real fork flight under a deterministic stepped clock and freezes it at x around 0.45 for the visual snapshot. */
function ForkMidFlight() {
  const [sessions, setSessions] = useState<NockerlSession[]>(FORK_BASE);
  const [panelOpen, setPanelOpen] = useState(true);
  const [frozen, setFrozen] = useState(false);

  useEffect(() => {
    const origMatch = window.matchMedia;
    const origRaf = window.requestAnimationFrame;
    const origCancel = window.cancelAnimationFrame;

    // Wait one real frame so the open panel has laid out its rows cleanly before starting the stepped flight.
    let cancelled = false;
    const outerRaf = origRaf(() => {
      if (cancelled) return;
      const queue = new Map<number, FrameRequestCallback>();
      let nextId = 1;
      let now = 0;

      window.matchMedia = ((query: string) => {
        if (query.includes('prefers-reduced-motion')) return { matches: false } as MediaQueryList;
        return origMatch.call(window, query);
      }) as typeof window.matchMedia;
      window.requestAnimationFrame = (cb: FrameRequestCallback) => {
        const id = nextId++;
        queue.set(id, cb);
        return id;
      };
      window.cancelAnimationFrame = (id: number) => {
        queue.delete(id);
      };

      try {
        flushSync(() => {
          setSessions([
            FORK_BASE[0]!,
            FORK_BASE[1]!,
            { id: 'fork-one', name: 'South Ridge', state: 'works', context: 0.31, from: 'one' },
            { id: 'fork-two', name: 'East Fence', state: 'works', context: 0.31, from: 'two' },
            FORK_BASE[2]!,
          ]);
          setPanelOpen(false);
        });

        // Step the flight spring by 16 ms frames until x reaches ~0.45, then drop pending frames so it stays frozen there.
        for (let step = 0; step < 30; step++) {
          const fly = document.querySelector<HTMLElement>('.nk-fk-mid .nk-scb__fly');
          const x = fly ? parseFloat(fly.style.getPropertyValue('--nk-fly-x') || '0') : 0;
          if (x >= 0.44) break;
          now += 16;
          const pending = [...queue.values()];
          queue.clear();
          for (const cb of pending) cb(now);
        }
        queue.clear();
      } finally {
        window.matchMedia = origMatch;
        window.requestAnimationFrame = origRaf;
        window.cancelAnimationFrame = origCancel;
      }
      setFrozen(true);
    });

    return () => {
      cancelled = true;
      origCancel(outerRaf);
    };
  }, []);

  return (
    <div className="nk-fk-slot nk-fk-mid" data-flight-frozen={frozen ? 'yes' : undefined}>
      <NockerlSessionChipsBar
        sessions={sessions}
        open="meadow"
        title="Greenhouse"
        onTitle={nothing}
        onOpen={nothing}
        onAdd={nothing}
        onHold={nothing}
        panelAbout="meadow"
        onPanelClose={nothing}
        panel={panelOpen ? <ForkPanel /> : undefined}
      />
    </div>
  );
}

const sessionPanelFork: Scene = {
  name: 'session-panel-fork',
  widths: [443, 1280],
  high: 1100,
  on: 'chat',
  waitFor: '[data-flight-frozen="yes"]',
  show: () => (
    <div className="column">
      <style>{FORK_SCENE_STYLES}</style>
      <div className="nk-fk-slot">
        <NockerlSessionChipsBar
          sessions={FORK_BASE}
          open="meadow"
          title="Greenhouse"
          onTitle={nothing}
          onOpen={nothing}
          onAdd={nothing}
          onHold={nothing}
          panelAbout="meadow"
          onPanelClose={nothing}
          panel={<ForkPanel />}
        />
      </div>
      <ForkMidFlight />
    </div>
  ),
};

export const FORK_SCENES: Scene[] = [sessionPanelFork];
