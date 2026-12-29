/**
 * NockerlPhotos shows the photos of a message in one strip, all of them equally high. What has no room becomes a thin edge at the side, like
 * in a stack of cards: at the left what has gone by, at the right what is still to come. So one always sees how many there are. Two round
 * buttons, a trackpad and the arrow keys move the strip on, and a click makes a photo as large as the window.
 *
 * Where each photo stands is in photoPlaces.ts, and Android has the same lines. While the strip moves, the places are written by hand, because
 * React does not have to know of each step. One photo alone keeps its shape and does not move.
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import type { ComposeContract } from '../compose-contract.js';
import { BETWEEN, hiddenAt, mostOf, onward, PHOTO_HIGH, places, roomFor, stopAt, type PhotoRoom } from '../photoPlaces.js';
import type { NockerlPhoto } from '../photo.js';
import { hasRing } from '../opening.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlSkeleton } from '../primitives/Skeleton.js';
import { isStill, play, pull, rises, wantsLessMotion, type Spring } from '../spring.js';
import { NockerlPhotoViewer } from './PhotoViewer.js';

export interface NockerlPhotosProps {
  /** The photos, from the first to the last. */
  photos: NockerlPhoto[];
  /** Called with the `id` of a photo when somebody clicks on it. Without it, the photo opens as large as the window. */
  onOpen?: ((id: string) => void) | undefined;
  /** Called with the `id` of a photo that could not be loaded, when somebody wants to try it again. Its `content` is created once more by itself, so an `<img>` loads again. */
  onRetry?: ((id: string) => void) | undefined;
  /** Extra class on the strip. */
  className?: string | undefined;
}

/** The place of a photo that is no longer stored. */
const GONE_ROOM: PhotoRoom = { width: 120, height: PHOTO_HIGH, photo: { width: 120, height: PHOTO_HIGH } };
const MOVES: Spring = { stiffness: 210, damping: 1 };
/** So long after a click one can click on a button that has just gone. */
const STAYS_FOR = 1000;
/** So long after the last movement of a trackpad the strip comes to rest with a whole photo at its left end. */
const RESTS_AFTER = 160;

export const NOCKERL_PHOTOS_STYLES = `
.nk-photos { position: relative; min-width: 0; }
.nk-photos--strip { height: ${PHOTO_HIGH}px; }
/* So wide it wants to be, as many photos in a line as there is room for. So a message is as wide as its photos, and never wider than it may be. */
.nk-photos__room { height: 100%; overflow: hidden; font-size: 0; line-height: 0; visibility: hidden; }
.nk-photos__room > i { display: inline-block; height: 1px; vertical-align: top; }
/* One sees its ground only around a photo that is very wide or very narrow. */
.nk-photos__one { all: unset; box-sizing: border-box; display: block; overflow: hidden; border-radius: calc(var(--space-2) + var(--space-0-5)); background: color-mix(in srgb, var(--color-on-card) 5%, transparent); cursor: zoom-in; }
.nk-photos--strip > .nk-photos__one { position: absolute; top: 0; height: 100%; }
/* On a page from a server, nobody knows the room yet. */
.nk-photos--strip:not([data-placed]) > button { visibility: hidden; }
.nk-photos--alone > .nk-photos__one { position: relative; max-width: 100%; }
/* A thin light edge, so that a dark photo is seen on a dark ground. */
.nk-photos__one::after { content: ""; box-sizing: border-box; position: absolute; inset: 0; border: var(--space-px) solid color-mix(in srgb, var(--color-on-card) 22%, transparent); border-radius: inherit; pointer-events: none; }
.nk-photos__one:focus-visible::after { border: var(--space-0-5) solid var(--color-accent-primary); }
.nk-photos__whole { position: absolute; }
.nk-photos__whole > * { display: block; width: 100%; height: 100%; max-width: none; margin: 0; object-fit: cover; }
.nk-photos__whole > .nk-photos__loading { position: absolute; inset: 0; border-radius: 0; }
.nk-photos__gone { container: nk-photos-gone / size; box-sizing: border-box; display: grid; place-content: center; width: 100%; height: 100%; padding: var(--space-1); color: var(--color-on-card-muted);
  font: var(--font-weight-label) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); text-align: center; }
.nk-photos__says { display: grid; justify-items: center; gap: var(--space-2); }
.nk-photos__says svg { display: block; width: var(--icon-xl); height: var(--icon-xl); }
.nk-photos__one--gone { cursor: default; }
/* One that could not be loaded is a button all over, and what it does is brighter than what has happened. */
.nk-photos__one--failed { cursor: pointer; }
.nk-photos__one--failed .nk-photos__says svg { color: var(--color-on-card); }
.nk-photos__again { display: block; margin-top: var(--space-1); color: var(--color-accent-primary); }
.nk-photos__one--failed:hover .nk-photos__again { color: var(--color-accent-primary-hi); }
/* A narrow one, like the picture of a phone, has only room for what has happened, and the sign says the rest. In a low one, the words stand beside the sign. */
@container nk-photos-gone (width < 5rem) { .nk-photos__again { display: none; } }
@container nk-photos-gone (height < 5rem) { .nk-photos__says { grid-auto-flow: column; align-items: center; text-align: start; } }
.nk-photos__more { all: unset; box-sizing: border-box; position: absolute; z-index: 1; top: calc(50% - var(--space-4)); display: flex; align-items: center; gap: calc(var(--space-0-5) + var(--space-px)); height: var(--space-8); padding: 0 calc(var(--space-2) + var(--space-px)) 0 calc(var(--space-3) - var(--space-px)); border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: var(--radius-pill);
  background: var(--color-chrome-surface); color: var(--color-on-chrome); font: var(--font-weight-label) calc(var(--font-size-12) + var(--space-px))/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); cursor: pointer; }
/* A finger needs 48. */
.nk-photos__more::before { content: ""; position: absolute; inset: calc(-1 * var(--space-2) - var(--space-0-5)) calc(-1 * var(--space-1)); }
.nk-photos__more--before { left: calc(-1 * var(--space-1)); padding: 0 calc(var(--space-3) - var(--space-px)) 0 calc(var(--space-2) + var(--space-px)); }
.nk-photos__more--after { right: calc(-1 * var(--space-1)); }
/* At the end of the strip there is none. */
.nk-photos:not([data-goes]) > .nk-photos__more[data-end] { visibility: hidden; }
.nk-photos__more svg { display: block; width: var(--icon-md); height: var(--icon-md); }
`;

