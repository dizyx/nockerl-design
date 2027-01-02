/**
 * scenes-navline.tsx: the frame of an app, with its projects on a line. The Android package has the same example, "Greenhouse".
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  NockerlChatInput,
  NockerlIcon,
  NockerlListItem,
  NockerlMessage,
  NockerlNavLine,
  NockerlProductMark,
  NockerlSessionChipsBar,
  NockerlToolCard,
  type NockerlNavGroup,
  type NockerlNavLineProps,
  type NockerlNavStop,
} from '../packages/react/src/index';
import type { Scene } from './scene';
import { SESSIONS, TOOLS } from './scenes-sessions';

const nothing = (): void => undefined;
const thin = (path: string): ReactNode => <NockerlIcon size={22} strokeWidth={1.5} path={path} />;

const terminal = <NockerlIcon path="m4 17 6-6-6-6M12 19h8" />;

export const PROJECTS: NockerlNavStop[] = [
  { id: 'greenhouse', name: 'Greenhouse', works: true, subagents: 2 },
  { id: 'watering', name: 'Watering', works: true, count: 3, subagents: 1 },
  { id: 'voice', name: 'Voice', picture: <NockerlProductMark product="voice" size={22} ariaLabel={null} />, mark: 'asks', count: 1 },
  { id: 'weather', name: 'Weather' },
  { id: 'pond', name: 'Pond', mark: 'failed' },
  { id: 'kitchen', name: 'Kitchen', works: true },
  { id: 'sails', name: 'Sails' },
  { id: 'seeds', name: 'Seeds', count: 2 },
];
const group = (name: string, ...projects: string[]): NockerlNavGroup => ({
  name,
  projects: projects.map((one) => PROJECTS.find((stop) => stop.name === one) ?? { id: one.toLowerCase(), name: one }),
});
export const GROUPS: NockerlNavGroup[] = [
  group('Garden', 'Greenhouse', 'Watering', 'Weather', 'Pond', 'Seeds', 'Compost', 'Bees', 'Tools', 'Shop'),
  group('House', 'Voice', 'Kitchen', 'Roof', 'Heating', 'Windows'),
  group('Boat', 'Sails', 'Engine'),
];
export const PLACES: NockerlNavStop[] = [
  { id: 'inbox', name: 'Inbox', icon: thin('M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'), count: 3 },
  { id: 'tasks', name: 'Tasks', icon: thin('m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8') },
  { id: 'files', name: 'Files', icon: thin('M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z') },
  { id: 'cluster', name: 'Cluster', icon: thin('M17 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM3 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM10 2h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8') },
  { id: 'settings', name: 'Settings', icon: thin('M14 17H5M19 7h-9M20 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM10 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z') },
];

/** The chat with a session of the open project, at its end. The other sessions stand above it, in their pill. */
const Chat = () => (
  <div style={{ position: 'relative', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
    <div style={{ width: '100%', maxWidth: 'var(--size-chat-column-max)', margin: '0 auto', padding: '0 12px 96px', boxSizing: 'border-box' }}>
      <NockerlMessage from="user" status="sent" meta={['3:12 PM']}>
        The heating came on at noon yesterday. Can you look?
      </NockerlMessage>
      <NockerlMessage from="agent" onCopy={nothing} meta={['3:13 PM', 'Large 2.1', '41s']}>
        <p>I look at the log of yesterday first.</p>
        <NockerlToolCard icon={terminal} name="Bash" line="bun run log --day yesterday" status="done" time="4.2s" />
        <p>The sensor at the door said -40 for two minutes, and the heating believed it. One wrong value is enough today. Shall it wait for three in a row?</p>
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" meta={['3:17 PM']}>
        Yes. And write a test for it.
      </NockerlMessage>
      <NockerlMessage from="agent" status="working">
        <p>It waits for three in a row now, and throws away everything below -30.</p>
        <NockerlToolCard icon={terminal} name="Bash" line="bun test heating" status="running" time="6s" />
      </NockerlMessage>
    </div>
    <div style={{ position: 'absolute', insetInline: 12, bottom: 16, maxWidth: 'var(--size-chat-column-max)', margin: '0 auto' }}>
      <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} onAttach={nothing} onStop={nothing} placeholder="Message Main" />
    </div>
    <div style={{ position: 'absolute', insetInline: 12, top: 27, display: 'flex', justifyContent: 'center' }}>
      <NockerlSessionChipsBar sessions={SESSIONS} open="main" title="Greenhouse" tools={TOOLS} onTitle={nothing} onOpen={nothing} onAdd={nothing} />
    </div>
  </div>
);

export const Greenhouse = (props: Partial<NockerlNavLineProps>) => (
  <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open="greenhouse" onOpen={nothing} onEditGroup={nothing} animateBackground={false} {...props}>
    {(id) => (id === 'inbox' ? <Letters /> : <Chat />)}
  </NockerlNavLine>
);

/** A page that belongs to no project. */
const Letters = () => (
  <div style={{ padding: 24 }}>
    <h2 style={{ margin: '0 0 12px', font: 'var(--font-weight-extralight) var(--font-size-28)/1.3 var(--font-family-sans)' }}>Inbox</h2>
    <NockerlListItem primary="Builder 2 wants to push to main" secondary="Greenhouse, 2 minutes ago" status="info" chevron />
    <NockerlListItem primary="Which city?" secondary="Weather, 18 minutes ago" status="info" chevron />
    <NockerlListItem primary="The leak is at the lower valve" secondary="Pond, 1:20 PM" status="info" chevron />
  </div>
);

/** What somebody clicks on to see that: the line itself, for a window in which the names lie above the page, and the plus. Across the top, it stands below them. */
const CLICKS = {
  names: ['.nk-nl__strip'],
  all: ['.nk-nl--top .nk-nl__strip', '.nk-nl--side [data-sign="nockerl:plus"] button, .nk-nn__list > :last-child > button'],
};

/**
 * Somebody holds this project, at the place of that one, and so far away from the line. With `pulls`, he has gone there at once, and pulls the line. With
 * `row`, all names are there, and he has the whole row in his hand, so far above that place.
 */
type Holds = { id: string; at: string; away: number; pulls?: boolean; row?: boolean };

/** The whole window. */
function Window({ shows, holds, height = 800, children }: { shows?: keyof typeof CLICKS; holds?: Holds; height?: number; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!holds) return;
    const signOf = (id: string): Element => own.current!.querySelector(`[data-sign="${id}"] .nk-ns`)!;
    if (holds.row) {
      // He takes the row where it is, and goes to that place with it. The picture waits until he is there.
      const send = (name: string, at: string, above: number): boolean => {
        const { x, y, height: high } = signOf(at).getBoundingClientRect();
        return signOf(holds.id).dispatchEvent(new PointerEvent(name, { bubbles: true, isPrimary: true, clientX: x + 160, clientY: y + high / 2 - above }));
      };
      let waits = 0;
      const as = (soon: string, then: () => void): void => void (waits = requestAnimationFrame(() => (own.current!.querySelector(soon) ? then() : as(soon, then))));
      as('.nk-nl__strip', () => {
        // In a window in which the names lie above the page, they only come with a click.
        if (!own.current!.querySelector('.nk-nl--out')) own.current!.querySelector<HTMLElement>('.nk-nl__strip')!.click();
        as('.nk-nl--out', () => {
          send('pointerdown', holds.id, 0);
          as('[data-held]', () => {
            send('pointermove', holds.at, holds.away);
            own.current!.dataset['isThere'] = '';
          });
        });
      });
      return () => cancelAnimationFrame(waits);
    }
    const frame = requestAnimationFrame(() => {
      const { x, y, width, height: high } = signOf(holds.at).getBoundingClientRect();
      const isSide = !!own.current!.querySelector('.nk-nl--side');
      const send = (name: string, away: number): boolean =>
        signOf(holds.id).dispatchEvent(new PointerEvent(name, { bubbles: true, isPrimary: true, clientX: x + width / 2 + (isSide ? away : 0), clientY: y + high / 2 + (isSide ? 0 : away) }));
      // Whoever holds one has his finger where it goes to from the first moment on, so the project comes up right there.
      send('pointerdown', holds.pulls ? 0 : holds.away);
      if (holds.pulls) requestAnimationFrame(() => send('pointermove', holds.away));
    });
    return () => cancelAnimationFrame(frame);
  }, [holds]);
  useEffect(() => {
    // The line comes as soon as it knows how much room it has.
    const next = ([what, ...others]: readonly string[]): void => {
      if (!what) return;
      requestAnimationFrame(() => {
        own.current?.querySelector<HTMLElement>(what)?.click();
        next(others);
      });
    };
    if (shows) next(CLICKS[shows]);
  }, [shows]);
  // The keyboard goes along with a click, but nobody has touched one here. A ring that is there for a single picture leaves a few pixels in another gray.
  return (
    <div ref={own} style={{ height, margin: -16 }} onFocusCapture={({ target }) => target.blur()}>
      {children}
    </div>
  );
}

