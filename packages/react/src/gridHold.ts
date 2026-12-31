/**
 * gridHold.ts: what a finger or a mouse does with a card of a page with widgets. Whoever stays on one lifts it, and with a mouse it is enough to pull it. Then
 * it is at his finger, and the others make room for it. Whoever lets go without having moved it gets its menu, and so does the right button.
 */
import type { DragEvent, MouseEvent, PointerEvent } from 'react';
import { edgeScroll, type EdgeScroll } from './edgeScroll.js';
import type { GridCorner, GridMovement, GridSize } from './gridMovement.js';
import { isEscape, spendEscape } from './layers.js';
import type { NockerlHoldPlace } from './useHold.js';
import { closestAmong, gridRoom, orderAfter, placesAmong, rowsFor, spanOf, type GridPlace, type GridTakes, type NockerlWidgetGridItem } from './widgetGrid.js';

/** So long somebody stays on a card until it lifts, in milliseconds. */
const HOLDS_AFTER = 400;
/** A finger that goes farther than this before that wants to scroll. */
const STILL = 8;
/** So far a mouse pulls until the card comes along. */
const PULLS = 6;
/** What a finger feels when it lifts, in milliseconds, on a device that can do that. */
const LIFTS = 16;

/** One that is on the page, with the shape that it has there. */
export type GridItem = NockerlWidgetGridItem & GridTakes;

/** What the grid looks like at this moment. */
export interface GridNow {
  /** All widgets of the app, also those that a filter hides. */
  all: readonly string[];
  /** Those that are on the page. */
  shown: readonly GridItem[];
  size: GridSize | undefined;
  movement: GridMovement | undefined;
  /** Whose card an element is in. */
  idOf: (element: Element) => string | undefined;
  /** The keyboard has one, so a finger can't take another one. */
  isTaken: boolean;
  onOrder: ((ids: string[]) => void) | undefined;
  /** Opens the menu of one. With `byKey` it begins with its first entry. */
  onMenu: ((id: string, at: Omit<NockerlHoldPlace, 'element'>) => void) | undefined;
  /** Whether that menu has something in it, for a finger and for a key. */
  hasMenu: (byKey: boolean) => boolean;
}

/** For the last one that somebody has asked about. With many cards it takes a few milliseconds, and a finger asks for each picture. */
const known = new WeakMap<GridNow['shown'], { id: string; many: number; places: readonly GridPlace[] }>();
/** All places that this one can have among the others on the page. */
export function placesOf(shown: GridNow['shown'], id: string, many: number): readonly GridPlace[] {
  const last = known.get(shown);
  if (last?.id === id && last.many === many) return last.places;
  const places = placesAmong(shown.filter((one) => one.id !== id), shown.find((one) => one.id === id) ?? { shape: 'square' }, many);
  known.set(shown, { id, many, places });
  return places;
}

/** Those on the page, with this one at place `to`. */
export function onPage(shown: GridNow['shown'], id: string, to: number): readonly string[] {
  const ids = shown.map((one) => one.id);
  return orderAfter(ids, ids, id, to);
}

/** This one stays at place `to` of the page, and the app hears of it when that is another one than before. */
export function putDown({ all, shown, movement, onOrder }: GridNow, id: string, to: number): void {
  const order = orderAfter(all, shown.map((one) => one.id), id, to);
  movement?.letGo(order === all ? undefined : onPage(shown, id, to));
  if (order !== all) onOrder?.([...order]);
}

/** Somebody has pressed on a card. It waits until he has stayed there long enough. */
interface Press {
  id: string;
  pointer: number;
  isMouse: boolean;
  /** Where that was, and where he is now. */
  from: { x: number; y: number };
  x: number;
  y: number;
  timer: ReturnType<typeof setTimeout>;
  /** From the corner of the card to the finger, as soon as it has lifted. */
  grab?: GridCorner | undefined;
  /** He has gone somewhere with it. */
  isMoved: boolean;
  /** At which place of the page it is. */
  to: number;
}

export interface GridHold {
  hears: Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture' | 'onPointerLeave', (event: PointerEvent<HTMLElement>) => void> &
    Record<'onClickCapture' | 'onContextMenu', (event: MouseEvent<HTMLElement>) => void> & { onDragStart: (event: DragEvent<HTMLElement>) => void; onKeyDownCapture: () => void };
  /** What a finger may not do meanwhile, such as scrolling the page. It returns how to stop that. */
  listen: (list: HTMLElement) => () => void;
  /** The page has other cards, or another size. */
  again: () => void;
  /** It goes back to where it was. */
  cancel: () => void;
  /** Whether somebody has one at his finger. */
  isOn: () => boolean;
}