// Lucide: rotate-cw.
const AGAIN = <NockerlIcon path="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5" />;
// Lucide: image-off.
const GONE = <NockerlIcon path="M2 2l20 20M10.4 10.4a2 2 0 1 1-2.8-2.8M13.5 13.5 6 21M18 12l3 3M3.6 3.6A2 2 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.5 0 1-.2 1.4-.6M21 15V5a2 2 0 0 0-2-2H9" />;

/** What a photo has said about itself: that it is still on its way, how large it is, or that it cannot be loaded. */
type Learned = { width: number; height: number } | 'loading' | 'failed';

/** The pictures tell when they are there. Those events do not rise up, so they are caught on their way down. `again` forgets what one has said and creates it once more, and `tries` says how often. */
function useLearned(strip: RefObject<HTMLElement | null>, photos: NockerlPhoto[]) {
  const [learned, setLearned] = useState(new Map<string, Learned>());
  const [tries, setTries] = useState(new Map<string, number>());
  /** The ones that somebody has tried again, until they say how it went. */
  const waits = useRef(new Set<string>());
  const again = (id: string): void => {
    waits.current.add(id);
    setLearned((all) => new Map([...all].filter(([one]) => one !== id)));
    setTries((all) => new Map(all).set(id, (all.get(id) ?? 0) + 1));
  };
  const ids = photos.map(({ id }) => id).join(' ');
  useLayoutEffect(() => {
    const box = strip.current;
    if (!box) return;
    const learn = (picture: EventTarget | null): void => {
      if (!(picture instanceof HTMLImageElement)) return;
      const id = picture.closest<HTMLElement>('[data-photo]')?.dataset['photo'];
      if (id === undefined) return;
      const { complete, naturalWidth: width, naturalHeight: height } = picture;
      setLearned((all) => new Map(all).set(id, width > 0 ? { width, height } : complete ? 'failed' : 'loading'));
    };
    const hear = (event: Event): void => learn(event.target);
    for (const name of ['load', 'error']) box.addEventListener(name, hear, true);
    // Some of them may have been quicker than this part.
    box.querySelectorAll('img').forEach(learn);
    return () => {
      for (const name of ['load', 'error']) box.removeEventListener(name, hear, true);
    };
  }, [strip, ids, tries]);

  // Whoever has tried it again and does not see it hears that it has not worked.
  const announce = useAnnounce();
  useEffect(() => {
    for (const { id, alt } of photos) if (learned.get(id) === 'failed' && waits.current.delete(id)) announce(`${alt}: not loaded`);
  }, [announce, learned, photos]);
  return { learned, tries, again };
}

