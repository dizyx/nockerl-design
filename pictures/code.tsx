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

/** A whole file in a place of 660. The answer is what one sees in the first picture, before the browser has drawn anything. With `later`, the place is not shown at first, and the answer is what one sees a moment after that. */
async function showPage(props: NockerlCodeBlockProps, key: string, later = false): Promise<{ top: number; high: number; marked: string | undefined; rows: number; colored: number; down: number } | undefined> {
  await fonts;
  flushSync(() =>
    root.render(
      <div key={key} id="place" style={{ height: 660, display: later ? 'none' : 'block' }}>
        <NockerlCodeBlock size="page" {...props} />
      </div>,
    ),
  );
  if (later) {
    await frames();
    document.getElementById('place')!.style.display = 'block';
    await frames();
  }
  const box = document.querySelector('.nk-code__scroll')!;
  const place = box.getBoundingClientRect();
  const seen = [...box.querySelectorAll<HTMLElement>('.nk-code__row')].filter((row) => row.getBoundingClientRect().bottom > place.top && row.getBoundingClientRect().top < place.bottom);
  const marked = seen.find((row) => row.matches('.nk-code__row--marked'));
  return {
    top: Math.round((marked?.getBoundingClientRect().top ?? 0) - place.top),
    high: Math.round(place.height),
    marked: marked?.dataset['line'],
    rows: seen.length,
    colored: seen.filter((row) => row.querySelector('.nk-code__keyword')).length,
    down: Math.round(box.scrollTop),
  };
}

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

Object.assign(globalThis, { show, showPage, showFromServer });
