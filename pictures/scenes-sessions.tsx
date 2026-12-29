/**
 * scenes-sessions.tsx: the sessions of a project, alone and in one pill. The Android package has the same example, "Greenhouse".
 */
import { NockerlIcon, NockerlSessionChip, NockerlSessionChipsBar, type NockerlSession, type NockerlSessionChipsBarProps, type NockerlTool } from '../packages/react/src/index';
import { SCREENS, type Scene } from './scene';

const nothing = (): void => undefined;
const cloud = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;

export const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34 },
  { id: 'pm', name: 'PM', state: 'new', context: 0.22 },
  { id: 'b1', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2 },
  { id: 'b2', name: 'Builder 2', state: 'asks', context: 0.12 },
  { id: 'review', name: 'Review', state: 'rests', context: 0.91 },
  { id: 'night', name: 'Night', state: 'failed', context: 0.5 },
];
/** All of them run on the same account, and so much of its budget is left. */
export const on = (left: number): NockerlSession[] => SESSIONS.map((one) => ({ ...one, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: cloud, left, until: '7 AM' } }));
export const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 5, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

const Pill = (props: NockerlSessionChipsBarProps) => <NockerlSessionChipsBar open="main" title="Greenhouse" onTitle={nothing} onOpen={nothing} onAdd={nothing} onHold={nothing} tools={TOOLS} {...props} />;

const pill: Scene = {
  name: 'pill',
  widths: SCREENS.slice(0, 2),
  on: 'chat',
  show: () => (
    <div className="column">
      <Pill sessions={SESSIONS} />
      <Pill sessions={on(0.12).slice(0, 3)} open="pm" tool="tasks" />
      <Pill sessions={on(0.8)} />
      <Pill sessions={on(0).slice(0, 1)} />
      <NockerlSessionChipsBar sessions={SESSIONS.slice(0, 2)} open="pm" />
    </div>
  ),
};

/** How a session can be doing, and how full its context can be. */
const chips: Scene = {
  name: 'session-chips',
  widths: [850],
  show: () => (
    <div className="row">
      {SESSIONS.map(({ name, state, context, subagents }) => (
        <NockerlSessionChip key={name} active={name === 'Main'} dot={({ asks: 'attention', failed: 'failed', works: 'streaming', new: 'unread', rests: 'idle' } as const)[state!]} name={name} subagents={subagents} ratio={context!} />
      ))}
      <NockerlSessionChip active={false} dot="idle" name="An old one" ratio={null} />
      <NockerlSessionChip active={false} dot="streaming" name="Everything about the rain of last summer" subagents={12} ratio={0.6} href="#rain" />
    </div>
  ),
};

export const SESSION_SCENES: Scene[] = [pill, chips];
