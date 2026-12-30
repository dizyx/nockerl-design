/**
 * NavLineDemo: the frame of an app with six projects. A click on a sign opens its page, one on the line brings all names, and one on the plus all projects.
 * Whoever stays on a project can put it somewhere else.
 */
import { useState } from 'react';
import {
  NockerlIcon,
  NockerlMessage,
  NockerlNavLine,
  NockerlSessionChipsBar,
  type NockerlNavGroup,
  type NockerlNavStop,
  type NockerlSession,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-nld__stage { height: 560px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); overflow: hidden; }
.nk-nld__page { box-sizing: border-box; display: flex; flex-direction: column; justify-content: flex-end; gap: var(--space-4); height: 100%; padding: 27px var(--space-3) var(--space-4); }
.nk-nld__pill { display: flex; justify-content: center; margin-bottom: auto; }
.nk-nld__place { padding: 27px var(--space-3); color: var(--color-on-canvas); font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-28) var(--font-family-sans); }
`;

const thin = (path: string) => <NockerlIcon size={22} strokeWidth={1.5} path={path} />;
const PLACES: NockerlNavStop[] = [
  { id: 'inbox', name: 'Inbox', count: 3, icon: thin('M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z') },
  { id: 'files', name: 'Files', icon: thin('M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z') },
  { id: 'settings', name: 'Settings', icon: thin('M14 17H5M19 7h-9M20 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM10 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z') },
];

const PROJECTS: NockerlNavStop[] = [
  { id: 'greenhouse', name: 'Greenhouse', works: true, subagents: 2 },
  { id: 'watering', name: 'Watering', mark: 'asks', count: 1 },
  { id: 'weather', name: 'Weather' },
  { id: 'pond', name: 'Pond', mark: 'failed' },
  { id: 'kitchen', name: 'Kitchen', works: true },
  { id: 'seeds', name: 'Seeds', count: 2 },
];
const more = (...names: string[]): NockerlNavStop[] => names.map((name) => ({ id: name.toLowerCase(), name }));
const GROUPS: NockerlNavGroup[] = [
  { name: 'Garden', projects: [...PROJECTS.filter(({ id }) => id !== 'kitchen'), ...more('Compost', 'Bees', 'Tools')] },
  { name: 'House', projects: [...PROJECTS.filter(({ id }) => id === 'kitchen'), ...more('Roof', 'Heating')] },
  { name: 'Boat', projects: more('Sails', 'Engine') },
];
const ALL = GROUPS.flatMap(({ projects }) => projects);

/** What goes on in each project: its sessions, and what the open one has said last. */
const CHATS: Record<string, { sessions: NockerlSession[]; says: string }> = {
  greenhouse: {
    sessions: [{ id: 'main', name: 'Main', state: 'works', context: 0.34 }, { id: 'b1', name: 'Builder 1', state: 'works', context: 0.6, subagents: 2 }],
    says: 'The heating waits for three wrong values in a row now. The tests are still running.',
  },
  watering: { sessions: [{ id: 'main', name: 'Main', state: 'asks', context: 0.52 }], says: 'It rains tomorrow. Should the garden get water today?' },
  weather: { sessions: [{ id: 'main', name: 'Main', context: 0.12 }], says: 'The new sensor at the roof answers every minute.' },
  pond: { sessions: [{ id: 'main', name: 'Main', state: 'failed', context: 0.4 }], says: 'The pump does not answer. Somebody has to look whether it has power.' },
  kitchen: { sessions: [{ id: 'main', name: 'Main', state: 'works', context: 0.21 }], says: 'I compare the prices of three stoves.' },
  seeds: { sessions: [{ id: 'main', name: 'Main', state: 'new', context: 0.08 }], says: 'The beans have to be in the ground before Sunday.' },
};

const QUIET = { sessions: [{ id: 'main', name: 'Main' }], says: 'There is nothing to do here today.' };

function Page({ id }: { id: string }) {
  const place = PLACES.find((one) => one.id === id);
  if (place) return <div className="nk-nld__place">{place.name}</div>;
  const chat = CHATS[id] ?? QUIET;
  return (
    <div className="nk-nld__page">
      <div className="nk-nld__pill">
        <NockerlSessionChipsBar sessions={chat.sessions} open="main" title={ALL.find((one) => one.id === id)?.name} />
      </div>
      <NockerlMessage from="agent" meta={['3:17 PM']}>
        {chat.says}
      </NockerlMessage>
    </div>
  );
}

export default function NavLineDemo() {
  const [open, setOpen] = useState('greenhouse');
  const [onLine, setOnLine] = useState(() => PROJECTS.map(({ id }) => id));
  const [seen, setSeen] = useState<string[]>([]);
  // Whatever somebody has seen is not new any more.
  const isSeen = (stop: NockerlNavStop): NockerlNavStop => (seen.includes(stop.id) ? { ...stop, count: 0 } : stop);
  const go = (id: string): void => {
    setOpen(id);
    setSeen([...seen, id]);
  };
  const add = (id: string): void => {
    setOnLine([...onLine, id]);
    go(id);
  };
  const close = (id: string): void => {
    const others = onLine.filter((one) => one !== id);
    setOnLine(others);
    // Whoever stands at its place now opens.
    if (id === open) go(others[Math.min(onLine.indexOf(id), others.length - 1)]!);
  };
  return (
    <div className="nk-nld__stage">
      <NockerlNavLine projects={onLine.map((id) => isSeen(ALL.find((one) => one.id === id)!))} places={PLACES.map(isSeen)} groups={GROUPS} open={open} onOpen={go} onAdd={add} onClose={close} onMove={setOnLine}>
        {(id) => <Page id={id} />}
      </NockerlNavLine>
      <style>{STYLES}</style>
    </div>
  );
}
