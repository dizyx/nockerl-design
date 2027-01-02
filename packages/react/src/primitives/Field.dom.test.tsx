// What somebody writes in a field arrives, and a screen reader hears what the field is for and what is wrong with it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import type { ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTextArea } from '../composites/TextArea.js';
import { NockerlTextField, type FieldStatus } from './Field.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

/** The field itself, and what stands around it. */
async function show(field: ReactElement) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(field));
  return { host, control: host.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')! };
}
/** Writes like somebody at the keyboard. React only hears it when the text changes behind its back. */
const write = (control: HTMLElement, text: string): Promise<void> =>
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')!.set!.call(control, text);
    control.dispatchEvent(new Event('input', { bubbles: true }));
  });
/** What a screen reader says about the field after its name. It leaves out the sign before the words. */
function described(control: HTMLElement): string | null {
  const id = control.getAttribute('aria-describedby');
  if (!id) return null;
  const words = document.getElementById(id)!.cloneNode(true) as HTMLElement;
  for (const sign of words.querySelectorAll('[aria-hidden=true]')) sign.remove();
  return words.textContent;
}

const BOTH = [['a text field', NockerlTextField], ['a text area', NockerlTextArea]] as [string, typeof NockerlTextField][];

test.each(BOTH)('%s: the label is its name, and a click on it goes into the field', async (_name, Field) => {
  const { host, control } = await show(<Field label="Name" value="" required />);
  const label = host.querySelector('label')!;
  expect(label.htmlFor).toBe(control.id);
  expect(control.required).toBe(true);
  // The star is only for the eyes.
  expect([...label.children].map((star) => [star.textContent, star.getAttribute('aria-hidden')])).toEqual([['*', 'true']]);
});

test.each(BOTH)('%s: what somebody writes arrives as a text, unless nobody can change it', async (_name, Field) => {
  const heard: string[] = [];
  const hear = (text: string): void => void heard.push(text);
  await write((await show(<Field label="Name" value="a" onChange={hear} />)).control, 'ada');
  expect(heard).toEqual(['ada']);
  await write((await show(<Field label="Name" value="a" onChange={hear} readOnly />)).control, 'b');
  await write((await show(<Field label="Name" value="a" onChange={hear} disabled />)).control, 'c');
  expect(heard).toEqual(['ada']);
});

test.each(BOTH)('%s: a screen reader hears the words below it, and an error at once', async (_name, Field) => {
  const says = async (field: ReactElement): Promise<(string | null | undefined)[]> => {
    const { host, control } = await show(field);
    return [described(control), control.getAttribute('aria-invalid'), host.querySelector('[role=alert]')?.id && 'at once'];
  };
  expect(await says(<Field label="Name" value="" />)).toEqual([null, null, undefined]);
  expect(await says(<Field label="Name" value="" helperText="As in the list" />)).toEqual(['As in the list', null, undefined]);
  expect(await says(<Field label="Name" value="" helperText="As in the list" errorText="It is taken" />)).toEqual(['It is taken', 'true', 'at once']);
  for (const status of ['warning', 'success'] satisfies FieldStatus[]) {
    expect(await says(<Field label="Name" value="" helperText="As in the list" status={status} statusText={status} />)).toEqual([status, null, undefined]);
  }
  expect(await says(<Field label="Name" value="" status="error" statusText="It is taken" />)).toEqual(['It is taken', 'true', 'at once']);
});

test.each(BOTH)('%s: too many letters are an error, and nothing is cut off', async (_name, Field) => {
  const { host, control } = await show(<Field label="Name" value="nockerl" maxLength={7} helperText="Short" />);
  expect([described(control), control.getAttribute('aria-invalid'), host.textContent!.includes('7 / 7')]).toEqual(['Short', null, true]);
  const long = await show(<Field label="Name" value="nockerl-design" maxLength={7} helperText="Short" />);
  expect([described(long.control), long.control.getAttribute('aria-invalid'), long.control.value]).toEqual(['7 characters over the limit.', 'true', 'nockerl-design']);
  expect(long.control.hasAttribute('maxlength')).toBe(false);
});

test.each(BOTH)('%s: className and style belong to the whole of it, and everything else to the field', async (_name, Field) => {
  const ref = React.createRef<HTMLInputElement>();
  const heard: string[] = [];
  const { host, control } = await show(
    <Field ref={ref} label="Name" value="" className="mine" style={{ opacity: 0.5 }} name="who" autoComplete="off" onFocus={() => heard.push('in')} onBlur={() => heard.push('out')} />,
  );
  const outer = host.firstElementChild as HTMLElement;
  expect([outer.classList.contains('mine'), outer.style.opacity, control.classList.contains('mine')]).toEqual([true, '0.5', false]);
  expect([control.name, control.getAttribute('autocomplete'), (ref.current as HTMLElement | null) === control]).toEqual(['who', 'off', true]);
  await act(() => control.focus());
  await act(() => control.blur());
  expect(heard).toEqual(['in', 'out']);
});

test.each(BOTH)('%s: an id from the app wins, and the label, help and error point to it', async (_name, Field) => {
  const { host, control } = await show(<Field id="custom-field" label="Name" value="" helperText="Helpful note" />);
  expect([control.id, host.querySelector('label')!.htmlFor, control.getAttribute('aria-describedby'), described(control)]).toEqual([
    'custom-field',
    'custom-field',
    'custom-field-help',
    'Helpful note',
  ]);
  const err = await show(<Field id="custom-err" label="Name" value="" errorText="Taken" />);
  expect([err.control.id, err.host.querySelector('label')!.htmlFor, err.control.getAttribute('aria-describedby'), described(err.control)]).toEqual([
    'custom-err',
    'custom-err',
    'custom-err-help',
    'Taken',
  ]);
});
