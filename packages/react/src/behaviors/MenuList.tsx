/**
 * MenuList is one list of a menu: its entries, what the keys do in it, and the list that an entry opens beside it. It is
 * an inner part of `NockerlMenu`, and it is not published.
 *
 * The focus is always on one entry, and that one is marked. Only when somebody opens the menu with the mouse, it is on the
 * list itself, and nothing is marked yet.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, KeyboardEvent, MouseEvent, PointerEvent, ReactNode, RefObject } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { spend } from '../layers.js';
import { besideMenu, follow, isOnTheWay, type Point } from '../place.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { isLetter, Typed } from '../typing.js';

export type ItemKind = 'action' | 'checkbox' | 'radio';
export interface MenuItem {
  /** Names the entry. */
  id: string;
  /** The words of the entry. */
  label: string;
  /** A sign before them. */
  icon?: ReactNode;
  /** The keys that do the same, at the end of the entry. They are only words: the app listens for them by itself. */
  shortcut?: string | undefined;
  /** A number at the end of the entry, like how many there are. It is cyan. */
  count?: number | undefined;
  /** `checkbox` and `radio` have a check in front of them. After a click on a `checkbox`, the menu stays open. */
  kind?: ItemKind | undefined;
  /** For whom the radio entries of a menu belong together. */
  group?: string | undefined;
  /** Red, for something that takes something away. */
  danger?: boolean | undefined;
  /** Shows the entry, but nobody can choose it. */
  disabled?: boolean | undefined;
  /** Makes it a real link, which one can also open in a new tab. For a router, call `event.preventDefault()` in `onActivate`. */
  href?: string | undefined;
  /** More entries, in a list beside this one. */
  submenu?: MenuItem[] | undefined;
  /** A heading above it. */
  sectionAbove?: string | undefined;
  /** A line above it. */
  dividerAbove?: boolean | undefined;
}

/** For a menu in which no entry has both: its checks and its signs stand in one column. */
export const OneColumn = createContext(false);

const IconCheck = <NockerlIcon path="M20 6 9 17l-5-5" />;
const IconChevR = <NockerlIcon path="m9 6 6 6-6 6" />;

/** How long the mouse has to stop at an entry on its way to a list, until it is meant after all, in milliseconds. */
const STOPS = 200;

const entriesOf = (list: HTMLElement | null): NodeListOf<HTMLElement> | undefined => list?.querySelectorAll<HTMLElement>('.nk-mn-item');

/** With the mouse, nobody needs the ring of the browser. After a key, the browser knows by itself. */
const ring = (byKey: boolean): FocusOptions => (byKey ? {} : { focusVisible: false });

/** Puts the focus on the first entry that somebody can choose, or on the list when there is none. */
export function enter(list: HTMLElement | null, byKey: boolean): void {
  const first = list?.querySelector<HTMLElement>('.nk-mn-item:not([aria-disabled="true"])');
  (first ?? list)?.focus(ring(byKey));
}

export interface MenuListProps {
  listRef: RefObject<HTMLDivElement | null>;
  id: string;
  /** Its name for a screen reader. */
  name: Pick<HTMLAttributes<HTMLElement>, 'aria-label' | 'aria-labelledby'>;
  items: MenuItem[];
  /** The entry that opened it. The menu itself has none. */
  parent?: MenuItem | undefined;
  /** Somebody opened it with a key. */
  byKey: boolean;
  shown: boolean;
  checks: Record<string, boolean> | undefined;
  radio: string | undefined;
  current: string | undefined;
  /** Its room: the window, or a stage. */
  roomOf: () => HTMLElement | null;
  onActivate: (item: MenuItem, event: MouseEvent<HTMLElement>, parent: MenuItem | undefined) => void;
  /** Escape, and in the list of an entry also the left arrow. */
  onBack: () => void;
  children?: ReactNode;
}

