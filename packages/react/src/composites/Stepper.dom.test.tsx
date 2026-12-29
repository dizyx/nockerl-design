// What stands below a step that has failed.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlStepper, type Step } from './Stepper.js';

/** The words of each step, without the number and the sign in front of it. */
function words(steps: Step[], errorAt: number | undefined, orientation: 'horizontal' | 'vertical' = 'vertical'): string[] {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<NockerlStepper steps={steps} current={1} errorAt={errorAt} orientation={orientation} />);
  return [...host.querySelectorAll('.nk-stp__lab')].map((label) => [...label.children].map((line) => line.textContent).join(' | '));
}
const PUSH: Step = { label: 'Push', description: 'The server refused it' };

test('a step that has failed says what went wrong', () => {
  expect(words([{ label: 'Key', description: 'Confirmed' }, PUSH, { label: 'Verify' }], 1)).toEqual(['Key | Confirmed', 'Push | The server refused it', 'Verify']);
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<NockerlStepper steps={[{ label: 'Key' }, PUSH]} current={1} errorAt={1} orientation="vertical" />);
  // In red and with a sign, and not only gray like the line of any other step.
  expect(host.querySelector('.nk-stp__hint svg + .nk-stp__why')?.textContent).toBe('The server refused it');
});

test('without words of its own it says ours', () => {
  expect(words([{ label: 'Key' }, { label: 'Push' }], 1)).toEqual(['Key', 'Push | Couldn’t verify, check and retry']);
  expect(words([{ label: 'Key' }, { label: 'Push', description: '' }], 1)[1]).toBe('Push | Couldn’t verify, check and retry');
});

test('beside each other there is only the label', () => {
  expect(words([{ label: 'Key' }, PUSH], 1, 'horizontal')).toEqual(['Key', 'Push']);
});

test('only the current step can have failed', () => {
  expect(words([PUSH, { label: 'Verify', description: 'Later' }], 0)).toEqual(['Push | The server refused it', 'Verify | Later']);
});
