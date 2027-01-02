/**
 * filter-fade.tsx: a page of cards with its filter at the lower edge, in the frame of an app. filter-fade.browser.ts compares the fading of the cards with a
 * mask, and asks whether it is ever late.
 */
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { nockerlWave, NockerlFilterPill, NockerlIcon, NockerlNavLine, type NockerlFilterValue, type NockerlNavGroup, type NockerlNavStop } from '../packages/react/src/index';
import { Cards, GROUPS, kindsFor, LAST, PROJECTS, shownFor } from './filter-data';
import { fonts } from './look';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
const noop = (): void => {};
const sign = (path: string): ReactNode => <NockerlIcon size={22} strokeWidth={1.5} path={path} />;

/** Four made-up projects of a garden, with no sign of anything that works: nothing of the line moves by itself. */
const NAV_PROJECTS: NockerlNavStop[] = [{ id: 'garden', name: 'Garden' }, { id: 'greenhouse', name: 'Greenhouse' }, { id: 'kitchen', name: 'Kitchen' }, { id: 'pond', name: 'Pond' }];
const NAV_PLACES: NockerlNavStop[] = [
  { id: 'inbox', name: 'Inbox', icon: sign('M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'), count: 3 },
  { id: 'tasks', name: 'Tasks', icon: sign('m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8') },
  { id: 'files', name: 'Files', icon: sign('M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z') },
  { id: 'widgets', name: 'Widgets', icon: sign('M3 3h18v18H3zM3 9h18M9 21V9') },
  { id: 'settings', name: 'Settings', icon: sign('M14 17H5M19 7h-9M20 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM10 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z') },
];
const NAV_GROUPS: NockerlNavGroup[] = [{ name: 'Garden', projects: NAV_PROJECTS }];
/** Two of them beside each other at every size, so that twelve of them fill a page also on a wide screen. */
const CARDS = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 } as const;

/** What a test can change. */
export interface Shown {
  /** How many cards stand on the page. Two of them make a page that does not scroll. */
  cards?: number;
  /** The ground behind the page moves. */
  moves?: boolean;
  /** The frame has a colour of its own instead of a ground. */
  isPlain?: boolean;
}

function App({ cards = 12, moves = false, isPlain = false }: Shown) {
  const [value, setValue] = useState<NockerlFilterValue>({});
  const shown = shownFor(value).slice(0, cards);
  return (
    <NockerlNavLine projects={NAV_PROJECTS} places={NAV_PLACES} groups={NAV_GROUPS} open="garden" onOpen={noop} animateBackground={moves} ariaLabel="Projects">
      {() => (
        <div data-cards style={{ boxSizing: 'border-box', padding: '24px 16px 0' }}>
          {isPlain && <style>{'.nk-nl { background: var(--color-canvas); } .nk-nl > .nk-fb--bare { display: none; }'}</style>}
          <h1 style={{ margin: '0 0 16px', font: '200 32px/40px var(--font-family-sans)' }}>Widgets</h1>
          <div style={CARDS}>
            <Cards of={shown} />
          </div>
          <NockerlFilterPill count={shown.length} says="widgets" kinds={kindsFor(value)} groups={GROUPS} projects={PROJECTS} last={LAST} value={value} onChange={setValue} />
        </div>
      )}
    </NockerlNavLine>
  );
}

let app = 0;
Object.assign(globalThis, {
  /** A wave through the ground, so that it changes a lot in a moment. */
  wave: (): void => nockerlWave('sent', { x: 200, y: 900 }),
  /** Draws the page from the beginning, in a theme. */
  show: async (what: Shown, theme: 'dark' | 'light'): Promise<void> => {
    await fonts;
    document.documentElement.dataset['theme'] = theme;
    flushSync(() => root.render(<App key={++app} {...what} />));
    await fonts;
  },
  /** The same page goes on with other cards. */
  change: (what: Shown): void => flushSync(() => root.render(<App key={app} {...what} />)),
});
