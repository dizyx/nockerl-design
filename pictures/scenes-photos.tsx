/**
 * scenes-photos.tsx: the scenes with the photos of a message, and with one as large as the window. scenes.tsx has all others, and says what a scene is.
 */
import type { Scene } from './scene';
import { NockerlMessage, NockerlPhotos, NockerlPhotoViewer, type NockerlPhoto } from '../packages/react/src/index';

const COLORS = ['#818cf8', '#34d399', '#fb923c', '#f472b6', '#22d3ee'];
/** A phone or a window, with a darker upper part, so that one sees whether it is moved or cut off. */
const drawn = (i: number, width: number, height: number, ground = '#101215'): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${ground}"/><rect x="${width * 0.1}" y="${height * 0.08}" width="${width * 0.4}" height="${height * 0.05}" rx="9" fill="${COLORS[i % 5]}"/><rect x="${width * 0.1}" y="${height * 0.2}" width="${width * 0.8}" height="${height * 0.7}" rx="24" fill="${COLORS[i % 5]}" opacity=".3"/></svg>`)}`;
const PHONE = [390, 844] as const;
const WINDOW = [1280, 800] as const;
const LONG = [1080, 6000] as const;
const LINE = [1200, 90] as const;
const SQUARE = [800, 800] as const;
const photo = (i: number, [width, height]: readonly [number, number], more: Partial<NockerlPhoto> = {}, ground?: string): NockerlPhoto => ({ id: `${i}`, alt: `Photo ${i + 1}`, width, height, content: <img src={drawn(i, width, height, ground)} alt="" />, ...more });
const TEN = [PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE].map((size, i) => photo(i, size, {}, i % 3 === 1 ? '#f4f5f7' : undefined));

const photos: Scene = {
  name: 'photos',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={TEN} />}>
        Ten of them.
      </NockerlMessage>
      <NockerlMessage from="agent" media={<NockerlPhotos photos={TEN.slice(0, 3)} />}>
        Three, with room for all of them.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(1, WINDOW)]} />}>
        One of a window.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(2, PHONE)]} />} />
      <NockerlMessage from="agent" media={<NockerlPhotos photos={[photo(3, PHONE), photo(4, WINDOW, { isGone: true }), photo(5, PHONE)]} />}>
        One is no longer stored.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(3, PHONE), photo(4, SQUARE, { hasFailed: true }), photo(5, SQUARE, { isGone: true })]} />}>
        The roof, the pump and the tank.
      </NockerlMessage>
      <NockerlMessage from="agent" media={<NockerlPhotos photos={[photo(3, PHONE, { hasFailed: true }), photo(4, PHONE, { hasFailed: true }), photo(5, LONG, { hasFailed: true })]} />}>
        Narrow ones that have not loaded.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(9, LINE, { hasFailed: true })]} />} />
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(6, LONG), photo(7, LINE), photo(8, PHONE)]} />}>
        A long page and a line of text keep their shape.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={[photo(9, LINE)]} />} />
    </div>
  ),
};

const nothing = (): void => undefined;
const viewer: Scene = {
  name: 'photo-viewer',
  widths: [411, 850],
  on: 'chat',
  // Its buttons fade after a while, and the mouse brings them back.
  mouse: '.nk-view__photo:not([aria-hidden])',
  show: () => (
    <div style={{ height: 'calc(100vh - 16px)' }}>
      <NockerlMessage from="agent">The page behind it.</NockerlMessage>
      <NockerlPhotoViewer photos={TEN} shown="4" onShow={nothing} onDismiss={nothing} />
    </div>
  ),
};

export const PHOTOS: Scene[] = [photos, viewer];
