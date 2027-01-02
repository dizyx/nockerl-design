/**
 * ProjectPageDemo: the page of a greenhouse. A click on a session opens its chat, one on a tool brings the tasks or the files, and one on its name says what it is.
 */
import { useState } from 'react';
import { NockerlFacetedBackground, NockerlMessage, NockerlProjectPage, type NockerlSession } from '@dizyx/nockerl-react';
import { ABOUT, FILES, TASKS, TOOLS, toolPage } from './_greenhouse';

const STYLES = `
.nk-ppd__stage { position: relative; height: 560px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); overflow: hidden; }
.nk-ppd__stage > .nk-pp { position: relative; }
.nk-ppd__chat { box-sizing: border-box; height: 100%; overflow-y: auto; scrollbar-width: none; padding-inline: var(--space-4); padding-bottom: var(--space-5); }
`;

const ALL_TOOLS = [...TOOLS, ABOUT];
const large = { model: 'Large 2.1', account: 'Personal 2' };
const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: large },
  { id: 'pm', name: 'PM', state: 'new', context: 0.12, runsOn: large },
  { id: 'b1', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2, runsOn: large },
  { id: 'b2', name: 'Builder 2', state: 'asks', context: 0.4, runsOn: large },
];
const SAYS: Record<string, [string, string][]> = {
  main: [
    ['user', 'The heating came on at noon yesterday. Can you look?'],
    ['agent', 'The sensor at the door said -40 for two minutes, and the heating believed it. One wrong value is enough today. Shall it wait for three in a row?'],
    ['user', 'Yes. And write a test for it.'],
    ['agent', 'It waits for three now, and the test has a sensor that lies twice. I run all others as well.'],
  ],
  pm: [['agent', 'Nothing is late. The price of the glass has changed, and I have put it into the plan.']],
  b1: [
    ['user', 'How much water do the tomatoes need?'],
    ['agent', 'One subagent reads what the last summer was like, and another one compares it with the weather of this week.'],
  ],
  b2: [['agent', 'I am waiting for an answer. Should the new sensor stand inside of the door, or outside?']],
};

export default function ProjectPageDemo() {
  const [sessions, setSessions] = useState(SESSIONS);
  const [open, setOpen] = useState('main');
  const [tool, setTool] = useState<string>();
  // Whatever somebody has seen is not new any more.
  const go = (id: string): void => {
    setSessions(sessions.map((one) => (one.id === id && one.state === 'new' ? { ...one, state: 'rests' } : one)));
    setOpen(id);
  };
  return (
    <div className="nk-ppd__stage">
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlProjectPage name="Greenhouse" sessions={sessions} open={open} onOpen={go} tools={ALL_TOOLS} tool={tool} onTool={setTool} toolPage={(id) => toolPage(id, { tasks: TASKS, files: FILES })}>
        {(top) => (
          <div className="nk-ppd__chat" style={{ paddingTop: top }}>
            {SAYS[open]!.map(([from, text]) => (
              <NockerlMessage key={text} from={from === 'user' ? 'user' : 'agent'}>
                {text}
              </NockerlMessage>
            ))}
          </div>
        )}
      </NockerlProjectPage>
      <style>{STYLES}</style>
    </div>
  );
}
