/**
 * NockerlAttachmentPopover: the floating cluster of pending-image thumbnails that
 * appears ABOVE the chat pill the moment something is attached, brought up from the
 * Android app (chat/ui/ChatInputBar.kt · PendingImageRow) as design-system truth
 * and rebuilt here as the web mirror of the shipped Compose `NockerlAttachmentPopover`.
 * Canonical truth is the native component; this is 1:1 the same grammar.
 *
 * Each thumbnail is chrome that FLOATS on the same top layer as the input pill (the
 * L3 lift: message cards scroll UNDER it), traced by the WARM agent-family edge that
 * marks it as *dismissable transient chrome*, deliberately distinct from the
 * persistent cyan §2 edge of the pill itself (same --border-width-floating weight,
 * different hue: cyan = a fixed floating layer, warm = floating chrome that goes
 * away). A compact status-error badge overhanging the top-end corner removes it.
 * The row scrolls horizontally when the attachments overflow. The first one comes out from behind the
 * pill, the last one goes back there, and any other one makes room for the rest.
 *
 * This owns only the FRAME (float + warm edge + remove badge); the caller supplies
 * each image as a src URL and handles the actual pick/decode/upload. The app's
 * base64/CDN plumbing composes AROUND this, never inside it.
 *
 * TOKEN-REACTIVE: colors / radius / spacing / border-width are all var(--token);
 * tile geometry rides the space ramp via calc. No backticks in STYLES.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useComesAndGoes } from '../comesAndGoes.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { focusIsLost } from '../opening.js';

export interface NockerlAttachment {
  /** The address of the picture, also a `data:` or a `blob:` address. */
  src: string;
  /** What a screen reader says for it. Without it, its place in the list. */
  alt?: string | undefined;
}

export interface NockerlAttachmentPopoverProps {
  /** The pictures, from the first to the last. */
  attachments: NockerlAttachment[];
  /** Called with the place of the picture that somebody takes away. */
  onRemove: (index: number) => void;
  /** Stops the remove buttons from responding. */
  disabled?: boolean | undefined;
  /** Extra class on the row. */
  className?: string | undefined;
}

// The floating-thumbnail recipe. A 56 box gives the 18 badge room to overhang the 52
// tile's top-end corner; the tile clips to the panel radius, floats at L3 (neutral
// shadow, no glow), and carries the warm agent-family dismissable edge at the shared
// floating-border weight. The remove badge is a real <button> on the status-error fill.
export const NOCKERL_ATTACHMENT_POPOVER_STYLES = `
.nk-ap {
  box-sizing: border-box;
  display: flex; align-items: flex-end; gap: var(--space-2);
  /* SHADOW SAFE-AREA: overflow-x:auto forces the block axis to a
     clip too (CSS spec), which was cutting the tiles' L3 drop shadow at a HARD LINE.
     The clipped shadow fill read as a phantom gray BACKDROP behind the row. The row
     itself is fully transparent (only the tiles are opaque, like the native
     PendingImageRow); give the scrollport enough padding to contain the shadows'
     reach on every side and pull the visual footprint back with negative margins, so
     the shadows render fully soft and the layout rhythm (8/12) is unchanged. */
  padding: var(--space-5);
  margin: calc(var(--space-2) - var(--space-5)) calc(var(--space-3) - var(--space-5));
  overflow-x: auto; scrollbar-width: none;
}
.nk-ap::-webkit-scrollbar { display: none; }
/* the 56 anchor box: bottom-anchored tile + top-end badge overhang. */
.nk-ap__slot { position: relative; flex: 0 0 auto;
  width: calc(var(--space-12) + var(--space-2)); height: calc(var(--space-12) + var(--space-2)); }
/* the 52 image tile: panel radius, L3 float, the WARM dismissable edge. */
.nk-ap__tile {
  box-sizing: border-box;
  position: absolute; left: 0; bottom: 0; display: block;
  width: calc(var(--space-12) + var(--space-1)); height: calc(var(--space-12) + var(--space-1));
  object-fit: cover; border-radius: var(--radius-panel);
  border: var(--border-width-floating) solid var(--color-family-agent);
  box-shadow: ${dropShadow('level3')},
              inset 0 var(--space-px) 0 var(--color-surface-highlight);
  background: var(--color-card-surface1);
}
/* the compact REMOVE badge is a real button overhanging the top-end corner. */
.nk-ap__x {
  position: absolute; top: 0; right: 0; display: inline-flex; align-items: center; justify-content: center;
  width: calc(var(--space-4) + var(--space-0-5)); height: calc(var(--space-4) + var(--space-0-5));
  padding: 0; border: 0; border-radius: var(--radius-pill); cursor: pointer;
  background: var(--color-status-error); color: var(--color-on-accent);
  box-shadow: ${dropShadow('level1')};
  transition: transform .12s var(--motion-easing-standard), filter .12s;
}
/* A finger has 48 for it, mostly on the picture and above it, because the next picture begins right behind it. */
.nk-ap__x::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-2)) calc(-1 * var(--space-4)) calc(-1 * var(--space-5) - var(--space-0-5)); }
.nk-ap__x svg { display: block; width: var(--space-3); height: var(--space-3); }
.nk-ap__x:hover:not(:disabled) { filter: brightness(1.08); transform: scale(1.08); }
.nk-ap__x:active:not(:disabled) { transform: scale(.92); }
.nk-ap__x:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-ap__x:disabled { cursor: default; filter: saturate(.4) brightness(.8); }
@media (prefers-reduced-motion: reduce) { .nk-ap__x { transition: none; } }
`;

