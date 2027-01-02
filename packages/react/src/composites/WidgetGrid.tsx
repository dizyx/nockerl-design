/**
 * NockerlWidgetGrid is a page with many small cards: squares, tall ones that are as high as two of them, wide ones that are as wide as two, and large ones that are both.
 * As many stand beside each other as have room, and each one has the first place where it fits.
 *
 * One that has more to say grows with a tap, and a tap on its title makes it small again. It stays in its row, and whoever is in its way goes behind it.
 *
 * Whoever holds one lifts it and takes it to another place, and the others make room for it. Whoever holds one and lets go gets its menu. The last place has a plus, for
 * one more. What a filter takes away fades, and the others glide to their new places.
 */
import { forwardRef, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlMenu, type MenuTriggerApi } from '../behaviors/Menu.js';
import type { MenuItem } from '../behaviors/MenuList.js';
import { Safe } from '../behaviors/Safe.js';
import { useGridKeys } from '../behaviors/useGridKeys.js';
import { risingShadow } from '../dropShadow.js';
import { gridHold, type GridItem, type GridNow } from '../gridHold.js';
import { gridMovement, type GridMovement, type GridSize } from '../gridMovement.js';
import { keepGone, type Kept } from '../kept.js';
import { focusIsLost } from '../opening.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useAtOnce } from '../useAtOnce.js';
import { BETWEEN, gridRoom, largerOf, MOST, placesIn, seenOrder, TWO_FROM, WIDE_FROM, wideFor, type GridPlace, type NockerlWidgetGridItem } from '../widgetGrid.js';
import { ChangesSize, IsLarge, WidgetShape } from '../widgetSize.js';
import { NockerlWidget } from './Widget.js';

export interface NockerlWidgetGridProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * All widgets in their order, also those that a filter hides. Their `shape` is `square`, `tall` for one as high as two squares, `wide` for one as wide as two, or `large` for
   * both. With `grows`, a tap makes it as large as that. Both can change while a card is there.
   */
  widgets: readonly NockerlWidgetGridItem[];
  /** The `id`s of those that a filter lets through. Without it, all of them are there. */
  shown?: readonly string[] | undefined;
  /** The `id`s of those that somebody has made larger. Without it, the grid keeps that by itself, until the page loads again. */
  large?: readonly string[] | undefined;
  /** Called with the `id`s of all that are large, after somebody has made one larger or small again. An app that keeps them has the same page the next time. */
  onLarge?: ((ids: string[]) => void) | undefined;
  /** Called with the `id`s of all widgets in their new order, also with those that a filter hides. Without it, nobody can move one. */
  onOrder?: ((ids: string[]) => void) | undefined;
  /** Called with "Take away" in the menu of a card. It asks nothing first, so the app says with a toast how to undo that. Without it, nobody can take one away. */
  onRemove?: ((id: string) => void) | undefined;
  /** Shows the last place, with a plus. It's called with a click there. */
  onAdd?: (() => void) | undefined;
  /** What all of them are, for a screen reader. */
  ariaLabel?: string | undefined;
  /** Draws one: called with its `id`, and with whether it is large now, it returns a `NockerlWidget`. */
  children: (id: string, isLarge: boolean) => ReactNode;
}

const EACH = '.nk-wg__list, .nk-wg__high';
const COLUMNS = Array.from({ length: MOST - 2 }, (_, i) => i + 3);

