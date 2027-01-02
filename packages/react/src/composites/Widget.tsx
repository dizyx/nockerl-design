/**
 * NockerlWidget is one small card of a page with many: a title, the number that counts, and what stands in it. A click anywhere on it opens what it shows.
 *
 * What stands in it are parts, such as a NockerlWidgetRows, or plain data in `body`, so a server can say it. The data can be wrong in any way, and the card then shows
 * what is left of it.
 *
 * While it loads for the first time, there are quiet lines. When something could not load, the old number stays, with the time that it is from.
 *
 * In a NockerlWidgetGrid, somebody can make it larger, and there it has more to say: all of `largeBody`. Its title is the button for that.
 */
import { Children, forwardRef, isValidElement, useCallback, useContext, useMemo, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { CardGlides } from '../behaviors/CardGlides.js';
import { Opens } from '../behaviors/Opens.js';
import { Safe } from '../behaviors/Safe.js';
import { WIDGET_SCROLL_STYLES, WidgetScroll } from '../behaviors/WidgetScroll.js';
import { isEscape, spendEscape } from '../layers.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlMarkLine } from '../primitives/MarkLine.js';
import { NockerlPeakChart } from '../primitives/PeakChart.js';
import { NockerlSkeleton } from '../primitives/Skeleton.js';
import { StateSign } from '../primitives/StateSign.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import type { NockerlWidgetBody, NockerlWidgetLargeBody, NockerlWidgetState } from '../widget.js';
import { isNothing, readBodies, readBody, stateOf, textOf } from '../widgetBody.js';
import { ChangesSize, IsLarge, RowOpens } from '../widgetSize.js';
import { WidgetBody } from './WidgetBody.js';

export interface NockerlWidgetProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  /** What it is called, such as "Errors". */
  title: string;
  /** The number that counts, large below the title: "3", or "68 %". It is never cut off. */
  value?: string | undefined;
  /** What the number means, small beside it, such as "today". */
  says?: string | undefined;
  /** One quiet line above what stands in it, such as "The last 30 days". */
  about?: string | undefined;
  /** What the number means: with `failed` a red x stands in front of it, and with `waits` a yellow hand. The other two have no sign, and neither has a 0. */
  state?: NockerlWidgetState | undefined;
  /** What stands in it, as plain data from a server. It can be wrong in any way: what is not known is left out. */
  body?: NockerlWidgetBody | undefined;
  /**
   * What stands in it in a `NockerlWidgetGrid` after somebody has made it larger: up to four bodies below each other, and one with a `title` has that above it. As long as it
   * is missing, the `body` stays there.
   */
  largeBody?: readonly NockerlWidgetLargeBody[] | undefined;
  /** Makes a sign out of a word of the `body`, such as "rocket". For a word that it does not know, it returns nothing, and there is no sign. */
  sign?: ((word: string) => ReactNode) | undefined;
  /** Loads a picture of the `body`, for an address that needs a login. It gets the whole room, and shows its upper part. */
  picture?: ((src: string) => ReactNode) | undefined;
  /** Nothing is known yet. As soon as something is, that stays there while it loads again. */
  isLoading?: boolean | undefined;
  /** It could not load. */
  hasFailed?: boolean | undefined;
  /** Called with "Try again". Without it, there is no button. */
  onRetry?: (() => void) | undefined;
  /** When the old number was true, such as "6:40 PM". It stands there with `hasFailed`. */
  asOf?: string | undefined;
  /** Makes the whole card a button, unless it grows. With a `body`, it also gets the `id` of a row, of a line or of a picture that somebody has clicked on. */
  onOpen?: ((id?: string) => void) | undefined;
  /** Makes the whole card a link, unless it grows. With `onOpen`, a plain click calls that, and any other one is for the browser. */
  href?: string | undefined;
  /** The same for everything in a `body`: called with an `id` for a row, a line or a picture, and without one for the whole card. What gets no address leads nowhere, and a full address of another origin gets the external sign and opens a tab of its own in rows and tables. */
  hrefOf?: ((id?: string) => string | undefined) | undefined;
  /** What stands in it, in place of a `body`. It gets all of the height that is left. */
  children?: ReactNode;
}

/** What answers by itself in a card. A click on anything else opens the card. */
const ANSWERS = 'a, button, input, select, textarea, label, summary, [role="button"], [role="link"]';

