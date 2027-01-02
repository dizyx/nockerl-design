// What a row is for the keyboard and for a screen reader: a button, a link, or only words. And what a click on it does.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlBadge } from '../primitives/Badge.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlListItem, type NockerlListItemProps } from './ListItem.js';
import { NockerlMenu } from './Menu.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

/** Draws a row with these options, or draws it anew, and gives back what its lines stand in. */
async function row(props: Partial<NockerlListItemProps> & React.RefAttributes<HTMLButtonElement>, again = false): Promise<HTMLElement> {
  if (!again) {
    await act(() => root?.unmount());
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  await act(() => root!.render(<NockerlListItem primary="Theme" {...props} />));
  return host.querySelector<HTMLElement>('.nk-li__main')!;
}
const nothing = (): void => undefined;
const says = (row: HTMLElement): (string | null)[] => ['aria-pressed', 'aria-expanded', 'aria-current'].map((name) => row.getAttribute(name));
const x = <NockerlIconButton icon="x" label="Take it away" />;

test('a row that only leads somewhere says nothing about being chosen', async () => {
  const button = await row({ chevron: true, onSelect: nothing });
  expect([button.tagName, ...says(button)]).toEqual(['BUTTON', null, null, null]);
  expect(host.querySelectorAll('.nk-li--selected, .nk-li--shows').length).toBe(0);
});

test('a row that can be chosen says whether it is', async () => {
  expect(says(await row({ selected: false, onSelect: nothing }))).toEqual(['false', null, null]);
  const chosen = await row({ selected: true, onSelect: nothing });
  expect(says(chosen)).toEqual(['true', null, null]);
  expect(chosen.querySelectorAll('.nk-li__check').length).toBe(1);
  // A link cannot be pressed in, so it says that it is the one that is open.
  expect(says(await row({ selected: true, href: '#theme' }))).toEqual([null, null, 'true']);
  expect(says(await row({ selected: false, href: '#theme' }))).toEqual([null, null, null]);
});

test('a row that opens says whether it is open, and nothing else', async () => {
  expect(says(await row({ expandable: true, details: 'More' }))).toEqual([null, 'false', null]);
  expect(says(await row({ expandable: true, expanded: true, selected: true, details: 'More' }))).toEqual([null, 'true', null]);
});

test('without anything to press, a row only shows something', async () => {
  for (const props of [{}, { value: 'System' }, { selected: false }, { disabled: true }, { trailing: x }]) {
    const shown = await row(props);
    expect([shown.tagName, shown.hasAttribute('tabindex'), host.querySelectorAll('.nk-li--shows').length]).toEqual(['DIV', false, 1]);
    expect(says(shown)).toEqual([null, null, null]);
  }
  // Whatever makes a click mean something makes a button of it, also when it is off.
  for (const props of [{ onSelect: nothing }, { onClick: nothing }, { expandable: true }, { onSelect: nothing, disabled: true }, { href: '#theme', disabled: true }]) {
    expect([(await row(props)).tagName, host.querySelectorAll('.nk-li--shows').length]).toEqual(['BUTTON', 0]);
  }
});

test('a click calls what belongs to the row, and one on the button at its end only that button', async () => {
  const heard: string[] = [];
  const say = (what: string) => (): void => void heard.push(what);
  const end = <NockerlIconButton icon="x" label="Take it away" onClick={say('away')} />;
  const click = (on: HTMLElement): Promise<void> => act(() => on.click());
  await click(await row({ onSelect: say('row'), onClick: (event) => heard.push(event.type), trailing: end }));
  expect(host.querySelectorAll('button button, a button').length).toBe(0);
  await click(host.querySelector<HTMLElement>('.nk-ico')!);
  await click(await row({ expandable: true, onToggle: say('opens'), onSelect: say('row'), trailing: end }));
  await click(await row({ onSelect: say('row'), disabled: true }));
  // Whoever has handled the click himself says so.
  await click(await row({ onSelect: say('row'), onClick: (event) => event.preventDefault() }));
  expect(heard).toEqual(['click', 'row', 'away', 'opens']);
});

test('a row that leads to a page is a real link, and with onSelect only a plain click stays here', async () => {
  const heard: string[] = [];
  const link = await row({ href: '#pond', target: '_blank', rel: 'noreferrer', onSelect: () => heard.push('row') });
  expect([link.tagName, link.getAttribute('href'), link.getAttribute('target'), link.getAttribute('rel'), link.hasAttribute('type')]).toEqual(['A', '#pond', '_blank', 'noreferrer', false]);
  const click = async (on: HTMLElement, keys: MouseEventInit): Promise<boolean> => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...keys });
    // The browser would open the page now.
    window.addEventListener('click', (last) => { stays = last.defaultPrevented; last.preventDefault(); }, { once: true });
    let stays = false;
    await act(() => void on.dispatchEvent(event));
    return stays;
  };
  expect([await click(link, {}), await click(link, { metaKey: true }), await click(link, { ctrlKey: true })]).toEqual([true, false, false]);
  expect(heard).toEqual(['row']);
  expect(await click(await row({ href: '#pond' }), {})).toBe(false);
});