const ALONG: Holds = { id: 'weather', at: 'watering', away: 48 };
const FAR_AWAY: Holds = { id: 'voice', at: 'voice', away: 120 };
const PULLS: Holds = { id: 'greenhouse', at: 'pond', away: 150, pulls: true };
const A_ROW: Holds = { id: 'pond', at: 'voice', away: 8, row: true };

export const NAV_LINE_SCENES: Scene[] = [
  { name: 'nav-line', widths: [411, 850, 1280, 1680], show: () => <Window><Greenhouse /></Window> },
  { name: 'nav-line-names', widths: [411, 850, 1280], waitFor: '.nk-nl--out', show: () => <Window shows="names"><Greenhouse /></Window> },
  { name: 'nav-line-closes', widths: [411, 850], waitFor: '.nk-nl--out', show: () => <Window shows="names"><Greenhouse onAdd={nothing} onClose={nothing} /></Window> },
  { name: 'nav-line-two', widths: [1280, 1680], waitFor: '.nk-np__card', show: () => <Window><Greenhouse beside="inbox" /></Window> },
  { name: 'nav-line-moves', widths: [411, 850], waitFor: '[data-held]', show: () => <Window holds={ALONG}><Greenhouse onMove={nothing} onClose={nothing} /></Window> },
  { name: 'nav-line-moves-row', widths: [850, 1280], waitFor: '[data-is-there] .nk-nn__up', show: () => <Window holds={A_ROW}><Greenhouse onMove={nothing} defaultOut /></Window> },
  { name: 'nav-line-pulled', widths: [411, 850], waitFor: '.nk-nl--pulled', show: () => <Window holds={PULLS}><Greenhouse onAdd={nothing} onMove={nothing} onClose={nothing} /></Window> },
  { name: 'nav-line-lets-go', widths: [411, 850], waitFor: '[data-held]', show: () => <Window holds={FAR_AWAY}><Greenhouse onMove={nothing} onClose={nothing} /></Window> },
  { name: 'nav-line-all', widths: [411, 850, 1280], waitFor: '.nk-nl__all:not([inert])', show: () => <Window shows="all"><Greenhouse onAdd={nothing} onClose={nothing} /></Window> },
];