export const NOCKERL_WIDGET_STYLES = `
/* The card itself is only the frame. When it grows, that alone gets larger, and what stands in it has its new size from the first moment on. */
.nk-wdg.nk-surface { --nk-wdg-top: var(--nk-widget-top, var(--space-4)); --nk-wdg-side: var(--nk-widget-side, calc(var(--space-4) + var(--space-0-5))); --nk-wdg-low: var(--nk-widget-low, calc(var(--space-3) + var(--space-0-5)));
  position: relative; isolation: isolate; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-width: 0; min-height: 0; padding: 0; color: var(--color-on-card); -webkit-tap-highlight-color: transparent;
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-wdg__all { box-sizing: border-box; display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: var(--nk-widget-room, var(--nk-wdg-top) var(--nk-wdg-side) var(--nk-wdg-low)); }
.nk-wdg__title, .nk-wdg__number, .nk-wdg__about { box-sizing: border-box; flex: none; min-width: 0; margin: 0; white-space: nowrap; }
.nk-wdg :is(.nk-wdg__title, .nk-wdg__heading) { color: inherit; font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; text-transform: none; text-align: start; }
.nk-wdg .nk-wdg__heading { flex: none; margin: var(--space-3) 0 0; overflow-wrap: anywhere; }
.nk-wdg__name { display: block; overflow: hidden; text-overflow: ellipsis; }
.nk-wdg__number { display: flex; align-items: baseline; gap: var(--space-2); margin-top: var(--space-0-5); color: var(--color-on-card-muted); font-size: var(--nk-widget-words, inherit); }
/* A number that is wider than its card goes on in a second line. Without its last digits, it would be another one. */
.nk-wdg__number > b { flex: none; max-width: 100%; white-space: normal; overflow-wrap: anywhere; color: var(--color-on-card); font-size: var(--font-size-32); line-height: var(--font-line-height-36); font-weight: var(--font-weight-extralight); }
.nk-wdg__number > .nk-state + b { max-width: calc(100% - var(--space-8)); }
.nk-wdg__says, .nk-wdg__about { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-wdg__number > .nk-state { --nk-state: var(--icon-2xl); align-self: center; margin-inline-end: calc(-1 * var(--space-0-5)); }
.nk-wdg__number > .nk-state--waits { --nk-state: calc(var(--icon-xl) + var(--space-0-5)); }
.nk-wdg__number > .nk-state--failed svg { stroke-width: 1.75; }
.nk-wdg__about { color: var(--color-on-card-muted); font-size: calc(var(--font-size-12) + var(--space-px)); line-height: calc(var(--font-line-height-16) + var(--space-0-5)); }
.nk-wdg__in { display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; }
.nk-wdg__said { ${ONLY_SAID} }
.nk-wdg__wrong { box-sizing: border-box; flex: none; display: grid; justify-items: start; gap: var(--space-3); padding-top: var(--space-1); color: var(--color-on-card-muted); }
.nk-wdg__wrong > p { margin: 0; }
.nk-wdg__quiet { box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; flex: 1 1 0%; min-height: 0; padding-block: var(--space-2) var(--space-1); }
/* The title is the button, and it has the whole card: above all for a click, and below all for the ground. Only what answers by itself lies in front of it. */
.nk-wdg__open { all: unset; display: block; max-width: 100%; }
:is(a, button).nk-wdg__open { cursor: pointer; }
:is(a, button).nk-wdg__open::before, :is(a, button).nk-wdg__open::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-card); }
:is(a, button).nk-wdg__open::before { z-index: -1; transition: background-color var(--motion-duration-fast); }
:is(a, button).nk-wdg__open::after { z-index: 1; }
:is(a, button).nk-wdg__open:focus-visible::after { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-wdg--opens .nk-wdg__in { position: relative; z-index: 2; pointer-events: none; cursor: pointer; }
.nk-wdg--opens .nk-wdg__in :is(${ANSWERS}, [tabindex], .nk-pkc--many, .nk-ml) { pointer-events: auto; }
/* In a large one, only the head makes it small again: the title, and the sign at its end. In a small one, that is there only under a mouse. */
.nk-wdg__all--large > .nk-wdg__title > .nk-wdg__open::before { content: none; }
.nk-wdg__all--large > .nk-wdg__title > .nk-wdg__open::after { inset: 0 0 auto; height: calc(var(--space-4) + 2lh); border-radius: var(--radius-card) var(--radius-card) 0 0; }
.nk-wdg__all--large > .nk-wdg__title > .nk-wdg__open:focus-visible::after { outline-offset: calc(-1 * var(--space-0-5) - var(--space-px)); }
.nk-wdg__arrows { position: absolute; inset-block-start: var(--space-1); inset-inline-end: var(--space-1); display: grid; place-items: center; width: calc(var(--space-10) + var(--space-1)); height: calc(var(--space-10) + var(--space-1)); color: var(--color-on-card-muted); opacity: 0; transition: opacity var(--motion-duration-fast); pointer-events: none; }
.nk-wdg__all--large > .nk-wdg__arrows { opacity: 1; }
.nk-wdg__all--large > .nk-wdg__title { padding-inline-end: calc(var(--space-8) - var(--space-0-5)); }
@media (hover: hover) { .nk-wdg:hover .nk-wdg__all--grows > .nk-wdg__arrows { opacity: 1; } .nk-wdg:hover .nk-wdg__all--grows > .nk-wdg__title { padding-inline-end: calc(var(--space-8) - var(--space-0-5)); } }
/* Above a list, a graph is as low as it can be. The list has the rest, and gives some of it back when it has only a few rows. When a row opens, the graph gives more room, down to 80. */
.nk-wdg__all--large > .nk-wdg__in > .nk-ml:not(:only-child) { flex: none; height: calc(var(--space-16) + var(--space-6) + var(--space-1) - var(--nk-row-open, 0) * var(--space-3)); }
.nk-ws--large > .nk-ml:not(:only-child) { flex: none; height: calc(var(--space-16) + var(--space-6) + var(--space-1)); }
.nk-wdg__all--large > .nk-wdg__in > .nk-pkc:not(:only-child) { flex: 1000 0 0%; min-height: calc(var(--space-16) + var(--space-12) - var(--nk-row-open, 0) * var(--space-8)); max-height: calc(3 * var(--space-16) - var(--space-2)); }
.nk-ws--large > .nk-pkc:not(:only-child) { flex: none; height: calc(2 * var(--space-16)); }
:is(.nk-wdg__all--large > .nk-wdg__in > * + .nk-ws, .nk-wdg__all--large > :is(.nk-wdg__number, .nk-wdg__about) ~ .nk-wdg__in > .nk-ws:first-child) { --nk-ws-above: var(--space-2); }
${WIDGET_SCROLL_STYLES}
/* While it changes, nothing of it is ever outside of the frame. What is only in one of the two looks is seen in a copy that fades, see cardGlide.ts. */
:is(.nk-wdg[data-glides], [data-grows] .nk-wdg) { overflow: clip; }
[data-grows] .nk-wdg > .nk-wdg__all { width: calc(var(--nk-widget-wide) - 2 * var(--space-px)); height: calc(var(--nk-widget-high) - 2 * var(--space-px)); }
.nk-wdg[data-glides] > .nk-wdg__all { --nk-pkc-fades: 130ms; }
.nk-wdg[data-glides] > .nk-wdg__all > .nk-wdg__title { visibility: visible; }
.nk-wdg[data-glides] > .nk-wdg__all .nk-ws { overflow: visible; -webkit-mask: none; mask: none; }
.nk-wdg__was { position: absolute; inset: 0; pointer-events: none; }
.nk-wdg__was > .nk-wdg__all { position: absolute; inset-block-start: 0; inset-inline-start: 0; }
.nk-wdg--opens { transition: scale var(--motion-duration-fast) var(--motion-easing-standard); }
@media (hover: hover) { .nk-wdg--opens:hover:not(:has(.nk-wdg__in :is(a, button):hover)) .nk-wdg__open::before { background: ${UNDER_THE_MOUSE}; } }
/* One that somebody holds in a grid has been lifted, and does not look pressed any more. */
.nk-wdg--opens:active:not([data-lifted] *, :has(.nk-wdg__in :is(a, button):active)) .nk-wdg__open::before { background: ${PRESSED}; }
@media (hover: none) { .nk-wdg--opens:active:not([data-lifted] *, :has(.nk-wdg__in :is(a, button):active)) { scale: .985; } }
@media (prefers-reduced-motion: reduce) { .nk-wdg--opens, .nk-wdg__arrows, :is(a, button).nk-wdg__open::before { transition: none; } .nk-wdg--opens.nk-wdg:active { scale: none; } }
`;

