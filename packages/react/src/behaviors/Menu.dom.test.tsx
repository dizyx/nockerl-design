// What a menu does with the mouse and with the keys, and what a screen reader gets of it. Where it stands is in `pictures/above-menu.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useRef, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlMenu, type MenuTriggerApi, type NockerlMenuProps } from './Menu.js';
import { OneColumn, type MenuItem } from './MenuList.js';
import { NockerlTooltip } from './Tooltip.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(page: ReactNode): Promise<void> {
  await act(() => root?.unmount());
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(page));
}
const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));

const ITEMS: MenuItem[] = [
  { id: 'rename', label: 'Rename', shortcut: '⌘R' },
  { id: 'wrap', label: 'Wrap lines', kind: 'checkbox', sectionAbove: 'View' },
  { id: 'export', label: 'Export as', submenu: [{ id: 'md', label: 'Markdown' }, { id: 'json', label: 'JSON' }, { id: 'txt', label: 'Text' }] },
  { id: 'recent', label: 'Recent first', kind: 'radio', group: 'sort' },
  { id: 'delete', label: 'Delete', danger: true, dividerAbove: true },
];

const button = (id = 'more'): HTMLElement => document.getElementById(id)!;
const lists = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role=menu]')];
const rows = (list = 0): HTMLElement[] => [...lists()[list]!.querySelectorAll<HTMLElement>(':scope > div > .nk-mn-item')];
const focused = (): string | null => (document.activeElement as HTMLElement).id === 'more' ? 'the button' : document.activeElement === lists()[0] ? 'the menu' : (document.activeElement?.querySelector('.nk-mn-item__lbl')?.textContent ?? null);
/** Presses keys, each one where the focus is. */
async function press(...keys: string[]): Promise<void> {
  for (const key of keys) {
    const event = new KeyboardEvent('keydown', { key: key.replace('Shift+', ''), shiftKey: key.startsWith('Shift+'), bubbles: true, cancelable: true });
    await act(() => void document.activeElement!.dispatchEvent(event));
    await wait(5); // the focus follows a moment later
  }
}
const click = async (one: Element, detail = 1): Promise<void> => {
  await act(() => void one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })));
  await wait(5);
};
const point = (one: Element): Promise<void> => act(() => ['pointerover', 'pointermove'].forEach((type) => one.dispatchEvent(new PointerEvent(type, { bubbles: true }))));

// ── The form with a function and a stage, as it was before one could leave the stage out ──

/** Several buttons, a stage, and the wiring by hand. */
function Staged({ hear, api, ...props }: { hear: (what: string) => void; api?: ((menu: MenuTriggerApi) => void) | undefined } & Partial<Omit<NockerlMenuProps, 'children'>>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  return (
    <div ref={stageRef} style={{ position: 'relative' }}>
      <NockerlMenu stageRef={stageRef} triggerRefs={triggerRefs} checks={{ wrap: true }} radio="recent" onActivate={(item) => hear(item.id)} {...props}>
        {(menu) => {
          api?.(menu);
          return <NockerlButton id="more" text="More" aria-expanded={menu.openTrigger === 'more'} onClick={(e) => menu.toggle('more', ITEMS, e)} onKeyDown={menu.triggerKey('more', ITEMS)} />;
        }}
      </NockerlMenu>
    </div>
  );
}

test('in a stage: a click opens it, a click on an entry runs it, and the focus is back on the button', async () => {
  const heard: string[] = [];
  await draw(<Staged hear={(what) => heard.push(what)} />);
  await click(button());
  expect([lists().length, focused(), button().getAttribute('aria-expanded')]).toEqual([1, 'the menu', 'true']);
  expect(rows().map((row) => [row.getAttribute('role'), row.getAttribute('aria-checked'), row.getAttribute('aria-haspopup')])).toEqual([
    ['menuitem', null, null], ['menuitemcheckbox', 'true', null], ['menuitem', null, 'menu'], ['menuitemradio', 'true', null], ['menuitem', null, null],
  ]);
  await click(rows()[1]!);
  expect([heard, lists().length]).toEqual([['wrap'], 1]); // a checkbox leaves it open
  await click(rows()[0]!);
  await wait(200);
  expect([heard, lists().length, focused(), button().getAttribute('aria-expanded')]).toEqual([['wrap', 'rename'], 0, 'the button', 'false']);
});

