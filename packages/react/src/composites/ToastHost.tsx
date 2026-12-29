/**
 * NockerlToastHost is the place in an app where short messages come up. It stands there once, at the end, and
 * `nockerlToast()` shows a message from anywhere:
 *
 *   <App>
 *     …
 *     <NockerlToastHost />
 *   </App>
 *
 *   nockerlToast({ intent: 'success', message: 'Saved.' });
 *
 * At most three stand on top of each other, the newest farthest from the edge. When a fourth comes, the oldest one goes,
 * and one that waits until somebody closes it goes last.
 *
 * They lie above everything, also above a dialog, and can be closed there. The focus never moves to one by itself. When
 * somebody has closed one, it goes back to where it was. A click in one does not reach the page.
 *
 * The card is `NockerlToast`. It counts down, and waits while somebody points at it or the tab is in the background.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useAnnounce } from '../announce.js';
import { Above } from '../behaviors/Above.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { keepOnTop } from '../layers.js';
import { close, read, readOnServer, setUsual, subscribe, type Shown } from './toasts.js';
import { NockerlToast, type NockerlToastPlace } from './Toast.js';

export interface NockerlToastHostProps {
  /** Where a message comes up that does not say it itself: in the lower right corner, or in the middle at the top. */
  place?: NockerlToastPlace | undefined;
}

export const NOCKERL_TOAST_HOST_STYLES = `
.nk-toasts { box-sizing: border-box; position: absolute; left: var(--space-4); right: var(--space-4); display: flex; gap: var(--space-2); }
.nk-toasts--bottom { bottom: var(--space-4); flex-direction: column-reverse; align-items: flex-end; }
.nk-toasts--top { top: var(--space-4); flex-direction: column; align-items: center; }
/* One slot for each message. When it goes, its height closes, and with it the gap to the next one. */
.nk-toasts__slot { display: grid; grid-template-rows: 1fr; width: 100%; max-width: var(--size-container-lg); transition: grid-template-rows .26s var(--motion-easing-standard), margin .26s var(--motion-easing-standard); }
.nk-toasts__clip { min-height: 0; border-radius: var(--radius-panel); pointer-events: auto; animation: nk-toasts-in .3s var(--motion-easing-standard); }
.nk-toasts__slot--out { grid-template-rows: 0fr; margin-block-end: calc(-1 * var(--space-2)); }
/* Only now, because it would cut off the shadow. */
.nk-toasts__slot--out .nk-toasts__clip { overflow: hidden; opacity: 0; transform: translateX(var(--space-3)); animation: none; transition: opacity .2s, transform .26s var(--motion-easing-standard); }
@keyframes nk-toasts-in { from { opacity: 0; transform: translateY(calc(var(--space-2) + var(--space-0-5))) scale(.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .nk-toasts__slot, .nk-toasts__slot--out .nk-toasts__clip { transition: none; }
  .nk-toasts__clip { animation: none; }
}
`;

function Slot({ shown, say }: { shown: Shown; say: (words: string) => void }) {
  const { key, version, leaves } = shown;
  const { id: _id, place: _place, onAction, ...card } = shown.options;
  const slot = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<Element | null>(null);

  // A new line is only read out in a place that was there before. An error interrupts by itself, and a message that
  // takes the place of another one is in such a place already.
  const speaks = version === 0 && card.intent !== 'error';
  useEffect(() => {
    if (!speaks) return;
    const words = slot.current!.querySelectorAll('.nk-to__title, .nk-to__msg');
    say([...words].map((one) => one.textContent).join('. '));
  }, [speaks, say]);

  /** The focus goes back to where it was. Somebody who was writing can go on. */
  const leave = (): void => {
    const isIn = slot.current!.contains(document.activeElement);
    close(key);
    if (isIn && cameFrom.current instanceof HTMLElement) cameFrom.current.focus({ preventScroll: true });
  };
  return (
    <div
      ref={slot} className={`nk-toasts__slot${leaves ? ' nk-toasts__slot--out' : ''}`} inert={leaves}
      onFocus={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) cameFrom.current = e.relatedTarget; }}
    >
      <div className="nk-toasts__clip">
        <NockerlToast key={version} {...card} onAction={() => { onAction?.(); leave(); }} onClose={leave} />
      </div>
    </div>
  );
}

function Stack({ all, usual, say }: { all: readonly Shown[]; usual: NockerlToastPlace; say: (words: string) => void }) {
  const layerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => keepOnTop(layerRef.current!), []);
  return (
    <Above layerRef={layerRef}>
      {(['bottom', 'top'] as const).map((place) => (
        <div key={place} className={`nk-toasts nk-toasts--${place}`}>
          {all.filter((one) => (one.options.place ?? usual) === place).map((one) => <Slot key={one.key} shown={one} say={say} />)}
        </div>
      ))}
      <ComponentStyles name="toast-host" css={NOCKERL_TOAST_HOST_STYLES} />
    </Above>
  );
}

/** The place for the short messages of an app. See `nockerlToast`. */
export function NockerlToastHost({ place = 'bottom' }: NockerlToastHostProps) {
  const all = useSyncExternalStore(subscribe, read, readOnServer);
  const say = useAnnounce();
  useLayoutEffect(() => setUsual(place), [place]);
  return all.length > 0 && <Stack all={all} usual={place} say={say} />;
}

// It draws its own cards, and takes nothing from outside → a leaf.
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlToastHost;