/** In a card that is large, a finger scrolls the lists. So only its head can be held. */
const SCROLLS = '.nk-wdg__all--large > .nk-wdg__in';
/** What somebody writes in, or pulls by itself. There, a finger and the right button mean something else. */
const ITS_OWN = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="textbox"], [draggable="true"], video, audio';

export function gridHold(now: () => GridNow, listOf: () => HTMLElement | null): GridHold {
  let press: Press | undefined;
  let scroll: EdgeScroll | undefined;
  /** Whoever has held something and lets go has not clicked on it. */
  let isClick = true;
  /** A browser does not say who has asked for a menu. So it is whoever was there last, a finger, a mouse or a key. */
  let by: 'finger' | 'mouse' | 'key' = 'mouse';

  /** Where a finger is, from the beginning of the grid. */
  function pointAt({ x, y }: { x: number; y: number }, { wide, isMirrored }: GridSize): GridCorner {
    const { left, right, top, width } = listOf()!.getBoundingClientRect();
    const dense = wide / width || 1;
    return { x: (isMirrored ? right - x : x - left) * dense, y: (y - top) * dense };
  }

  /** The card goes to the finger, but no farther than to the first and to the last place. Beyond them, the page would get wider and higher. */
  function follow(): void {
    const { shown, size, movement } = now();
    const its = shown.find((one) => one.id === press?.id);
    if (!press?.grab || !its || !size || !movement) return;
    const { id, grab } = press;
    const { many, gap, side } = gridRoom(size.wide);
    const [wide, high, span, places] = [side + gap, size.high + gap, spanOf(its.shape, many), placesOf(shown, id, many)];
    const rows = rowsFor([...shown.filter((one) => one !== its), its], many);
    const lowest = Math.max(rows - span.down, ...places.map(({ down }) => down));
    const within = (at: number, most: number): number => Math.max(-gap / 2, Math.min(most + gap / 2, at));
    const at = pointAt(press, size);
    const corner = { x: within(at.x - grab.x, (many - span.across) * wide), y: within(at.y - grab.y, lowest * high) };
    press.to = closestAmong(places, { across: corner.x / wide, down: corner.y / high }, press.to);
    movement.hold(id, onPage(shown, id, press.to), corner);
  }

  function drop(): Press | undefined {
    clearTimeout(press?.timer);
    scroll?.stop();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', follow, true);
    const was = press;
    press = scroll = undefined;
    return was;
  }
  function cancel(): void {
    if (drop()?.grab) now().movement?.letGo(undefined);
  }
  function onKey(event: KeyboardEvent): void {
    if (!isEscape(event)) return;
    spendEscape(event);
    cancel();
  }

  function lift(isMoved: boolean): void {
    const { shown, size, movement, onOrder, onMenu, hasMenu } = now();
    if (!press) return;
    clearTimeout(press.timer);
    isClick = false;
    if (!onOrder || !size || !movement) {
      // Nobody can move it, so there is nothing to wait for.
      const { id, x, y } = drop()!;
      if (hasMenu(false)) onMenu?.(id, { x, y, byKey: false });
      return;
    }
    const list = listOf()!;
    try {
      // From here on, everything that this finger does belongs to the grid.
      list.setPointerCapture(press.pointer);
    } catch {
      // It has just gone. Then its last event comes in a moment.
    }
    // He has it where he has pressed on it, also when he is somewhere else by now.
    const [at, corner] = [pointAt(press.from, size), movement.cornerOf(press.id)];
    const to = shown.findIndex(({ id }) => id === press!.id);
    Object.assign(press, { grab: { x: at.x - corner.x, y: at.y - corner.y }, from: { x: press.x, y: press.y }, isMoved, to });
    if (!press.isMouse) navigator.vibrate?.(LIFTS);
    scroll = edgeScroll(list, follow);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', follow, true);
    follow();
  }

  const isIts = ({ pointerId }: PointerEvent<HTMLElement>): boolean => press?.pointer === pointerId;
  function onPointerUp(event: PointerEvent<HTMLElement>): void {
    if (!isIts(event)) return;
    const was = drop()!;
    if (!was.grab) return;
    if (was.isMoved) return putDown(now(), was.id, was.to);
    const { movement, onMenu, hasMenu } = now();
    movement?.letGo(undefined);
    if (hasMenu(false)) onMenu?.(was.id, { x: was.x, y: was.y, byKey: false });
  }
  return {
    hears: {
      onPointerDown(event) {
        const isMouse = event.pointerType === 'mouse';
        by = isMouse ? 'mouse' : 'finger';
        // A second finger changes nothing.
        if (!event.isPrimary) return;
        isClick = true;
        cancel();
        const target = event.target as Element;
        const { idOf, onOrder, hasMenu, isTaken } = now();
        const id = idOf(target);
        if (id === undefined || isTaken || event.defaultPrevented || event.button !== 0 || event.ctrlKey || !(onOrder || hasMenu(false)) || target.closest(`${ITS_OWN}, ${SCROLLS}`)) return;
        const { pointerId: pointer, clientX: x, clientY: y } = event;
        press = { id, pointer, isMouse, from: { x, y }, x, y, isMoved: false, to: 0, timer: setTimeout(() => lift(false), HOLDS_AFTER) };
      },
      onPointerMove(event) {
        if (!isIts(event) || !press) return;
        // Above a dialog or another window, a browser may not say that he has let go. Then the card would stay at his mouse.
        if (press.isMouse && event.buttons === 0) return onPointerUp(event);
        const { clientX: x, clientY: y } = event;
        Object.assign(press, { x, y });
        const far = Math.hypot(x - press.from.x, y - press.from.y);
        if (press.grab) {
          press.isMoved ||= far >= PULLS;
          follow();
          if (press.isMoved) scroll?.at(y);
        } else if (press.isMouse && now().onOrder ? far >= PULLS : far > STILL) {
          if (press.isMouse && now().onOrder) lift(true);
          else drop();
        }
      },
      onPointerUp,
      onPointerCancel(event) {
        if (isIts(event)) cancel();
      },
      /** The browser needs the finger for something else, and says no more than that. What the card itself loses when it lifts does not count. */
      onLostPointerCapture(event) {
        if (event.target === event.currentTarget && isIts(event)) cancel();
      },
      /** A mouse that has left the grid before anything has lifted says nothing any more. */
      onPointerLeave(event) {
        if (isIts(event) && !press?.grab) drop();
      },
      onClickCapture(event) {
        if (isClick || event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      },
      onContextMenu(event) {
        const { idOf, onMenu, hasMenu, isTaken } = now();
        const [target, byKey] = [event.target as Element, by === 'key'];
        const id = idOf(target);
        if (id === undefined || event.defaultPrevented || isTaken || !onMenu || !hasMenu(byKey) || target.closest(by === 'finger' ? `${ITS_OWN}, ${SCROLLS}` : ITS_OWN)) return;
        event.preventDefault();
        // A phone sends this for a finger that stays, too. What that one gets, it hears when it lets go.
        if (!isClick || (press && !press.isMouse)) return;
        drop();
        const { left, bottom } = target.getBoundingClientRect();
        onMenu(id, byKey ? { x: left, y: bottom, byKey } : { x: event.clientX, y: event.clientY, byKey });
      },
      /** A link or a picture would go on a journey of its own. */
      onDragStart(event) {
        if (press) event.preventDefault();
      },
      onKeyDownCapture() {
        by = 'key';
      },
    },
    listen(list) {
      const onTouchMove = (event: TouchEvent): void => {
        if (press?.grab && event.cancelable) event.preventDefault();
      };
      /** After that a phone would click on whatever is below the finger by then, such as the menu. */
      const onTouchEnd = (event: TouchEvent): void => {
        if (!isClick && event.cancelable) event.preventDefault();
      };
      list.addEventListener('touchmove', onTouchMove, { passive: false });
      list.addEventListener('touchend', onTouchEnd, { passive: false });
      return () => {
        list.removeEventListener('touchmove', onTouchMove);
        list.removeEventListener('touchend', onTouchEnd);
      };
    },
    again() {
      if (press && !now().shown.some(({ id }) => id === press!.id)) cancel();
      else follow();
    },
    cancel,
    isOn: () => press?.grab !== undefined,
  };
}
