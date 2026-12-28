// An entry of a menu: where one is, what a click does, and what a screen reader hears when there is only an icon.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlListboxOption, type NockerlListboxOptionProps } from './ListboxOption.js';
import { NockerlNavItem, type NockerlNavItemProps } from './NavItem.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(element: React.ReactElement): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.firstElementChild as HTMLElement;
}
async function entry(props: Partial<NockerlNavItemProps> = {}) {
  const heard: string[] = [];
  const button = await draw(<NockerlNavItem label="Tasks" icon={<svg />} onSelect={() => void heard.push('go')} onToggle={() => void heard.push('open')} {...props} />);
  return { button, heard, click: (): Promise<void> => act(() => button.click()) };
}

test('a click goes there, or opens what is below it, and one that is off does nothing', async () => {
  for (const [props, answer] of [[{}, ['go']], [{ expandable: true }, ['open']], [{ disabled: true }, []]] as const) {
    const { heard, click } = await entry(props);
    await click();
    expect(heard).toEqual([...answer]);
  }
});

test('only the one where somebody is says so', async () => {
  const current = async (props: Partial<NockerlNavItemProps>): Promise<string | null> => (await entry(props)).button.getAttribute('aria-current');
  expect([await current({}), await current({ active: true }), await current({ active: true, current: false }), await current({ current: true })]).toEqual([null, 'page', null, 'page']);
});

test('one that opens says whether it is open', async () => {
  const says = async (props: Partial<NockerlNavItemProps>): Promise<string | null> => (await entry(props)).button.getAttribute('aria-expanded');
  expect([await says({}), await says({ expandable: true }), await says({ expandable: true, expanded: true })]).toEqual([null, 'false', 'true']);
});

test('with only an icon, its label is its name', async () => {
  const names = async (props: Partial<NockerlNavItemProps>): Promise<(string | null)[]> => {
    const { button } = await entry(props);
    return [button.getAttribute('aria-label'), button.getAttribute('title')];
  };
  expect(await names({})).toEqual([null, null]);
  expect(await names({ layout: 'rail' })).toEqual(['Tasks', 'Tasks']);
  expect(await names({ layout: 'stack', showLabel: false })).toEqual(['Tasks', null]);
  expect(await names({ ariaLabel: 'Tasks, 3 new' })).toEqual(['Tasks, 3 new', null]);
});

async function option(props: Partial<NockerlListboxOptionProps> = {}) {
  const heard: string[] = [];
  const row = await draw(<NockerlListboxOption id="one" primary="Large" onSelect={() => void heard.push('take')} onActivate={() => void heard.push('at')} {...props} />);
  return { row, heard };
}

test('an entry of a list: the mouse over it goes there, a click takes it, and one that is off does neither', async () => {
  const over = (row: HTMLElement): Promise<void> => act(() => void row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })));
  const on = await option();
  await over(on.row);
  await act(() => on.row.click());
  expect(on.heard).toEqual(['at', 'take']);
  const off = await option({ disabled: true });
  await over(off.row);
  await act(() => off.row.click());
  expect([off.heard, off.row.getAttribute('aria-disabled')]).toEqual([[], 'true']);
});

test('a press on an entry leaves the focus where it is', async () => {
  const { row } = await option();
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  await act(() => void row.dispatchEvent(press));
  expect(press.defaultPrevented).toBe(true);
});

test('a screen reader hears whether an entry is chosen, and nothing of its box', async () => {
  expect([(await option()).row.getAttribute('aria-selected'), (await option({ selected: true })).row.getAttribute('aria-selected')]).toEqual(['false', 'true']);
  const { row } = await option({ multi: true, selected: true });
  expect([row.getAttribute('role'), row.querySelector('input')!.closest('[aria-hidden=true]') !== null, row.querySelector('input')!.tabIndex]).toEqual(['option', true, -1]);
});
