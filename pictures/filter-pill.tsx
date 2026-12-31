/**
 * filter-pill.tsx: a page of an app with some widgets and their filter. filter-pill.browser.ts says what is in it, and asks what the app has heard.
 */
import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlFilterPill, type NockerlFilterPillProps, type NockerlFilterValue } from '../packages/react/src/index';
import { Cards, GRID, GROUPS, kindsFor, LAST, PROJECTS, shownFor, Widgets } from './filter-data';
import { fonts } from './look';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
let heard: string[] = [];

/** What a test can change: how many projects there are, what the filter leaves out, how much there is on the page, and where that is in the window. */
export interface Shown extends Pick<NockerlFilterPillProps, 'defaultExpanded' | 'says'> {
  value?: NockerlFilterValue;
  projects?: number;
  hasKinds?: boolean;
  hasGroups?: boolean;
  /** The app shows what somebody only rests on. */
  tries?: boolean;
  /** So much of the window at its left belongs to something else. */
  beside?: number;
  /** The page is not full. */
  isShort?: boolean;
  /** The window itself scrolls, and no box in it. */
  isWindow?: boolean;
  /** The page itself is the grid, so each widget stands right beside the filter. */
  isGrid?: boolean;
  /** So much the app keeps free at the lower edge of the page, for whatever gets the focus or grows there. */
  kept?: number;
}

let setNumber: (count: number) => void;
const textOf = (value: NockerlFilterValue | undefined): string => (value ? JSON.stringify(value) : 'nothing');

function App({ value: first = {}, projects = PROJECTS.length, hasKinds = true, hasGroups = true, tries = false, beside = 0, isShort = false, isWindow = false, isGrid = false, kept, ...props }: Shown) {
  const [value, setValue] = useState(first);
  const [tried, setTried] = useState<NockerlFilterValue>();
  const [number, setIts] = useState<number>();
  useLayoutEffect(() => {
    setNumber = setIts;
  }, []);
  const shown = shownFor(tried ?? value).slice(0, isShort ? 2 : undefined);
  const inside = (
    <>
      <h1 style={{ gridColumn: '1 / -1', margin: '0 0 16px', font: '200 32px/40px var(--font-family-sans)' }}>Widgets</h1>
      <button type="button" onClick={() => heard.push('pressed on the page')}>
        Something else
      </button>
      {isGrid ? <Cards of={shown} /> : <Widgets of={shown} />}
      <NockerlFilterPill
        {...props}
        count={number ?? shown.length}
        kinds={hasKinds ? kindsFor(value) : undefined}
        groups={hasGroups ? GROUPS : undefined}
        projects={PROJECTS.slice(0, projects).map((one) => (hasGroups ? one : { ...one, group: undefined }))}
        last={LAST}
        value={value}
        onChange={(next) => {
          heard.push(`chose ${textOf(next)}`);
          setValue(next);
        }}
        onTry={
          tries
            ? (next) => {
                heard.push(`tries ${textOf(next)}`);
                setTried(next);
              }
            : undefined
        }
        onExpandedChange={(is) => heard.push(is ? 'opened' : 'closed')}
      />
    </>
  );
  const room = { padding: '24px 20px 40px' };
  return (
    <main className="its-page" style={{ ...(!isWindow && { position: 'absolute', inset: `0 0 0 ${beside}px`, overflow: 'auto', scrollPaddingBottom: kept, background: 'var(--color-canvas)' }), ...(isGrid && { ...GRID, ...room, gridAutoRows: 'max-content' }) }}>
      {isGrid ? inside : <div style={room}>{inside}</div>}
    </main>
  );
}

let count = 0;
Object.assign(globalThis, {
  /** Draws it from the beginning. */
  show: async (what: Shown): Promise<void> => {
    flushSync(() => root.render(<App key={++count} {...what} />));
    await fonts;
  },
  /** Another number of things, and nothing else that changes. */
  count: (to: number): void => setNumber(to),
  heard: (): string[] => heard.splice(0),
});