export const NOCKERL_WIDGET_GRID_STYLES = `
/* When cards change places, a browser would like to keep one of them where it is in the window, and scroll the page for that. */
.nk-wg { container: nk-wg / inline-size; position: relative; isolation: isolate; width: 100%; min-width: 0; overflow-anchor: none; }
.nk-wg :is(${EACH}) { --nk-wg-many: 2; --nk-wg-gap: ${BETWEEN.phone}px; --nk-wg-side: calc((100cqw - (var(--nk-wg-many) - 1) * var(--nk-wg-gap)) / var(--nk-wg-many)); --nk-wg-row: max(var(--nk-wg-side), 7lh);
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-wg__list { --nk-wg-room: var(--space-5); }
@container nk-wg (width < ${WIDE_FROM}px) { .nk-wg__list { --nk-wg-room: var(--space-4); --nk-widget-top: calc(var(--space-3) + var(--space-0-5)); --nk-widget-side: var(--space-4); --nk-widget-low: var(--space-3); --nk-widget-words: calc(var(--font-size-12) + var(--space-px)); } }
@container nk-wg (width < ${TWO_FROM}px) { .nk-wg :is(${EACH}) { --nk-wg-many: 1; } .nk-wg .nk-wg__cell { --nk-wg-beside: 1; } }
@container nk-wg (width >= ${WIDE_FROM}px) { .nk-wg :is(${EACH}) { --nk-wg-gap: ${BETWEEN.wide}px; } }
${COLUMNS.map((many) => `@container nk-wg (width >= ${wideFor(many)}px) { .nk-wg :is(${EACH}) { --nk-wg-many: ${many}; } }`).join('\n')}
/* Only its height says how far the page scrolls. Otherwise one that fades far down would hold the page there until it is gone, and then the page would jump. */
.nk-wg__list { position: relative; contain: layout; display: grid; grid-template-columns: repeat(var(--nk-wg-many), minmax(0, 1fr)); grid-auto-rows: var(--nk-wg-row); grid-auto-flow: dense; align-content: start; gap: var(--nk-wg-gap); margin: 0; padding: 0; list-style: none; }
/* As wide as the grid and as high as one row. Whoever moves the cards looks here for how large they are. */
.nk-wg__high { position: absolute; inset: 0 0 auto; height: var(--nk-wg-row); visibility: hidden; pointer-events: none; }
/* A short name and three numbers are nearly ten letters wide. In the smallest squares, the columns of a table stand closer together, before a number would be cut off. */
.nk-wg__cell { --nk-wg-beside: 1; --nk-wg-below: 1; --nk-wg-wide: calc(var(--nk-wg-beside) * (var(--nk-wg-side) + var(--nk-wg-gap)) - var(--nk-wg-gap));
  --nk-widget-between: clamp(calc(var(--space-1) + var(--space-0-5)), calc((var(--nk-wg-wide) - 2 * var(--nk-wg-room) - 9.9 * var(--nk-widget-words, var(--type-body-medium-font-size))) / 3), calc(var(--space-3) + var(--space-0-5)));
  --nk-widget-wide: var(--nk-wg-wide); --nk-widget-high: calc(var(--nk-wg-below) * (var(--nk-wg-row) + var(--nk-wg-gap)) - var(--nk-wg-gap));
  position: relative; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); grid-area: span var(--nk-wg-below) / span var(--nk-wg-beside); min-width: 0; min-height: 0; margin: 0; padding: 0; }
:is(.nk-wg__cell--tall, .nk-wg__cell--large) { --nk-wg-below: 2; }
:is(.nk-wg__cell--wide, .nk-wg__cell--large) { --nk-wg-beside: 2; }
.nk-wg__list[data-moves] > .nk-wg__cell { will-change: translate; }
/* One that is gone has given its place back already. */
.nk-wg__cell[data-gone] { position: absolute; inset-block-start: 0; inset-inline-start: 0; z-index: -1; grid-area: auto; width: var(--nk-widget-wide); height: var(--nk-widget-high); pointer-events: none; }
.nk-wg__cell[data-above] { z-index: 1; }
.nk-wg__cell[data-above] .nk-wdg.nk-surface { box-shadow: ${risingShadow('level1', 'level3', 'var(--nk-wg-up, 0)')}, var(--nk-surface-sheen); }
/* Pulling moves a card, so it does not select its words. And a phone has no menu of its own there. */
.nk-wg--held .nk-wg__cell { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.nk-wg__cell[data-lifted], .nk-wg__cell[data-lifted] * { cursor: grabbing; }
/* For the keyboard, each card has a button of its own for its menu. Nobody else sees it: a finger holds the card, and a mouse has another button. */
.nk-wg__menu.nk-ico { position: absolute; inset-block-start: var(--space-2); inset-inline-end: var(--space-2); z-index: 3; background: var(--color-card-surface2); color: var(--color-on-card-muted); opacity: 0; pointer-events: none; }
.nk-wg__menu.nk-ico:is(:focus-visible, [aria-expanded="true"]) { opacity: 1; pointer-events: auto; }
.nk-wg__takes { position: absolute; inset: 0; z-index: 4; border-radius: var(--radius-card); outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-wg__add { box-sizing: border-box; display: grid; place-items: center; min-width: 0; margin: 0; padding: 0; border: var(--space-px) dashed color-mix(in srgb, var(--color-on-canvas-muted) 45%, transparent); border-radius: var(--radius-card); background: transparent; color: var(--color-on-canvas-muted); cursor: pointer;
  transition: background-color var(--motion-duration-fast), color var(--motion-duration-fast), scale var(--motion-duration-fast) var(--motion-easing-standard); -webkit-tap-highlight-color: transparent; }
.nk-wg__add:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
@media (hover: hover) { .nk-wg__add:hover { background: ${UNDER_THE_MOUSE}; color: var(--color-on-canvas); } }
@media (hover: none) { .nk-wg__add:active { scale: .985; } }
@media (prefers-reduced-motion: reduce) { .nk-wg__add { transition: none; } .nk-wg__add:active { scale: none; } }
`;