test('in a stage: a second click, a click beside it and Escape close it', async () => {
  await draw(<Staged hear={() => {}} />);
  for (const how of [() => click(button()), () => click(host.querySelector('.nk-mn-scrim')!), () => press('Escape')]) {
    await click(button());
    expect(lists().length).toBe(1);
    await how();
    await wait(200);
    expect([lists().length, focused()]).toEqual([0, 'the button']);
  }
});

test('in a stage: Enter, Space and the arrow open it at the first entry, and the keys go through it', async () => {
  const heard: string[] = [];
  await draw(<Staged hear={(what) => heard.push(what)} />);
  for (const key of ['Enter', ' ', 'ArrowDown']) {
    button().focus();
    await press(key);
    expect([key, focused()]).toEqual([key, 'Rename']);
    await press('Escape');
    await wait(200);
  }
  await press('Enter');
  const seen: (string | null)[] = [];
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowDown', 'End', 'Home', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await press(key);
    seen.push(focused());
  }
  expect(seen).toEqual(['Delete', 'Rename', 'Wrap lines', 'Delete', 'Rename', 'Wrap lines', 'Rename', 'Delete']);
  await press('Enter');
  await wait(200);
  expect([heard, lists().length]).toEqual([['delete'], 0]);
});

test('in a stage: the list beside it, with the mouse and with the keys', async () => {
  const heard: string[] = [];
  await draw(<Staged hear={(what) => heard.push(what)} />);
  button().focus();
  await press('Enter', 'ArrowDown', 'ArrowDown', 'ArrowRight');
  expect([lists().length, focused(), rows()[2]!.getAttribute('aria-expanded'), lists()[1]!.getAttribute('aria-label')]).toEqual([2, 'Markdown', 'true', 'Export as']);
  await press('End');
  expect(focused()).toBe('Text');
  await press('ArrowDown');
  expect(focused()).toBe('Markdown');
  for (const key of ['ArrowLeft', 'Escape']) {
    await press(key);
    expect([key, lists().length, focused()]).toEqual([key, 1, 'Export as']);
    await press('Enter');
    expect(focused()).toBe('Markdown');
  }
  await press('ArrowDown', 'Enter');
  await wait(200);
  expect([heard, lists().length, focused()]).toEqual([['json'], 0, 'the button']);

  await click(button());
  await point(rows()[2]!);
  await wait(5);
  expect([lists().length, focused()]).toEqual([2, 'Markdown']);
  await point(rows()[0]!);
  await wait(5);
  expect([lists().length, focused()]).toEqual([1, 'Rename']);
  await click(rows()[2]!);
  await click(rows(1)[2]!);
  expect(heard).toEqual(['json', 'txt']);
});

test('in a stage, without onActivate: the switches and the words that go to the app', async () => {
  const heard: string[] = [];
  let checks: Record<string, boolean> = { wrap: true };
  await draw(<Staged hear={() => {}} onActivate={undefined} setChecks={(next) => (checks = next(checks))} setRadio={(id) => heard.push(`radio ${id}`)} setLast={(label) => heard.push(label)} />);
  await click(button());
  await click(rows()[1]!);
  await click(rows()[3]!);
  expect([checks, heard, lists().length]).toEqual([{ wrap: false }, ['Wrap lines off', 'radio recent', 'Sort: Recent first'], 1]);
  await click(rows()[2]!);
  await click(rows(1)[0]!);
  await wait(200);
  expect([heard.at(-1), lists().length]).toEqual(['Export as → Markdown', 0]);
});

