/**
 * line.tsx: a chat with a few lines from the system, between a message and the card of a tool. line.browser.ts says which.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlIcon, NockerlMessage, NockerlSystemLine, type NockerlSystemLineProps } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
const icon = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);
let shown = 0;

// A test can stop the clock of the page. These two are from before that, so they always wait for a real picture.
const [nextFrame, later] = [requestAnimationFrame.bind(window), setTimeout.bind(window)];
/** Two frames, for a line that measures its words again. */
async function drawn(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise<void>((next) => nextFrame(() => later(() => next())));
}
/** A line, and whether it has a button that copies. */
type Line = Omit<NockerlSystemLineProps, 'icon' | 'onCopy'> & { copies?: boolean };
async function show(lines: Line[]): Promise<void> {
  await fonts;
  shown++;
  flushSync(() =>
    root.render(
      <div key={shown}>
        <NockerlMessage from="agent">The first half of the list is done.</NockerlMessage>
        {lines.map(({ copies, ...line }, i) => (
          <NockerlSystemLine key={i} icon={icon} {...line} {...(copies && { onCopy: () => {} })} />
        ))}
        <NockerlMessage from="user">Go on.</NockerlMessage>
      </div>,
    ),
  );
  await drawn();
}

Object.assign(globalThis, { show, drawn });