/** The place with the plus is the last one, and no app has a widget with that `id`. */
const PLUS: GridItem = { id: '\u0000plus', name: '', shape: 'square' };
const DOTS = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </NockerlIcon>
);
/** Lucide: move. */
const MOVE: MenuItem = { id: 'move', label: 'Move', icon: <NockerlIcon path="M12 2v20M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M5 9l-3 3 3 3M9 5l3-3 3 3" /> };
const TAKE_AWAY: MenuItem = { id: 'take', label: 'Take away', icon: <NockerlIcon name="minus" /> };

const getsFocus = (one: HTMLElement | null): void => one?.focus({ preventScroll: true });

/** What is gone stays as it was, because the app may not know it any more. */
const AsItWas = memo(
  function AsItWas({ children }: { isGone: boolean; children?: ReactNode }) {
    return children;
  },
  (_, { isGone }) => isGone,
);
/** One of the list, with its number there. */
interface InPage extends Kept<GridItem> {
  at: number;
  /** Where it stands. The browser finds that by itself as long as nobody has made one larger. */
  place?: GridPlace | undefined;
}
/** As they stand in the page: in the order that one sees, because Tab and a screen reader go along there. With `many` beside each other, a small one can have gone up. */
function asSeen(seen: readonly Kept<GridItem>[], many: number | undefined): InPage[] {
  const here = seen.filter(({ gone }) => !gone);
  const those = here.map(({ item }) => item);
  const order = many === undefined ? [...here.keys()] : seenOrder(those, many);
  const places = many !== undefined && those.some(({ small }) => small) ? placesIn(those, many) : [];
  return [...order.map((at) => ({ ...here[at]!, at, place: places[at] })), ...seen.filter(({ gone }) => gone).map((one) => ({ ...one, at: here.length }))];
}
/** What a cell says about where it stands. */
const styleOf = (at: number, place: GridPlace | undefined, isAsListed: boolean) =>
  place ? { gridArea: `${place.down + 1} / ${place.across + 1} / span var(--nk-wg-below) / span var(--nk-wg-beside)` } : isAsListed ? undefined : { order: at };

/** Whoever opens the menu from outside of it finds it here. */
function Reaches({ menu, by, children }: { menu: MenuTriggerApi; by: { current: MenuTriggerApi | undefined }; children: ReactNode }) {
  useLayoutEffect(() => {
    by.current = menu;
  });
  return children;
}

