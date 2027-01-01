/**
 * scenes-box.tsx: the scenes with the message box and everything that can stand on its line. scenes.tsx has all others, and says what a scene is.
 */
import type { Scene } from './scene';
import {
  NockerlApprovalActions,
  NockerlChatInput,
  NockerlChip,
  NockerlCodeBlock,
  NockerlIcon,
  NockerlProductMark,
  NockerlRecordingHud,
  type NockerlAttachment,
  type NockerlChatInputProps,
  type NockerlQuestion,
  type NockerlRunningJob,
  type NockerlTodoItem,
} from '../packages/react/src/index';

const nothing = (): void => {};
const Box = (props: Partial<NockerlChatInputProps>) => <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} onAttach={nothing} {...props} />;
const terminal = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const bot = <NockerlIcon path="M12 8V4H8M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM2 14h2M20 14h2M15 13v2M9 13v2" />;
const clock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);
const JOBS: NockerlRunningJob[] = [
  { id: 'tests', line: 'Run all tests of the app', icon: terminal, time: '4m 12s', onStop: nothing },
  { id: 'storage', line: 'Find all uses of the storage', icon: bot, time: '1m 5s', onStop: nothing },
  { id: 'timer', line: 'Goes on at 15:30', icon: clock, time: 'in 10 min' },
];
const RUNNING = { line: '2 running', time: '15:30', jobs: JOBS };
const tile = (color: string): NockerlAttachment => ({ src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"><rect width="52" height="52" fill="${color}"/></svg>`)}`, alt: 'A picture' });
const PICTURES = [tile('#818cf8'), tile('#34d399')];
/** What a chat says about itself, for as long as nobody has written anything. Lucide: shield-off */
const NO_ZDR = {
  icon: <NockerlIcon path="m2 2 20 20M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264" />,
  words: 'No ZDR',
};
/** What opens lies over the page above it, so it needs room in a picture. */
const Below = ({ above, children }: { above: number; children: React.ReactNode }) => <div style={{ paddingTop: above }}>{children}</div>;

const messageBox: Scene = {
  name: 'message-box',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div className="column" style={{ paddingTop: 16, gap: 24 }}>
      <Box />
      <Box value="Then commit it." running={{ jobs: [] }} />
      <Box running={RUNNING} />
      <Box running={{ line: '2 running', jobs: JOBS }} />
      <Box running={{ time: '15:30', jobs: JOBS }} />
      <Box value={'A text with\na few lines,\nand a tag'} running={RUNNING} />
      <Box attachments={PICTURES} onRemoveAttachment={nothing} />
      <Box attachments={PICTURES} onRemoveAttachment={nothing} running={RUNNING} />
      <Box contextAccessory={<NockerlChip text="Reply to: the tests" />} running={RUNNING} />
      <Box disabled running={RUNNING} />
      <Box placeholder="Message Main" aside={NO_ZDR} running={RUNNING} />
      <Box placeholder="Message Main" aside={NO_ZDR} attachments={PICTURES} onRemoveAttachment={nothing} />
      <div style={{ width: 300 }}>
        <Box placeholder="Write what the greenhouse does next" aside={NO_ZDR} />
      </div>
      <Box placeholder="Message Main" aside={NO_ZDR} disabled />
    </div>
  ),
};

/** Open: with every kind of row, below pictures, above several lines, and with more jobs than have room. */
const messageBoxOpen: Scene = {
  name: 'message-box-open',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div className="column">
      <Below above={170}>
        <Box running={{ ...RUNNING, expanded: true }} />
      </Below>
      <Below above={170}>
        <Box
          value={'A text with\na few lines,\nand a list'}
          running={{
            line: '3 running',
            expanded: true,
            jobs: [
              { ...JOBS[0]!, line: 'Run all tests of the app and of the website, and write down which of them are slow' },
              { ...JOBS[1]!, stopping: true, onOpen: nothing },
              { ...JOBS[2]!, line: 'Look at the numbers', time: '15:30', repeats: true },
            ],
          }}
        />
      </Below>
      <Below above={70}>
        <Box attachments={PICTURES} onRemoveAttachment={nothing} running={{ time: '15:30', expanded: true, jobs: [JOBS[2]!] }} />
      </Below>
      <Below above={290}>
        <Box running={{ line: '9 running', expanded: true, jobs: Array.from({ length: 9 }, (_, i) => ({ ...JOBS[i % 2]!, id: `${i}`, line: `Job number ${i + 1}` })) }} />
      </Below>
    </div>
  ),
};

