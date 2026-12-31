/**
 * WidgetScroll is what a NockerlWidget has around its lists. In a card that is large it scrolls, and its lower edge fades for as long as there is more below that. The
 * keyboard finds it with Tab, and the arrows scroll it. In any other card it does nothing at all. It is an inner part, and it is not published.
 */
import { useContext, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { FADES, IsLarge } from '../widgetSize.js';

export const WIDGET_SCROLL_STYLES = `
.nk-ws { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; }
/* It goes down to the edge of its card and as wide as that, so what scrolls out of it is gone only there. */
.nk-ws--large { flex: 1 1 auto; margin: var(--nk-ws-above, 0) calc(-1 * var(--nk-wdg-side)) calc(-1 * var(--nk-wdg-low)); padding: 0 var(--nk-wdg-side); border-end-start-radius: var(--radius-card); border-end-end-radius: var(--radius-card); overflow-y: auto; scrollbar-width: none; scroll-padding-block: var(--space-2) ${FADES}px;
  --nk-ws-fades: calc(var(--nk-ws-more, 0) * ${FADES}px); -webkit-mask: linear-gradient(black calc(100% - var(--nk-ws-fades)), transparent); mask: linear-gradient(black calc(100% - var(--nk-ws-fades)), transparent); }
.nk-ws--large::-webkit-scrollbar { display: none; }
/* Some browsers forget the room below the last thing that scrolls. */
.nk-ws--large::after { content: ""; flex: none; height: var(--nk-wdg-low); }
/* The first list gets what the others leave free, as far as its rows take it. Whatever is free then is below all of them, and not in between. */
.nk-ws--large > :not(.nk-wdg__heading) ~ :not(.nk-wdg__heading) { flex-grow: 0; }
.nk-ws:focus { outline: none; }
.nk-ws:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-1)); }
`;

export function WidgetScroll({ ariaLabel, children }: { ariaLabel: string; children: ReactNode }) {
  const isLarge = useContext(IsLarge) ?? false;
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const look = useRef<() => void>(undefined);
  useLayoutEffect(() => {
    look.current = () => {
      const one = box.current;
      if (!one) return;
      if (!isLarge) {
        one.style.removeProperty('--nk-ws-more');
        return setScrolls(false);
      }
      const more = one.scrollHeight - one.clientHeight;
      setScrolls(more > 1);
      one.style.setProperty('--nk-ws-more', Math.min(1, Math.max(0, (more - one.scrollTop) / FADES)).toFixed(3));
    };
    look.current();
  });
  useLayoutEffect(() => {
    if (!isLarge || typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(() => look.current?.());
    for (const one of [box.current!, ...box.current!.children]) sizes.observe(one);
    return () => sizes.disconnect();
  }, [isLarge, children]);
  return (
    <div ref={box} className={isLarge ? 'nk-ws nk-ws--large' : 'nk-ws'} onScroll={() => look.current?.()} {...(scrolls && { role: 'group', tabIndex: 0, 'aria-label': ariaLabel })}>
      {children}
    </div>
  );
}

/** CONTAINER: any list can stand in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default WidgetScroll;