test('a badge at the end belongs to the name of the row, and a button there does not', async () => {
  const badge = <NockerlBadge label="new" />;
  // Its own lines, and what stands at the end.
  const name = (of: HTMLElement): (string | null)[] | undefined => of.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)!.textContent);
  expect(name(await row({ onSelect: nothing, trailing: badge, value: '2m' }))).toEqual(['Theme2m', 'new']);
  expect(name(await row({ onSelect: nothing, trailing: 'new' }, true))).toEqual(['Theme', 'new']);
  expect(name(await row({ onSelect: nothing, trailing: x }, true))).toBeUndefined();
  expect(name(await row({ onSelect: nothing, trailing: <>{badge}{x}</> }, true))).toEqual(['Theme', 'new']);
  expect(name(await row({ onSelect: nothing }, true))).toBeUndefined();
  expect(name(await row({ trailing: badge }))).toBeUndefined();
  // What the app says itself stays.
  expect((await row({ onSelect: nothing, trailing: badge, 'aria-label': 'The theme' })).hasAttribute('aria-labelledby')).toBe(false);
  expect((await row({ onSelect: nothing, trailing: badge, 'aria-labelledby': 'heading' })).getAttribute('aria-labelledby')).toBe('heading');
});

test('the focus stays on a row when something comes to its end', async () => {
  const before = await row({ onSelect: nothing });
  before.focus();
  const after = await row({ onSelect: nothing, trailing: x, chevron: true }, true);
  expect(after === before && document.activeElement === after).toBe(true);
});

test('a class and a style belong to the row, and the ref and everything else to its button', async () => {
  const ref = React.createRef<HTMLButtonElement>();
  const button = await row({ ref, onSelect: nothing, className: 'mine', style: { margin: 4 }, id: 'theme', 'aria-describedby': 'why' });
  const outside = host.querySelector<HTMLElement>('.nk-li')!;
  expect([outside.className, outside.style.margin, outside.id]).toEqual(['nk-li mine', '4px', '']);
  expect([ref.current === button, button.id, button.getAttribute('aria-describedby'), button.style.margin]).toEqual([true, 'theme', 'why', '']);
});

test('a row can open a menu', async () => {
  await row({});
  await act(() => root!.render(<NockerlMenu items={[{ id: 'dark', label: 'Dark' }]} onActivate={nothing}><NockerlListItem primary="Theme" value="System" /></NockerlMenu>));
  const button = host.querySelector<HTMLElement>('.nk-li__main')!;
  expect([button.tagName, button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded')]).toEqual(['BUTTON', 'menu', 'false']);
  await act(() => button.click());
  expect([button.getAttribute('aria-expanded'), document.querySelectorAll('[role=menuitem]').length]).toEqual(['true', 1]);
});

test('an open row shows all of its name, on as many lines as it needs', async () => {
  // How its name is cut, or not, is its style: a closed row keeps it on one line, and a row that is not open never gives way.
  // Every row is drawn anew, because a browser here keeps the style of one that it has read once.
  const look = async (props: Partial<NockerlListItemProps>): Promise<(string | null)[]> => {
    const of = await row(props);
    const style = getComputedStyle(of.querySelector('.nk-li__primary')!);
    return [of.closest('.nk-li')!.className.includes('nk-li--open') ? 'open' : 'closed', style.whiteSpace, style.overflowWrap, style.textOverflow];
  };
  expect(await look({ expandable: true, details: 'More' })).toEqual(['closed', 'nowrap', '', 'ellipsis']);
  // A row that does not open keeps its one line, whatever `expanded` says.
  expect(await look({ expanded: true, details: 'More' })).toEqual(['closed', 'nowrap', '', 'ellipsis']);
  expect(await look({ expandable: true, expanded: true, details: 'More' })).toEqual(['open', 'normal', 'anywhere', 'clip']);
});
