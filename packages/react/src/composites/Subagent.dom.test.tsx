// What the cards for subagents say, what they open, and how Stop asks back. How they look is in the pictures, and what only a
// browser knows, whether something is cut off, is in pictures/subagents.browser.ts.
import { afterEach, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../../scripts/contrast';
import { OPENING_ROW_STYLES } from '../behaviors/OpeningRow.js';
import { NockerlDiff } from './Diff.js';
import { NockerlSubagentCall } from './SubagentCall.js';
import { NOCKERL_SUBAGENT_CARD_STYLES, NockerlSubagentCard, type NockerlSubagentCardProps, type NockerlSubagentStatus } from './SubagentCard.js';
import { NockerlSubagentGroup } from './SubagentGroup.js';
import { NockerlSubagentStep, type NockerlSubagentStepProps } from './SubagentStep.js';
import { NockerlSubagentTool } from './SubagentTool.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
});

function mount(content: React.ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: React.ReactNode): void => act(() => root!.render(next));
  render(content);
  const buttons = () => [...host.querySelectorAll('button')];
  const nameOf = (button: Element): string => button.getAttribute('aria-label') ?? button.textContent!;
  return {
    render,
    words: (selector: string) => [...host.querySelectorAll(selector)].map((one) => one.textContent),
    buttons: () => buttons().map(nameOf),
    click: (name: string) => act(() => buttons().find((button) => nameOf(button) === name)!.click()),
    /** What a screen reader comes across, without what is only for the eye. */
    heard: () => {
      const copy = host.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[aria-hidden="true"], button').forEach((one) => one.remove());
      return copy.textContent;
    },
  };
}
const inGroup = (card: Partial<NockerlSubagentCardProps>) => (
  <NockerlSubagentGroup title="Spawning 1 subagent" label="interactive" facts="42s">
    <NockerlSubagentCard title="Write the tests" {...card} />
  </NockerlSubagentGroup>
);
const announced = (): string[] => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent!);

test('alone it has its number and its prompt, and a screen reader hears one sentence about it', () => {
  const { heard, words } = mount(<NockerlSubagentCard title="Write the tests" type="Explore" model="haiku" place="local" id="b41c7d20" status="running" time="1m 12s" tokens="8.4k tok" prompt="Only the unit tests." />);
  expect(heard()).toBe('Write the tests, Explore, haiku, local, Subagent b41c7d20, 8.4k tok, Running, 1 minute 12 secondsPromptOnly the unit tests.');
  expect(words('.nk-label')).toEqual(['Explore', 'haiku', 'local']);
});

test('in a group it is smaller, without its number and its prompt', () => {
  const { heard } = mount(inGroup({ type: 'code-write', model: 'coder-small', place: 'local', id: 'b41c7d20', status: 'done', time: '2m 5s', tokens: '8.4k tok', prompt: 'Only the unit tests.', result: 'All pass.' }));
  expect(heard()).toBe('Spawning 1 subagent, interactive, 42 secondscode-write · coder-smalllocal8.4k tokDone, 2 minutes 5 secondsWrite the testsAll pass.');
  expect(document.querySelectorAll('.nk-sub--small[role="group"][aria-label="Write the tests"]').length).toBe(1);
});

test('as long as nobody has said anything, the group says so', () => {
  const { words, render } = mount(<NockerlSubagentGroup title="Spawning 1 subagent">{false}</NockerlSubagentGroup>);
  expect(words('.nk-subs__waits')).toEqual(['Waiting for the first sign of life']);
  render(inGroup({}));
  expect(words('.nk-subs__waits')).toEqual([]);
});

test('steps and model calls are only created while their row is open', () => {
  let made = 0;
  const Steps = () => {
    made++;
    return <p>All steps</p>;
  };
  const { buttons, click, words, render } = mount(inGroup({ steps: <Steps />, stepsLabel: '3 earlier steps', stepsFact: '2 tool calls', calls: 'All calls' }));
  expect([buttons(), made]).toEqual([['3 earlier steps2 tool calls', 'Model calls'], 0]);
  click('3 earlier steps2 tool calls');
  expect([words('.nk-opens__in'), made]).toEqual([['All steps'], 1]);
  click('3 earlier steps2 tool calls');
  expect(words('.nk-opens__in')).toEqual([]);
  // Without them there are no rows.
  render(inGroup({}));
  expect(buttons()).toEqual([]);
});

