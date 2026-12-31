/**
 * WidgetWords is what a NockerlWidget draws for a body of the kind `words`: one sentence, such as the newest error, and below it at the lower edge who said it and when.
 * It has as many lines as have room, and ends with three dots. In a large card, all of it is there.
 */
import { useContext, useLayoutEffect, useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { ONLY_SAID } from '../onlySaid.js';
import { StateSign } from '../primitives/StateSign.js';
import type { NockerlWidgetState } from '../widget.js';
import { IsLarge } from '../widgetSize.js';

interface WidgetWordsProps {
  text: string;
  by?: string | undefined;
  state?: NockerlWidgetState | undefined;
}

export const WIDGET_WORDS_STYLES = `
.nk-ww { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; padding-top: calc(var(--space-2) + var(--space-0-5)); color: var(--color-on-card);
  font: var(--font-weight-light) var(--font-size-16)/calc(var(--font-line-height-20) + var(--space-0-5)) var(--font-family-sans); }
.nk-ww__room { flex: 1 1 0%; min-height: 0; }
.nk-ww--large { height: auto; }
:is(.nk-ww--large, .nk-ww--large > .nk-ww__room) { flex: 1 0 auto; }
.nk-ww__text { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; margin: 0; overflow-wrap: anywhere; }
.nk-ww__by { box-sizing: border-box; flex: none; display: flex; align-items: center; gap: var(--space-1); min-width: 0; margin: 0; padding-top: var(--space-1); color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); white-space: nowrap; }
.nk-ww__by .nk-state { --nk-state: calc(var(--icon-sm) - var(--space-px)); }
.nk-ww__by .nk-state svg { stroke-width: 2; }
.nk-ww__who { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-ww__said { ${ONLY_SAID} }
`;

export function WidgetWords({ text, by, state }: WidgetWordsProps) {
  const room = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const [box, its] = [room.current, words.current];
    if (!box || !its) return;
    const look = (): void => {
      // A card without a height is as high as the whole sentence, so nothing may cut it off meanwhile.
      its.style.setProperty('-webkit-line-clamp', 'none');
      const lines = Math.floor((box.clientHeight + 1) / (parseFloat(getComputedStyle(its).lineHeight) || 1));
      its.style.setProperty('-webkit-line-clamp', `${Math.max(1, lines)}`);
    };
    look();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(look);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [text]);
  return (
    <div className={useContext(IsLarge) ? 'nk-ww nk-ww--large' : 'nk-ww'}>
      <div ref={room} className="nk-ww__room">
        <p ref={words} className="nk-ww__text">
          {text}
        </p>
      </div>
      {(by || state) && (
        <p className="nk-ww__by">
          {state && <StateSign state={state} />}
          {state && <span className="nk-ww__said">{by ? `${state}, ` : state}</span>}
          {by && <span className="nk-ww__who">{by}</span>}
        </p>
      )}
      <ComponentStyles name="widget-words" css={WIDGET_WORDS_STYLES} />
    </div>
  );
}

/** LEAF: words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default WidgetWords;
