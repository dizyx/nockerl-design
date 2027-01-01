/**
 * running.tsx: a chat with the message box at its lower edge, and what stands on its line. The tests that use box.ts say what.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { NockerlApprovalActions, NockerlChatInput, NockerlCodeBlock, NockerlIcon, NockerlMessage, NockerlRecordingHud, type NockerlRunning, type NockerlTodoItem } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
let shown = 0;

/** Without functions, so that a test can send it. What was called stands in `called`. */
export interface Given extends Omit<NockerlRunning, 'jobs' | 'onExpandedChange'> {
  /** Whether something stands above the box: a chip in its middle, a picture at its left or three of them, or a recording. */
  chip?: boolean;
  picture?: boolean;
  three?: boolean;
  recording?: boolean;
  /** Whether a reply is written, or somebody has stopped it. */
  reply?: 'runs' | 'stopping';
  /** A class of the app. */
  className?: string;
  /** What Nockerl asks, and how many lines each command has. An answer takes the first one away, as in a real app. */
  questions?: { id: string; lines?: number; risk?: string }[];
  notice?: { line: string; fullText?: string; isError?: boolean; goes?: boolean };
  /** The plan of the session, on the line of the box. */
  plan?: { items: NockerlTodoItem[]; expanded?: boolean };
  /** The name of what the round button does. */
  action?: string;
  jobs: { id: string; line: string; time?: string; stops?: boolean; opens?: boolean }[];
}
const called: string[] = [];
/** How much higher the box has said that it gets. */
const heights: number[] = [];
const PICTURE = [{ src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"/>', alt: 'A picture' }];

function Chat({ given, text }: { given: Given | undefined; text: string }) {
  const [value, setValue] = useState(text);
  const [answered, setAnswered] = useState<string[]>([]);
  const [at, setAt] = useState(1);
  const waits = (given?.questions ?? []).filter(({ id }) => !answered.includes(id));
  const one = waits[Math.min(at, waits.length) - 1];
  const answer = (what: string) => () => {
    called.push(`${what} ${one!.id}`);
    setAnswered([...answered, one!.id]);
    setAt(1);
  };
  const question = one && {
    id: one.id,
    line: waits.length === 1 ? '1 question' : `${waits.length} questions`,
    title: 'Run this command?',
    at,
    of: waits.length,
    onMove: setAt,
    riskNote: one.risk,
    content: <NockerlCodeBlock size="slim" code={Array.from({ length: one.lines ?? 2 }, (_, i) => `${one.id} ${i + 1}`).join('\n')} />,
    actions: <NockerlApprovalActions confirmLabel="Allow" others={[{ label: 'Always allow', onClick: answer('always') }]} onConfirm={answer('allow')} onCancel={answer('deny')} />,
    onExpandedChange: (open: boolean) => void called.push(open ? 'opens' : 'closes'),
  };
  const notice = given?.notice && { ...given.notice, onDismiss: given.notice.goes ? () => void called.push('dismiss') : undefined };
  const plan = given?.plan && {
    items: given.plan.items,
    expanded: given.plan.expanded,
    onExpandedChange: (open: boolean) => void called.push(open ? 'plan opens' : 'plan closes'),
  };
  const running = given && {
    line: given.line,
    time: given.time,
    expanded: given.expanded,
    jobs: given.jobs.map(({ stops, opens, ...job }) => ({ icon, ...job, onStop: stops ? () => void called.push(`stop ${job.id}`) : undefined, onOpen: opens ? () => void called.push(`open ${job.id}`) : undefined })),
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: 'calc(100vh - 16px)' }}>
      <NockerlMessage from="agent">The first half of the list is done.</NockerlMessage>
      <div>
        <NockerlMessage from="agent">This one stands right above the box.</NockerlMessage>
        <div style={{ height: 24 }} />
        <NockerlChatInput value={value} onValueChange={setValue} onSend={() => void called.push('send')} onMic={() => void called.push('mic')} onAttach={() => {}} running={running} onStop={given?.reply ? () => void called.push('stop the reply') : undefined} stopping={given?.reply === 'stopping'} attachments={given?.three ? [...PICTURE, ...PICTURE, ...PICTURE] : given?.picture ? PICTURE : undefined} onRemoveAttachment={() => void called.push('picture')}
          contextAccessory={given?.recording ? <NockerlRecordingHud phase="recording" elapsedLabel="0:12" onCancel={() => void called.push('cancel')} /> : given?.chip ? 'Reply to: the tests' : undefined} className={given?.className}
          onOpenHeight={(height) => void heights.push(height)} plan={plan} question={question} notice={notice} action={given?.action ? { icon, label: given.action, onClick: () => void called.push(given.action!) } : undefined} />
      </div>
    </div>
  );
}

// A test can stop the clock of the page. These two are from before that, so they always wait for a real picture.
const [nextFrame, later] = [requestAnimationFrame.bind(window), setTimeout.bind(window)];
async function drawn(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise<void>((next) => nextFrame(() => later(() => next())));
}
const render = (given: Given | undefined, text: string): Promise<void> => {
  flushSync(() => root.render(<Chat key={shown} given={given} text={text} />));
  return drawn();
};
/** A new chat. */
async function show(given: Given | undefined, text = ''): Promise<void> {
  await fonts;
  shown++;
  called.length = heights.length = 0;
  await render(given, text);
}
/** Something else in the same chat. */
const change = (given: Given): Promise<void> => render(given, '');

Object.assign(globalThis, { show, change, drawn, called, heights });
