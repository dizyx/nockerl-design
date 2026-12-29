/**
 * unfolds.tsx: a page with everything that a button opens below itself. unfolds.browser.ts looks how it moves.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { isValidElement, useState } from 'react';
import type { ReactNode } from 'react';
import { NockerlCodeBlock, NockerlDiff, NockerlIcon, NockerlMessage, NockerlSubagentCall, NockerlSubagentCard, NockerlSubagentStep, NockerlThinking, NockerlToolCard, NockerlTree } from '../packages/react/src/index';

const LONG = Array.from({ length: 12 }, (_, i) => `Sentence ${i + 1} of a text that needs a few lines on a phone.`).join(' ');
const CODE = Array.from({ length: 60 }, (_, i) => `test ${i + 1} passed`).join('\n');
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;

/** 90 lines, and four of them are different. So lines are folded between them. */
const changed = Array.from({ length: 90 }, (_, i) => (i % 25 === 8 ? `line ${i + 1} is new` : `line ${i + 1}`)).join('\n');

function Files() {
  const [open, setOpen] = useState(new Set<string>());
  const files = (name: string) => Array.from({ length: 5 }, (_, i) => ({ id: `${name} ${i}`, name: `${name}-${i}.md`, kind: 'file' as const }));
  return <NockerlTree ariaLabel="Files" expandedIds={open} onToggleExpand={setOpen} nodes={[{ id: 'notes', name: 'notes', kind: 'folder', children: files('note') }, ...files('last')]} />;
}

const PARTS: Record<string, ReactNode> = {
  'the card of a tool': <NockerlToolCard key="x" name="Bash" line="bun test" icon={icon} status="done">{LONG}</NockerlToolCard>,
  'a card with nothing in it': <NockerlToolCard key="x" name="Bash" line="bun test" icon={icon} status="done" />,
  thinking: <NockerlThinking key="x" text={LONG} />,
  'the steps of a subagent': (
    <NockerlSubagentCard key="x" title="Read the notes" status="done" steps={Array.from({ length: 6 }, (_, i) => <NockerlSubagentStep key={i} kind="tool" name="read" line={`notes-${i}.md`} />)} />
  ),
  'one long step': <NockerlSubagentCard key="x" title="Read the notes" status="running" latest={<NockerlSubagentStep kind="thought" text={LONG} />} />,
  'the task of a subagent': <NockerlSubagentCard key="x" title="Read the notes" status="running" latest={<NockerlSubagentStep kind="task" text={LONG} />} />,
  'a folder': <Files key="x" />,
  'a call of a model': <NockerlSubagentCall key="x" name="coder-small" status="done">{LONG}</NockerlSubagentCall>,
  'a long text': <NockerlSubagentCard key="x" title="Read the notes" status="done" result={LONG} />,
  'a note from somebody else': (
    <NockerlMessage key="x" from="other" sender={{ name: 'Releases' }}>
      {LONG}
    </NockerlMessage>
  ),
  'long code': <NockerlCodeBlock key="x" filename="Output" code={CODE} maxLines={12} />,
  'long code whose lines break': <NockerlCodeBlock key="x" filename="Output" code={LONG} maxLines={3} wrap />,
  'a long diff': <NockerlDiff key="x" path="a.txt" before="" after={CODE} maxLines={12} />,
  'a diff with folded lines': <NockerlDiff key="x" path="a.txt" before={changed.replaceAll(' is new', '')} after={changed} maxLines={12} />,
};

/** Everything stands in a reply, and a note is a message of its own. */
const inMessage = (part: ReactNode): ReactNode => (isValidElement(part) && part.type === NockerlMessage ? part : <NockerlMessage from="agent">{part}</NockerlMessage>);

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
let shown = 0;
const draw = (name: string, inside: boolean): void =>
  flushSync(() =>
    root.render(
      <div key={shown} id="scroller" style={inside ? { height: 560, marginTop: 60, overflowY: 'auto' } : undefined}>
        <div style={{ height: 1200 }} />
        {inMessage(PARTS[name])}
        <div style={{ height: 1600 }} />
      </div>,
    ),
  );
/** With something above it and below it, as in a long chat. The page scrolls, or a box in it as in an app, below the bar of that app. */
async function show(name: string, inside = false): Promise<void> {
  await fonts;
  shown++;
  draw(name, inside);
}
/** Another part in the same place, so React only changes what is there. */
const change = (name: string): void => draw(name, false);
Object.assign(globalThis, { show, change });
