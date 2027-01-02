/**
 * scenes-project.tsx: the page of a project, alone and beside the line of an app: a chat with its sessions above it, and its tasks and files in a pane.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import {
  NockerlChatInput,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
  NockerlMessage,
  NockerlNavLine,
  NockerlPane,
  NockerlProjectPage,
  NockerlTaskList,
  NockerlToolCard,
  NockerlTree,
  type NockerlProjectPageProps,
  type NockerlTask,
  type NockerlTool,
  type NockerlTreeNode,
} from '../packages/react/src/index';
import type { Scene } from './scene';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';
import { on, SESSIONS, TOOLS } from './scenes-sessions';

const nothing = (): void => undefined;
const terminal = <NockerlIcon path="m4 17 6-6-6-6M12 19h8" />;
const plus = <NockerlIconButton icon={<NockerlIcon name="plus" strokeWidth={1.5} size={22} />} label="New task" size={44} onClick={nothing} />;

const TASKS: NockerlTask[] = [
  { id: 'heating', name: 'The heating believes a broken sensor', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#12' },
  { id: 'water', name: 'Water the tomatoes by the weather', state: 'inProgress', steps: { done: 6, of: 9 }, number: '#14' },
  { id: 'door', name: 'A new sensor for the door', state: 'todo', number: '#9' },
  { id: 'beans', name: 'Which beans have room beside the wall in spring', state: 'todo', number: '#21' },
  { id: 'glass', name: 'A second pane of glass', state: 'backlog', number: '#30' },
];
const FILES: NockerlTreeNode[] = [
  { id: 'sensors', name: 'sensors', kind: 'folder', children: [{ id: 'door.ts', name: 'door.ts', kind: 'file' }, { id: 'roof.ts', name: 'roof.ts', kind: 'file' }] },
  { id: 'heating', name: 'heating', kind: 'folder', children: [] },
  { id: 'README.md', name: 'README.md', kind: 'file' },
];
const pencil = <NockerlIconButton icon={<NockerlIcon size={18} strokeWidth={1.6} path="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4" />} label="Edit Greenhouse" size={44} onClick={nothing} />;
const CodeIcon = <NockerlIcon size={18} strokeWidth={1.5} path="m16 18 6-6-6-6M8 6l-6 6 6 6" />;
const GlobeIcon = (
  <NockerlIcon size={18} strokeWidth={1.5}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
  </NockerlIcon>
);
const ServerIcon = (
  <NockerlIcon size={18} strokeWidth={1.5}>
    <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
    <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
    <line x1="6" x2="6.01" y1="6" y2="6" />
    <line x1="6" x2="6.01" y1="18" y2="18" />
  </NockerlIcon>
);
const InfoIcon = (
  <NockerlIcon strokeWidth={1.5}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </NockerlIcon>
);
/** What says what the project is. It has no sign in the pill: a click on the name opens it. */
export const ABOUT_TOOL: NockerlTool = { id: 'about', label: 'About', icon: InfoIcon, isAbout: true };
export const PAGE_TOOLS: NockerlTool[] = [...TOOLS, ABOUT_TOOL];

/** What a project is. It comes from the app, here as the house beside the greenhouse. */
const About = () => (
  <div style={{ padding: '0 12px 12px', display: 'grid', gap: 12 }}>
    <p style={{ margin: 0, font: 'var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans)' }}>
      Waters, heats and airs the greenhouse behind the house, and says when something is wrong.
    </p>
    <div>
      <NockerlListItem primary="Code" secondary="garden/greenhouse" leadingIcon={CodeIcon} href="https://greenhouse.example/code" target="_blank" onSelect={nothing} />
      <NockerlListItem primary="Website" secondary="greenhouse.example" leadingIcon={GlobeIcon} href="https://greenhouse.example" target="_blank" onSelect={nothing} />
      <NockerlListItem primary="Shed" secondary="Runs for 41 days" leadingIcon={ServerIcon} chevron onSelect={nothing} />
    </div>
  </div>
);

/** What stands in the pane. */
export const toolPage = (id: string): ReactNode =>
  id === 'tasks' ? (
    <NockerlTaskList label="Tasks of the greenhouse" tasks={TASKS} onOpen={nothing} />
  ) : id === 'about' ? (
    <About />
  ) : (
    <NockerlTree nodes={FILES} expandedIds={new Set(['sensors'])} ariaLabel="Files of the greenhouse" onSelect={nothing} />
  );

