/**
 * NavPages holds the page beside the line at the side of an app, and the chat with a session on the page of a project. When another one opens, the old one
 * goes first, so that nobody reads two at once. The new one comes after that, from the side to which the peak of the line has pointed. It is an inner part,
 * and it is not published.
 *
 * The old one keeps what it has drawn last. The app has nothing to say about it any more, and perhaps its project is gone already.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export interface NavPagesProps {
  open: string;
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
.nk-np__page--comes { animation: nk-np-comes .24s var(--motion-easing-standard) ${GOES}ms backwards; }
.nk-np__page--goes { overflow: hidden; pointer-events: none; animation: nk-np-goes ${GOES}ms var(--motion-easing-standard) both; }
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

/** What the line does by itself, like growing under a mouse, is no reason to draw a page anew. */
export const NavPages = memo(function NavPages({ open, children, ref }: NavPagesProps) {
  const content = children(open);
  const drawn = useRef<Page>(undefined);
  const [state, setState] = useState<{ open: string; old?: Page | undefined; isFirst: boolean }>({ open, isFirst: true });
  let now = state;
  if (state.open !== open) setState((now = { open, old: drawn.current, isFirst: false }));
  useLayoutEffect(() => {
    drawn.current = { id: open, content };
  });
  const { old } = now;
  useEffect(() => {
    if (!old) return;
    const goes = window.setTimeout(() => setState((one) => ({ ...one, old: undefined })), GOES);
    return () => window.clearTimeout(goes);
  }, [old]);
  return (
    <div className="nk-np" ref={ref}>
      {old && old.id !== open && (
        <div key={old.id} className="nk-np__page nk-np__page--goes" inert>
          {old.content}
        </div>
      )}
      <div key={open} className={`nk-np__page${now.isFirst ? '' : ' nk-np__page--comes'}`}>
        {content}
      </div>
      <ComponentStyles name="nav-pages" css={NAV_PAGES_STYLES} />
    </div>
  );
});

/** CONTAINER: the page of an app, with anything in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NavPages;
