// The card of a page with widgets: what a screen reader hears, what a click opens, how it looks before and without its number, and that nothing a server says takes down the page.
import { afterEach, expect, spyOn, test } from 'bun:test';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlMarkLine } from '../primitives/MarkLine.js';
import type { NockerlWidgetBody } from '../widget.js';
import { NockerlWidget, type NockerlWidgetProps } from './Widget.js';

let root: Root | undefined;
const setPage = (url: string): void => (window as unknown as { happyDOM: { setURL: (next: string) => void } }).happyDOM.setURL(url);
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  setPage('about:blank');
});
function mount(all: ReactNode): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(all));
  return host;
}
/** With a `body` that can be anything, as from a server. */
type Sent = Omit<NockerlWidgetProps, 'title' | 'body'> & { title?: string | undefined; body?: unknown };
const card = ({ title = 'Errors', body, ...rest }: Sent = {}): HTMLElement => mount(<NockerlWidget title={title} body={body as NockerlWidgetBody} {...rest} />);
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!.replace(/\s+/g, ' ').trim());
const labelOf = (host: Element): string | null => host.querySelector('[role="group"]')!.getAttribute('aria-label');
const click = (one: Element | null, keys: MouseEventInit = {}): boolean => {
  let went = true;
  act(() => void (went = one!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...keys }))));
  return went;
};

const MARKS = { kind: 'marks', from: '12 AM', to: 'Now', marks: [{ id: 'a', at: 0.5, label: '1 PM' }] };
const ROWS = { kind: 'rows', rows: [{ id: 'shop', name: 'Shop' }, { id: 'mail', name: 'Mail' }, { name: 'Nobody knows which' }] };

test('it is a group with a name, and its number with its words is one sentence', () => {
  const host = card({ value: '3', says: 'today', state: 'failed', about: 'The last day' });
  expect(labelOf(host)).toBe('Errors, 3 today, failed');
  expect([words(host, 'h2'), words(host, '.nk-wdg__number'), words(host, '.nk-wdg__about')]).toEqual([['Errors'], ['3today, failed'], ['The last day']]);
  expect(host.querySelectorAll('button, a').length).toBe(0);
});

test('a sign stands before the number only when it waits or has failed, and never before a zero', () => {
  const signs = (state: NockerlWidgetProps['state'], value: string): number => card({ state, value }).querySelectorAll('.nk-wdg__number .nk-state').length;
  expect([signs('failed', '3'), signs('waits', '3'), signs('runs', '3'), signs('done', '3'), signs(undefined, '3')]).toEqual([1, 1, 0, 0, 0]);
  expect([signs('failed', '0'), signs('waits', '0 %')]).toEqual([0, 0]);
  expect(labelOf(card({ state: 'failed', value: '0', says: 'today' }))).toBe('Errors, 0 today');
});

test('the title is the button, and a click on a graph is one click on it', () => {
  const opened: unknown[][] = [];
  const clicks = { card: 0, page: 0 };
  const host = mount(
    <div onClick={() => clicks.page++}>
      <NockerlWidget title="Errors" value="3" body={MARKS as NockerlWidgetBody} onOpen={(...ids) => void opened.push(ids)} onClick={() => clicks.card++} />
    </div>,
  );
  expect(words(host, 'button')).toEqual(['Errors']);
  click(host.querySelector('button'));
  click(host.querySelector('[role="img"]'));
  expect([opened, clicks]).toEqual([[[], []], { card: 2, page: 2 }]);
});

test('with an address the title is a link. A plain click is for the app, and any other one for the browser', () => {
  const opened: unknown[][] = [];
  const host = card({ href: '/logs', body: MARKS, onOpen: (...ids) => void opened.push(ids) });
  const link = host.querySelector('a')!;
  const heard: boolean[] = [];
  link.addEventListener('click', ({ ctrlKey }) => heard.push(ctrlKey));
  expect(link.getAttribute('href')).toBe('/logs');
  expect([click(link), opened.length]).toEqual([false, 1]);
  click(link, { ctrlKey: true });
  click(host.querySelector('[role="img"]'), { ctrlKey: true });
  expect([opened.length, heard]).toEqual([1, [false, true, true]]);
});

test('a row opens itself and not the card, and one without an id leads nowhere', () => {
  const opened: unknown[][] = [];
  const host = card({ body: ROWS, onOpen: (...ids) => void opened.push(ids) });
  expect(words(host, 'button')).toEqual(['Errors', 'Shop', 'Mail']);
  for (const one of host.querySelectorAll('button')) click(one);
  expect(opened).toEqual([[], ['shop'], ['mail']]);
});

