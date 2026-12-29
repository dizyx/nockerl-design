/**
 * NockerlPhotoViewer shows one photo as large as the window. It grows out of its place on the page, and goes back into it. In between, the arrows
 * and a swipe lead to the next one, and one can go closer.
 *
 * NockerlPhotos opens it by itself. It is for an app that has a photo somewhere else. It is dark in both themes, because a photo looks best like
 * that. usePhotoLook.ts moves it, usePhotoHands.ts has the mouse and the fingers, and here are the parts, the focus and the keys.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useAnnounce } from '../announce.js';
import { AboveAll } from '../behaviors/Above.js';
import { usePhotoHands } from '../behaviors/usePhotoHands.js';
import { APART, usePhotoLook, type Shown } from '../behaviors/usePhotoLook.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { awake } from '../layers.js';
import { hasRing } from '../opening.js';
import type { NockerlPhoto } from '../photo.js';
import { FAR, type Room } from '../photoZoom.js';
import { NockerlIcon } from '../primitives/Icon.js';

export interface NockerlPhotoViewerProps {
  /** All photos that somebody can go to from here. */
  photos: NockerlPhoto[];
  /** The `id` of the one that is shown. Without it, the viewer is closed. */
  shown: string | undefined;
  /** Called with the `id` of the next one, when somebody goes on. */
  onShow: (id: string) => void;
  /** Called when somebody closes it: with the cross, with Escape, or by pulling the photo down. */
  onDismiss: () => void;
  /** Where a photo stands on the page. It grows out of there and goes back to it, and the place is empty meanwhile. Without it, the photo only comes and goes in the middle. */
  placeOf?: ((id: string) => HTMLElement | null | undefined) | undefined;
}

/** So long without a movement of the mouse or a touch, and the buttons fade. */
const QUIET_AFTER = 3000;

export const NOCKERL_PHOTO_VIEWER_STYLES = `
.nk-view { position: absolute; inset: 0; overflow: hidden; outline: 0; color: var(--color-on-chrome); font-family: var(--font-family-sans); touch-action: none; user-select: none; -webkit-user-select: none; }
.nk-view__ground { position: absolute; inset: 0; background: color-mix(in srgb, var(--color-chrome-surface) 25%, var(--color-core-black)); opacity: 0; }
.nk-view__photo { position: absolute; top: 0; left: 0; overflow: hidden; }
.nk-view__whole { position: absolute; top: 0; left: 0; transform-origin: 0 0; cursor: zoom-in; }
.nk-view__whole[data-near] { cursor: grab; }
.nk-view__whole > * { display: block; width: 100%; height: 100%; max-width: none; margin: 0; object-fit: cover; pointer-events: none; }
.nk-view__tools { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
.nk-view__tools > .nk-view__float { pointer-events: auto; transition: opacity .3s var(--motion-easing-standard); }
.nk-view__tools[data-quiet] > :not(:focus-within, :focus-visible) { opacity: 0; }
.nk-view__button { all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer; }
.nk-view__button:focus-visible { outline: var(--space-0-5) solid var(--color-on-chrome); outline-offset: var(--space-0-5); }
.nk-view__button:disabled { opacity: .35; cursor: default; }
.nk-view__button svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-view__float.nk-view__float { position: absolute; box-sizing: border-box; border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--color-chrome-surface) 92%, transparent); }
.nk-view__float.nk-view__close { top: var(--space-3); right: var(--space-3); width: calc(var(--space-10) + var(--space-1)); height: calc(var(--space-10) + var(--space-1)); }
.nk-view__float.nk-view__place { bottom: calc(var(--space-3) + var(--space-0-5)); left: 50%; transform: translateX(-50%); display: flex; align-items: center; height: calc(var(--space-8) + var(--space-1)); font: var(--font-weight-label) calc(var(--font-size-12) + var(--space-px))/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); white-space: nowrap; }
.nk-view__place .nk-view__button { width: var(--space-10); height: var(--space-12); }
@media (prefers-reduced-motion: reduce) { .nk-view__tools > .nk-view__float { transition: none; } }
`;

