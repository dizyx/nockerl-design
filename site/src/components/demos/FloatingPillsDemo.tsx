/**
 * FloatingPillsDemo: the sessions of a project in one pill above a chat, and the round way back to the newest message. The chat goes by below both.
 */
import { useLayoutEffect, useRef, useState, type UIEvent } from 'react';
import {
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlJumpToLatest,
  NockerlMessage,
  NockerlSessionChipsBar,
  type NockerlSession,
  type NockerlTool,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-fp__stage { position: relative; overflow: hidden; height: 420px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); background: var(--color-chat-bg); }
.nk-fp__feed { position: absolute; inset: 0; overflow-y: auto; scroll-behavior: smooth; scrollbar-width: none; padding: calc(var(--space-12) * 2) var(--space-4) var(--space-12); }
/* Only the pills take the mouse, and not the row that they stand in. */
.nk-fp__float { position: absolute; left: 0; right: 0; z-index: 1; display: flex; justify-content: center; padding: 0 var(--space-3); pointer-events: none; }
.nk-fp__float--top { top: var(--space-3); }
.nk-fp__float--bottom { bottom: var(--space-5); }
@media (prefers-reduced-motion: reduce) { .nk-fp__feed { scroll-behavior: auto; } }
`;

const Cloud = <NockerlIcon strokeWidth={1.75} path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 5, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

const large = { model: 'Large 2.1', account: 'Personal 2', icon: Cloud, left: 0.6 };
const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: large },
  { id: 'pm', name: 'PM', state: 'new', context: 0.22, runsOn: large },
  { id: 'b1', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2, runsOn: { ...large, account: 'Personal 1', left: 0.12 } },
  { id: 'review', name: 'Review', state: 'rests', context: 0.91, runsOn: large },
  { id: 'night', name: 'Night', state: 'failed', context: 0.5, runsOn: { model: 'Small 1', left: 1 } },
  { id: 'b2', name: 'Builder 2', state: 'asks', context: 0.12, runsOn: large },
];

const OLDER: ['user' | 'agent', string][] = [
  ['user', 'How warm was it in the greenhouse last night?'],
  ['agent', 'Between 14 and 17 degrees. The window at the north side was open until ten.'],
  ['user', 'Please close it at eight from now on.'],
  ['agent', 'Done. It closes at eight, and at nine I look once more.'],
  ['user', 'And the tomatoes?'],
  ['agent', 'They have enough water until Thursday. The two at the door need a stick.'],
  ['user', 'What are you doing right now?'],
];
const NEWEST: Record<string, string> = {
  main: 'I am writing the plan for the spring, with everything that the others have found.',
  pm: 'Nothing is late. The price of the glass has changed, and I have put it into the plan.',
  b1: 'One subagent counts the seeds, and another one compares the prices.',
  review: 'Nothing. The last thing that I have read was the plan for the new shelf.',
  night: 'I could not read the sensor at the door. It has not answered since three o’clock.',
  b2: 'I am waiting for you. Should the new shelf stand at the wall, or in the middle?',
};

export default function FloatingPillsDemo() {
  const [sessions, setSessions] = useState(SESSIONS);
  const [open, setOpen] = useState('main');
  const [tool, setTool] = useState<string>();
  const feed = useRef<HTMLDivElement>(null);
  const [isAtTheEnd, setAtTheEnd] = useState(false);
  const [unread, setUnread] = useState(3);

  const toTheEnd = (behavior?: ScrollBehavior): void => feed.current!.scrollTo({ top: feed.current!.scrollHeight, behavior });
  const onScroll = ({ currentTarget: box }: UIEvent): void => {
    const isThere = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
    setAtTheEnd(isThere);
    if (isThere) setUnread(0);
  };
  // A chat opens at its newest message. Only the first one begins further up, so that the way there is to be seen.
  const isFirst = useRef(true);
  useLayoutEffect(() => {
    if (!isFirst.current) toTheEnd('instant');
    isFirst.current = false;
  }, [open]);

  const add = (): void => {
    const id = `new-${sessions.length}`;
    setSessions([...sessions, { id, name: 'New', runsOn: large }]);
    setOpen(id);
  };
  // Whatever somebody has seen is not new any more.
  const go = (id: string): void => {
    setSessions(sessions.map((one) => (one.id === id && one.state === 'new' ? { ...one, state: 'rests' } : one)));
    setOpen(id);
  };

  return (
    <>
      <style>{STYLES}</style>
      <div className="nk-fp__stage">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <div className="nk-fp__feed" ref={feed} onScroll={onScroll}>
          {(open in NEWEST ? OLDER : []).map(([from, text]) => (
            <NockerlMessage key={text} from={from}>
              {text}
            </NockerlMessage>
          ))}
          <NockerlMessage from="agent">{NEWEST[open] ?? 'Nothing yet. What should I do?'}</NockerlMessage>
        </div>
        <div className="nk-fp__float nk-fp__float--top">
          <NockerlSessionChipsBar sessions={sessions} open={open} onOpen={go} title="Greenhouse" onAdd={add} tools={TOOLS} tool={tool} onTool={(id) => setTool(id === tool ? undefined : id)} />
        </div>
        <div className="nk-fp__float nk-fp__float--bottom">
          <NockerlJumpToLatest hidden={isAtTheEnd} count={unread} onClick={() => toTheEnd()} />
        </div>
      </div>
    </>
  );
}