/** While a reply is written: "Stop" alone, with a text, beside what still runs, on its way, open, below a chip, and with less and less room. */
const messageBoxStop: Scene = {
  name: 'message-box-stop',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div className="column" style={{ paddingTop: 16, gap: 24 }}>
      <Box onStop={nothing} />
      <Box value={'A text with\na few lines'} onStop={nothing} />
      <Box running={RUNNING} onStop={nothing} />
      <Box running={RUNNING} onStop={nothing} stopping />
      <Below above={210}>
        <Box contextAccessory={<NockerlChip text="Reply to: the tests" />} running={{ ...RUNNING, expanded: true }} onStop={nothing} />
      </Below>
      {[300, 240].map((width) => (
        <div key={width} style={{ width }}>
          <Box running={RUNNING} onStop={nothing} />
        </div>
      ))}
    </div>
  ),
};

const COMMAND: NockerlQuestion = {
  id: 'command',
  line: '1 question',
  title: 'Run this command?',
  content: <NockerlCodeBlock size="slim" language="command" code={'bun run test --only storage\nbun run build'} />,
  actions: <NockerlApprovalActions confirmLabel="Allow" others={[{ label: 'Always allow', onClick: nothing }]} onConfirm={nothing} onCancel={nothing} />,
};
const LOST: NockerlQuestion = {
  id: 'lost',
  line: '3 questions',
  title: 'Overwrite a branch on GitHub?',
  at: 2,
  of: 3,
  onMove: nothing,
  content: <NockerlCodeBlock size="slim" language="command" code="git push --force origin new-login" />,
  riskNote: '2 commits of 27 December get lost',
  actions: <NockerlApprovalActions tone="neutral" confirmLabel="Allow once" onConfirm={nothing} onCancel={nothing} />,
};
const LONG: NockerlQuestion = { ...COMMAND, id: 'long', title: 'Run this script?', content: <NockerlCodeBlock size="slim" language="command" code={Array.from({ length: 60 }, (_, i) => `echo "Line ${i + 1}"`).join('\n')} /> };

/** Nockerl asks: a command, something that gets lost, a script with much to read, and one that somebody has put away. */
const messageBoxQuestion: Scene = {
  name: 'message-box-question',
  widths: [411, 850],
  high: 800,
  on: 'chat',
  show: () => (
    <div className="column" style={{ gap: 24 }}>
      <Below above={190}>
        <Box question={COMMAND} onStop={nothing} />
      </Below>
      <Below above={210}>
        <Box value="Not this one, please" question={LOST} running={RUNNING} onStop={nothing} />
      </Below>
      <Below above={490}>
        <Box question={LONG} />
      </Below>
      <Box question={{ ...COMMAND, expanded: false }} running={RUNNING} onStop={nothing} />
      <div style={{ width: 340 }}>
        <Box question={{ ...COMMAND, expanded: false }} running={RUNNING} onStop={nothing} />
      </div>
    </div>
  ),
};

const LIVE = { elapsedLabel: '0:12', amplitudes: [0.02, 0.1, 0.5, 0.06, 0.01] };
/** The pill of a recording in every phase, with another sign and without one, and with a button. An error can be a whole sentence. */
const recordingHud: Scene = {
  name: 'recording-hud',
  widths: [411],
  on: 'chat',
  show: () => (
    <div className="row" style={{ paddingTop: 16 }}>
      <NockerlRecordingHud {...LIVE} />
      <NockerlRecordingHud elapsedLabel="0:00" />
      <NockerlRecordingHud {...LIVE} phase="paused" />
      <NockerlRecordingHud phase="transcribing" />
      <NockerlRecordingHud phase="result" />
      <NockerlRecordingHud phase="result" pasted={false} />
      <NockerlRecordingHud phase="error" errorMessage="No microphone" />
      <NockerlRecordingHud phase="error" errorMessage="The microphone is not there any more. Is another app using it, or was the headset switched off?" />
      <NockerlRecordingHud {...LIVE} showBrand={false} />
      <NockerlRecordingHud {...LIVE} mark={<NockerlProductMark product="voice" size={16} ariaLabel={null} />} />
      <NockerlRecordingHud {...LIVE} onCancel={nothing} />
      <NockerlRecordingHud phase="error" errorMessage="No microphone" onCancel={nothing} />
    </div>
  ),
};

