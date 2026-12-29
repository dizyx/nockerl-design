// Sorting and choosing rows, and what stands there while it loads or when there is nothing.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTable, type NockerlTableColumn, type NockerlTableProps, type NockerlTableSort } from './Table.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

interface Model {
  name: string;
  calls: number;
}
const ROWS: Model[] = [{ name: 'Large', calls: 12 }, { name: 'Small', calls: 7 }, { name: 'Coder', calls: 0 }];
const COLUMNS: NockerlTableColumn<Model>[] = [
  { key: 'name', header: 'Model', sortable: true, render: (row) => row.name },
  { key: 'calls', header: 'Calls', sortable: true, mono: true, render: (row) => row.calls },
  { key: 'more', header: 'More' },
];
async function show(props: Partial<NockerlTableProps<Model>> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const sorted: NockerlTableSort[] = [];
  const chosen: string[][] = [];
  function Models() {
    const [sort, setSort] = useState(props.sort ?? null);
    const [ids, setIds] = useState(props.selectedIds ?? new Set<string>());
    return (
      <NockerlTable
        columns={COLUMNS}
        rows={ROWS}
        getRowId={(row) => row.name}
        ariaLabel="Models"
        {...props}
        sort={sort}
        onSortChange={(next) => (sorted.push(next), setSort(next))}
        selectedIds={ids}
        onSelectionChange={(next) => (chosen.push([...next]), setIds(next))}
      />
    );
  }
  await act(() => root!.render(<Models />));
  const $ = <T extends HTMLElement>(what: string): T[] => [...host.querySelectorAll<T>(what)];
  return { table: $('table')[0]!, $, sorted, chosen, click: (element: HTMLElement): Promise<void> => act(() => element.click()) };
}

test('each row begins with its name, for a screen reader too', async () => {
  const { table, $ } = await show();
  expect(table.getAttribute('aria-label')).toBe('Models');
  expect($('tbody tr').map((row) => [row.querySelector('th')?.getAttribute('scope'), [...row.children].map((cell) => cell.textContent)])).toEqual([
    ['row', ['Large', '12', '']],
    ['row', ['Small', '7', '']],
    ['row', ['Coder', '0', '']],
  ]);
});

test('a click on a heading asks for it from the smallest, a second one from the largest', async () => {
  const { $, sorted, click } = await show();
  const says = (): (string | null)[] => $('thead th').map((heading) => heading.getAttribute('aria-sort'));
  expect([says(), $('thead button').length]).toEqual([['none', 'none', null], 2]);
  for (const at of [0, 0, 0, 1]) await click($('thead button')[at]!);
  expect(sorted).toEqual([{ key: 'name', dir: 'asc' }, { key: 'name', dir: 'desc' }, { key: 'name', dir: 'asc' }, { key: 'calls', dir: 'asc' }]);
  expect(says()).toEqual(['none', 'ascending', null]);
  expect($('thead button').map((button) => button.getAttribute('aria-label'))).toEqual(['Sort by Model', 'Sort by Calls, currently ascending']);
  // The rows stay as they came. The caller sorts them.
  expect($('tbody th').map((name) => name.textContent)).toEqual(['Large', 'Small', 'Coder']);
});

test('a box chooses its row, and the one above chooses all of them and leaves other pages alone', async () => {
  const { $, chosen, click } = await show({ selectable: true, selectedIds: new Set(['Other page', 'Small']) });
  const boxes = (): (string | null)[] => $<HTMLInputElement>('input').map((box) => box.getAttribute('aria-checked'));
  expect([boxes(), $('tbody tr').map((row) => row.getAttribute('aria-selected'))]).toEqual([['mixed', 'false', 'true', 'false'], ['false', 'true', 'false']]);
  await click($('input')[1]!);
  await click($('input')[0]!);
  expect(boxes()).toEqual(['true', 'true', 'true', 'true']);
  await click($('input')[0]!);
  await click($('input')[3]!);
  expect(chosen).toEqual([['Other page', 'Small', 'Large'], ['Other page', 'Small', 'Large', 'Coder'], ['Other page'], ['Other page', 'Coder']]);
  expect($('input').map((box) => box.getAttribute('aria-label'))).toEqual(['Select all rows', 'Select row 1', 'Select row 2', 'Select row 3']);
});

test('while it loads, it shows as many gray rows as it is told, and says that it is busy', async () => {
  const { table, $ } = await show({ loading: true, loadingRows: 4, empty: 'Nothing', footer: () => <tr><td>All</td></tr> });
  expect([table.getAttribute('aria-busy'), $('tbody tr').length, table.textContent!.includes('Large'), table.textContent!.includes('Nothing'), $('tfoot').length]).toEqual(['true', 4, false, false, 0]);
  expect((await show()).table.hasAttribute('aria-busy')).toBe(false);
});

test('when there is nothing, it says what it is given', async () => {
  const { $ } = await show({ rows: [], empty: 'No models yet', footer: () => <tr><td>All</td></tr> });
  expect([$('tbody')[0]!.textContent, $('tfoot').length]).toEqual(['No models yet', 0]);
});

test('the row below all of them gets the rows', async () => {
  const { $ } = await show({ footer: (rows) => <tr><td>{rows.reduce((sum, row) => sum + row.calls, 0)}</td></tr> });
  expect($('tfoot')[0]!.textContent).toBe('19');
});

test('a column of numbers stands at the right by itself', async () => {
  const { $ } = await show();
  expect($('tbody tr:first-child > *').map((cell) => cell.classList.contains('nk-tbl-end'))).toEqual([false, true, false]);
});