/**
 * One photo as large as the window.
 *
 * @example
 * <NockerlPhotoViewer photos={photos} shown={shown} onShow={setShown} onDismiss={() => setShown(undefined)} />
 */
export function NockerlPhotoViewer({ photos, shown, onShow, onDismiss, placeOf }: NockerlPhotoViewerProps) {
  // It is still there while it goes back to its place.
  const [there, setThere] = useState(shown);
  if (shown !== undefined && shown !== there) setThere(shown);
  if (there === undefined || !photos.some(({ id }) => id === there)) return null;
  return <Viewer photos={photos} there={there} isOpen={shown !== undefined} onShow={onShow} onDismiss={onDismiss} placeOf={placeOf} onGone={() => setThere(undefined)} />;
}

interface ViewerProps extends Omit<NockerlPhotoViewerProps, 'shown'> {
  there: string;
  isOpen: boolean;
  onGone: () => void;
}

function Viewer({ photos, there, isOpen, onShow, onDismiss, placeOf, onGone }: ViewerProps) {
  const layer = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const at = photos.findIndex(({ id }) => id === there);
  const near = photos.map((photo, i) => ({ photo, offset: i - at })).filter(({ offset }) => Math.abs(offset) <= 1);
  const latest = useRef({ photos, near, placeOf, onGone });
  useLayoutEffect(() => void (latest.current = { photos, near, placeOf, onGone }));

  const onStage = useRef<Shown[]>([]);
  onStage.current = near.map(({ photo, offset }) => ({ id: photo.id, offset }));
  const place = useCallback((id: string) => latest.current.placeOf?.(id), []);
  /** How many pixels a photo has. When nobody has said it, its picture knows. */
  const sizeOf = useCallback((id: string): Room => {
    const { width, height } = latest.current.photos.find((one) => one.id === id) ?? {};
    if (width && height) return { width, height };
    const picture = [...(stage.current?.querySelectorAll<HTMLElement>('.nk-view__photo') ?? [])].find((one) => one.dataset['photo'] === id)?.querySelector('img');
    return picture?.naturalWidth ? { width: picture.naturalWidth, height: picture.naturalHeight } : { width: 1000, height: 1000 };
  }, []);
  const photo = usePhotoLook(stage, onStage, sizeOf, place);
  const { draw, settle, take } = photo;

  // The place on the page is empty while its photo is large.
  const emptied = useRef<HTMLElement | null>(null);
  const empty = useCallback((next: HTMLElement | null | undefined): void => {
    if (emptied.current) emptied.current.style.visibility = '';
    emptied.current = next ?? null;
    if (next) next.style.visibility = 'hidden';
  }, []);

  /** Where the focus was. It goes back to the place of the photo, and to this one when the photo has none. */
  const opener = useRef<HTMLElement | null>(null);
  const before = useRef<{ at: number; isOpen: boolean } | undefined>(undefined);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { at, isOpen };
    if (isOpen) empty(place(there));
    if (was?.isOpen === isOpen && was.at === at) return draw();
    // Another one: it stands where the next one stood, and comes from there.
    if (was && was.at !== at) {
      const now = take();
      now.side.at += Math.sign(at - was.at) * (stage.current!.clientWidth + APART);
      Object.assign(now, { zoom: FAR, from: FAR });
    }
    if (isOpen) return settle(1);
    settle(0, () => {
      const [back, focused] = [emptied.current ?? opener.current, document.activeElement];
      empty(null);
      if (!focused || focused === document.body || layer.current?.contains(focused)) back?.focus({ preventScroll: true });
      latest.current.onGone();
    });
  });
  // Taken away in the middle. In its strict mode, React does that once at the beginning, and then all of it has to begin again.
  useLayoutEffect(
    () => () => {
      before.current = undefined;
      empty(null);
    },
    [empty],
  );

  const announce = useAnnounce();
  const said = `${photos.length > 1 ? `${at + 1} of ${photos.length}: ` : ''}${photos[at]!.alt}`;
  useEffect(() => {
    if (isOpen) announce(said);
  }, [announce, isOpen, said]);

  // The buttons fade when nobody has done anything for a while.
  const [quiet, setQuiet] = useState(false);
  const rests = useRef(0);
  const wake = useCallback((): void => {
    window.clearTimeout(rests.current);
    setQuiet(false);
    rests.current = window.setTimeout(() => setQuiet(true), QUIET_AFTER);
  }, []);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const focused = document.activeElement as HTMLElement | null;
    if (!layer.current!.contains(focused)) opener.current = focused;
    const isWithKeyboard = hasRing(focused);
    close.current!.focus({ preventScroll: true, focusVisible: isWithKeyboard } as FocusOptions);
    wake();
    return () => window.clearTimeout(rests.current);
  }, [wake]);

  const isThere = (way: 1 | -1): boolean => at + way >= 0 && at + way < photos.length;
  const go = (way: 1 | -1): void => {
    if (isThere(way)) onShow(photos[at + way]!.id);
  };
  const dismiss = (): void => awake(onDismiss);

  const onKeyDown = (event: KeyboardEvent): void => {
    wake();
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key] as 1 | -1 | undefined;
    if (way) {
      event.preventDefault();
      return go(way);
    }
    if (event.key !== 'Tab') return;
    // The keyboard stays among the buttons. Nobody is at one of them after a click on the photo.
    const buttons = [...stage.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    const now = buttons.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    buttons.at(event.shiftKey ? Math.max(now, 0) - 1 : (now + 1) % buttons.length)?.focus();
  };

  const hands = usePhotoHands(stage, photo, { isThere, go, dismiss, pixels: () => sizeOf(there), isQuiet: quiet, wake });

  const arrow = (way: 1 | -1) => (
    <button type="button" className="nk-view__button" aria-label={way === 1 ? 'The next photo' : 'The photo before'} disabled={!isThere(way)} onClick={() => go(way)}>
      <NockerlIcon name={way === 1 ? 'chevronRight' : 'chevronLeft'} />
    </button>
  );
  return (
    <AboveAll layerRef={layer} open={isOpen} onDismiss={onDismiss}>
      {/* A click on the photo takes the focus here, so the arrow keys still work after it. */}
      <div ref={stage} className="nk-view dark" role="dialog" aria-modal="true" aria-label={photos[at]!.alt} tabIndex={-1} onKeyDown={onKeyDown} onLoadCapture={draw} {...hands}>
        <div className="nk-view__ground" />
        {near.map(({ photo }) => (
          <div key={photo.id} className="nk-view__photo" data-photo={photo.id} role="img" aria-label={photo.alt} aria-hidden={photo.id === there ? undefined : true}>
            <div className="nk-view__whole">{photo.content}</div>
          </div>
        ))}
        <div className="nk-view__tools" data-quiet={quiet || undefined}>
          <button ref={close} type="button" className="nk-view__button nk-view__float nk-view__close" aria-label="Close" onClick={dismiss}>
            <NockerlIcon name="x" />
          </button>
          {photos.length > 1 && (
            <div className="nk-view__float nk-view__place">
              {arrow(-1)}
              <span>{`${at + 1} of ${photos.length}`}</span>
              {arrow(1)}
            </div>
          )}
        </div>
        <ComponentStyles name="photo-viewer" css={NOCKERL_PHOTO_VIEWER_STYLES} />
      </div>
    </AboveAll>
  );
}

/** LEAF: a photo and three buttons. OWNS button: they float above a photo and fade, which no other button of ours does. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlPhotoViewer;
