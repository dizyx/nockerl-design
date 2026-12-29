// What somebody approves, in which order, and the answers below it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlApprovalActions, NockerlApprovalContent, type NockerlApprovalActionsProps } from './ApprovalContent.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function show(element: React.ReactElement): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host;
}
const buttons = (host: HTMLElement): HTMLButtonElement[] => [...host.querySelectorAll('button')];

test('first what it is about, then the choice, then the warning, and the answers at the end', async () => {
  const host = await show(<NockerlApprovalContent title="Run this command?" subtitle="In api-server" preview={<i>bun test</i>} options={<i>once</i>} riskNote={<i>careful</i>} actions={<i>yes or no</i>} className="mine" />);
  expect([...host.querySelectorAll('h3, span, i')].map((one) => one.textContent)).toEqual(['Run this command?', 'In api-server', 'bun test', 'once', 'careful', 'yes or no']);
  expect([host.firstElementChild!.className, host.querySelectorAll('h3').length]).toEqual(['nk-ac mine', 1]);
});

test('in a sheet that has a heading and a foot of its own, there is neither of them', async () => {
  const host = await show(<NockerlApprovalContent preview={<i>bun test</i>} />);
  expect([host.querySelectorAll('h3, .nk-ac__head, .nk-ac__actions').length, host.textContent]).toEqual([0, 'bun test']);
  // One line alone is a heading, too.
  expect((await show(<NockerlApprovalContent subtitle="In api-server" />)).querySelectorAll('.nk-ac__head > *').length).toBe(1);
});

test('no stands before yes, and what else there is stands between them', async () => {
  const heard: string[] = [];
  const answers = (more: Partial<NockerlApprovalActionsProps>): Promise<HTMLElement> => show(<NockerlApprovalActions onConfirm={() => heard.push('yes')} onCancel={() => heard.push('no')} {...more} />);
  const host = await answers({ others: [{ label: 'Always', onClick: () => heard.push('always') }] });
  expect(buttons(host).map((one) => one.textContent)).toEqual(['Deny', 'Always', 'Approve']);
  for (const one of buttons(host)) await act(() => one.click());
  expect(heard).toEqual(['no', 'always', 'yes']);
  // Where nobody can say no, there is no such button.
  for (const more of [{ cancelLabel: null }, { onCancel: undefined }]) expect(buttons(await answers(more)).map((one) => one.textContent)).toEqual(['Approve']);
  expect(buttons(await answers({ confirmLabel: 'Submit', cancelLabel: 'Later' })).map((one) => one.textContent)).toEqual(['Later', 'Submit']);
});

test('yes can wait until somebody has chosen something, and no does not', async () => {
  const host = await show(<NockerlApprovalActions onConfirm={() => {}} onCancel={() => {}} confirmDisabled />);
  expect(buttons(host).map((one) => one.disabled)).toEqual([false, true]);
});

test('yes has a cyan edge, a red one for something that cannot be taken back, and none of the two when both answers are alike', async () => {
  const looks = async (tone?: 'primary' | 'destructive' | 'neutral'): Promise<string[]> =>
    buttons(await show(<NockerlApprovalActions tone={tone} onConfirm={() => {}} onCancel={() => {}} />)).map((one) => [...one.classList].filter((name) => /ghost|tertiary|destructive|even/.test(name)).join(' '));
  expect([await looks(), await looks('destructive')]).toEqual([['nk-btn--ghost', 'nk-btn--tertiary'], ['nk-btn--ghost', 'nk-btn--destructive']]);
  const [no, yes] = await looks('neutral');
  expect([no, no === yes]).toEqual(['nk-btn--ghost nk-ac__even', true]);
});
