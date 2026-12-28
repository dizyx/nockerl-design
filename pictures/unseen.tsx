/**
 * unseen.tsx: a page that shows one text in every place where a letter that nobody sees gets a label. unseen.browser.ts
 * says which text.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlCodeBlock, NockerlDiff, NockerlIcon, NockerlKeyValue, NockerlMessage, NockerlSubagentCard, NockerlSubagentGroup, NockerlSubagentStep, NockerlToolCard } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;

/** Every place, and the element that has the text there. The first one has no labels. */
const PLACES: Record<string, [string, (text: string) => ReactNode]> = {
  nothing: ['p', (text) => <p>{text}</p>],
  line: ['.nk-head__line', (text) => <NockerlToolCard icon={icon} name="Bash" line={text} status="needsAnswer" />],
  name: ['.nk-head__name', (text) => <NockerlToolCard icon={icon} name={text} status="done" />],
  label: ['.nk-badge', (text) => <NockerlToolCard icon={icon} name="Bash" labels={[text]} status="done" />],
  'second line': ['.nk-head__second', (text) => <NockerlToolCard icon={icon} name="Bash" secondLine={text} status="done" />],
  code: ['.nk-code__lines', (text) => <NockerlCodeBlock code={text} />],
  'code in a card': ['.nk-code__lines', (text) => <NockerlCodeBlock code={text} size="slim" wrap />],
  'code in color': ['.nk-code__lines', (text) => <NockerlCodeBlock code={[[{ text, kind: 'string' }]]} showLineNumbers highlightLines={[1]} />],
  value: ['.nk-cut__text', (text) => <NockerlKeyValue items={[{ label: 'a', value: text }]} />],
  'value in a card': ['.nk-cut__text', (text) => <NockerlKeyValue size="compact" items={[{ label: 'a', value: text, mono: true }]} />],
  'new line': ['ins', (text) => <NockerlDiff before="" after={text} />],
  'new words': ['ins', (text) => <NockerlDiff size="slim" before={text.slice(0, 8)} after={text} />],
  step: ['.nk-step__line', (text) => <NockerlSubagentStep kind="tool" name="bash" line={text} />],
  title: ['.nk-sub__title', (text) => <NockerlSubagentGroup title="a"><NockerlSubagentCard title={text} /></NockerlSubagentGroup>],
};

async function show(place: string, text: string): Promise<void> {
  await fonts;
  flushSync(() => root.render(<NockerlMessage key={place + text} from="agent">{PLACES[place]![1](text)}</NockerlMessage>));
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

export interface Seen {
  /** From where on a letter stands further left than the one before it. */
  turned: string[];
  /** How high the whole part is. */
  high: number;
  /** What somebody gets who selects the text and copies it. */
  selected: string;
  /** The widths of the labels, and the color behind them. */
  labels: [number, string][];
}

/** What is seen of the text. */
function look(place: string): Seen {
  const box = picture.querySelector(PLACES[place]![0])!;
  const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('.nk-unseen') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  const turned: string[] = [];
  let last: DOMRect | undefined;
  while (words.nextNode()) {
    const text = words.currentNode as Text;
    for (let i = 0; i < text.length; i++) {
      const letter = document.createRange();
      letter.setStart(text, i);
      letter.setEnd(text, i + 1);
      const here = letter.getBoundingClientRect();
      if (here.width === 0) continue;
      if (last && here.top < last.bottom - 2 && here.left < last.right - 1) turned.push(text.data.slice(i));
      last = here;
    }
  }
  const all = document.createRange();
  all.selectNodeContents(box);
  getSelection()!.removeAllRanges();
  getSelection()!.addRange(all);
  const labels = [...box.querySelectorAll('.nk-unseen')].map((label): [number, string] => [label.getBoundingClientRect().width, getComputedStyle(label, '::before').backgroundColor]);
  return { turned, high: picture.getBoundingClientRect().height, selected: getSelection()!.toString(), labels };
}

Object.assign(globalThis, { show, look, places: Object.keys(PLACES) });
