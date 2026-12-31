// The same thing has the same sign in every part: a ring runs, a hand waits for somebody, an x has failed, a check is fine, a triangle says careful, a full square stops, and an empty one has stopped.
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LineNotice } from './behaviors/LineNotice.js';
import { RunningJob } from './behaviors/RunningJob.js';
import {
  NockerlChatInput, NockerlCheckbox, NockerlJobRow, NockerlListItem, NockerlMessage, NockerlRadioGroup, NockerlRecordingHud, NockerlSelect, NockerlSessionChip, NockerlStepper, NockerlSubagentCall, NockerlSubagentCard, NockerlSubagentGroup, NockerlSubagentStep, NockerlSubagentTool,
  NockerlSystemLine, NockerlTextArea, NockerlTextField, NockerlTodoWidget, NockerlToolCard,
} from './index.js';
import { ICONS } from './primitives/Icon.js';
import { SIGNS } from './primitives/SignChip.js';

const ROOT = join(import.meta.dir, '../../..');
const SIZES = [{ value: 'small', label: 'Small' }, { value: 'large', label: 'Large' }];
const nothing = (): void => {};
const drawn = (part: ReactElement): string => renderToStaticMarkup(part).replaceAll(/<style.*?<\/style>/gs, '');
const inside = (sign: ReactElement): string => /<svg[^>]*>(.*)<\/svg>/.exec(drawn(sign))![1]!;
const [HAND, FULL, EMPTY, CAREFUL] = [SIGNS.hand, SIGNS.stop, SIGNS.square, SIGNS.risk].map(inside) as [string, string, string, string];
const [X, CHECK] = [`d="${ICONS.x}"`, `d="${ICONS.check}"`];
const RING = 'class="nk-spin__arc"';
/** Which of these signs stand in it. */
const signsIn = (part: ReactElement): string[] => {
  const html = drawn(part);
  return Object.entries({ ring: RING, hand: HAND, x: X, check: CHECK, careful: CAREFUL, full: FULL, empty: EMPTY }).flatMap(([name, sign]) => (html.includes(sign) ? [name] : []));
};
const chip = (dot: 'streaming' | 'attention' | 'failed') => <NockerlSessionChip active={false} dot={dot} name="Main" ratio={0.2} />;

test.each([
  ['a tool', <NockerlToolCard name="Bash" icon={null} status="running" />],
  ['a subagent', <NockerlSubagentCard title="Look around" status="running" />],
  ['a group without a word yet', <NockerlSubagentGroup title="Spawning 2 subagents" />],
  ['a step', <NockerlSubagentStep kind="tool" name="grep" status="running" />],
  ['a step that writes', <NockerlSubagentStep kind="tool" name="Write" status="writing" />],
  ['a tool of a subagent', <NockerlSubagentTool name="grep" icon={null} status="running" />],
  ['a call of a model', <NockerlSubagentCall name="coder-small" status="running" />],
  ['a reply', <NockerlMessage from="agent" status="working">I look at it.</NockerlMessage>],
  ['a job', <NockerlJobRow title="Night check" state="running" />],
  ['a line from the system', <NockerlSystemLine text="Job runs" status="running" />],
  ['a session', chip('streaming')],
  ['a step of a plan', <NockerlTodoWidget items={[{ label: 'Water it', state: 'running' }]} />],
  ['a recording that becomes text', <NockerlRecordingHud phase="transcribing" />],
])('%s that runs has the ring', (_name, part) => {
  expect(signsIn(part)).toEqual(['ring']);
});

test.each([
  ['a tool', <NockerlToolCard name="Bash" icon={null} status="needsAnswer" />],
  ['a tool of a subagent', <NockerlSubagentTool name="grep" icon={null} status="needsAnswer" />],
  ['a reply', <NockerlMessage from="agent" status="needsAnswer">May I push it?</NockerlMessage>],
  ['a job', <NockerlJobRow title="Night check" state="needsAnswer" />],
  ['a line from the system', <NockerlSystemLine text="Job waits" status="needsAnswer" />],
  ['a session', chip('attention')],
])('%s that waits for somebody has the hand', (_name, part) => {
  expect(signsIn(part)).toEqual(['hand']);
});