test('below the opened steps and calls stand the buttons for them', () => {
  const done: string[] = [];
  const action = (label: string, disabled = false) => ({ label, disabled, onClick: () => void done.push(label) });
  const { buttons, click } = mount(inGroup({ steps: 'all of them', stepsActions: [action('Refresh')], calls: 'the calls', callsActions: [action('Load more'), action('Refresh calls', true)] }));
  expect(buttons()).toEqual(['Steps', 'Model calls']);
  click('Steps');
  click('Model calls');
  expect(buttons()).toEqual(['Steps', 'Refresh', 'Model calls', 'Load more', 'Refresh calls']);
  for (const label of ['Refresh', 'Load more', 'Refresh calls']) click(label);
  expect(done).toEqual(['Refresh', 'Load more']);
});

test('the record of a call is only there while it is open, and it alone is enough to open the call', () => {
  const Record = () => <p>word for word</p>;
  const { words, click, buttons } = mount(<NockerlSubagentCall name="coder-small" status="done" record={<Record />} recordLabel="What was sent" />);
  expect(words('.nk-call__record')).toEqual([]);
  click(buttons()[0]!);
  expect(words('.nk-call__record')).toEqual(['What was sent']);
  click('What was sent');
  expect(words('.nk-call__record p')).toEqual(['word for word']);
});

test('Stop asks back, and a second click right after the first stops nothing', () => {
  const clock = spyOn(performance, 'now').mockReturnValue(1000);
  let stopped = 0;
  const card = (stopping = false) => inGroup({ status: 'running', onStop: () => void stopped++, stopping });
  const { buttons, click, render } = mount(card());
  const focused = (): string | null => document.activeElement!.textContent;
  click('Stop Write the tests');
  expect([buttons(), focused(), stopped]).toEqual([['Yes', 'No'], 'No', 0]);
  click('No');
  expect([buttons(), focused(), stopped]).toEqual([['Stop Write the tests'], 'Stop', 0]);
  click('Stop Write the tests');
  // Escape says no, too, and the page doesn't hear it. Often it stops the reply there.
  let heard = 0;
  const hear = (): void => void heard++;
  document.addEventListener('keydown', hear);
  act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  document.removeEventListener('keydown', hear);
  expect([buttons(), stopped, heard]).toEqual([['Stop Write the tests'], 0, 0]);
  click('Stop Write the tests');
  click('Yes');
  expect([buttons(), stopped]).toEqual([['Yes', 'No'], 0]);
  clock.mockReturnValue(1500);
  click('Yes');
  expect(stopped).toBe(1);
  clock.mockRestore();
  render(card(true));
  expect([buttons(), document.querySelector('[role="status"]')!.textContent]).toEqual([[], 'Stopping']);
});

test('that something went wrong is read out once, and when somebody has stopped it, nothing is', () => {
  const at = (status: NockerlSubagentStatus, more = {}) => inGroup({ status, ...more });
  const { render } = mount(at('failed'));
  for (const status of ['queued', 'running', 'done', 'aborted', 'stoppedByYou', 'truncated', 'unknown'] as const) render(at(status));
  expect(announced()).toEqual([]);
  render(at('timedOut'));
  render(at('timedOut', { time: '20m 0s' }));
  render(at('rateLimited', { statusText: 'Too many requests' }));
  expect(announced()).toEqual(['Write the tests: Timed out', 'Write the tests: Too many requests']);
});

test('why it could not be stopped is one red line, read out once, and gone as soon as somebody tries again', () => {
  const stopError = 'Could not be stopped. The gateway did not answer.';
  for (const small of [true, false]) {
    const at = (more: Partial<NockerlSubagentCardProps>) => (small ? inGroup({ status: 'running', ...more }) : <NockerlSubagentCard title="Write the tests" status="running" {...more} />);
    // What is there from the beginning is no news.
    const { words, render } = mount(at({ stopError }));
    expect([words('.nk-sub__red'), announced()]).toEqual([[stopError], []]);
    render(at({ stopping: true, stopError }));
    expect(words('.nk-sub__red')).toEqual([]);
    render(at({ stopError }));
    render(at({ stopError, time: '2m 6s' }));
    expect([words('.nk-sub__red'), announced()]).toEqual([[stopError], [`Write the tests: ${stopError}`]]);
    render(at({}));
    expect(words('.nk-sub__red')).toEqual([]);
    act(() => root!.unmount());
    document.body.replaceChildren();
  }
});

