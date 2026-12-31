/**
 * WidgetLog is what a NockerlWidget draws for a body of the kind `log`: who said it and when, and below that what it was, in two lines at most. The first one stands at
 * the top, the last one at the lower edge, and when there are more than have room, the last line says how many. In a large card, all of them are there.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { MORE_STYLES, moreSaid } from '../moreRows.js';
import { ONLY_SAID } from '../onlySaid.js';
import { StateSign } from '../primitives/StateSign.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useCardRoom } from '../useCardRoom.js';
import type { NockerlWidgetState } from '../widget.js';
import { Opens, type OpensProps } from './Opens.js';

export interface WidgetLogLine extends Pick<OpensProps, 'id' | 'href'> {
  of: string;
  at: string;
  text: string;
  state?: NockerlWidgetState | undefined;
}
interface WidgetLogProps extends Pick<OpensProps, 'onOpen'> {
  lines: readonly WidgetLogLine[];
  more?: number | undefined;
  ariaLabel?: string | undefined;
}

export const WIDGET_LOG_STYLES = `
.nk-wl { box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; margin: 0 0 calc(-1 * var(--space-0-5)); padding: var(--space-2) 0 0; list-style: none; color: var(--color-on-card);
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--type-body-medium-font-family); }
.nk-wl > li { flex: none; min-width: 0; margin: 0; padding: 0; }
.nk-wl:not([data-measured]) > [data-away] { display: none; }
.nk-wl[data-few]:not([data-measured]) { justify-content: flex-start; gap: calc(var(--space-4) + var(--space-0-5)); }
.nk-wl--large { flex: 1 0 auto; justify-content: flex-start; gap: calc(var(--space-4) + var(--space-0-5)); height: auto; }
.nk-wl > .nk-others > span { display: block; }
.nk-wl__line { all: unset; box-sizing: border-box; position: relative; isolation: isolate; display: grid; row-gap: var(--space-px); width: 100%; padding-block: var(--space-0-5); }
.nk-wl__small { display: flex; align-items: center; gap: var(--space-1); min-width: 0; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); white-space: nowrap; }
.nk-wl__small .nk-state { --nk-state: calc(var(--icon-sm) - var(--space-px)); }
.nk-wl__small .nk-state svg { stroke-width: 2; }
.nk-wl__of { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-wl__at { flex: none; margin-inline-start: auto; }
.nk-wl__text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.nk-wl__said { ${ONLY_SAID} }
:is(a, button).nk-wl__line { cursor: pointer; }
:is(a, button).nk-wl__line::before { content: ""; position: absolute; z-index: -1; inset: calc(-1 * var(--space-0-5)) calc(-1 * var(--space-2)); border-radius: var(--radius-small); transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { :is(a, button).nk-wl__line:hover::before { background: ${UNDER_THE_MOUSE}; } }
:is(a, button).nk-wl__line:active::before { background: ${PRESSED}; }
:is(a, button).nk-wl__line:focus-visible::before { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-px)); }
${MORE_STYLES}
@media (prefers-reduced-motion: reduce) { :is(a, button).nk-wl__line::before { transition: none; } }
`;

export function WidgetLog({ lines, more = 0, onOpen, ariaLabel }: WidgetLogProps) {
  const { list, drawn, shown, isFew, isLarge } = useCardRoom<HTMLUListElement>(lines.length, { hasMore: more > 0 });
  return (
    <ul ref={list} className={isLarge ? 'nk-wl nk-wl--large' : 'nk-wl'} role="list" aria-label={ariaLabel} data-few={isFew ? '' : undefined}>
      {lines.slice(0, drawn).map(({ id, href, of, at, text, state }, i) => (
        <li key={id} data-row={text} data-away={i < shown ? undefined : ''}>
          <Opens id={id} href={href} onOpen={onOpen} className="nk-wl__line">
            <span className="nk-wl__small">
              {state && <StateSign state={state} />}
              <span className="nk-wl__of">{of}</span>
              <span className="nk-wl__said">{state ? `, ${state}, ` : ', '}</span>
              <span className="nk-wl__at">{at}</span>
              <span className="nk-wl__said">, </span>
            </span>
            <span className="nk-wl__text">{text}</span>
          </Opens>
        </li>
      ))}
      {moreSaid(lines.length - shown + more)}
      <ComponentStyles name="widget-log" css={WIDGET_LOG_STYLES} />
    </ul>
  );
}

/** LEAF: signs and words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default WidgetLog;