const again = <NockerlIcon path="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />;
const offline = <NockerlIcon path="M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20" />;
const NO_TEXT = { line: 'The recording gave no text', isError: true, onDismiss: nothing };
const UNSURE = { line: 'May not have sent', fullText: 'The gateway did not answer. Look in the chat whether the message is there, before you send it again.', isError: true, onDismiss: nothing };

/** Something that somebody should know, closed and open, and what the round button does then: finish a recording, or try again. */
const messageBoxNotice: Scene = {
  name: 'message-box-notice',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div className="column" style={{ paddingTop: 16, gap: 24 }}>
      <Box contextAccessory={<NockerlRecordingHud {...LIVE} onCancel={nothing} />} action={{ icon: <NockerlIcon name="check" />, label: 'Finish the recording', onClick: nothing }} onStop={nothing} />
      <Box notice={NO_TEXT} action={{ icon: again, label: 'Try again', onClick: nothing }} />
      <Box notice={{ line: 'No connection', icon: offline }} running={RUNNING} />
      <Box notice={{ line: 'The new version is there' }} onStop={nothing} />
      <Box notice={UNSURE} />
      <Below above={90}>
        <Box notice={{ ...UNSURE, expanded: true }} />
      </Below>
      <Below above={70}>
        <Box notice={{ line: 'No connection', icon: offline, fullText: 'What you write stays here, and goes out as soon as the connection is back.', expanded: true }} onStop={nothing} />
      </Below>
      <Box notice={NO_TEXT} question={{ ...COMMAND, expanded: false }} onStop={nothing} />
      <div style={{ width: 340 }}>
        <Box notice={NO_TEXT} question={{ ...COMMAND, expanded: false }} onStop={nothing} />
      </div>
    </div>
  ),
};

const PLAN_FIVE: NockerlTodoItem[] = [
  { id: 'measure', label: 'Measure the bed at the wall', state: 'done' },
  { id: 'width', label: 'Look up how wide a rose gets', state: 'done' },
  { id: 'count', label: 'Find out how many fit', state: 'running' },
  { id: 'draw', label: 'Draw the three rows', state: 'pending' },
  { id: 'order', label: 'Write the order', state: 'pending' },
];
const PLAN_TWENTY: NockerlTodoItem[] = Array.from({ length: 20 }, (_, i) => ({
  id: `step-${i + 1}`,
  label: `Check greenhouse sensor ${i + 1}`,
  state: i < 13 ? 'done' : i === 13 ? 'running' : 'pending',
}));
const PLAN_DONE: NockerlTodoItem[] = PLAN_FIVE.map((step) => ({ ...step, state: 'done' }));
const PLAN_BLOCKED: NockerlTodoItem[] = [
  { id: 'measure', label: 'Measure the bed at the wall', state: 'done' },
  { id: 'width', label: 'Look up how wide a rose gets', state: 'done' },
  { id: 'count', label: 'Find out how many fit', state: 'blocked', detail: 'Waiting for the nursery list' },
  { id: 'draw', label: 'Draw the three rows', state: 'pending' },
  { id: 'order', label: 'Write the order', state: 'pending' },
];

/** The plan of a session on the line: closed with all four tags, open with five steps, open with twenty and the 14th running, beside a question, done, blocked, and narrow. */
const messageBoxPlan: Scene = {
  name: 'message-box-plan',
  widths: [443, 850],
  on: 'chat',
  show: () => (
    <div className="column" style={{ paddingTop: 16, gap: 24 }}>
      <Box question={{ ...COMMAND, expanded: false }} plan={{ items: PLAN_FIVE }} running={RUNNING} onStop={nothing} />
      <Below above={240}>
        <Box plan={{ items: PLAN_FIVE, expanded: true }} onStop={nothing} />
      </Below>
      <Below above={265}>
        <Box plan={{ items: PLAN_TWENTY, expanded: true }} onStop={nothing} />
      </Below>
      <Below above={190}>
        <Box question={COMMAND} plan={{ items: PLAN_FIVE }} onStop={nothing} />
      </Below>
      <Box plan={{ items: PLAN_DONE }} />
      <Below above={245}>
        <Box plan={{ items: PLAN_BLOCKED, expanded: true }} />
      </Below>
      <div style={{ width: 240 }}>
        <Box question={{ ...COMMAND, expanded: false }} plan={{ items: PLAN_FIVE }} running={RUNNING} onStop={nothing} />
      </div>
    </div>
  ),
};

export const BOX: Scene[] = [messageBox, messageBoxOpen, messageBoxStop, messageBoxQuestion, messageBoxNotice, messageBoxPlan, recordingHud];
