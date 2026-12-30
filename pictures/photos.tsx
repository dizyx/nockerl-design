/**
 * photos.tsx: a chat with photos in a message, for photos.browser.ts. Each photo is drawn, and its color says which one it is.
 */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlMessage, NockerlPhotos, NockerlPhotoViewer, type NockerlPhoto } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';

/** One photo in a test. `src` is another address than the one of the drawing. */
export interface Drawn {
  width: number;
  height: number;
  /** The app does not know its size. */
  isUnknown?: boolean;
  isGone?: boolean;
  hasFailed?: boolean;
  src?: string;
}
/** The color of the photo at one place, from 0 on. In its middle it is white, and its left half is darker. */
export const colorOf = (i: number): string => `rgb(${40 + i * 20}, ${220 - i * 20}, 90)`;
const draw = (i: number, { width, height }: Drawn): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${colorOf(i)}"/><rect width="${width / 2}" height="${height}" opacity=".3"/></svg>`)}`;
const called: string[] = [];
// A test makes up its fingers, with the numbers from 90 on. The browser holds only real ones.
const { setPointerCapture } = Element.prototype;
Element.prototype.setPointerCapture = function (id) {
  if (id < 90) setPointerCapture.call(this, id);
};
let shown = 0;

const photosOf = (all: Drawn[]): NockerlPhoto[] =>
  all.map((one, i) => ({ id: `p${i}`, alt: `Photo ${i + 1}`, ...(one.isUnknown ? {} : { width: one.width, height: one.height }), isGone: one.isGone, hasFailed: one.hasFailed, content: <img src={one.src ?? draw(i, one)} alt="" /> }));

/** A photo that stands nowhere else on the page. */
function Alone({ photos }: { photos: NockerlPhoto[] }) {
  const [at, setAt] = useState<string>();
  return (
    <div>
      <button type="button" onClick={() => setAt('p0')}>
        Show it
      </button>
      <NockerlPhotoViewer photos={photos} shown={at} onShow={setAt} onDismiss={() => setAt(undefined)} />
    </div>
  );
}
async function showAlone(photos: Drawn[]): Promise<void> {
  await fonts;
  shown++;
  flushSync(() => root.render(<Alone key={shown} photos={photosOf(photos)} />));
}

/** The same chat once more. `words` come behind the address of each picture. */
let another = (_words: string): void => {};
async function show(photos: Drawn[], ownViewer = false): Promise<void> {
  await fonts;
  shown++;
  called.length = 0;
  another = (words) => render(photosOf(photos.map((one) => ({ ...one, ...(one.src ? { src: `${one.src}${words}` } : {}) }))), ownViewer);
  another('');
}
function render(all: NockerlPhoto[], ownViewer: boolean): void {
  flushSync(() =>
    root.render(
      <div key={shown} style={{ minHeight: '150vh', paddingTop: 40 }}>
        <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={all} onOpen={ownViewer ? (id) => void called.push(id) : undefined} onRetry={(id) => void called.push(`again ${id}`)} />}>
          Look at them.
        </NockerlMessage>
        <button type="button">Behind it</button>
      </div>,
    ),
  );
}
Object.assign(globalThis, { show, showAlone, another: (words: string) => another(words), called });
