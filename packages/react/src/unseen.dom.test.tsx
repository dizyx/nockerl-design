// Letters that nobody sees: which ones have a label, where, and what a screen reader hears. That they have no effect on
// the text around them any more is something that only a browser knows, see pictures/unseen.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../scripts/contrast';
import { NockerlBadge, NockerlCodeBlock, NockerlDiff, NockerlKeyValue, NockerlSubagentCard, NockerlSubagentGroup, NockerlSubagentStep, NockerlSubagentTool, NockerlToolCard } from './index.js';
import { firstLine } from './oneLine.js';
import { unseen, unseenSaid, UNSEEN_STYLES } from './unseen.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
});
function mount(content: React.ReactNode): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(content));
  return host;
}
const labels = (host: Element): (string | null)[] => [...host.querySelectorAll('.nk-unseen')].map((one) => one.getAttribute('data-label'));
const letter = (number: number): string => String.fromCodePoint(number);
/** Each letter has a twin that nobody sees. */
const twins = (text: string): string => [...text].map((one) => letter(0xe0000 + one.charCodeAt(0))).join('');

test.each([
  ['what changes the direction', [0x61c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]],
  ['what has no width', [0xad, 0x34f, 0x180e, 0x200b, 0x200c, 0x200d, 0x2060, 0x2064, 0x206f, 0x3164, 0xfeff, 0xffa0]],
  ['what only means something for another letter', [0xfe00, 0xfe0e, 0xfe0f, 0xe0001, 0xe0041, 0xe007f, 0xe0100, 0xe01ef]],
  ['what controls something, and what separates lines without a line break', [0x0, 0x7, 0xb, 0xd, 0x1b, 0x7f, 0x85, 0x9f, 0x2028, 0x2029, 0xfff9]],
])('%s has a label', (_name, numbers) => {
  for (const number of numbers) {
    const name = `U+${number.toString(16).toUpperCase().padStart(4, '0')}`;
    expect(unseenSaid(`a${letter(number)}b`)).toBe(`a invisible character ${name} b`);
  }
});

test.each([
  ['words, tabs and line breaks', 'Größe, „gut“ …\n\tif (a) {\r\n}\r\n'],
  ['other languages', 'مرحبا שלום こんにちは'],
  ['spaces that are wider or narrower', 'a\u{A0}b\u{2009}c\u{3000}d'],
  ['a family, and somebody with a job and a color of skin', '\u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467}\u{200D}\u{1F466} \u{1F469}\u{1F3FD}\u{200D}\u{1F4BB}'],
  ['hearts, one of them on fire', '\u{2764}\u{FE0F}\u{2764}\u{FE0F}\u{200D}\u{1F525}'],
  ['a sign as a text', '\u{260E}\u{FE0E}'],
  ['the key for one, and flags', '1\u{FE0F}\u{20E3} \u{1F1E6}\u{1F1F9} \u{1F3F3}\u{FE0F}\u{200D}\u{1F308}'],
  ['the flags of England, Scotland and Wales', ['gbeng', 'gbsct', 'gbwls'].map((place) => `\u{1F3F4}${twins(place)}\u{E007F}`).join('')],
])('%s stay as they are, without another element', (_name, text) => {
  expect(unseen(text)).toBe(text);
  expect(unseenSaid(text)).toBe(text);
});

test('several in a row are one label, also behind an emoji or a flag', () => {
  expect(labels(mount(unseen(`Hi \u{1F44B}${twins('HI')}, \u{2764}\u{FE0F}\u{FE0F}\u{200D}!`)))).toEqual(['U+E0048 +1', 'U+FE0F +1']);
  expect(unseenSaid(`Hi${twins('HI')}`)).toBe('Hi 2 invisible characters, the first is U+E0048 ');
  expect(unseenSaid(`\u{1F3F4}${twins('gbengHI')}\u{E007F}`)).toBe('\u{1F3F4} 8 invisible characters, the first is U+E0067 ');
  expect(unseenSaid(`\u{1F3F4}${twins('gbeng')}\u{E007F}${twins('HI')}`)).toBe(`\u{1F3F4}${twins('gbeng')}\u{E007F} 2 invisible characters, the first is U+E0048 `);
});

test('an emoji that has changed stays whole in a diff, and so it has no label', () => {
  expect(labels(mount(<NockerlDiff before={'Done by hand \u{1F468}\u{200D}\u{1F4BB}'} after={'Done by hand \u{1F469}\u{200D}\u{1F4BB}'} />))).toEqual([]);
});

test('a carriage return in front of a line break is not one of them, wherever it stands', () => {
  expect(labels(mount(unseen('a\r\r\nb\u{200B}\r\n')))).toEqual(['U+000D', 'U+200B']);
});