test('with hrefOf, only what gets an address is a link', () => {
  const host = card({ body: ROWS, onOpen: () => {}, hrefOf: (id) => (id === 'shop' ? '/shop' : undefined) });
  expect([...host.querySelectorAll('button, a')].map((one) => [one.textContent, one.getAttribute('href')])).toEqual([['Shop', '/shop']]);
  const all = card({ body: ROWS, hrefOf: (id) => `/${id ?? 'all'}` });
  expect([...all.querySelectorAll('a')].map((one) => one.getAttribute('href'))).toEqual(['/all', '/shop', '/mail']);
});

test('with hrefOf, rows and table rows whose address leads to another origin get the external sign by themselves', () => {
  setPage('https://home.example/overview');
  const rowsHost = card({
    body: ROWS,
    hrefOf: (id) => (id === 'shop' ? 'https://shop.example/pr/1' : id === 'mail' ? 'https://home.example/mail' : undefined),
  });
  expect(
    [...rowsHost.querySelectorAll('li a')].map((one) => [
      one.getAttribute('href'),
      one.querySelectorAll('.nk-wr__out').length,
      one.getAttribute('target'),
    ]),
  ).toEqual([
    ['https://shop.example/pr/1', 1, '_blank'],
    ['https://home.example/mail', 0, null],
  ]);

  const tableHost = card({
    body: {
      kind: 'table',
      rows: [
        { id: 'ext', name: 'garden.example', values: ['41 GB'] },
        { id: 'local', name: 'home.example', values: ['12 GB'] },
      ],
    },
    hrefOf: (id) => (id === 'ext' ? '//garden.example/dash' : id === 'local' ? '/servers/home' : undefined),
  });
  expect(
    [...tableHost.querySelectorAll('tbody a')].map((one) => [
      one.getAttribute('href'),
      one.querySelectorAll('.nk-wt__out').length,
      one.getAttribute('target'),
    ]),
  ).toEqual([
    ['//garden.example/dash', 1, '_blank'],
    ['/servers/home', 0, null],
  ]);
});

test('what an app puts into it answers by itself, too', () => {
  const heard: string[] = [];
  const host = mount(
    <NockerlWidget title="Errors" onOpen={() => heard.push('card')}>
      <NockerlMarkLine marks={MARKS.marks} from="" to="" onOpen={(id) => heard.push(id)} />
    </NockerlWidget>,
  );
  click(host.querySelector('.nk-ml button'));
  click(host.querySelector('.nk-ml'));
  expect(heard).toEqual(['a', 'card']);
});

test('while nothing is known there are quiet lines, and what is known stays there', () => {
  const quiet = card({ isLoading: true });
  expect([labelOf(quiet), quiet.querySelectorAll('.nk-wdg__quiet').length, quiet.querySelector('[role="group"]')!.getAttribute('aria-busy')]).toEqual(['Errors, loading', 1, 'true']);
  const again = card({ isLoading: true, value: '3', body: ROWS });
  expect([labelOf(again), again.querySelectorAll('.nk-wdg__quiet').length, again.querySelector('[role="group"]')!.hasAttribute('aria-busy')]).toEqual(['Errors, 3', 0, false]);
  expect(words(again, 'li')).toEqual(['Shop', 'Mail', 'Nobody knows which']);
});

test('when it could not load it says so and can try again. An old number stays, with its time', () => {
  let tries = 0;
  const wrong = card({ hasFailed: true, onRetry: () => tries++ });
  expect([labelOf(wrong), words(wrong, 'p'), words(wrong, 'button')]).toEqual(['Errors, could not load', ['Could not load.'], ['Try again']]);
  click(wrong.querySelector('button'));
  expect(tries).toBe(1);
  expect(card({ hasFailed: true }).querySelectorAll('button').length).toBe(0);
  const old = card({ hasFailed: true, onRetry: () => {}, value: '3', about: 'The last day', asOf: '6:40 PM' });
  expect([words(old, '.nk-wdg__number'), words(old, '.nk-wdg__about'), old.querySelectorAll('button').length]).toEqual([['3'], ['from 6:40 PM'], 0]);
  expect(words(card({ hasFailed: true, value: '3', about: 'The last day' }), '.nk-wdg__about')).toEqual(['Could not load.']);
});

test('a sign and a picture come from the app, and a word that it does not know has none', () => {
  const host = card({
    body: { kind: 'rows', rows: [{ id: 'a', sign: 'rocket', name: 'A', state: 'failed' }, { id: 'b', sign: 'something new', name: 'B', state: 'failed' }] },
    sign: (word) => (word === 'rocket' ? 'R' : undefined),
  });
  expect(words(host, '.nk-wr__sign')).toEqual(['R', '']);
  expect(host.querySelectorAll('.nk-wr__sign .nk-state').length).toBe(1);
});