/** Two arrows that point away from each other, or toward each other. */
const Arrows = ({ isLarge }: { isLarge: boolean }) => (
  <span className="nk-wdg__arrows" aria-hidden="true">
    <NockerlIcon size={isLarge ? 18 : 16} strokeWidth={1.5} path={isLarge ? 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7' : 'M15 3h6v6M21 3l-7 7M3 21l7-7M9 21H3v-6'} />
  </span>
);
const Wrong = ({ onRetry, isLoading }: { onRetry?: (() => void) | undefined; isLoading?: boolean | undefined }) => (
  <div className="nk-wdg__wrong">
    <p>Could not load.</p>
    {onRetry && <NockerlButton size="sm" variant="secondary" text="Try again" loading={isLoading} onClick={onRetry} />}
  </div>
);
/** A number, and a few lines at the lower edge. Nothing moves when the real ones come, because the card has its height already. */
const Quiet = () => (
  <div className="nk-wdg__quiet" aria-hidden="true">
    <NockerlSkeleton shape="heading" width="38%" />
    <NockerlSkeleton lines={3} />
  </div>
);

/** Draws app-supplied children. In a large card, leading graphs stay fixed above the scrolling list just like `WidgetBody`. */
function WidgetChildren({ ariaLabel, children }: { ariaLabel: string; children: ReactNode }) {
  const isLarge = useContext(IsLarge) ?? false;
  if (!isLarge) return <WidgetScroll ariaLabel={ariaLabel}>{children}</WidgetScroll>;
  const all = Children.toArray(children);
  const first = all.findIndex((one) => !isValidElement(one) || (one.type !== NockerlPeakChart && one.type !== NockerlMarkLine));
  if (first <= 0) return <WidgetScroll ariaLabel={ariaLabel}>{children}</WidgetScroll>;
  return (
    <>
      {all.slice(0, first)}
      <WidgetScroll ariaLabel={ariaLabel}>{all.slice(first)}</WidgetScroll>
    </>
  );
}

/**
 * One small card of a page with many.
 *
 * @example
 * <NockerlWidget title="Errors" value="3" says="today" state="failed" href="/logs">
 *   <NockerlMarkLine ariaLabel="Errors of today" marks={marks} from="12 AM" to="Now" />
 * </NockerlWidget>
 * <NockerlWidget title="Services" body={{ kind: 'rows', rows: [{ id: 'web', name: 'Website', state: 'done', end: '5 hours' }] }} />
 */
export const NockerlWidget = forwardRef<HTMLElement, NockerlWidgetProps>(function NockerlWidget(
  { title, value, says, about, state, body, largeBody, sign, picture, isLoading = false, hasFailed = false, onRetry, asOf, onOpen, href, hrefOf, children, className, onClick, onKeyDown, ...rest },
  ref,
) {
  // A server can send a number in place of a text, or nothing at all.
  const [name = '', number, words, line, time] = [title, value, says, about, asOf].map(textOf);
  /** Whether somebody has made it larger. Where nobody can do that, nobody knows. */
  const [isLarge, changesSize] = [useContext(IsLarge), useContext(ChangesSize)];
  const insideRef = useRef<HTMLDivElement>(null);
  const rowOpenRef = useRef(0);
  const applyRowOpen = useCallback((el: HTMLDivElement | null, part: number) => {
    if (!el) return;
    if (part > 0) el.style.setProperty('--nk-row-open', part.toFixed(4));
    else el.style.removeProperty('--nk-row-open');
  }, []);
  const setInside = useCallback(
    (el: HTMLDivElement | null) => {
      insideRef.current = el;
      applyRowOpen(el, rowOpenRef.current);
    },
    [applyRowOpen],
  );
  const onRowOpen = useCallback(
    (part: number) => {
      rowOpenRef.current = part;
      applyRowOpen(insideRef.current, part);
    },
    [applyRowOpen],
  );
  const canGrow = isLarge !== undefined;
  const small = useMemo(() => [readBody(body) ?? []].flat(), [body]);
  const large = useMemo(() => (isLarge ? readBodies(largeBody) : []), [isLarge, largeBody]);
  const bodies = large.length > 0 ? large : small;
  const isEmpty = number === undefined && !body && large.length === 0 && (children === undefined || children === null || children === false);
  const isWrong = isEmpty && hasFailed;
  const isQuiet = isEmpty && isLoading && !hasFailed;
  const quietLine = hasFailed && !isEmpty ? (time ? `from ${time}` : 'Could not load.') : line;
  const its = number === undefined || isNothing(number) ? undefined : stateOf(state);
  const mark = its === 'failed' || its === 'waits' ? its : undefined;

  const address = href ?? hrefOf?.();
  const opens = canGrow ? !isLarge : address !== undefined || (onOpen !== undefined && !hrefOf);
  const click = (event: MouseEvent<HTMLElement>): void => {
    if (!opens || event.defaultPrevented || (event.target as Element).closest(ANSWERS)) return onClick?.(event);
    // Somebody has clicked on a graph, and that is a click on the title: only one, and with the same keys, so a link opens in a tab of its own.
    event.stopPropagation();
    event.currentTarget.querySelector('.nk-wdg__open')?.dispatchEvent(new globalThis.MouseEvent('click', event.nativeEvent));
  };
  const press = (event: KeyboardEvent<HTMLElement>): void => {
    onKeyDown?.(event);
    if (!isLarge || event.defaultPrevented || !isEscape(event.nativeEvent)) return;
    spendEscape(event);
    const its = event.currentTarget.querySelector<HTMLElement>('.nk-wdg__open')!;
    its.focus({ preventScroll: true });
    changesSize(its);
  };
  const said = [name, isQuiet ? 'loading' : isWrong ? 'could not load' : [number, words].filter(Boolean).join(' '), mark].filter(Boolean).join(', ');
  return (
    <NockerlSurface role="group" aria-label={said} aria-busy={isQuiet || undefined} {...rest} ref={ref} level={1} className={['nk-wdg', opens && 'nk-wdg--opens', className].filter(Boolean).join(' ')} onClick={click} onKeyDown={press}>
      <CardGlides
        look={!isLarge ? 'small' : large.length > 0 || !body ? 'large' : 'larger, with the small body'}
        className={['nk-wdg__all', canGrow && (isLarge ? 'nk-wdg__all--large' : 'nk-wdg__all--grows')].filter(Boolean).join(' ')}
      >
        <h2 className="nk-wdg__title">
          {canGrow ? (
            <button type="button" className="nk-wdg__open" aria-expanded={isLarge} onClick={(event) => changesSize(event.currentTarget)}>
              <span className="nk-wdg__name">{name}</span>
            </button>
          ) : (
            <Opens id="" href={opens ? address : null} onOpen={onOpen && (() => onOpen())} className="nk-wdg__open">
              <span className="nk-wdg__name">{name}</span>
            </Opens>
          )}
        </h2>
        {number !== undefined && (
          <p className="nk-wdg__number">
            {mark && <StateSign state={mark} />}
            <b>{number}</b>
            {words && <span className="nk-wdg__says">{words}</span>}
            {mark && <span className="nk-wdg__said">, {mark}</span>}
          </p>
        )}
        {quietLine && !isWrong && !isQuiet && <p className="nk-wdg__about">{quietLine}</p>}
        <div ref={setInside} className="nk-wdg__in">
          <RowOpens value={isLarge ? onRowOpen : undefined}>
            {isWrong ? (
              <Wrong onRetry={onRetry} isLoading={isLoading} />
            ) : isQuiet ? (
              <Quiet />
            ) : (
              <Safe
                of={bodies.length > 0 ? bodies : children}
                otherwise={(again) => (
                  <Wrong
                    onRetry={() => {
                      again();
                      onRetry?.();
                    }}
                  />
                )}
              >
                {bodies.length > 0 ? <WidgetBody bodies={bodies} title={name} sign={sign} picture={picture} onOpen={onOpen} hrefOf={hrefOf} /> : <WidgetChildren ariaLabel={name}>{children}</WidgetChildren>}
              </Safe>
            )}
          </RowOpens>
        </div>
        {canGrow && <Arrows isLarge={isLarge} />}
      </CardGlides>
      <ComponentStyles name="widget" css={NOCKERL_WIDGET_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: what stands in a card is up to the app. OWNS button: the title of one that grows, and that is the whole card for a finger. */
export const compose = {
  slots: { default: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlWidget;