// the close glyph: a stroke X on currentColor (the on-accent badge ink).
const IconClose = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

/** With a name of its own, that it keeps as long as it is there. Only its place changes when another one goes. */
type Waiting = NockerlAttachment & { id: string };
const named = (all: NockerlAttachment[]): Waiting[] => all.map((one, i) => ({ ...one, id: `${one.src} ${all.slice(0, i).filter(({ src }) => src === one.src).length}` }));

/**
 * The floating pending-attachments row. Place it directly ABOVE the chat pill (a
 * sibling on the same floating layer), and leave it there without a picture, so that
 * the first one can come and the last one can go. Each tile shows one attachment; its
 * badge removes it. Scrolls horizontally on overflow.
 */
export function NockerlAttachmentPopover({ attachments, onRemove, disabled = false, className }: NockerlAttachmentPopoverProps) {
  const row = useRef<HTMLDivElement>(null);
  const all = useMemo(() => (attachments.length > 0 ? [{ id: 'row', waiting: named(attachments) }] : []), [attachments]);
  const [one] = useComesAndGoes(all, { elements: () => row.current && [row.current] });
  return one ? <Row rowRef={row} waiting={one.item.waiting} onRemove={onRemove} disabled={disabled} className={className} /> : null;
}

interface RowProps extends Omit<NockerlAttachmentPopoverProps, 'attachments'> {
  rowRef: RefObject<HTMLDivElement | null>;
  waiting: Waiting[];
}

function Row({ rowRef, waiting, onRemove, disabled, className }: RowProps) {
  const seen = useComesAndGoes(waiting, { elements: () => rowRef.current?.children, across: true });
  // Whoever takes one away with the keyboard is at the next one then, or at the last one.
  const removed = useRef<number | undefined>(undefined);
  const count = waiting.length;
  useLayoutEffect(() => {
    const place = removed.current;
    removed.current = undefined;
    if (place === undefined || !focusIsLost()) return;
    rowRef.current?.querySelectorAll<HTMLElement>('.nk-ap__slot:not([inert]) > .nk-ap__x')[Math.min(place, count - 1)]?.focus();
  }, [count, rowRef]);

  return (
    <div ref={rowRef} className={['nk-ap', className].filter(Boolean).join(' ')}>
      {seen.map(({ item }) => {
        const i = waiting.indexOf(item);
        const name = item.alt ?? `attachment ${i + 1}`;
        return (
          <span className="nk-ap__slot" key={item.id}>
            <img className="nk-ap__tile" src={item.src} alt={item.alt ?? `Attachment ${i + 1}`} />
            <button
              type="button"
              className="nk-ap__x"
              aria-label={`Remove ${name}`}
              disabled={disabled}
              // Whoever is writing goes on writing.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                if (event.currentTarget === document.activeElement) removed.current = i;
                onRemove(i);
              }}
            >
              {IconClose}
            </button>
          </span>
        );
      })}
      <ComponentStyles name="attachment-popover" css={NOCKERL_ATTACHMENT_POPOVER_STYLES} />
    </div>
  );
}

// LEAF: attachments are DATA (src + alt), not slots. OWNS button: the remove badge is
// a compact 18px overlay key riding the tile's corner, a badge-scale affordance that
// NockerlIconButton's control-scale grammar (32px+ hit target, own surface recipes) does
// not express; it is the thumbnail's own identity, like the native 18dp badge.
export const compose = {
  tier: 'leaf',
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlAttachmentPopover;
