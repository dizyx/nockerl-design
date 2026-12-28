/**
 * streaming.tsx: a page with one reply that is being written. streaming.browser.ts writes it.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlMessage, NockerlProse } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

/** Shows a reply with this text: a heading, a paragraph, and a list with the rest, one line for each. */
async function write(text: string): Promise<void> {
  await fonts;
  const [heading, first, ...points] = text.split('\n');
  flushSync(() =>
    root.render(
      <NockerlMessage from="agent" status="working" meta={['12s']}>
        <NockerlProse density="compact">
          <h2>{heading}</h2>
          {first !== undefined && <p>{first}</p>}
          {points.length > 0 && (
            <ul>
              {points.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </NockerlProse>
      </NockerlMessage>,
    ),
  );
}

Object.assign(globalThis, { write });
