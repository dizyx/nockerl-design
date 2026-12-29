/**
 * running.tsx: a chat with the message box at its lower edge, and what still runs in it. running.browser.ts says what.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { NockerlChatInput, NockerlIcon, NockerlMessage, type NockerlRunning } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
let shown = 0;

/** Without functions, so that a test can send it. What was called stands in `called`. */
export interface Given extends Omit<NockerlRunning, 'jobs' | 'onExpandedChange'> {
  /** Whether something stands above the box: a chip in its middle, or a picture at its left. */
  chip?: boolean;
  picture?: boolean;
  /** Whether a reply is written, or somebody has stopped it. */
  reply?: 'runs' | 'stopping';
  /** A class of the app. */
  className?: string;
  jobs: { id: string; line: string; time?: string; stops?: boolean; opens?: boolean }[];
}
const called: string[] = [];
const PICTURE = [{ src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"/>', alt: 'A picture' }];

function Chat({ given, text }: { given: Given | undefined; text: string }) {
  const [value, setValue] = useState(text);
  const running = given && {
    ...given,
    jobs: given.jobs.map(({ stops, opens, ...job }) => ({ icon, family: 'shellFs' as const, ...job, onStop: stops ? () => void called.push(`stop ${job.id}`) : undefined, onOpen: opens ? () => void called.push(`open ${job.id}`) : undefined })),
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: 'calc(100vh - 16px)' }}>
      <NockerlMessage from="agent">The first half of the list is done.</NockerlMessage>
      <div>
        <NockerlMessage from="agent">This one stands right above the box.</NockerlMessage>
        <div style={{ height: 24 }} />
        <NockerlChatInput value={value} onValueChange={setValue} onSend={() => void called.push('send')} onMic={() => void called.push('mic')} onAttach={() => {}} running={running} onStop={given?.reply ? () => void called.push('stop the reply') : undefined} stopping={given?.reply === 'stopping'} attachments={given?.picture ? PICTURE : undefined} contextAccessory={given?.chip ? 'Reply to: the tests' : undefined} className={given?.className} />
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
  called.length = 0;
  await render(given, text);
}
/** Something else in the same chat. */
const change = (given: Given): Promise<void> => render(given, '');

Object.assign(globalThis, { show, change, drawn, called });
