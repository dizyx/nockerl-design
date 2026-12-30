/**
 * moves.tsx: a page with what comes and goes: pictures above the message box, a banner, sessions in a row, the rows of a folder, the way back to the
 * newest message, and why a subagent goes on. moves.browser.ts looks how it moves.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlBanner, NockerlChatInput, NockerlIcon, NockerlJumpToLatest, NockerlSelect, NockerlSessionChipsBar, NockerlSubagentCard, NockerlSubagentGroup, NockerlSubagentStep, NockerlTree } from '../packages/react/src/index';

const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const nothing = (): void => {};
const picture = (name: string) => ({ src: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"><title>${name}</title></svg>`, alt: name });
/** What was called, for a test. */
const called: string[] = [];

/** Each one is drawn from a few words, so that a test can say what is there now. */
const SCENES: Record<string, (now: string[]) => ReactNode> = {
  pictures: (now) => <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} attachments={now.filter((one) => one !== 'reply').map(picture)} onRemoveAttachment={(i) => void called.push(`remove ${i}`)} onStop={now.includes('reply') ? nothing : undefined} />,
  banner: (now) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <span>Above</span>
      {now.map((message) => (
        <NockerlBanner key="banner" title={message} message="It works again now." dismissible onDismiss={() => void called.push('dismiss')} />
      ))}
      <span>Below</span>
    </div>
  ),
  sessions: ([open, ...now]) => <NockerlSessionChipsBar sessions={now.map((name) => ({ id: name, name }))} open={open} onOpen={nothing} onAdd={nothing} title="Greenhouse" />,
  folder: (now) => (
    <NockerlTree
      ariaLabel="Files"
      expandedIds={new Set(now)}
      nodes={[
        { id: 'far', name: 'far away', kind: 'folder', loading: now.includes('loading'), children: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: `${id}.ts`, kind: 'file' })) },
        { id: 'last', name: 'last.ts', kind: 'file' },
      ]}
    />
  ),
  job: () => <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} running={{ line: '1 running', expanded: true, jobs: [{ id: 'a', icon, line: 'Compares the prices of the glass for the greenhouse with the ones of last year, and writes down what has changed since then', time: '4m 12s', onStop: nothing }] }} />,
  subagent: ([where, why]) => {
    const card = <NockerlSubagentCard title="Look at the pumps" type="Explore" status="running" latest={<NockerlSubagentStep kind="tool" status="running" name="grep" line="flow sensor" />} onStop={nothing} {...(why && { stopError: why })} />;
    return where === 'in a group' ? <NockerlSubagentGroup title="Spawned 1 subagent">{card}</NockerlSubagentGroup> : card;
  },
  latest: ([is]) => <NockerlJumpToLatest hidden={is === 'hidden'} count={3} />,
  select: () => <NockerlSelect label="Model" value="a" onChange={(value) => void called.push(value)} options={['a', 'b', 'c'].map((value) => ({ value, label: `Model ${value}` }))} />,
};

const place = document.getElementById('picture')!;
place.className = 'chat';
const root = createRoot(place);
let shown = 0;
let scene = '';
const change = (now: string[]): void => flushSync(() => root.render(<div key={shown} style={{ paddingTop: 300 }}>{SCENES[scene]!(now)}</div>));
async function show(name: string, now: string[]): Promise<void> {
  await fonts;
  shown++;
  scene = name;
  called.length = 0;
  change(now);
}
Object.assign(globalThis, { show, change, called });
