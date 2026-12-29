/**
 * scenes-box.tsx: the scenes with the message box, and what still runs in it. scenes.tsx has all others, and says what a scene is.
 */
import type { Scene } from './scene';
import { NockerlChatInput, NockerlChip, NockerlIcon, type NockerlAttachment, type NockerlChatInputProps, type NockerlRunningJob } from '../packages/react/src/index';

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
  { id: 'tests', line: 'Run all tests of the app', icon: terminal, family: 'shellFs', time: '4m 12s', onStop: nothing },
  { id: 'storage', line: 'Find all uses of the storage', icon: bot, family: 'agent', time: '1m 5s', onStop: nothing },
  { id: 'timer', line: 'Goes on at 3:30 PM', icon: clock, time: 'in 10 min' },
];
const RUNNING = { line: '2 running', time: '3:30 PM', jobs: JOBS };
const tile = (color: string): NockerlAttachment => ({ src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"><rect width="52" height="52" fill="${color}"/></svg>`)}`, alt: 'A picture' });
const PICTURES = [tile('#818cf8'), tile('#34d399')];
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
      <Box running={{ time: '3:30 PM', jobs: JOBS }} />
      <Box value={'A text with\na few lines,\nand a tag'} running={RUNNING} />
      <Box attachments={PICTURES} onRemoveAttachment={nothing} />
      <Box attachments={PICTURES} onRemoveAttachment={nothing} running={RUNNING} />
      <Box contextAccessory={<NockerlChip text="Reply to: the tests" />} running={RUNNING} />
      <Box disabled running={RUNNING} />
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
              { ...JOBS[2]!, line: 'Look at the numbers', time: '3:30 PM', repeats: true },
            ],
          }}
        />
      </Below>
      <Below above={70}>
        <Box attachments={PICTURES} onRemoveAttachment={nothing} running={{ time: '3:30 PM', expanded: true, jobs: [JOBS[2]!] }} />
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

export const BOX: Scene[] = [messageBox, messageBoxOpen, messageBoxStop];