test('in a stage: it opens at a point, and marks the current one', async () => {
  let menu: MenuTriggerApi | undefined;
  await draw(<Staged hear={() => {}} current="rename" api={(one) => (menu = one)} />);
  await act(() => menu!.openAt(20, 30, ITEMS.slice(0, 1), button(), false));
  expect([lists().length, menu!.openTrigger, rows()[0]!.querySelectorAll('.nk-mn-item__check svg').length]).toEqual([1, '__point__', 1]);
  // At a point there is no button that could name it.
  expect(document.getElementById(lists()[0]!.getAttribute('aria-labelledby')!)!.textContent).toBe('Menu');
  await act(() => menu!.close());
  await wait(200);
  expect([lists().length, focused(), menu!.openTrigger]).toEqual([0, 'the button', null]);
});

// ── The form around one button ──

const kept = { id: 'more', text: 'More' };

test('around a button: it opens and closes by itself, and has the name of its button', async () => {
  const heard: unknown[] = [];
  await draw(<NockerlMenu items={ITEMS} checks={{ wrap: true }} onActivate={(item, event) => heard.push(item.id, event.type)}><NockerlButton {...kept} onClick={() => heard.push('its own')} /></NockerlMenu>);
  const says = (): (string | null)[] => ['aria-haspopup', 'aria-expanded', 'aria-controls'].map((name) => button().getAttribute(name));
  expect(says()).toEqual(['menu', 'false', null]);
  await click(button());
  expect([says(), focused(), lists()[0]!.getAttribute('aria-labelledby')]).toEqual([['menu', 'true', lists()[0]!.id], 'the menu', 'more']);
  await click(rows()[1]!);
  expect(lists().length).toBe(1);
  await click(rows()[0]!);
  expect([says(), focused()]).toEqual([['menu', 'false', null], 'the button']);
  await wait(200);
  expect([lists().length, heard]).toEqual([0, ['its own', 'wrap', 'click', 'rename', 'click']]);
  // With Enter, a browser says that there was no click. The arrow down opens it as well.
  await click(button(), 0);
  expect(focused()).toBe('Rename');
  await press('Escape', 'ArrowDown');
  expect(focused()).toBe('Rename');
});

test('the focus is back on the button before the app hears of it, so it can go on from there', async () => {
  const seen: (string | null)[] = [];
  const field = document.createElement('input');
  await draw(<NockerlMenu items={ITEMS} onActivate={(item) => { seen.push(focused()); if (item.id === 'rename') field.focus(); }}><NockerlButton {...kept} /></NockerlMenu>);
  document.body.append(field);
  await click(button());
  await click(rows()[0]!);
  await wait(200);
  expect([seen, document.activeElement === field]).toEqual([['the button'], true]);
  // And when the page has put it somewhere while the menu was open, it stays there.
  await click(button());
  field.focus();
  await click(button());
  expect(document.activeElement === field).toBe(true);
});

test('nobody can choose an entry that is off, neither with the mouse nor with the keys', async () => {
  const heard: string[] = [];
  const items = [{ id: 'a', label: 'First', disabled: true }, { id: 'b', label: 'Second' }, { id: 'c', label: 'Third', disabled: true, href: '/c' }, { id: 'd', label: 'Fourth' }];
  await draw(<NockerlMenu items={items} onActivate={(item) => heard.push(item.id)}><NockerlButton {...kept} /></NockerlMenu>);
  await click(button(), 0);
  const seen = [focused()];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
    await press(key);
    seen.push(focused());
  }
  expect(seen).toEqual(['Second', 'Fourth', 'Second', 'Fourth', 'Second', 'Fourth']);
  await press('f'); // the next one would be "First"
  expect(focused()).toBe('Fourth');
  await point(rows()[2]!);
  expect([focused(), rows()[2]!.tagName, rows().map((row) => row.getAttribute('aria-disabled')), lists()[0]!.querySelectorAll('[data-active]').length]).toEqual(['the menu', 'BUTTON', ['true', null, 'true', null], 0]);
  await click(rows()[2]!);
  await press('Enter');
  expect([heard, lists().length]).toEqual([[], 1]);
});