const TURNED = 'bash notes\u{202E}dm.sh';
const SAID = 'bash notes invisible character U+202E dm.sh';
/** In every part, the text with its letter. A row is only for the eye, and its sentence is for everybody else. */
const PARTS: [string, React.ReactElement, string][] = [
  ['the name of a tool', <NockerlToolCard name={TURNED} icon={<svg />} status="done" />, `${SAID}, Done`],
  ['its line', <NockerlToolCard name="Bash" icon={<svg />} line={TURNED} status="done" />, `Bash, ${SAID}, Done`],
  ['a label', <NockerlToolCard name="Bash" icon={<svg />} labels={[TURNED]} status="done" />, `Bash, ${SAID}, Done`],
  ['the second line', <NockerlToolCard name="Bash" icon={<svg />} secondLine={TURNED} status="done" />, `Bash, ${SAID}, Done`],
  ['a link', <NockerlToolCard name="Bash" icon={<svg />} secondLine={{ text: TURNED, href: '#a' }} status="done" />, `Bash, Done${SAID} (opens in a new tab)`],
  ['code', <NockerlCodeBlock code={TURNED} />, `Code${SAID}\n`],
  ['code that breaks', <NockerlCodeBlock code={TURNED} wrap />, `Code${SAID}\n`],
  ['code in color', <NockerlCodeBlock code={[[{ text: 'bash', kind: 'function' }, { text: ' ' }, { text: 'notes\u{202E}dm.sh', kind: 'string' }]]} />, `Code${SAID}\n`],
  ['the name of a file above code', <NockerlCodeBlock filename={TURNED} code="" />, `${SAID}${SAID}\n`],
  ['a value', <NockerlKeyValue items={[{ label: 'a', value: TURNED }]} />, `a${SAID}`],
  ['a value in letters for code', <NockerlKeyValue items={[{ label: 'a', value: TURNED, mono: true }]} />, `a${SAID}`],
  ['a value with several lines', <NockerlKeyValue items={[{ label: 'a', value: `${TURNED}\nls` }]} />, `aCode${SAID}\nls\n`],
  ['a label of a value', <NockerlKeyValue items={[{ label: TURNED, value: 1 }]} />, `${SAID}1`],
  ['a new line', <NockerlDiff size="slim" before="" after={TURNED} />, `1 new line, 0 old linesChanges${SAID}\n`],
  ['the path of a diff', <NockerlDiff path={`a/${TURNED}`} before="" after="" />, `a/${SAID}0 new lines, 0 old linesChanges in ${SAID}`],
  ['a step of a subagent', <NockerlSubagentStep kind="tool" name="bash" line={TURNED} />, `bash, ${SAID}, Done`],
  ['the name of such a step', <NockerlSubagentStep kind="tool" name={TURNED} />, `${SAID}, Done`],
  ['a thought of a subagent', <NockerlSubagentStep kind="thought" text={TURNED} />, `Thought: ${SAID}`],
  ['a tool of a subagent', <NockerlSubagentTool name={TURNED} icon={<svg />} status="done" />, `${SAID}Done`],
  ['the prompt of a subagent', <NockerlSubagentCard title="a" prompt={TURNED} />, `a, UnknownPrompt${SAID}`],
  ['the title of a subagent in a group', <NockerlSubagentGroup title="a"><NockerlSubagentCard title={TURNED} type={TURNED} /></NockerlSubagentGroup>, `a${SAID}Unknown${SAID}`],
];
test.each(PARTS)('it is shown and heard: %s', (_name, part, heard) => {
  const host = mount(part);
  const shown = [...host.querySelectorAll('.nk-unseen')];
  expect(shown.length).toBeGreaterThan(0);
  // The letter itself is still there. So a selection copies the whole text.
  expect(shown.map((one) => [one.textContent, one.getAttribute('data-label'), one.getAttribute('role')])).toEqual(shown.map(() => ['\u{202E}', 'U+202E', 'img']));
  expect(host.textContent!.replaceAll(/\s/g, '')).toContain(TURNED.replaceAll(' ', ''));
  host.querySelectorAll('[aria-hidden="true"], button').forEach((one) => one.remove());
  shown.forEach((one) => one.replaceWith(` ${one.getAttribute('aria-label')} `));
  host.querySelectorAll('pre').forEach((one) => one.prepend(one.getAttribute('aria-label')!));
  host.querySelectorAll('a').forEach((one) => one.replaceWith(one.getAttribute('aria-label')!));
  expect(host.textContent!).toBe(heard);
});

test('a row that opens says it as well', () => {
  const host = mount(<NockerlToolCard name="Bash" icon={<svg />} line={TURNED} status="needsAnswer" fullText={`${TURNED}\nls`} />);
  expect(host.querySelector('button')!.getAttribute('aria-label')).toBe(`Bash, ${SAID}, Needs your answer`);
});

test('a text without them makes no other element', () => {
  const plain = mount(<NockerlToolCard name="Bash" icon={<svg />} line="bun test" labels={['once']} secondLine="to look" />);
  expect([plain.querySelectorAll('.nk-unseen').length, plain.querySelector('.nk-head__line')!.children.length, plain.querySelector('.nk-head__second')!.children.length]).toEqual([0, 0, 0]);
});

test('a row does not drop them like the spaces around a text', () => {
  expect(firstLine('\n  \u{FEFF}\n')).toBe('  \u{FEFF}');
  expect(firstLine('\u{FEFF}ls \n')).toBe('\u{FEFF}ls');
  expect(firstLine('\u{FEFF}\nls')).toBe('\u{FEFF} …');
  expect(firstLine(' \r\n\tls\r\n\r\n')).toBe('\tls');
  expect(firstLine('ls\r\npwd')).toBe('ls …');
  expect(firstLine(' ')).toBe('');
});

test('a badge shows them, and a number in it stays a number', () => {
  expect(labels(mount([<NockerlBadge key="a" label={TURNED} />, <NockerlBadge key="b" count={5} />]))).toEqual(['U+202E']);
});

test('the label can be read wherever it stands', () => {
  const [, wash, ink] = /background: color-mix\((.+?) var\(--nk-unseen-ground, transparent\)\); color: (.+?);/.exec(UNSEEN_STYLES)!;
  for (const theme of THEMES) {
    for (const ground of ['color-card-surface1', 'color-card-surface2', 'color-card-surface3', 'color-canvas-alt', 'color-canvas']) {
      expect(contrast(ink!, `color-mix(${wash} transparent)`, ground, theme), `${ground} ${theme}`).toBeGreaterThan(4.5);
    }
  }
});
