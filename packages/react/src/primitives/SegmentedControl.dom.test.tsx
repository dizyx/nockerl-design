// One of a few short things: with a click, with the keys, and what a screen reader hears about it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlSegmentedControl, type NockerlSegmentedControlProps } from './SegmentedControl.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const VIEWS = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board', disabled: true }, { value: 'grid', label: 'Grid' }, { value: 'split', label: 'Split' }];
async function show(props: Partial<NockerlSegmentedControlProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[] = [];
  function View() {
    const [value, setValue] = useState(props.value ?? 'list');
    return <NockerlSegmentedControl label="View" segments={VIEWS} {...props} value={value} onChange={(next) => (heard.push(next), setValue(next))} />;
  }
  await act(() => root!.render(<View />));
  const segments = [...host.querySelectorAll('button')];
  const press = (key: string): Promise<void> => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  return { group: host.firstElementChild!, segments, heard, press };
}

test('a click chooses a segment, unless it is off', async () => {
  const { segments, heard } = await show();
  await act(() => segments[2]!.click());
  await act(() => segments[1]!.click());
  expect([heard, segments.map((segment) => segment.getAttribute('aria-checked'))]).toEqual([['grid'], ['false', 'false', 'true', 'false']]);
});

test('the arrows choose the next one and leave out what is off, and Home and End go all the way', async () => {
  const { segments, heard, press } = await show();
  await act(() => segments[0]!.focus());
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'Home', 'End']) await press(key);
  expect(heard).toEqual(['grid', 'split', 'list', 'split', 'grid', 'list', 'split']);
  expect(document.activeElement === segments[3]).toBe(true);
});

test('Tab goes to the chosen one only, and to the first when there is none', async () => {
  const reach = async (props: Partial<NockerlSegmentedControlProps>): Promise<(string | null)[]> => (await show(props)).segments.filter((segment) => segment.tabIndex === 0).map((segment) => segment.textContent);
  expect(await reach({ value: 'grid' })).toEqual(['Grid']);
  expect(await reach({ value: '' })).toEqual(['List']);
  expect(await reach({ disabled: true })).toEqual([]);
});

test('all of it can be off', async () => {
  const { group, segments, heard } = await show({ disabled: true });
  await act(() => segments[2]!.click());
  expect([group.getAttribute('aria-disabled'), segments.every((segment) => segment.disabled), heard]).toEqual(['true', true, []]);
});

test('a screen reader hears what it is about, and the name of a segment that has only an icon', async () => {
  const { group, segments } = await show({ segments: [{ value: 'list', icon: 'list', title: 'As a list' }, { value: 'grid', icon: 'grid' }, { value: 'split', icon: 'split', label: 'Split' }] });
  expect([group.getAttribute('role'), group.getAttribute('aria-label'), segments.map((segment) => segment.getAttribute('role'))]).toEqual(['radiogroup', 'View', ['radio', 'radio', 'radio']]);
  expect(segments.map((segment) => segment.getAttribute('aria-label') ?? segment.textContent)).toEqual(['As a list', 'grid', 'Split']);
});

test('a drawing of its own stands before the words, like one of ours', async () => {
  const { segments } = await show({ segments: [{ value: 'cloud', label: 'Cloud', icon: <svg id="own" /> }, { value: 'list', label: 'List', icon: 'list' }] });
  expect(segments.map((segment) => segment.querySelectorAll('.nk-sg__ico > svg').length)).toEqual([1, 1]);
  expect(segments[0]!.querySelector('svg')!.id).toBe('own');
});