interface Shape {
  /** In pixels, as soon as anybody knows it. */
  size: { width: number; height: number } | undefined;
  room: PhotoRoom;
  isGone: boolean;
  hasFailed: boolean;
  isLoading: boolean;
}

function shapeOf({ width, height, ...photo }: NockerlPhoto, learned: Learned | undefined, isAlone: boolean): Shape {
  const size = width && height ? { width, height } : typeof learned === 'object' ? learned : undefined;
  const isGone = !!photo.isGone;
  const hasFailed = !isGone && (!!photo.hasFailed || learned === 'failed');
  // One that can still arrive keeps the place that it has then, and says in all of it that it has not.
  const room = isGone ? GONE_ROOM : roomFor(size ?? { width: PHOTO_HIGH, height: PHOTO_HIGH }, isAlone);
  return { size, room: hasFailed ? { ...room, photo: room } : room, isGone, hasFailed, isLoading: learned === 'loading' };
}

/** How the place of a photo looks, and what a screen reader hears about it. */
const lookOf = ({ isGone, hasFailed }: Shape): string => ['nk-photos__one', isGone && 'nk-photos__one--gone', hasFailed && 'nk-photos__one--failed'].filter(Boolean).join(' ');
const saidOf = ({ alt }: NockerlPhoto, { isGone, hasFailed }: Shape): string => (isGone ? `${alt}, no longer stored` : hasFailed ? `${alt}, not loaded, try again` : alt);

/** What stands in the place of one photo. */
function Whole({ photo, shape, tries }: { photo: NockerlPhoto; shape: Shape; tries: number }) {
  if (shape.isGone)
    return (
      <span className="nk-photos__gone">
        <span className="nk-photos__says">
          {GONE}
          No longer stored
        </span>
      </span>
    );
  if (shape.hasFailed)
    return (
      <span className="nk-photos__gone">
        <span className="nk-photos__says">
          {AGAIN}
          <span>
            Not loaded
            <span className="nk-photos__again">Try again</span>
          </span>
        </span>
      </span>
    );
  return (
    <>
      <Fragment key={tries}>{photo.content}</Fragment>
      {shape.isLoading && <NockerlSkeleton shape="thumb" className="nk-photos__loading" width="100%" height="100%" />}
    </>
  );
}

