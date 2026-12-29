/**
 * code.tsx: a page with one code box in a reply, and messages before and after it. code.browser.ts fills it.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server.browser';
import { NockerlCodeBlock, NockerlMessage, type NockerlCodeBlockProps } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
let root = createRoot(picture);

/** Shows a box, and waits until the browser has drawn it. With another `key` it is a new one. */
async function show(props: NockerlCodeBlockProps, key = 'box'): Promise<void> {
  await fonts;
  const messages = (count: number) => Array.from({ length: count }, (_, i) => <NockerlMessage key={i} from="user">{`Message ${i}`}</NockerlMessage>);
  flushSync(() =>
    root.render(
      <div key={key}>
        {messages(4)}
        <NockerlMessage from="agent">
          <NockerlCodeBlock {...props} />
        </NockerlMessage>
        {messages(40)}
      </div>,
    ),
  );
  await frames();
}

const frames = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
};

/** The same box from a server: its HTML is on the page for a while before React takes over. */
async function showFromServer(props: NockerlCodeBlockProps): Promise<void> {
  await fonts;
  root.unmount();
  const box = <NockerlCodeBlock {...props} />;
  picture.innerHTML = renderToString(box);
  await frames();
  root = hydrateRoot(picture, box);
  await frames();
}

Object.assign(globalThis, { show, showFromServer });
