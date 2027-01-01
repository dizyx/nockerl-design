// What the card of a tool says, when it can be opened by what is inside of it, and what it copies. What only a
// browser knows, whether something is cut off, is in pictures/tools.browser.ts, and how it looks is in the pictures.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../../scripts/contrast';
import { SIGN_CHIP_STYLES } from '../primitives/SignChip.js';
import { spokenTime } from '../spokenTime.js';
import { NockerlToolCard, type NockerlToolCardProps, type NockerlToolStatus } from './ToolCard.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

function mount(props: Partial<NockerlToolCardProps>) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: Partial<NockerlToolCardProps>): void => void act(() => root!.render(<NockerlToolCard name="Bash" icon={<svg />} {...next} />));
  render(props);
  return {
    render,
    button: () => host.querySelector<HTMLButtonElement>('.nk-head__all'),
    body: () => host.querySelector('.nk-frame__body'),
    // The words of it, for an expect.
    inside: () => host.querySelector('.nk-frame__body')?.textContent,
    arrow: () => host.querySelector('.nk-head__arrow svg') !== null,
    // The color of how it is doing, and what the card and its tile have of their own.
    tone: () => host.querySelector<HTMLElement>('.nk-sign')?.style.getPropertyValue('--nk-sign-tone'),
    tile: () => [host.querySelector('.nk-tool')!.getAttribute('family'), host.querySelector('.nk-head__tile')!.getAttribute('style')],
    // What a screen reader finds: the button by its name, and everything that is not hidden from it.
    heard: () => {
      const copy = host.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((one) => one.remove());
      return [copy.querySelector('button')?.getAttribute('aria-label'), copy.textContent].filter(Boolean);
    },
  };
}
const heard = (): string[] => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent!);

test('a screen reader hears one sentence, whether the card can be opened or not', () => {
  const props = { line: './gradlew test', status: 'running', time: '6s' } as const;
  const { heard: said, render } = mount(props);
  expect(said()).toEqual(['Bash, ./gradlew test, Running, 6 seconds']);
  render({ ...props, children: 'Output' });
  expect(said()).toEqual(['Bash, ./gradlew test, Running, 6 seconds']);
});

test.each([
  ['waiting', 'Waiting'],
  ['running', 'Running'],
  ['done', 'Done'],
  ['failed', 'Failed'],
  ['stopped', 'Stopped'],
  ['needsAnswer', 'Needs your answer'],
  ['denied', 'Denied'],
  ['unknown', 'Result not known'],
] as const)('%s has a word, at least for a screen reader', (status, word) => {
  expect(mount({ status }).heard()).toEqual([`Bash, ${word}`]);
});

test('labels and the second line belong to the sentence, and a link is there by itself', () => {
  const { heard: said, render } = mount({ labels: ['in 10 min'], secondLine: 'to look at the build', status: 'done', statusText: 'Set' });
  expect(said()).toEqual(['Bash, in 10 min, to look at the build, Set']);
  render({ secondLine: { text: 'nockerl.ai', href: 'https://nockerl.ai' }, status: 'done', children: 'x' });
  expect(said()).toEqual(['Bash, Done', 'nockerl.ai']);
  const link = document.querySelector('a')!;
  expect([link.getAttribute('href'), link.target, link.getAttribute('aria-label'), link.closest('button') === null]).toEqual(['https://nockerl.ai', '_blank', 'nockerl.ai (opens in a new tab)', true]);
});

test('an arrow only when there is something to see', () => {
  const { arrow, button, render } = mount({ line: 'bun test', status: 'done' });
  const has = (props: Partial<NockerlToolCardProps>) => {
    render({ line: 'bun test', status: 'done', ...props });
    return [arrow(), button() !== null];
  };
  expect(has({})).toEqual([false, false]);
  // What is left of `{output && <Output />}` when there is no output, once and twice, and an empty list.
  for (const nothing of [null, false, '', [false, ''], []]) expect(has({ children: nothing }), JSON.stringify(nothing)).toEqual([false, false]);
  expect(has({ fullText: 'bun test' })).toEqual([false, false]);
  expect(has({ fullText: '' })).toEqual([false, false]);
  expect(has({ fullText: 'bun test\nbun run build' })).toEqual([true, true]);
  // React shows a zero.
  for (const something of ['Output', 0, [false, 'Output']]) expect(has({ children: something }), JSON.stringify(something)).toEqual([true, true]);
});

