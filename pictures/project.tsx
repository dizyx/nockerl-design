/**
 * project.tsx: an app with two projects, and the page of each. project.browser.ts says what it has, and asks what somebody did there.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlNavLine, NockerlProjectPage, NockerlSessionPanel, type NockerlProjectPageProps, type NockerlSession } from '../packages/react/src/index';
import { fonts } from './look';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';
import { PAGE_TOOLS, Talk } from './scenes-project';
import { SESSIONS, TOOLS } from './scenes-sessions';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
let heard: string[] = [];

/** Something in the pane that looks how wide it may be, as soon as it is there. */
function Looks({ of }: { of: string }) {
  const own = useRef<HTMLInputElement>(null);
  const [first, setFirst] = useState<number>();
  useLayoutEffect(() => setFirst((before) => before ?? own.current!.offsetWidth), []);
  return <input ref={own} aria-label={`Words in ${of}`} data-first={first} style={{ boxSizing: 'border-box', width: '100%' }} />;
}

/** What a test can change: whether there is a line around it, what is open in the beginning, how long the chat is, and what a session does now. */
export interface Shown extends Pick<NockerlProjectPageProps, 'back'> {
  alone?: boolean;
  /** The project that is open beside this one. */
  beside?: string;
  tool?: string;
  long?: number;
  /** Whether the list of messages begins at its end, as many chats do. */
  fromEnd?: boolean;
  state?: NockerlSession['state'];
  /** The session that a panel is about. */
  about?: string;
  /** Whether the project has what says what it is. A click on its name opens it. */
  hasAbout?: boolean;
}

function Page({ id, tool: first, long = 0, fromEnd, state, back, about, hasAbout = false }: Shown & { id: string }) {
  const [open, setOpen] = useState('main');
  const [tool, setTool] = useState(first);
  return (
    <NockerlProjectPage
      name={PROJECTS.find((one) => one.id === id)!.name}
      sessions={SESSIONS.map((one) => ({ ...one, state: one.id === 'main' ? state ?? 'works' : one.id === 'b2' ? 'rests' : one.state }))}
      open={open}
      onOpen={(one) => {
        heard.push(`opens ${one}`);
        setOpen(one);
      }}
      tools={hasAbout ? PAGE_TOOLS : TOOLS}
      tool={tool}
      onTool={(one) => {
        heard.push(`tool ${one}`);
        setTool(one);
      }}
      toolPage={(one) => (
        <div style={{ height: one === 'tasks' ? 300 : 120 }}>
          <button type="button">In {one}</button>
          <Looks of={one} />
        </div>
      )}
      back={back}
      onBack={() => void heard.push('back')}
      panel={about && <NockerlSessionPanel title="North Hut">What it runs on</NockerlSessionPanel>}
      panelAbout={about}
      onPanelClose={() => void heard.push('closes')}
    >
      {(top) => (
        <div data-top={top} data-session={open} style={{ height: '100%' }}>
          <Talk top={top} long={long} fromEnd={fromEnd ?? false} />
        </div>
      )}
    </NockerlProjectPage>
  );
}

function App({ alone = false, beside, ...page }: Shown) {
  const [open, setOpen] = useState('greenhouse');
  if (alone) return <Page id="greenhouse" {...page} />;
  return (
    <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open={open} beside={beside} onOpen={setOpen} onOutChange={(isOut) => void heard.push(isOut ? 'out' : 'in')} animateBackground={false}>
      {(id) => <Page id={id} {...page} />}
    </NockerlNavLine>
  );
}

let app = 0;
/** `isNew` starts from the beginning. Otherwise only what the app says is different. */
async function show(what: Shown, isNew: boolean): Promise<void> {
  await fonts;
  if (isNew) app += 1;
  flushSync(() => root.render(<App key={app} {...what} />));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0) });