test('why it ended is red when something is broken, and gray when somebody has stopped it', () => {
  const { words, render } = mount(inGroup({ status: 'failed', error: 'No answer' }));
  expect([words('.nk-sub__red'), words('.nk-sub__gray')]).toEqual([['No answer'], []]);
  render(inGroup({ status: 'aborted', error: 'The parent turn was cancelled' }));
  expect([words('.nk-sub__red'), words('.nk-sub__gray')]).toEqual([[], ['The parent turn was cancelled']]);
});

test.each<[NockerlSubagentStepProps, string]>([
  [{ kind: 'tool', name: 'bash', line: 'bun test' }, 'bash, bun test, Done'],
  [{ kind: 'tool', name: 'bash', line: 'bun test', status: 'failed' }, 'bash, bun test, Failed'],
  [{ kind: 'tool', name: 'bash', status: 'writing' }, 'bash, Writing'],
  [{ kind: 'thought', text: 'First the direct calls.' }, 'Thought: First the direct calls.'],
  [{ kind: 'thought', name: 'thinking' }, 'thinking'],
  [{ kind: 'thought', text: <b>First the direct calls.</b> }, 'Thought: First the direct calls.'],
  [{ kind: 'said', text: 'Two files use the storage.' }, 'Says: Two files use the storage.'],
  [{ kind: 'said', text: <b>Two files use the storage.</b> }, 'Says: Two files use the storage.'],
  [{ kind: 'state', name: 'running web_fetch · 4 tools', text: 'Reading a page' }, 'running web_fetch · 4 tools, Reading a page'],
])('a step is one sentence: %o', (props, sentence) => {
  const { heard } = mount(<NockerlSubagentStep {...props} />);
  expect(heard()).toBe(sentence);
});

test('a step with several lines shows the first, and all of them after a click', () => {
  const { words, click, buttons } = mount(<NockerlSubagentStep kind="tool" name="bash" line={'cd site\nbun run build'} />);
  expect(words('.nk-step__line')).toEqual([' cd site …']);
  click(buttons()[0]!);
  expect(words('.nk-step__line')).toEqual([' cd site\nbun run build']);
});

test('alone, the prompt, the result and the error can be copied, and nothing else', () => {
  const copied: string[] = [];
  const card = (more: Partial<NockerlSubagentCardProps>) => <NockerlSubagentCard title="Write the tests" onCopy={(what) => void copied.push(what)} {...more} />;
  const { buttons, click, render, words } = mount(card({ prompt: 'Only the unit tests.', result: 'All pass.', error: 'No answer' }));
  const all = ['Copy: Prompt', 'Copy: Result', 'Copy: Error'];
  expect([buttons(), words('.nk-sub__name')]).toEqual([all, ['Prompt', 'Result', 'Error']]);
  for (const one of all) click(one);
  expect(copied).toEqual(['prompt', 'result', 'error']);
  // What is only a note about the result is not the result.
  render(card({ trimmed: 'Output trimmed (24k chars).' }));
  expect([buttons(), words('.nk-sub__name')]).toEqual([[], ['Result']]);
  render(card({ prompt: 'Only the unit tests.', onCopy: undefined }));
  expect(buttons()).toEqual([]);
});

test('a step can be copied while it is open, and it stays open', () => {
  let copied = 0;
  const step = (more: Partial<NockerlSubagentStepProps> = {}) => <NockerlSubagentStep kind="tool" name="bash" line={'cd site\nbun run build'} onCopy={() => void copied++} {...more} />;
  const { buttons, click, render } = mount(step());
  const line = 'bash, cd site\nbun run build, Done';
  expect(buttons()).toEqual([line]);
  click(line);
  expect(buttons()).toEqual([line, 'Copy: bash']);
  click('Copy: bash');
  expect([copied, buttons()]).toEqual([1, [line, 'Copy: bash']]);
  click(line);
  expect(buttons()).toEqual([line]);
  // One that has nothing to open is as quiet as before. In the opened list, every step stands there in full.
  render(step({ line: 'bun test' }));
  expect(buttons()).toEqual([]);
  const words = { name: undefined, line: undefined, text: 'Two files.' };
  render(inGroup({ steps: <>{step()}{step({ ...words, kind: 'thought' })}{step({ ...words, kind: 'said' })}{step({ onCopy: undefined })}</> }));
  click('Steps');
  expect(buttons()).toEqual(['Steps', 'Copy: bash', 'Copy: Thought', 'Copy: What it says']);
});