test('what is inside is only there while the card is open', () => {
  let made = 0;
  const Inside = () => {
    made++;
    return <p>Output</p>;
  };
  const { button, inside } = mount({ children: <Inside /> });
  expect([made, inside(), button()!.getAttribute('aria-expanded')]).toEqual([0, undefined, 'false']);
  act(() => button()!.click());
  expect([made, inside(), button()!.getAttribute('aria-expanded')]).toEqual([1, 'Output', 'true']);
  act(() => button()!.click());
  expect(inside()).toBeUndefined();
});

test('the full text comes first, in a box with its name', () => {
  const { body } = mount({ line: 'rm -r build', fullText: 'rm -r build\nrm -r dist', defaultExpanded: true, status: 'needsAnswer', children: <p>Asked at 10:26</p> });
  expect([...body()!.children].map((one) => one.className || one.textContent)).toEqual([expect.stringContaining('nk-code'), 'Asked at 10:26']);
  expect(body()!.querySelector('.nk-code__name')!.textContent).toBe('Command');
  expect(body()!.querySelector('.nk-code__lines')!.textContent).toBe('rm -r build\nrm -r dist\n');
});

test('every box in it has its bar, with the name in it', () => {
  const heads = (): (string | null)[] => [...document.querySelectorAll('.nk-code')].map((box) => (box.classList.contains('nk-code--slim') ? 'slim' : box.querySelector('.nk-code__name')!.textContent));
  const { render } = mount({ line: 'rm -r build', fullText: 'rm -r build\nls', defaultExpanded: true });
  expect(heads()).toEqual(['Command']);
  render({ line: 'a.ts', fullText: 'const a = 1;\n', fullTextLabel: 'File', expanded: true });
  expect(heads()).toEqual(['File']);
  // A line that goes on, without a full text: its box has the name of the tool.
  render({ line: 'rm -r build\nls', expanded: true });
  expect(heads()).toEqual(['Bash']);
});

test('a command has the same colors in each of its boxes, and only a command has them', () => {
  const colors = (): string[][] => [...document.querySelectorAll('.nk-code')].map((box) => [...box.querySelectorAll('.nk-code__part > span:not(.nk-code__glue)')].map((piece) => `${piece.className.replace('nk-code__', '')} ${piece.textContent}`));
  const script = 'cd site\nrm -r $OUT "a b"';
  const seen = ['function cd', 'function rm', 'string "a b"'];
  const { render } = mount({ line: 'Clean up', fullText: script, defaultExpanded: true });
  expect(colors()).toEqual([seen]);
  // Without a full text, the box has the name of the shell.
  render({ line: script, secondLine: { text: script, mono: true } });
  expect(colors()).toEqual([seen, seen]);
  render({ name: 'Read', line: script });
  expect(colors()).toEqual([[]]);
  render({ line: 'a.txt', fullText: script, fullTextLabel: 'File' });
  expect(colors()).toEqual([[]]);
});

test('of a command with several lines the row shows the first, and all of them stand inside', () => {
  const script = 'cd site\nbun run build';
  const { arrow, body, render } = mount({ line: script, defaultExpanded: true });
  const row = () => document.querySelector('.nk-head__line')!.textContent;
  const box = () => body()!.querySelector('.nk-code__lines')!.textContent;
  expect([row(), box()]).toEqual(['cd site …', `${script}\n`]);
  // Also when it was told twice, as line and as full text.
  render({ line: script, fullText: script });
  expect([row(), box()]).toEqual(['cd site …', `${script}\n`]);
  // An empty line is no second line, and the row begins with the first one that has words.
  render({ line: '\n\n  cd site\nbun run build' });
  expect([row(), box()]).toEqual(['  cd site …', '\n\n  cd site\nbun run build\n']);
  for (const [line, shown] of [['bun test\n', 'bun test'], ['\n bun test\n\n', ' bun test']] as const) {
    render({ line });
    expect([row(), arrow()]).toEqual([shown, false]);
  }
  render({ secondLine: { text: script, mono: true } });
  expect([document.querySelector('.nk-head__second')!.textContent, box()]).toEqual(['cd site …', `${script}\n`]);
});