/**
 * A page with many small cards.
 *
 * @example
 * <NockerlWidgetGrid widgets={[{ id: 'errors', name: 'Errors', shape: 'square', grows: 'large' }, { id: 'log', name: 'Log', shape: 'tall' }]} onOrder={setOrder} onRemove={takeAway} onAdd={showMore}>
 *   {(id) => <NockerlWidget {...dataOf(id)} />}
 * </NockerlWidgetGrid>
 */
export const NockerlWidgetGrid = forwardRef<HTMLDivElement, NockerlWidgetGridProps>(function NockerlWidgetGrid({ widgets, shown, large, onLarge, onOrder, onRemove, onAdd, ariaLabel = 'Widgets', children, className, ...rest }, ref) {
  const list = useRef<HTMLUListElement>(null);
  const high = useRef<HTMLDivElement>(null);
  const menu = useRef<MenuTriggerApi>(undefined);
  /** Whose menu is open. */
  const about = useRef<string>(undefined);

  // Each one once, or two of them would have the same place in the page.
  const all = useMemo(() => [...new Map(widgets.map((one) => [one.id, one])).values()], [widgets]);
  const [kept, setKept] = useState<readonly string[]>([]);
  const larger = large ?? kept;
  const here = useMemo(
    () => (shown ? all.filter(({ id }) => shown.includes(id)) : all).map((one): GridItem => (one.grows && larger.includes(one.id) ? { ...one, shape: largerOf(one.shape, one.grows), small: one.shape } : one)),
    [all, shown, larger],
  );
  const hasPlus = !!onAdd;
  const wanted = useMemo(() => (hasPlus ? [...here, PLUS] : here), [here, hasPlus]);
  /** What the app has drawn, until it does that with another function. So only the card that somebody has made larger is drawn anew, and not all of them. */
  const cards = useMemo(() => new Map<string, ReactNode>(), [children]); // eslint-disable-line react-hooks/exhaustive-deps
  const cardOf = ({ id, small }: GridItem): ReactNode => {
    const name = `${small ? 'large' : 'small'} ${id}`;
    if (!cards.has(name)) cards.set(name, children(id, !!small));
    return cards.get(name);
  };

  // Who is seen: also whoever has gone just now.
  const [state, setState] = useState(() => ({ wanted, seen: keepGone<GridItem>([], wanted) }));
  let { seen } = state;
  if (state.wanted !== wanted) setState({ wanted, seen: (seen = keepGone(seen, wanted)) });
  /** So many stand beside each other. A server does not know that, and in a window that gets narrower, everybody needs his new place at once. */
  const [many, setMany] = useAtOnce<number | undefined>(undefined);
  const inPage = useMemo(() => asSeen(seen, many), [seen, many]);
  // Where the browser puts them hangs on the list, also when they stand in another order here.
  const isAsListed = inPage.every(({ gone, at }, i) => gone || at === i);
  const cardsHere = inPage.filter(({ item, gone }) => !gone && item !== PLUS).map(({ item }) => item.id);

  const scrolled = useRef(new Map<Element, number>());
  const movement = useRef<GridMovement>(undefined);
  const size = useRef<GridSize>(undefined);
  const latest = useRef<GridNow>(undefined);
  const now = (): GridNow => latest.current!;
  const [hold] = useState(() => gridHold(now, () => list.current));
  const keys = useGridKeys(now);
  /** Somebody has tapped on this one, and it is on its way to that size. */
  const tapped = useRef<{ id: string; isLarge: boolean }>(undefined);
  const grows = useRef<(inside: Element) => void>(undefined);
  const [changesSize] = useState(() => (inside: Element) => grows.current?.(inside));

  const itemsFor = (byKey: boolean): MenuItem[] => [...(byKey && onOrder ? [MOVE] : []), ...(onRemove ? [TAKE_AWAY] : [])];
  useLayoutEffect(() => {
    const cellOf = (id: string): Element | undefined => list.current?.children[inPage.findIndex(({ item }) => item.id === id)];
    latest.current = {
      all: all.map(({ id }) => id),
      shown: here,
      size: size.current,
      movement: movement.current,
      idOf(element) {
        const cell = element.closest('.nk-wg__cell');
        const one = cell?.parentElement === list.current ? inPage[[...list.current!.children].indexOf(cell!)] : undefined;
        return one && !one.gone && one.item !== PLUS ? one.item.id : undefined;
      },
      isTaken: keys.isMoving(),
      onOrder,
      onMenu(id, { x, y, byKey }) {
        about.current = id;
        const [cell, focused] = [cellOf(id), document.activeElement];
        const back = cell?.contains(focused) ? focused : cell?.querySelector('.nk-wg__menu');
        menu.current?.openAt(x, y, itemsFor(byKey), (back as HTMLElement | null | undefined) ?? null, byKey);
      },
      hasMenu: (byKey) => itemsFor(byKey).length > 0,
    };
    grows.current = (inside) => {
      const id = latest.current!.idOf(inside);
      // Whoever holds one has the whole page in his hand.
      if (id === undefined || hold.isOn()) return;
      const isLarge = !larger.includes(id);
      const next = isLarge ? [...larger, id] : larger.filter((one) => one !== id);
      tapped.current = { id, isLarge };
      if (!large) setKept(next);
      onLarge?.(next);
    };
  });

  // How many have room, before anybody sees the first picture. When one is large already, each of them has a place that hangs on that.
  useLayoutEffect(() => {
    const wide = parseFloat(getComputedStyle(high.current!).width);
    if (wide > 0) setMany(gridRoom(wide).many);
  }, [setMany]);
  // The size first, because everything else counts with it. It ends together with the grid: an effect that ends a moment later would still hear that it has no size any more.
  useLayoutEffect(() => {
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      const next = { wide: width, high: height, isMirrored: getComputedStyle(list.current!).direction === 'rtl' };
      size.current = latest.current!.size = next.wide > 0 ? next : undefined;
      if (size.current) setMany(gridRoom(width).many);
      movement.current?.fit(next);
      hold.again();
    });
    sizes.observe(high.current!);
    return () => sizes.disconnect();
  }, [hold, setMany]);
  // A browser says when the grid gets another size, but not when the page begins to read from right to left. Asking it that makes it calculate the whole page, so it is asked last.
  useEffect(() => {
    const isMirrored = getComputedStyle(list.current!).direction === 'rtl';
    if (size.current && size.current.isMirrored !== isMirrored) movement.current?.fit((size.current = latest.current!.size = { ...size.current, isMirrored }));
  });
  useLayoutEffect(() => {
    latest.current!.movement = movement.current ??= gridMovement(list.current!, (id) => setState((was) => ({ ...was, seen: was.seen.filter(({ item, gone }) => !gone || item.id !== id) })));
    movement.current.show(inPage.map(({ item: { id, shape, small }, at, gone }) => ({ id, shape, small, at, gone })));
    const its = tapped.current && here.find(({ id }) => id === tapped.current!.id);
    if (!its || !!its.small !== tapped.current!.isLarge) return;
    tapped.current = undefined;
    movement.current.reveal(its.id);
  }, [here, inPage]);
  useLayoutEffect(() => {
    // In the page, a card can have got another place among the others, and a browser forgets then how far somebody has scrolled in it.
    for (const [one, top] of scrolled.current) {
      if (!one.isConnected || getComputedStyle(one).overflowY === 'visible') scrolled.current.delete(one);
      else if (one.scrollTop !== top) one.scrollTo({ top, behavior: 'instant' });
    }
  }, [inPage]);
  useLayoutEffect(() => {
    hold.again();
    keys.again();
  }, [here]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const stops = hold.listen(list.current!);
    return () => {
      stops();
      hold.cancel();
      movement.current?.stop();
    };
  }, [hold]);

  /** Somebody has taken one away with its menu, so the focus was in it. It goes to the one that has its place now. */
  const taken = useRef<{ id: string; at: number }>(undefined);
  useLayoutEffect(() => {
    const was = taken.current;
    if (!was || here.some(({ id }) => id === was.id)) return;
    taken.current = undefined;
    if (!focusIsLost()) return;
    const next = cardsHere[Math.min(was.at, cardsHere.length - 1)] ?? PLUS.id;
    const cell = list.current!.children[inPage.findIndex(({ item, gone }) => !gone && item.id === next)];
    cell?.querySelector<HTMLElement>('a[href], button')?.focus({ preventScroll: true });
  }, [here, inPage]); // eslint-disable-line react-hooks/exhaustive-deps

  const { onKeyDownCapture, onClickCapture, ...hears } = hold.hears;
  const canHold = !!onOrder || !!onRemove;
  return (
    <ChangesSize value={changesSize}>
      <div {...rest} ref={ref} className={['nk-wg', canHold && 'nk-wg--held', className].filter(Boolean).join(' ')}>
        <NockerlMenu
          onActivate={({ id }) => {
            const its = about.current!;
            if (id === MOVE.id) return keys.start(its);
            taken.current = { id: its, at: cardsHere.indexOf(its) };
            onRemove?.(its);
          }}
        >
          {(api) => (
            <Reaches menu={api} by={menu}>
              <ul
                ref={list}
                className="nk-wg__list"
                role="list"
                aria-label={ariaLabel}
                {...hears}
                onKeyDownCapture={onKeyDownCapture}
                onScrollCapture={({ target }) => scrolled.current.set(target as Element, (target as Element).scrollTop)}
                onMouseDownCapture={keys.onMouseDownCapture}
                onClickCapture={(event) => keys.clicks(event) || onClickCapture(event)}
              >
                {inPage.map(({ item, at, gone, place }) => (
                  <li key={item.id} className={`nk-wg__cell${item.shape === 'square' ? '' : ` nk-wg__cell--${item.shape}`}`} style={gone ? undefined : styleOf(at, place, isAsListed)} inert={gone}>
                    {item === PLUS ? (
                      <button type="button" className="nk-wg__add" aria-label="Add a widget" onClick={() => onAdd?.()}>
                        <NockerlIcon name="plus" size={24} strokeWidth={1.5} />
                      </button>
                    ) : (
                      <>
                        <IsLarge value={item.grows ? !!item.small : undefined}>
                          <WidgetShape value={item.shape}>
                            <AsItWas isGone={gone}>
                              <Safe of={item.id} otherwise={(again) => <NockerlWidget title={item.name} hasFailed onRetry={again} />}>
                                {gone ? null : cardOf(item)}
                              </Safe>
                            </AsItWas>
                          </WidgetShape>
                        </IsLarge>
                        {canHold && (
                          <NockerlIconButton
                            className="nk-wg__menu"
                            icon={DOTS}
                            size={32}
                            label={`${item.name}: ${[onOrder && 'move', onRemove && 'take away'].filter(Boolean).join(' or ')}`}
                            aria-haspopup="menu"
                            aria-expanded={api.openTrigger === item.name && about.current === item.id}
                            onClick={(event) => {
                              about.current = item.id;
                              api.open(item.name, itemsFor(true), event.currentTarget, true);
                            }}
                          />
                        )}
                        {keys.taken === item.id && (
                          <div ref={getsFocus} className="nk-wg__takes" role="application" tabIndex={0} aria-label={`Move ${item.name}. The arrows move it, Enter keeps it, Escape puts it back.`} {...keys.hears} />
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </Reaches>
          )}
        </NockerlMenu>
        <div ref={high} className="nk-wg__high" aria-hidden="true" />
        <ComponentStyles name="widget-grid" css={NOCKERL_WIDGET_GRID_STYLES} />
      </div>
    </ChangesSize>
  );
});

/** CONTAINER: a function draws each card, and the app says what it is. OWNS the button at the last place. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlWidgetGrid;