test.each([
  ['a tool', <NockerlToolCard name="Bash" icon={null} status="failed" />],
  ['a subagent', <NockerlSubagentCard title="Look around" status="failed" />],
  ['a step', <NockerlSubagentStep kind="tool" name="grep" status="failed" />],
  ['a message that was not sent', <NockerlMessage from="user" status="notSent">Try it again.</NockerlMessage>],
  ['a reply', <NockerlMessage from="agent" status="failed">I look at it.</NockerlMessage>],
  ['a job', <NockerlJobRow title="Night check" state="error" />],
  ['a line from the system', <NockerlSystemLine text="Job failed" status="failed" />],
  ['a row', <NockerlListItem primary="Night check" status="error" />],
  ['a session', chip('failed')],
  ['a field', <NockerlTextField label="Name" value="PM" errorText="There is one already" />],
  ['a larger field', <NockerlTextArea label="Notes" value="?" errorText="Say a little more" />],
  ['a box that somebody has to check', <NockerlCheckbox checked={false} label="I have read it" invalid />],
  ['a choice that nobody has made', <NockerlRadioGroup label="Size" value="" options={SIZES} invalid />],
  ['a select', <NockerlSelect label="Size" value="small" options={SIZES} onChange={nothing} errorText="It is not there any more" />],
  ['a notice at the message box', <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} notice={{ line: 'No text', isError: true }} />],
  ['all of a notice', <LineNotice line="No text" fullText="The recording gave no text." isError />],
  ['a step of a flow', <NockerlStepper steps={[{ label: 'Push', description: 'The server refused it' }]} current={0} errorAt={0} orientation="vertical" />],
])('%s that has failed has the x, once', (_name, part) => {
  expect(signsIn(part)).toEqual(['x']);
  expect(drawn(part).split(X).length - 1).toBe(1);
});

test.each([
  ['a field that is right', 'check', 2, <NockerlTextField label="Name" value="garden" status="success" statusText="Nobody has it yet" />],
  ['a larger field that is right', 'check', 1, <NockerlTextArea label="Notes" value="Water it" status="success" statusText="Saved" />],
  ['a field to be careful with', 'careful', 2, <NockerlTextField label="Port" value="80" status="warning" statusText="Another service may have it" />],
  ['a larger field to be careful with', 'careful', 1, <NockerlTextArea label="Notes" value="Later" status="warning" statusText="Nobody has seen it yet" />],
] as const)('%s has the %s, in the field and in front of the words', (_name, sign, times, part) => {
  expect(signsIn(part)).toEqual([sign]);
  expect(drawn(part).split(sign === 'check' ? CHECK : CAREFUL).length - 1).toBe(times);
});

test('nobody has typed a sign, because every system draws a letter in its own way, and some of them in color', async () => {
  const found: string[] = [];
  for (const folder of ['packages/react/src', 'packages/compose', 'site/src/components']) {
    for (const path of new Glob('**/*.{tsx,kt}').scanSync(join(ROOT, folder))) {
      if (/\.test\.|\/src\/test\//.test(path)) continue;
      const code = (await Bun.file(join(ROOT, folder, path)).text()).replaceAll(/\/\*.*?\*\/|(?<=^|\s)\/\/[^\n]*/gs, '');
      // A table that a program has printed may have one.
      const lines = code.split('\n').filter((line) => /[✓✔✕✖✗✘⚠❌❗✅]|>\s*!\s*<|(['"`])!\1/u.test(line) && !line.includes('│'));
      found.push(...lines.map((line) => `${folder}/${path}: ${line.trim()}`));
    }
  }
  expect(found).toEqual([]);
});

test('what stops something is a full square, and what has stopped an empty one', () => {
  expect(signsIn(<NockerlSubagentCard title="Look around" onStop={nothing} />)).toEqual(['full']);
  expect(signsIn(<RunningJob id="a" line="bun test" onStop={nothing} />)).toEqual(['full']);
  expect(signsIn(<NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} onStop={nothing} />)).toEqual(['full']);
  expect(signsIn(<NockerlToolCard name="Bash" icon={null} status="stopped" />)).toEqual(['empty']);
  expect(signsIn(<NockerlSubagentCard title="Look around" status="stoppedByYou" />)).toEqual(['empty']);
  expect(signsIn(<NockerlMessage from="agent" status="stopped">I look at it.</NockerlMessage>)).toEqual(['empty']);
  expect(signsIn(<NockerlSubagentCard title="Look around" status="running" stopError="The gateway did not answer." onStop={nothing} />)).toEqual(['ring', 'x', 'full']);
});

test('the ring beside a word says nothing, because the word does, and alone it does', () => {
  expect(drawn(<NockerlMessage from="agent" status="working" />)).not.toContain('role="status"');
  expect(drawn(<NockerlJobRow title="Night check" state="running" />)).toContain('aria-label="Running"');
});
