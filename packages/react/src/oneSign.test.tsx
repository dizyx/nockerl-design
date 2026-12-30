// The same thing has the same sign in every part: a ring runs, a hand waits for somebody, an x has failed, a full square stops, and an empty one has stopped.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RunningJob } from './behaviors/RunningJob.js';
import {
  NockerlChatInput, NockerlJobRow, NockerlListItem, NockerlMessage, NockerlRecordingHud, NockerlSessionChip, NockerlStepper, NockerlSubagentCall, NockerlSubagentCard, NockerlSubagentGroup, NockerlSubagentStep, NockerlSubagentTool,
  NockerlSystemLine, NockerlTextArea, NockerlTextField, NockerlTodoWidget, NockerlToolCard,
} from './index.js';
import { ICONS } from './primitives/Icon.js';
import { SIGNS } from './primitives/SignChip.js';

const nothing = (): void => {};
const drawn = (part: ReactElement): string => renderToStaticMarkup(part).replaceAll(/<style.*?<\/style>/gs, '');
const inside = (sign: ReactElement): string => /<svg[^>]*>(.*)<\/svg>/.exec(drawn(sign))![1]!;
const [HAND, FULL, EMPTY, WARNS] = [SIGNS.hand, SIGNS.stop, SIGNS.square, SIGNS.alert].map(inside) as [string, string, string, string];
const X = `d="${ICONS.x}"`;
const RING = 'class="nk-spin__arc"';
/** Which of these signs stand in it. */
const signsIn = (part: ReactElement): string[] => {
  const html = drawn(part);
  return Object.entries({ ring: RING, hand: HAND, x: X, full: FULL, empty: EMPTY, warns: WARNS }).flatMap(([name, sign]) => (html.includes(sign) ? [name] : []));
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
  ['a step of a flow', <NockerlStepper steps={[{ label: 'Key' }, { label: 'Push', description: 'The server refused it' }]} current={1} errorAt={1} orientation="vertical" />],
])('%s that has failed has the x, once', (_name, part) => {
  expect(signsIn(part)).toEqual(['x']);
  expect(drawn(part).split(X).length - 1).toBe(1);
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
