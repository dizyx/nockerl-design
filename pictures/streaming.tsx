/**
 * streaming.tsx: a page with one reply that is being written. streaming.browser.ts writes it.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlMessage } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

/** Shows a reply with this text, a paragraph for each line. */
async function write(text: string): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      <NockerlMessage from="agent" status="working" meta={['12s']}>
        {text.split('\n').map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </NockerlMessage>,
    ),
  );
}

Object.assign(globalThis, { write });