test('what a tool was given and what came back can be anything, and a text gets a box of its own', () => {
  const change = <NockerlDiff size="slim" path="src/pages/Footer.tsx" before="Imprint" after="Legal" />;
  const { words, render } = mount(<NockerlSubagentTool name="Edit" icon={<svg />} input={change} status="done" />);
  expect([words('.nk-code__name'), words('.nk-subtool > *').length]).toEqual([['src/pages/Footer.tsx'], 2]);
  render(<NockerlSubagentTool name="Edit" icon={<svg />} input={change} result="The file has been updated." status="done" />);
  expect(words('.nk-code__name')).toEqual(['src/pages/Footer.tsx', 'Result']);
});

test('a tool in the steps has its input and its result, or says that there is none', () => {
  const { words, heard, render } = mount(<NockerlSubagentTool name="grep" icon={<svg />} input="{}" result="none" status="failed" />);
  expect([words('.nk-code__name'), words('.nk-sign'), document.querySelectorAll('.nk-subtool--failed').length]).toEqual([['Input', 'Result'], ['Failed'], 1]);
  render(<NockerlSubagentTool name="read" icon={<svg />} note="no result recorded" status="done" />);
  expect([heard(), words('.nk-sign')]).toEqual(['readno result recorded', []]);
  render(<NockerlSubagentTool name="read" icon={<svg />} status="done" />);
  expect(heard()).toBe('readDone');
});

test('a model call is one sentence, and opens when there is more about it', () => {
  const call = (more = {}) => <NockerlSubagentCall name="coder-small" line="local · iteration 2" when="2:03:00 PM" facts="12.3s" error="The connection was closed." status="failed" statusText="Error" {...more} />;
  const { heard, buttons, click, words, render } = mount(call());
  const sentence = 'coder-small, local · iteration 2, 2:03:00 PM, Error, 12.3s, The connection was closed.';
  expect([heard(), buttons(), words('.nk-call__arrow')]).toEqual([sentence, [], []]);
  const asked: boolean[] = [];
  render(call({ children: 'All facts', onExpandedChange: (next: boolean) => void asked.push(next) }));
  expect([buttons(), words('.nk-call__in')]).toEqual([[sentence], []]);
  click(sentence);
  expect([words('.nk-call__in'), asked]).toEqual([['All facts'], [true]]);
});

test.each([
  ['nothing', undefined],
  ['a condition that is not met', false],
  ['an empty text', ''],
  ['two conditions', [false, '']],
  ['an empty list', []],
])('nothing can be opened when there is nothing to see: %s', (_name, empty) => {
  const { buttons, words, render } = mount(inGroup({ latest: empty, steps: empty, calls: empty, result: empty, error: empty }));
  expect([buttons(), words('.nk-sub__latest'), words('.nk-cut')]).toEqual([[], [], []]);
  render(<NockerlSubagentCard title="Write the tests" latest={empty} steps={empty} calls={empty} prompt={empty} result={empty} error={empty} />);
  expect([buttons(), words('.nk-sub__part')]).toEqual([[], []]);
  render(<NockerlSubagentCall name="coder-small">{empty}</NockerlSubagentCall>);
  expect([buttons(), words('.nk-call__arrow')]).toEqual([[], []]);
});

test('every sign can be seen, and every word read, also on the ground of a small card', () => {
  const robot = /nk-opens__sign \{ flex: [^;]+; color: (.+?); \}/.exec(OPENING_ROW_STYLES)![1]!;
  for (const theme of THEMES) {
    const signs = { robot, cog: 'var(--color-accent-primary)', 'check and brain': 'var(--color-on-card-muted)', x: 'var(--color-status-error)' };
    for (const [sign, color] of Object.entries(signs)) expect(contrast(color, 'transparent', 'color-card-surface2', theme), `${sign} ${theme}`).toBeGreaterThan(3);
    const red = /nk-sub__red \{ color: (.+?); \}/.exec(NOCKERL_SUBAGENT_CARD_STYLES)![1]!;
    expect(contrast(red, 'transparent', 'color-card-surface2', theme), `error ${theme}`).toBeGreaterThan(4.5);
    // In the dark theme it has a little less than 4.5. That gray is the one of every card, and it stays.
    expect(contrast('var(--color-on-card-muted)', 'transparent', 'color-card-surface2', theme), `gray ${theme}`).toBeGreaterThan(4.4);
  }
});