test('what has no room in the second line can be copied where all of it stands', async () => {
  const copied: string[] = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void copied.push(text) } });
  // Two lines never have room in the row.
  const text = 'Which Node does it need,\nand since when?';
  const { body, render } = mount({ secondLine: text, defaultExpanded: true });
  const buttons = () => [...body()!.querySelectorAll('button')].map((one) => one.getAttribute('aria-label'));
  // The clipboard gives its answer a moment later, so the click waits for it inside act.
  const copy = async (button = '.nk-tool__copy'): Promise<string | undefined> => {
    await act(async () => body()!.querySelector<HTMLElement>(button)!.click());
    return copied.at(-1);
  };
  expect([buttons(), body()!.querySelector('p')!.textContent, await copy()]).toEqual([['Copy these words'], text, text]);
  // Of a link, the address counts and not the words, and a part in code belongs to the words.
  render({ secondLine: { text, href: 'https://example.com/node' }, expanded: true });
  expect([buttons(), await copy()]).toEqual([['Copy the address'], 'https://example.com/node']);
  render({ secondLine: { text, code: 'v22' }, expanded: true });
  expect(await copy()).toBe(`${text} v22`);
  // The app can say something else, for an address that only works on its own page.
  render({ secondLine: { text, href: '/files/7', copyText: 'https://example.com/7' }, expanded: true });
  expect(await copy()).toBe('https://example.com/7');
  // A command has a box, and that has its own button. It copies the command, or what the app says.
  render({ secondLine: { text, mono: true }, expanded: true });
  expect([buttons(), await copy('button')]).toEqual([['Copy code'], text]);
  render({ secondLine: { text, mono: true, copyText: 'nvm install 26' }, expanded: true });
  expect(await copy('button')).toBe('nvm install 26');
});

test('the caller can keep track of whether it is open', () => {
  const asked: boolean[] = [];
  const props = { children: 'Output', onExpandedChange: (open: boolean) => void asked.push(open) };
  const { button, inside, render } = mount({ ...props, expanded: false });
  act(() => button()!.click());
  expect([asked, inside()]).toEqual([[true], undefined]);
  render({ ...props, expanded: true });
  act(() => button()!.click());
  expect([asked, inside()]).toEqual([[true, false], 'Output']);
});

test('that something failed or needs an answer is read out, once and only when it is news', () => {
  const at = (status: NockerlToolStatus, time = '1s') => ({ status, time });
  const { render } = mount(at('failed'));
  for (const status of ['waiting', 'running', 'done', 'stopped', 'denied'] as const) render(at(status));
  expect(heard()).toEqual([]);
  render(at('needsAnswer'));
  render(at('needsAnswer', '2s'));
  render({ ...at('failed'), statusText: 'Timed out' });
  expect(heard()).toEqual(['Bash: Needs your answer', 'Bash: Timed out']);
});

test('a time is said the way people say it', () => {
  expect(['6s', '1s', '0.4s', '2m 5s', '1h 1m', '640ms', 'in 10 min', 'step 5'].map(spokenTime)).toEqual(['6 seconds', '1 second', '0.4 seconds', '2 minutes 5 seconds', '1 hour 1 minute', '640 milliseconds', 'in 10 min', 'step 5']);
});

test('a color says that a call runs, needs an answer or went wrong, and everything else is gray', () => {
  const { render, tone, tile } = mount({ time: '1s' });
  const of = (status: NockerlToolStatus): string | undefined => {
    render({ time: '1s', status, family: 'agent' });
    return tone();
  };
  expect((['waiting', 'done', 'stopped', 'denied', 'unknown'] as const).map(of)).toEqual(Array(5).fill('var(--color-on-card-muted)'));
  expect((['running', 'needsAnswer', 'failed'] as const).map(of)).toEqual(['var(--color-accent-primary)', 'var(--color-status-warning)', 'var(--color-status-error)']);
  // The family that an app still passes changes nothing, and stays out of the page.
  expect(tile()).toEqual([null, null]);
});

test('the word of every status can be read on its wash, and the sign on its tile', () => {
  const [, wash, words] = /background: (.+?); color: (.+?);/.exec(SIGN_CHIP_STYLES)!;
  for (const theme of THEMES) {
    for (const tone of ['on-card-muted', 'accent-primary', 'status-error', 'status-warning']) {
      const of = (style: string): string => style.replace('var(--nk-sign-tone)', `var(--color-${tone})`);
      expect(contrast(of(words!), of(wash!), 'color-card-surface1', theme), `${tone}, ${theme}`).toBeGreaterThan(4.5);
    }
    expect(contrast('var(--color-on-card)', 'transparent', 'color-card-surface3', theme), theme).toBeGreaterThan(4.5);
  }
});