/** A chat that begins below the pill, and stands at its end. */
export const Talk = ({ top, long = 0, fromEnd = false }: { top: number; long?: number; fromEnd?: boolean }) => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => void (box.current!.scrollTop = fromEnd ? 0 : box.current!.scrollHeight), [fromEnd]);
  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={box} data-chat style={{ height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: `${top}px 16px 96px`, ...(fromEnd && { display: 'flex', flexDirection: 'column-reverse' }) }}>
        <div style={{ maxWidth: 'var(--size-chat-column-max)', margin: '0 auto' }}>
          {Array.from({ length: long }, (_, i) => (
            <NockerlMessage key={i} from={i % 2 ? 'agent' : 'user'}>
              {i % 2 ? 'The beans need more light, and less water than last week.' : `What about bed ${i / 2 + 1}?`}
            </NockerlMessage>
          ))}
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
        </div>
      </div>
      <div style={{ position: 'absolute', insetInline: 16, bottom: 16, maxWidth: 'var(--size-chat-column-max)', margin: '0 auto' }}>
        <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} onAttach={nothing} placeholder="Message Main" />
      </div>
    </div>
  );
};

const Greenhouse = (props: Partial<NockerlProjectPageProps>) => (
  <NockerlProjectPage name="Greenhouse" sessions={SESSIONS} open="main" onOpen={nothing} onAdd={nothing} tools={PAGE_TOOLS} onTool={nothing} toolPage={toolPage} actions={plus} {...props}>
    {(top) => <Talk top={top} />}
  </NockerlProjectPage>
);

/** The whole window of an app. With `asks`, somebody has clicked on the tasks in the pill. The keyboard goes along with a click, but nobody has touched one here. */
function Window({ asks = false, press, children }: { asks?: boolean; press?: string | undefined; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asks) requestAnimationFrame(() => own.current?.querySelector<HTMLElement>('[data-tool="tasks"]')?.click());
    if (press) requestAnimationFrame(() => own.current?.querySelector<HTMLElement>(press)?.click());
  }, [asks, press]);
  return (
    <div ref={own} style={{ height: 800, margin: -16 }} onFocusCapture={({ target }) => target.blur()}>
      <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open="greenhouse" onOpen={nothing} onAdd={nothing} onClose={nothing} animateBackground={false}>
        {() => children}
      </NockerlNavLine>
    </div>
  );
}

const OneTask = () => (
  <div style={{ padding: '0 12px 12px', font: 'var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans)' }}>
    <h3 style={{ margin: '0 0 12px', font: 'var(--font-weight-extralight) var(--font-size-32)/var(--font-line-height-36) var(--font-family-sans)' }}>A new sensor for the door</h3>
    The old one says -40 when it rains. A new one costs 12, and it has to be there before the first frost.
  </div>
);
const card = (props: { open: string; back?: string }) => (
  <NockerlPane pages={TOOLS} onOpen={nothing} onDismiss={nothing} onBack={nothing} actions={props.open === 'tasks' && !props.back ? plus : undefined} style={{ width: 400 }} {...props}>
    {props.back ? () => <OneTask /> : toolPage}
  </NockerlPane>
);
const pane: Scene = {
  name: 'pane',
  widths: [1280],
  show: () => (
    <div className="row" style={{ alignItems: 'start', gap: 16 }}>
      {card({ open: 'tasks' })}
      {card({ open: 'files' })}
      {card({ open: 'tasks', back: 'Tasks' })}
    </div>
  ),
};

export const PROJECT_SCENES: Scene[] = [
  { name: 'project-page', widths: [411, 850, 1280, 1680], show: () => <Window><Greenhouse tool="tasks" sessions={on(0.62)} /></Window> },
  { name: 'project-page-sheet', widths: [411, 850], waitFor: '.nk-bs-panel[data-shown="true"]', show: () => <Window asks><Greenhouse tool="tasks" /></Window> },
  {
    name: 'project-page-about',
    widths: [443, 1440],
    waitFor: '.nk-pp__pane, .nk-bs-panel[data-shown="true"]',
    show: () => <Window press={innerWidth < 600 ? '.nk-edge--upper button' : undefined}><Greenhouse tool="about" actions={pencil} /></Window>,
  },
  pane,
];