export function MenuList({ listRef, id, name, items, parent, byKey, shown, checks, radio, current, roomOf, onActivate, onBack, children }: MenuListProps) {
  const [active, setActive] = useState(-1);
  /**
   * A mouse that does not count: `lies`, because the list has come up right under it with a key and nobody has moved it,
   * or `passes`, because it is on its way to the list beside an entry.
   */
  const [mouse, setMouse] = useState<'lies' | 'passes' | undefined>(byKey ? 'lies' : undefined);
  /** Where it left the entry whose list is open, where it was a moment ago, and what happens when it stops there. */
  const way = useRef<{ left: Point; before: Point; stops?: number | undefined } | null>(null);
  useEffect(() => () => window.clearTimeout(way.current?.stops), []);
  /** Which entry has its list open, and whether somebody did that with a key. */
  const [beside, setBeside] = useState<{ entry: number; byKey: boolean } | null>(null);
  const besideRef = useRef<HTMLDivElement>(null);
  const [typed] = useState(() => new Typed());

  useLayoutEffect(() => {
    const [menu, list] = [listRef.current, besideRef.current];
    const entry = beside && entriesOf(menu)?.[beside.entry];
    if (!menu || !list || !entry) return;
    const put = (): void => {
      const room = roomOf()?.getBoundingClientRect();
      if (!room) return;
      const its = menu.getBoundingClientRect();
      // Both stand in the same room. So the place that the menu has there counts, without the edge of the room itself.
      const [left, top] = [parseFloat(menu.style.left), parseFloat(menu.style.top)];
      const at = besideMenu({ left, width: its.width }, top + entry.getBoundingClientRect().top - its.top, { width: list.offsetWidth, height: list.offsetHeight }, room, 8);
      list.style.left = `${at.left}px`;
      list.style.top = `${at.top}px`;
    };
    put();
    enter(list, beside.byKey);
    return follow(entry, list, put, () => setBeside(null));
  }, [beside, listRef, roomOf]);

  /** The next entry in that direction that somebody can choose. After the last one comes the first one again. */
  const next = (from: number, by: 1 | -1): number => {
    for (let n = 1; n <= items.length; n++) {
      const i = (from + by * n + items.length * 2) % items.length;
      if (!items[i]!.disabled) return i;
    }
    return -1;
  };
  const focus = (i: number, byKey: boolean): void => entriesOf(listRef.current)?.[i]?.focus(ring(byKey));
  const openBeside = (entry: number, byKey: boolean): void => (beside?.entry === entry ? enter(besideRef.current, byKey) : setBeside({ entry, byKey }));

  const onKeyDown = (e: KeyboardEvent): void => {
    const k = e.key;
    const at = items[active];
    if (k === 'Escape' || (k === 'ArrowLeft' && parent)) {
      spend(e);
      onBack();
      return;
    }
    if (k === 'ArrowDown' || (k === 'Tab' && !e.shiftKey)) focus(next(active, 1), true);
    else if (k === 'ArrowUp' || k === 'Tab') focus(next(Math.max(active, 0), -1), true);
    else if (k === 'Home') focus(next(-1, 1), true);
    else if (k === 'End') focus(next(0, -1), true);
    else if (k === 'ArrowRight' && at?.submenu) openBeside(active, true);
    else if (k === 'Enter' && at?.href !== undefined) return; // it belongs to the browser, which knows about new tabs
    else if (k === 'Enter' || (k === ' ' && !typed.goesOn)) entriesOf(listRef.current)?.[active]?.click();
    else if (isLetter(e)) focus(typed.add(k, items.map((it) => (it.disabled ? undefined : it.label)), active), true);
    else return;
    e.preventDefault();
  };

  const point = (i: number, at: Point): void => {
    way.current = { left: at, before: at };
    setMouse(undefined);
    if (items[i]!.disabled) {
      setActive(-1);
      listRef.current?.focus(ring(false));
    } else focus(i, false);
    setBeside(items[i]!.submenu ? { entry: i, byKey: false } : null);
  };

  // The words of all entries stand in line, also when only some of them have a check or a sign.
  const hasChecks = current != null || items.some((one) => one.kind === 'checkbox' || one.kind === 'radio');
  const hasIcons = items.some((one) => !!one.icon);
  const shares = useContext(OneColumn);

  const entry = (it: MenuItem, i: number): ReactNode => {
    const isChecked = it.kind === 'radio' ? radio === it.id : it.kind === 'checkbox' ? !!checks?.[it.id] : current === it.id;
    const isOpen = beside?.entry === i;
    const props = {
      role: it.kind === 'checkbox' ? 'menuitemcheckbox' : it.kind === 'radio' ? 'menuitemradio' : 'menuitem',
      tabIndex: active === i ? 0 : -1,
      'data-active': active === i || undefined,
      'aria-checked': it.kind === 'checkbox' || it.kind === 'radio' ? isChecked : undefined,
      'aria-disabled': it.disabled || undefined,
      'aria-haspopup': it.submenu ? ('menu' as const) : undefined,
      'aria-expanded': it.submenu ? isOpen : undefined,
      'aria-controls': isOpen ? `${id}-${i}` : undefined,
      className: `nk-mn-item${it.danger ? ' nk-mn-item--danger' : ''}`,
      onFocus: () => setActive(i),
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const now = { x: e.clientX, y: e.clientY };
        const on = way.current;
        window.clearTimeout(on?.stops);
        if (beside?.entry === i) way.current = { left: now, before: now };
        else if (on && besideRef.current && isOnTheWay(on.left, on.before, now, besideRef.current.getBoundingClientRect())) {
          setMouse('passes');
          way.current = { left: on.left, before: now, stops: window.setTimeout(() => point(i, now), STOPS) };
        } else if (beside || mouse || e.currentTarget !== document.activeElement) point(i, now);
      },
      onClick: (e: MouseEvent<HTMLElement>) => {
        if (it.disabled) return;
        if (it.submenu) openBeside(i, e.detail === 0);
        else onActivate(it, e, parent);
      },
    };
    const inside = (
      <>
        {hasChecks && !(shares && it.icon) && <span className="nk-mn-item__check">{isChecked ? IconCheck : null}</span>}
        {hasIcons && !(shares && !it.icon) && <span className="nk-mn-item__ico">{it.icon ?? null}</span>}
        <span className="nk-mn-item__lbl">{it.label}</span>
        {it.count !== undefined && <span className="nk-mn-item__count">{it.count.toLocaleString('en-US')}</span>}
        {it.shortcut && <span className="nk-mn-item__kbd">{it.shortcut}</span>}
        {it.submenu && <span className="nk-mn-item__chev">{IconChevR}</span>}
      </>
    );
    return (
      <div key={it.id} role="none">
        {!parent && it.dividerAbove && <div className="nk-mn-sep" role="separator" />}
        {!parent && it.sectionAbove && <div className="nk-mn-section" role="presentation">{it.sectionAbove}</div>}
        {it.href !== undefined && !it.disabled ? <a href={it.href} {...props}>{inside}</a> : <button type="button" {...props}>{inside}</button>}
      </div>
    );
  };

  const opener = beside && items[beside.entry];
  return (
    <>
      <NockerlSurface
        ref={listRef} id={id} variant="panel" level={3} className={`nk-mn-menu${parent ? ' nk-mn-menu--sub' : ''}`} data-shown={shown}
        data-mouse={mouse} role="menu" {...name} tabIndex={-1} onKeyDown={onKeyDown} onPointerLeave={() => window.clearTimeout(way.current?.stops)}
      >
        {children}
        {items.map(entry)}
      </NockerlSurface>
      {opener?.submenu && (
        <MenuList
          key={beside!.entry} listRef={besideRef} id={`${id}-${beside!.entry}`} name={{ 'aria-label': opener.label }} items={opener.submenu} parent={opener} byKey={beside!.byKey}
          shown={shown} checks={checks} radio={radio} current={current} roomOf={roomOf} onActivate={onActivate}
          onBack={() => { focus(beside!.entry, true); setBeside(null); }}
        />
      )}
    </>
  );
}

/** LEAF: its entries are data. It is the one place where an entry of a menu is made. */
export const compose = { tier: 'leaf', owns: ['button', 'a', 'role=menu', 'role=menuitem'] } satisfies ComposeContract;
