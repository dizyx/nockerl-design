// Folders in folders: with the mouse, with the keys, and what a screen reader hears. And the files around it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlFileExplorer } from './FileExplorer.js';
import { NockerlTree, type NockerlTreeNode, type NockerlTreeProps } from './Tree.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const FILES: NockerlTreeNode[] = [
  {
    id: 'src', name: 'src', kind: 'folder',
    children: [
      { id: 'a', name: 'a.ts', kind: 'file' },
      { id: 'parts', name: 'parts', kind: 'folder', children: [{ id: 'b', name: 'b.ts', kind: 'file' }, { id: 'c', name: 'c.ts', kind: 'file' }] },
    ],
  },
  { id: 'readme', name: 'README', kind: 'file' },
  { id: 'lock', name: 'lock', kind: 'file', disabled: true },
];
async function show(props: Partial<NockerlTreeProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const taken: string[] = [];
  const from: string[] = [];
  const checked: string[][] = [];
  function Files() {
    const [open, setOpen] = useState(props.expandedIds ?? new Set<string>());
    const [selected, setSelected] = useState(props.selectedId ?? null);
    const [on, setOn] = useState(props.checkedIds ?? new Set<string>());
    return (
      <NockerlTree
        nodes={FILES}
        ariaLabel="Files"
        {...props}
        expandedIds={open}
        onToggleExpand={setOpen}
        selectedId={selected}
        onSelect={(id, row) => (taken.push(id), from.push(`${row.role} ${row.textContent}${row === document.activeElement ? ', with the focus' : ''}`), setSelected(id))}
        checkedIds={on}
        onCheckedChange={(next) => (checked.push([...next].sort()), setOn(next))}
      />
    );
  }
  await act(() => root!.render(<Files />));
  const rows = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('[role=treeitem]')];
  const row = (name: string): HTMLElement => rows().find((one) => one.querySelector('.nk-tree__label')!.textContent === name)!;
  const names = (): string[] => rows().map((one) => one.querySelector('.nk-tree__label')!.textContent!);
  const press = async (...keys: string[]): Promise<void> => {
    for (const key of keys) await act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  };
  return { host, rows, row, names, press, taken, from, checked, click: (element: HTMLElement): Promise<void> => act(() => element.click()), at: () => document.activeElement!.querySelector('.nk-tree__label')?.textContent };
}

test('a click opens and closes a folder, and takes a file', async () => {
  const { row, names, click, taken } = await show();
  await click(row('src'));
  expect(names()).toEqual(['src', 'a.ts', 'parts', 'README', 'lock']);
  await click(row('a.ts'));
  await click(row('lock'));
  expect([taken, row('a.ts').getAttribute('aria-selected'), row('README').getAttribute('aria-selected')]).toEqual([['a'], 'true', 'false']);
  await click(row('src'));
  expect(names()).toEqual(['src', 'README', 'lock']);
});

test('the app gets the row of a file, too, and by then it has the focus', async () => {
  const { row, click, press, from } = await show({ expandedIds: new Set(['src']) });
  await click(row('a.ts'));
  await press('End', 'ArrowUp', 'Enter');
  expect(from).toEqual(['treeitem a.ts, with the focus', 'treeitem README, with the focus']);
});

test('Tab stops once, and the arrows go through what can be seen', async () => {
  const { rows, press, at } = await show({ expandedIds: new Set(['src']) });
  expect(rows().map((one) => one.tabIndex)).toEqual([0, -1, -1, -1, -1]);
  await act(() => rows()[0]!.focus());
  const seen: (string | null | undefined)[] = [];
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowDown', 'End', 'ArrowDown', 'Home']) {
    await press(key);
    seen.push(at());
  }
  expect(seen).toEqual(['src', 'a.ts', 'parts', 'lock', 'lock', 'src']);
});

test('to the right opens a folder and then goes into it, to the left goes back out and closes it', async () => {
  const { rows, names, press, at } = await show();
  await act(() => rows()[0]!.focus());
  await press('ArrowRight');
  expect([names().length, at()]).toEqual([5, 'src']);
  await press('ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight');
  expect(at()).toBe('b.ts');
  await press('ArrowLeft');
  expect([at(), names().length]).toEqual(['parts', 7]);
  await press('ArrowLeft', 'ArrowLeft', 'ArrowLeft');
  expect([at(), names()]).toEqual(['src', ['src', 'README', 'lock']]);
});

