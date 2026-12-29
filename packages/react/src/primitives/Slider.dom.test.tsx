// A value on a line: with the keys, with the mouse, and what a screen reader hears about it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlRangeSlider, NockerlSlider, type NockerlSliderProps } from './Slider.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

/** Shows it on a line from 0 to 200 pixels, because here nothing has a size by itself. */
async function draw(slider: ReactElement) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(slider));
  const line = host.firstElementChild as HTMLElement;
  line.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect;
  return { line, handles: [...host.querySelectorAll<HTMLElement>('[role=slider]')] };
}
const press = (handle: HTMLElement, key: string, shiftKey = false): Promise<void> => act(() => void handle.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })));
const mouse = (on: EventTarget, type: string, clientX = 0): Promise<void> => act(() => void on.dispatchEvent(new PointerEvent(type, { clientX, bubbles: true })));

async function show(props: Partial<NockerlSliderProps> = {}) {
  const heard: number[] = [];
  function Volume() {
    const [value, setValue] = useState(props.value ?? 40);
    return <NockerlSlider label="Volume" {...props} value={value} onChange={(next) => (heard.push(next), setValue(next))} />;
  }
  const { line, handles } = await draw(<Volume />);
  return { line, handle: handles[0]!, heard };
}

test('the arrows go one step, with Shift and with the page keys ten, and Home and End go all the way', async () => {
  const { handle, heard } = await show();
  for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'PageUp', 'PageDown', 'End', 'Home']) await press(handle, key);
  expect(heard).toEqual([41, 42, 41, 40, 50, 40, 100, 0]);
  await press(handle, 'ArrowRight', true);
  await press(handle, 'a');
  expect(heard.slice(8)).toEqual([10]);
});

test('it never leaves its ends, and stands on a step', async () => {
  const { handle, heard } = await show({ value: 4.5, min: 0, max: 5, step: 0.5 });
  for (const key of ['ArrowRight', 'ArrowRight', 'Home', 'ArrowLeft']) await press(handle, key);
  expect(heard).toEqual([5, 5, 0, 0]);
});

test('it keeps every digit of its step', async () => {
  const go = async (props: Partial<NockerlSliderProps>, times: number): Promise<(number | string | null)[]> => {
    const { handle, heard } = await show({ value: props.min ?? 0, ...props });
    for (let i = 0; i < times; i++) await press(handle, 'ArrowRight');
    return [...heard, handle.getAttribute('aria-valuetext')];
  };
  expect(await go({ max: 1, step: 0.25 }, 4)).toEqual([0.25, 0.5, 0.75, 1, '1.00']);
  expect(await go({ max: 10, step: 2.5 }, 3)).toEqual([2.5, 5, 7.5, '7.5']);
  expect(await go({ max: 1, step: 0.1 }, 3)).toEqual([0.1, 0.2, 0.3, '0.3']);
  expect(await go({ min: 0.5, max: 4, step: 1 }, 2)).toEqual([1.5, 2.5, '3']);
});

test('a press on the line takes the handle there, and it follows until the mouse is up', async () => {
  const { line, heard } = await show({ step: 5 });
  await mouse(line, 'pointerdown', 50);
  await mouse(window, 'pointermove', 101);
  await mouse(window, 'pointermove', 900);
  await mouse(window, 'pointerup');
  await mouse(window, 'pointermove', 20);
  expect(heard).toEqual([25, 50, 100]);
});

test('one that is off stays where it is, and Tab leaves it out', async () => {
  const { line, handle, heard } = await show({ disabled: true });
  await press(handle, 'ArrowRight');
  await mouse(line, 'pointerdown', 50);
  expect([heard, handle.tabIndex, handle.getAttribute('aria-disabled')]).toEqual([[], -1, 'true']);
});

test('a screen reader hears its name, its value with the unit, and its ends', async () => {
  const { handle } = await show({ value: 1.5, min: 0, max: 2, step: 0.1, unit: ' GB' });
  expect(['label', 'valuenow', 'valuetext', 'valuemin', 'valuemax'].map((name) => handle.getAttribute(`aria-${name}`))).toEqual(['Volume', '1.5', '1.5 GB', '0', '2']);
});

test('the two handles of a range stand at the ends of what is filled', async () => {
  for (const [low, high] of [[20, 70], [10, 30], [0, 100]] as const) {
    const { line, handles } = await draw(<NockerlRangeSlider label="Price" low={low} high={high} onChange={() => undefined} />);
    const { left, width } = line.querySelector<HTMLElement>('.nk-sl__fill')!.style;
    expect([left, width, ...handles.map((handle) => handle.style.left)]).toEqual([`${low}%`, `${high - low}%`, `${low}%`, `${high}%`]);
  }
});

test('the two handles of a range have a name each, and never pass each other', async () => {
  const heard: number[][] = [];
  function Price() {
    const [[low, high], set] = useState([20, 22]);
    return <NockerlRangeSlider label="Price" low={low!} high={high!} onChange={(...next) => (heard.push(next), set(next))} />;
  }
  const { handles } = await draw(<Price />);
  expect(handles.map((handle) => ['label', 'valuemin', 'valuenow', 'valuemax'].map((name) => handle.getAttribute(`aria-${name}`)))).toEqual([
    ['Price minimum', '0', '20', '22'],
    ['Price maximum', '20', '22', '100'],
  ]);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home']) await press(handles[0]!, key);
  expect(heard).toEqual([[21, 22], [22, 22], [22, 22], [22, 22], [0, 22]]);
  for (const key of ['ArrowRight', 'Home', 'End']) await press(handles[1]!, key);
  expect(heard.slice(5)).toEqual([[0, 23], [0, 0], [0, 100]]);
});