/** Whatever is wrong in it, the card beside it stays, and nothing falls over. */
const WRONG: readonly [what: string, sent: unknown][] = [
  ['a kind from a newer server', { kind: 'map', places: [] }],
  ['no list in any of them', ['peaks', 'marks', 'bars', 'rows', 'table', 'log', 'words', 'pictures'].map((kind) => ({ kind }))],
  ['nonsense in every list', ['peaks', 'marks', 'bars', 'rows', 'log', 'pictures'].map((kind) => ({ kind, max: 'x', more: 'x', [kind === 'log' ? 'lines' : kind]: [null, 4, 'x', [], {}, { id: {}, name: [], value: {}, at: 'x', src: 4, values: [{}], state: 4, tone: 4 }] }))],
  ['nonsense in a table', { kind: 'table', columns: [null, {}, 4], rows: [null, {}, { values: 'x' }, { values: [null, 4, {}, [], { state: 'x' }] }] }],
  ['values below zero', ['peaks', 'bars'].map((kind) => ({ kind, [kind]: [{ id: 'a', label: 'A', value: -4 }, { id: 'b', label: 'B', value: -9 }] }))],
  ['two hundred rows, all with one id', { kind: 'rows', rows: Array.from({ length: 200 }, () => ({ id: 'a', name: 'A' })) }],
  ['two hundred mountains', { kind: 'peaks', peaks: Array.from({ length: 200 }, (_, i) => ({ id: 'a', label: `${i}`, value: i })) }],
];
for (const [what, sent] of WRONG)
  test(`${what}: the page stays`, () => {
    const said = spyOn(console, 'error').mockImplementation(() => {});
    const host = mount(
      <>
        {[sent].flat().map((body, i) => (
          <NockerlWidget key={i} title={`Card ${i}`} body={body as NockerlWidgetBody} onOpen={() => {}} />
        ))}
        <NockerlWidget title="Beside it" value="3" />
      </>,
    );
    const complaints = said.mock.calls.length;
    said.mockRestore();
    expect([complaints, words(host, 'h2').at(-1), host.textContent!.includes('Could not load')]).toEqual([0, 'Beside it', false]);
  });

test('a title, a number and a state from a server can be wrong, too', () => {
  const sent = { title: 41, value: 1204, says: ['today'], about: {}, state: 'tired', asOf: null } as unknown as NockerlWidgetProps;
  const host = mount(<NockerlWidget {...sent} />);
  expect([labelOf(host), words(host, '.nk-wdg__number'), host.querySelectorAll('.nk-wdg__about, .nk-state').length]).toEqual(['41, 1204', ['1204'], 0]);
  expect(labelOf(mount(<NockerlWidget {...({} as NockerlWidgetProps)} />))).toBe('');
});

test('when something in a card falls over, only this card says so, and it can try again', () => {
  const said = spyOn(console, 'error').mockImplementation(() => {});
  let isBroken = true;
  let tries = 0;
  const Falls = () => {
    if (isBroken) throw new Error('no');
    return <i>fine</i>;
  };
  const host = mount(
    <>
      <NockerlWidget title="Errors" value="3" onRetry={() => tries++}>
        <Falls />
      </NockerlWidget>
      <NockerlWidget title="Shop" sign={() => null} body={ROWS as NockerlWidgetBody} />
    </>,
  );
  expect([words(host, 'h2'), words(host, '.nk-wdg__wrong p'), words(host, 'li').length]).toEqual([['Errors', 'Shop'], ['Could not load.'], 3]);
  isBroken = false;
  click(host.querySelector('.nk-wdg__wrong button'));
  said.mockRestore();
  expect([tries, words(host, 'i'), host.querySelectorAll('.nk-wdg__wrong').length]).toEqual([1, ['fine'], 0]);
});

test('new data gives a card that has fallen over another chance, and the same data does not', () => {
  const said = spyOn(console, 'error').mockImplementation(() => {});
  let calls = 0;
  const sign = (word: string): string => {
    calls++;
    if (word === 'bad') throw new Error('no');
    return word;
  };
  const bodyWith = (word: string): NockerlWidgetBody => ({ kind: 'rows', rows: [{ id: 'a', sign: word, name: 'Shop' }] });
  const [bad, good] = [bodyWith('bad'), bodyWith('S')];
  const host = mount(<NockerlWidget title="Shop" sign={sign} body={bad} />);
  const show = (body: NockerlWidgetBody): void => act(() => root!.render(<NockerlWidget title="Shop" sign={sign} body={body} />));
  expect(words(host, '.nk-wdg__wrong p')).toEqual(['Could not load.']);
  calls = 0;
  show(bad);
  expect(calls).toBe(0);
  show(good);
  said.mockRestore();
  expect([words(host, 'li'), host.querySelectorAll('.nk-wdg__wrong').length]).toEqual([['SShop'], 0]);
});
