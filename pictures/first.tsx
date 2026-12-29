/** first.tsx: the page for first.browser.ts, a reply that has nothing to say yet, below a message of the user. */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlCodeBlock, NockerlMessage, NockerlProse, type NockerlMessageStatus } from '../packages/react/src/index';

/** What is in a reply: nothing, words, words in a frame for a text, a box with code, or a part that draws its words by itself. */
export interface Reply {
  status?: NockerlMessageStatus;
  words?: string;
  how?: 'plain' | 'prose' | 'code' | 'alone' | 'alone in prose';
  /** The message above it is from the agent, too, and has nothing below it. */
  isInRun?: boolean;
}
let say = (_words: string): void => {};
/** Draws its words without the message, as a part does that listens to something. */
function Alone() {
  const [words, setWords] = useState('');
  say = (next) => flushSync(() => setWords(next));
  return words;
}
const inside = ({ words = '', how = 'plain' }: Reply) =>
  ({ plain: words, prose: <NockerlProse density="compact">{words && <p>{words}</p>}</NockerlProse>, code: <NockerlCodeBlock code={words} />, alone: <Alone />, 'alone in prose': <NockerlProse density="compact"><Alone /></NockerlProse> })[how];

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
let key = 0;
function show(reply: Reply, isNew = false): void {
  if (isNew) key++;
  flushSync(() =>
    root.render(
      <div key={key}>
        <NockerlMessage from={reply.isInRun ? 'agent' : 'user'} position={reply.isInRun ? 'first' : 'alone'} {...(reply.isInRun ? {} : { status: 'sent' as const })}>
          Do all tests pass?
        </NockerlMessage>
        <NockerlMessage from="agent" status={reply.status} position={reply.isInRun ? 'last' : 'alone'} meta={reply.status ? [] : ['3:18 PM']}>
          {inside(reply)}
        </NockerlMessage>
        <NockerlMessage from="user">Below it</NockerlMessage>
      </div>,
    ),
  );
}
/** How high the peak is in this moment. */
function peak(): number {
  const path = document.querySelector<SVGPathElement>('.nk-first__strip path')!;
  return path.getBBox().height * new DOMMatrix(getComputedStyle(path).transform).d;
}
Object.assign(globalThis, { ready: fonts, show, say: (words: string) => say(words), peak });
