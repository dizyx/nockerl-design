/**
 * columns.tsx: a page that shows what a command has printed, in every box for code. columns.browser.ts measures whether
 * the rows end below each other.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlCodeBlock, NockerlDiff } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
const BOXES: Record<string, (text: string) => ReactNode> = {
  'plain text': (text) => <NockerlCodeBlock code={text} />,
  'with numbers': (text) => <NockerlCodeBlock code={text} showLineNumbers highlightLines={[2]} />,
  'in color': (text) => <NockerlCodeBlock code={text.split('\n').map((line) => [{ text: line, kind: 'string' }])} />,
  'in a card, where long lines break': (text) => <NockerlCodeBlock code={text} size="slim" wrap />,
  'a diff': (text) => <NockerlDiff before="" after={text} />,
  'a diff in a card': (text) => <NockerlDiff before={text} after={text.slice(0, -1)} size="slim" />,
};

async function show(box: string, text: string): Promise<Element> {
  await fonts;
  flushSync(() => root.render(<div key={box + text}>{BOXES[box]!(text)}</div>));
  await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
  return document.querySelector('.nk-code__lines')!;
}

/** How wide a letter for code is. */
function letterIn(lines: Element): number {
  const letters = document.createElement('span');
  letters.textContent = '0'.repeat(100);
  lines.append(letters);
  const { width } = letters.getBoundingClientRect();
  letters.remove();
  return width / 100;
}

/** How many letters of room a letter has that is as wide as it is high. */
async function roomOf(box: string, letter: string): Promise<number> {
  const lines = await show(box, letter);
  const { fontSize, letterSpacing } = getComputedStyle(lines.querySelector('.nk-code__wide')!);
  return (parseFloat(fontSize) + parseFloat(letterSpacing)) / letterIn(lines);
}

/** Shows a text in a box, and says for each of its lines how many letters behind its beginning it ends. */
async function endsOf(box: string, text: string): Promise<number[]> {
  const lines = await show(box, text);
  const words = document.createTreeWalker(lines, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('.nk-diff__band') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  const ends: number[] = [];
  let start: number | undefined;
  let end = 0;
  while (words.nextNode()) {
    const { data } = words.currentNode as Text;
    for (let i = 0; i < data.length; i++) {
      const letter = document.createRange();
      letter.setStart(words.currentNode, i);
      letter.setEnd(words.currentNode, i + 1);
      const { left, right, width } = letter.getBoundingClientRect();
      if (data[i] === '\n') {
        ends.push(end - start!);
        start = undefined;
      } else if (width > 0) {
        start ??= left;
        end = right;
      }
    }
  }
  return ends.map((width) => width / letterIn(lines));
}

Object.assign(globalThis, { endsOf, roomOf, boxes: Object.keys(BOXES) });
