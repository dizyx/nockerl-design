/**
 * letters.tsx: a page with a box for code, in which the font for code comes in other files each time. letters.browser.ts
 * says in which ones, and measures the letters.
 */
import './page.css';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlCodeBlock, NockerlDiff } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
const root = createRoot(picture);
const files = document.head.appendChild(document.createElement('style'));
/** The same text as in the box, without anything of ours. */
const beside = picture.parentElement!.appendChild(document.createElement('pre'));
beside.style.font = '12px var(--font-family-mono)';

const BOXES: Record<string, (text: string) => ReactNode> = {
  'with numbers': (text) => <NockerlCodeBlock code={text} showLineNumbers />,
  'where long lines break': (text) => <NockerlCodeBlock code={text} size="slim" wrap />,
  'a diff': (text) => <NockerlDiff before="" after={text} />,
};

/** Takes the font out of these files, given as a style sheet. */
async function use(css: string): Promise<void> {
  files.textContent = css;
  await Promise.all([...document.fonts].map((font) => font.load()));
}

/** Every letter that can be seen in it, with its left and its right edge, as a part of the letter size. */
function lettersOf(element: Element): { letter: string; left: number; right: number; line: number }[] {
  const size = parseFloat(getComputedStyle(element).fontSize);
  const words = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('.nk-diff__band') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  const letters: ReturnType<typeof lettersOf> = [];
  let line = 0;
  while (words.nextNode()) {
    const { data } = words.currentNode as Text;
    for (let i = 0; i < data.length; i++) {
      if (data[i] === '\n') line++;
      const range = document.createRange();
      range.setStart(words.currentNode, i);
      range.setEnd(words.currentNode, i + 1);
      const { left, right, width } = range.getBoundingClientRect();
      if (width > 0 && data[i] !== '\n') letters.push({ letter: data[i]!, left: left / size, right: right / size, line });
    }
  }
  return letters;
}

/** What a text looks like in a box: how wide each letter is, there and without the box, where the lines begin and end, and how high all of them are. */
async function measure(box: string, text: string) {
  beside.textContent = text;
  flushSync(() => root.render(<div key={Math.random()}>{BOXES[box]!(text)}</div>));
  await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
  const scroll = document.querySelector('.nk-code__scroll')!;
  const [ours, theirs] = [lettersOf(scroll), lettersOf(beside)];
  const widths = Object.fromEntries(ours.map(({ letter, left, right }, i) => [letter, [right - left, theirs[i]!.right - theirs[i]!.left] as const]));
  const lines: { start: number; end: number }[] = [];
  for (const { line, left, right } of ours) lines[line] = { start: lines[line]?.start ?? left, end: right };
  const height = [...document.querySelectorAll('.nk-code__part')].reduce((sum, part) => sum + part.getBoundingClientRect().height, 0);
  return { widths, starts: lines.map(({ start }) => start - scroll.getBoundingClientRect().left / 12), ends: lines.map(({ start, end }) => (end - start) / 0.612), height };
}

Object.assign(globalThis, { use, measure, boxes: Object.keys(BOXES) });