/** Moves the strip. `goTo` is for a button and the keyboard, and `push` for a trackpad. */
function useMoving(strip: RefObject<HTMLDivElement | null>, widths: number[]) {
  const moving = useRef({ at: 0, speed: 0, to: 0, room: 0 });
  const stop = useRef<(() => void) | undefined>(undefined);
  const [hidden, setHidden] = useState({ before: 0, after: 0 });
  const all = widths.join();

  const draw = useCallback(() => {
    const [box, sizes] = [strip.current!, all.split(',').map(Number)];
    const { at, room } = moving.current;
    const pieces = [...box.querySelectorAll<HTMLElement>('.nk-photos__one')];
    places(sizes, room, at).forEach(({ from, to, shift }, i) => {
      const piece = pieces[i]!;
      Object.assign(piece.style, { left: `${from}px`, width: `${to - from}px` });
      (piece.firstElementChild as HTMLElement).style.transform = shift ? `translateX(${shift}px)` : '';
    });
    const most = mostOf(sizes, room);
    const shown = { before: rises(at, 2, 30), after: rises(most - at, 2, 30) };
    for (const [side, part] of Object.entries(shown)) {
      const button = box.querySelector<HTMLElement>(`.nk-photos__more--${side}`)!;
      button.style.opacity = `${part}`;
      button.toggleAttribute('data-end', part === 0);
    }
    box.dataset['placed'] = '';
    const next = hiddenAt(sizes, room, at);
    setHidden((was) => (was.before === next.before && was.after === next.after ? was : next));
  }, [all, strip]);

  const goTo = useCallback(
    (to: number, atOnce = false) => {
      const now = moving.current;
      now.to = to;
      stop.current?.();
      stop.current = undefined;
      if (atOnce || wantsLessMotion()) {
        Object.assign(now, { at: to, speed: 0 });
        return draw();
      }
      stop.current = play(
        () => {
          pull(now, to, MOVES);
          return isStill(now, to, 1);
        },
        draw,
        () => goTo(to, true),
      );
    },
    [draw],
  );
  useEffect(() => () => stop.current?.(), []);

  // The room changes with the window. What stood at the left end stays there, as far as it can.
  useLayoutEffect(() => {
    const box = strip.current!;
    const look = (): void => {
      moving.current.room = box.clientWidth;
      goTo(Math.min(moving.current.to, mostOf(all.split(',').map(Number), box.clientWidth)), true);
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [all, goTo, strip]);

  return { hidden, goTo, moving };
}

interface AloneProps extends Pick<StripProps, 'strip' | 'className' | 'tries' | 'onOpen'> {
  photo: NockerlPhoto;
  shape: Shape;
}

/** One alone keeps its shape and does not move. */
function Alone({ strip, photo, shape, className, tries, onOpen }: AloneProps) {
  const { room, isGone } = shape;
  // In parts of its place, because that gets smaller in a very narrow message.
  const part = (one: number, all: number): string => `${(100 * one) / all}%`;
  const middle: CSSProperties = { left: part((room.width - room.photo.width) / 2, room.width), top: part((room.height - room.photo.height) / 2, room.height), width: part(room.photo.width, room.width), height: part(room.photo.height, room.height) };
  return (
    <div ref={strip} className={className}>
      <button type="button" className={lookOf(shape)} data-photo={photo.id} style={{ width: room.width, aspectRatio: `${room.width} / ${room.height}` }} aria-label={saidOf(photo, shape)} disabled={isGone} onClick={() => onOpen(photo.id)}>
        <span className="nk-photos__whole" data-whole="" style={middle}>
          <Whole photo={photo} shape={shape} tries={tries.get(photo.id) ?? 0} />
        </span>
      </button>
      <ComponentStyles name="photos" css={NOCKERL_PHOTOS_STYLES} />
    </div>
  );
}

interface StripProps {
  strip: RefObject<HTMLDivElement | null>;
  photos: NockerlPhoto[];
  shapes: Shape[];
  className: string;
  /** The one that is as large as the window right now. */
  large: string | undefined;
  /** How often somebody has tried to load each one again. */
  tries: Map<string, number>;
  /** Called for a click on any photo that is still stored. */
  onOpen: (id: string) => void;
}

function Strip({ strip, photos, shapes, className, large, tries, onOpen }: StripProps) {
  const widths = shapes.map(({ room }) => room.width);
  const { hidden, goTo, moving } = useMoving(strip, widths);
  // Whoever clicks a few times to get to the end must not open the photo below the button with the last click. So for a moment it is still there, and only nobody sees it.
  const goes = useRef(0);
  useEffect(() => () => window.clearTimeout(goes.current), []);
  const go = (way: 1 | -1): void => {
    const box = strip.current!;
    window.clearTimeout(goes.current);
    box.dataset['goes'] = '';
    goes.current = window.setTimeout(() => delete box.dataset['goes'], STAYS_FOR);
    goTo(onward(widths, moving.current.room, moving.current.to, way));
  };

  // The keyboard stops here once, and the arrow keys lead from one photo to the next.
  const [reached, setReached] = useState(0);
  const at = Math.min(reached, photos.length - 1);
  /** Brings a photo into view. */
  const show = (i: number, atOnce = false): void => {
    const { room, to } = moving.current;
    const place = places(widths, room, to)[i]!;
    if (place.to - place.from < Math.min(widths[i]!, room / 2) - 1) goTo(stopAt(widths, room, i), atOnce);
  };
  // In the moment in which the large photo goes back, nobody sees the strip yet. It brings the place of the photo into view, so that it does not end at an edge.
  const wasLarge = useRef(large);
  useLayoutEffect(() => {
    const i = photos.findIndex(({ id }) => id === wasLarge.current);
    wasLarge.current = large;
    if (large === undefined && i >= 0) show(i, true);
  });
  /** With the keyboard, the strip goes along. With the mouse it stands still, or the photo would be gone from under it before the click is over. */
  const reach = (one: HTMLElement, i: number): void => {
    setReached(i);
    if (hasRing(one)) show(i);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: photos.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    strip.current!.querySelectorAll<HTMLElement>('.nk-photos__one')[Math.min(Math.max(next, 0), photos.length - 1)]!.focus({ preventScroll: true });
  };

  // A trackpad moves it directly. The browser would take the same movement for "one page back".
  const latest = useRef({ widths, goTo });
  useEffect(() => void (latest.current = { widths, goTo }));
  useEffect(() => {
    const box = strip.current!;
    let rests = 0;
    const onWheel = (event: WheelEvent): void => {
      const { widths: sizes, goTo: move } = latest.current;
      const { at: now, room } = moving.current;
      const most = mostOf(sizes, room);
      const by = event.shiftKey ? event.deltaX || event.deltaY : event.deltaX;
      if (most === 0 || event.ctrlKey || Math.abs(by) < (event.shiftKey ? 0 : Math.abs(event.deltaY))) return;
      event.preventDefault();
      move(Math.min(most, Math.max(0, now + by)), true);
      window.clearTimeout(rests);
      rests = window.setTimeout(() => {
        const stops = sizes.map((_, i) => stopAt(sizes, room, i));
        const near = (stop: number): number => Math.abs(stop - moving.current.at);
        move(stops.reduce((best, stop) => (near(stop) < near(best) ? stop : best)));
      }, RESTS_AFTER);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      box.removeEventListener('wheel', onWheel);
      window.clearTimeout(rests);
    };
  }, [moving, strip]);

  const more = (side: 'before' | 'after') => (
    // The arrow keys do the same for whoever has no mouse.
    <button type="button" className={`nk-photos__more nk-photos__more--${side}`} tabIndex={-1} aria-label={`${hidden[side]} more ${side === 'before' ? 'before these' : 'after these'}`} onClick={() => go(side === 'before' ? -1 : 1)}>
      {side === 'before' && <NockerlIcon name="chevronLeft" />}
      {hidden[side]}
      {side === 'after' && <NockerlIcon name="chevronRight" />}
    </button>
  );
  return (
    <div ref={strip} className={className} role="group" aria-label={`${photos.length} photos`}>
      <div className="nk-photos__room" aria-hidden="true">
        {widths.map((width, i) => (
          <i key={photos[i]!.id} style={{ width: i ? width + BETWEEN : width }} />
        ))}
      </div>
      {photos.map((photo, i) => {
        const shape = shapes[i]!;
        const { width, height, photo: size } = shape.room;
        const name = `${saidOf(photo, shape)}, ${i + 1} of ${photos.length}`;
        return (
          <button key={photo.id} type="button" className={lookOf(shape)} data-photo={photo.id} tabIndex={i === at ? 0 : -1} aria-label={name} aria-disabled={shape.isGone || undefined}
            onFocus={(event) => reach(event.currentTarget, i)} onKeyDown={onKeyDown} onClick={() => !shape.isGone && onOpen(photo.id)}>
            <span className="nk-photos__whole" data-whole="" style={{ left: (width - size.width) / 2, top: (height - size.height) / 2, ...size }}>
              <Whole photo={photo} shape={shape} tries={tries.get(photo.id) ?? 0} />
            </span>
          </button>
        );
      })}
      {more('before')}
      {more('after')}
      <ComponentStyles name="photos" css={NOCKERL_PHOTOS_STYLES} />
    </div>
  );
}

/**
 * The photos of a message.
 *
 * @example
 * <NockerlPhotos photos={[{ id: 'a', alt: 'The new page', width: 390, height: 844, content: <img src={address} alt="" /> }]} />
 */
export function NockerlPhotos({ photos, onOpen, onRetry, className }: NockerlPhotosProps) {
  const strip = useRef<HTMLDivElement>(null);
  const { learned, tries, again } = useLearned(strip, photos);
  const isAlone = photos.length === 1;
  const shapes = useMemo(() => photos.map((photo) => shapeOf(photo, learned.get(photo.id), isAlone)), [photos, learned, isAlone]);
  const [large, setLarge] = useState<string>();
  const open = (id: string): void => {
    if (!shapes[photos.findIndex((photo) => photo.id === id)]?.hasFailed) return (onOpen ?? setLarge)(id);
    again(id);
    onRetry?.(id);
  };
  const placeOf = useCallback((id: string) => [...strip.current!.querySelectorAll<HTMLElement>('.nk-photos__one')].find((one) => one.dataset['photo'] === id), []);
  // A photo that says nothing about its size has told it by now.
  const sized = photos.map((photo, i) => ({ ...photo, ...shapes[i]!.size })).filter((_, i) => !shapes[i]!.isGone && !shapes[i]!.hasFailed);
  const [first] = photos;
  if (!first) return null;
  const names = ['nk-photos', isAlone ? 'nk-photos--alone' : 'nk-photos--strip', className].filter(Boolean).join(' ');
  return (
    <>
      {isAlone ? <Alone strip={strip} photo={first} shape={shapes[0]!} className={names} tries={tries} onOpen={open} /> : <Strip strip={strip} photos={photos} shapes={shapes} className={names} large={large} tries={tries} onOpen={open} />}
      <NockerlPhotoViewer photos={sized} shown={large} onShow={setLarge} onDismiss={() => setLarge(undefined)} placeOf={placeOf} />
    </>
  );
}

/** LEAF: photos in a strip. OWNS button: each photo is one, and so are the two that move the strip. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlPhotos;