test('an entry with an address is a link, and a router can take it over', async () => {
  let isStopped = false;
  await draw(<NockerlMenu items={[{ id: 'a', label: 'Project', href: '#project' }]} onActivate={(_, event) => { if (isStopped) event.preventDefault(); }}><NockerlButton {...kept} /></NockerlMenu>);
  for (const stops of [false, true]) {
    isStopped = stops;
    await click(button());
    expect([rows()[0]!.tagName, rows()[0]!.getAttribute('href'), rows()[0]!.getAttribute('role')]).toEqual(['A', '#project', 'menuitem']);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    await act(() => void rows()[0]!.dispatchEvent(event));
    await wait(200);
    expect([event.defaultPrevented, lists().length]).toEqual([stops, 0]);
  }
});

test('entries that change while it is open, and lists beside lists', async () => {
  const page = (items: MenuItem[]): ReactNode => <NockerlMenu items={items} onActivate={() => {}}><NockerlButton {...kept} /></NockerlMenu>;
  await draw(page([]));
  await click(button(), 0);
  expect([rows().length, focused()]).toEqual([0, 'the menu']);
  await act(() => root!.render(page([{ id: 'a', label: 'A', submenu: [{ id: 'b', label: 'B', submenu: [{ id: 'c', label: 'C' }] }] }])));
  await click(rows()[0]!);
  await press('ArrowRight');
  expect([lists().length, focused()]).toEqual([3, 'C']);
  await press('ArrowLeft', 'Escape');
  expect([lists().length, focused()]).toEqual([1, 'A']);
});

test('a number at the end of an entry, and checks that share their column with signs', async () => {
  const items: MenuItem[] = [
    { id: 'new', label: 'Only new', kind: 'radio', group: 'show', count: 1204 },
    { id: 'none', label: 'Important', kind: 'radio', group: 'show', count: 0 },
    { id: 'all', label: 'Mark all as read', icon: <svg />, dividerAbove: true },
  ];
  const columns = (): string[] => rows().map((row) => [...row.children].map((one) => one.className.replace('nk-mn-item__', '')).join(' '));
  const menu = <NockerlMenu items={items}><NockerlButton id="more" text="More" /></NockerlMenu>;
  await draw(menu);
  await click(button());
  expect([columns(), rows().map((row) => row.textContent)]).toEqual([['check ico lbl count', 'check ico lbl count', 'check ico lbl'], ['Only new1,204', 'Important0', 'Mark all as read']]);
  await draw(<OneColumn.Provider value>{menu}</OneColumn.Provider>);
  await click(button());
  expect(columns()).toEqual(['check lbl count', 'check lbl count', 'ico lbl']);
});

test('a tooltip may stand around the same button, and is silent while the menu is open', async () => {
  await draw(
    <NockerlMenu items={ITEMS} onActivate={() => {}}>
      <NockerlTooltip text="Everything about it" delayMs={0}><NockerlButton {...kept} /></NockerlTooltip>
    </NockerlMenu>,
  );
  expect(['id', 'aria-haspopup', 'aria-expanded', 'aria-description'].map((name) => button().getAttribute(name))).toEqual(['more', 'menu', 'false', 'Everything about it']);
  const words = (): number => document.querySelectorAll('[role=tooltip]').length;
  await act(() => button().focus());
  await wait(20);
  expect(words()).toBe(1);
  await click(button(), 0);
  await wait(200);
  expect([lists().length, words(), focused()]).toEqual([1, 0, 'Rename']);
  await press('Escape');
  await wait(200);
  expect([lists().length, words(), focused()]).toEqual([0, 0, 'the button']);
});

test('a server sends only the button, and React takes it over without a word', async () => {
  const page = <React.StrictMode><NockerlMenu items={ITEMS} onActivate={() => {}}><NockerlButton text="More" /></NockerlMenu></React.StrictMode>;
  const html = renderToString(page);
  expect([html.includes('More'), html.includes('Rename'), html.includes('popover=')]).toEqual([true, false, false]);
  host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = html;
  const said: unknown[] = [];
  const { error } = console;
  console.error = (...words: unknown[]) => void said.push(words);
  await act(() => { root = hydrateRoot(host, page, { onRecoverableError: (problem) => said.push(problem) }); });
  console.error = error;
  expect(said).toEqual([]);
  const itsButton = host.querySelector('button')!;
  await click(itsButton);
  expect([lists().length, lists()[0]!.getAttribute('aria-labelledby')]).toEqual([1, itsButton.id]);
});