test('a folder that is off stays as it is', async () => {
  const nodes: NockerlTreeNode[] = [{ id: 'old', name: 'old', kind: 'folder', disabled: true, children: [{ id: 'a', name: 'a.ts', kind: 'file' }] }];
  const closed = await show({ nodes });
  await act(() => closed.rows()[0]!.focus());
  await closed.press('ArrowRight', 'Enter');
  await closed.click(closed.row('old').querySelector('button')!);
  expect(closed.names()).toEqual(['old']);
  const open = await show({ nodes, expandedIds: new Set(['old']) });
  await act(() => open.rows()[0]!.focus());
  await open.press('ArrowLeft');
  expect(open.names()).toEqual(['old', 'a.ts']);
});

test('Enter and Space take a file and open a folder', async () => {
  const { rows, names, press, taken } = await show();
  await act(() => rows()[0]!.focus());
  await press('Enter');
  expect(names().length).toBe(5);
  // The last one is off.
  await press('ArrowDown', 'Enter', 'End', 'Enter', 'ArrowUp', ' ');
  expect(taken).toEqual(['a', 'readme']);
});

test('to choose several: a folder stands for all of its files, and says when it is only some', async () => {
  const { host, row, click, checked } = await show({ selectable: 'multi', expandedIds: new Set(['src', 'parts']) });
  const says = (): (string | null)[] => ['src', 'parts', 'b.ts', 'README'].map((name) => row(name).getAttribute('aria-checked'));
  await click(row('b.ts'));
  expect([checked, says()]).toEqual([[['b']], ['mixed', 'mixed', 'true', 'false']]);
  await click(row('src'));
  expect([checked[1], says()]).toEqual([['a', 'b', 'c'], ['true', 'true', 'true', 'false']]);
  await click(row('parts'));
  expect([checked[2], says()]).toEqual([['a'], ['mixed', 'false', 'false', 'false']]);
  // The arrow of a folder only opens and closes it.
  await click(row('parts').querySelector('button')!);
  expect([checked.length, row('parts').getAttribute('aria-expanded')]).toEqual([3, 'false']);
  expect(host.querySelector('[role=tree]')!.getAttribute('aria-multiselectable')).toBe('true');
});

test('a screen reader hears how deep a row is, which one of how many, and whether it is open', async () => {
  const { row } = await show({ expandedIds: new Set(['src']) });
  const says = (name: string): (string | null)[] => ['level', 'posinset', 'setsize', 'expanded', 'disabled'].map((what) => row(name).getAttribute(`aria-${what}`));
  expect([says('src'), says('parts'), says('a.ts'), says('lock')]).toEqual([['1', '1', '3', 'true', null], ['2', '2', '2', 'false', null], ['2', '1', '2', null, null], ['1', '3', '3', null, 'true']]);
  expect(row('parts').querySelector('button')!.getAttribute('aria-label')).toBe('Expand parts');
});

test('an open folder says that it is empty, or that it still loads', async () => {
  const { host } = await show({
    nodes: [{ id: 'a', name: 'new', kind: 'folder', children: [] }, { id: 'b', name: 'far away', kind: 'folder', loading: true }],
    expandedIds: new Set(['a', 'b']),
  });
  expect([...host.querySelectorAll('[role=group]')].map((group) => [group.getAttribute('aria-label'), group.textContent])).toEqual([['new', 'empty'], ['far away', 'Loading…']]);
});

test('the files of a project: a heading, its buttons, and words when there is nothing', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlFileExplorer title="design" nodes={FILES} expandedIds={new Set()} actions={<b>new</b>} />));
  expect([host.querySelector('.nk-fx__head')!.textContent, host.querySelector('[role=tree]')!.getAttribute('aria-label')]).toEqual(['designnew', 'design']);
  await act(() => root!.render(<NockerlFileExplorer nodes={[]} expandedIds={new Set()} emptyMessage="Make the first one." emptyAction={<b>new</b>} />));
  expect([host.querySelectorAll('[role=tree]').length, host.querySelector('.nk-fx__body')!.textContent]).toEqual([0, 'No filesMake the first one.new']);
});

test('a quiet one stands on no card and has no colors, and does all the same', async () => {
  const colors = (): string[] => [...document.querySelectorAll<HTMLElement>('.nk-tree__icon')].map((sign) => sign.style.color).filter(Boolean);
  await show();
  expect([document.querySelector('.nk-tree')!.classList.contains('nk-surface'), colors().length]).toEqual([true, 3]);
  const { taken } = await show({ quiet: true });
  const tree = document.querySelector('.nk-tree')!;
  expect([tree.classList.contains('nk-surface'), colors().length, tree.getAttribute('role'), tree.getAttribute('aria-label')]).toEqual([false, 0, 'tree', 'Files']);
  await act(() => [...document.querySelectorAll<HTMLElement>('[role=treeitem]')].find((row) => row.textContent === 'README')!.click());
  expect(taken).toEqual(['readme']);
});
