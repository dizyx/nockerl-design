/**
 * NavPages holds the page beside the line at the side of an app, and the chat with a session on the page of a project. When another one opens, the old one
 * goes first, so that nobody reads two at once. The new one comes after that, from the side to which the peak of the line has pointed. It is an inner part,
 * and it is not published.
 *
 * A second page can stand beside it, on a card. Then the first one makes room for that. navMovement.ts moves both, and says how wide they are. But what is
 * in the second one measures itself before that, so its width at rest is in the styles, too.
 *
 * The old one keeps what it has drawn last. The app has nothing to say about it any more, and perhaps its project is gone already.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlSurface } from '../primitives/Surface.js';

export interface NavPagesProps {
  open: string;
  /** The page beside it. */
  beside?: string | undefined;
  /** How wide that one is at rest. */
  wide?: number | undefined;
  /** Its card is there, also while it goes. */
  hasCard?: boolean | undefined;
  /** Nobody has seen any of it until now, so nothing has to move. */
  isNew?: boolean | undefined;
  /** The page for an id. */
  children: (id: string) => ReactNode;
  ref?: Ref<HTMLDivElement> | undefined;
}

/** So long the old one needs to go, in thousandths of a second. The new one waits for it. */
const GOES = 170;

export const NAV_PAGES_STYLES = `
.nk-np { --nk-np-way: 1; position: absolute; z-index: 0; inset: 0; }
.nk-np:dir(rtl) { --nk-np-way: -1; }
.nk-np__page { position: absolute; inset: 0; overflow: auto; }
/* The second one begins behind the end of the first one. So it comes from beyond the window, as soon as that one makes room. */
.nk-np__card.nk-surface, .nk-np__page--second { box-sizing: border-box; position: absolute; inset-block: var(--space-4); inset-inline: calc(100% + var(--space-4)) auto; width: var(--nk-np-wide); }
.nk-np__card.nk-surface { background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); }
.nk-np__page--second { border: var(--space-px) solid transparent; border-radius: var(--radius-card); color: var(--color-on-card); }
.nk-np__page--comes { animation: nk-np-comes .24s var(--motion-easing-standard) ${GOES}ms backwards; }
.nk-np__page--goes { overflow: hidden; pointer-events: none; animation: nk-np-goes ${GOES}ms var(--motion-easing-standard) both; }
/* With its card, a page goes as it is. */
.nk-np__page--leaves { overflow: hidden; pointer-events: none; }
@keyframes nk-np-comes { from { opacity: 0; transform: translateX(calc(var(--nk-np-from, 28px) * var(--nk-np-way))); } }
@keyframes nk-np-goes { to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .nk-np__page--comes { animation: none; }
  .nk-np__page--goes { display: none; }
}
`;

interface Page {
  id: string;
  content: ReactNode;
}

interface Place {
  /** Who is there, and whoever was there before, until nobody sees him any more. */
  id: string | undefined;
  old: Page | undefined;
  /** The page has come in the place of another one. */
  comes: boolean;
  isNew: boolean;
}

/** One place for a page. The one on the card goes with that, so it stays there for as long as the card does. */
function usePlace(id: string | undefined, content: ReactNode, isThere: boolean, isNew: boolean): Place {
  const drawn = useRef<Page>(undefined);
  const [state, setState] = useState<Place>({ id, old: undefined, comes: false, isNew });
  let now = state;
  if (state.id !== id) {
    const old = state.isNew ? undefined : drawn.current;
    setState((now = { id, old, comes: old !== undefined && state.id !== undefined, isNew }));
  } else if (state.isNew !== isNew) setState((now = { ...state, isNew }));
  useLayoutEffect(() => {
    if (id !== undefined) drawn.current = { id, content };
    else if (!isThere) drawn.current = undefined;
  });
  const { old } = now;
  useEffect(() => {
    if (!old || id === undefined) return;
    const goes = window.setTimeout(() => setState((one) => ({ ...one, old: undefined })), GOES);
    return () => window.clearTimeout(goes);
  }, [old, id]);
  return now;
}

/** What the line does by itself, like growing under a mouse, is no reason to draw a page anew. */
export const NavPages = memo(function NavPages({ open, beside, wide, hasCard = false, isNew = false, children, ref }: NavPagesProps) {
  const [content, second] = [children(open), beside === undefined ? undefined : children(beside)];
  const [first, card] = [usePlace(open, content, true, isNew), usePlace(beside, second, hasCard, isNew)];
  /** A page is only in one of the two places. When it goes to the other one, it keeps everything that is in it. */
  const isGone = ({ id }: Page): boolean => id !== open && id !== beside;
  // All of them stand in one row, with a name each. So the browser never draws a page anew because another one has come or gone.
  return (
    <div className="nk-np" style={wide ? ({ '--nk-np-wide': `${wide}px` } as CSSProperties) : undefined} ref={ref}>
      {first.old && isGone(first.old) && (
        <div key={`page ${first.old.id}`} className="nk-np__page nk-np__page--goes" inert>
          {first.old.content}
        </div>
      )}
      <div key={`page ${open}`} className={`nk-np__page${first.comes ? ' nk-np__page--comes' : ''}`}>
        {content}
      </div>
      {hasCard && <NockerlSurface key="card" level={2} className="nk-np__card" data-second="card" />}
      {hasCard && card.old && isGone(card.old) && card.old.id !== first.old?.id && (
        <div key={`page ${card.old.id}`} className={`nk-np__page nk-np__page--second nk-np__page--${beside === undefined ? 'leaves' : 'goes'}`} data-second="page" inert>
          {card.old.content}
        </div>
      )}
      {beside !== undefined && (
        <div key={`page ${beside}`} className={`nk-np__page nk-np__page--second${card.comes ? ' nk-np__page--comes' : ''}`} data-second="page">
          {second}
        </div>
      )}
      <ComponentStyles name="nav-pages" css={NAV_PAGES_STYLES} />
    </div>
  );
});

/** CONTAINER: the page of an app, with anything in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NavPages;
