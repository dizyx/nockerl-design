/**
 * NockerlMenu is what opens at a button that has more to do: its entries, with signs, shortcuts, checks, headings, and lists
 * beside them.
 *
 * It has two forms:
 *   - around one button: `<NockerlMenu items={actions} onActivate={…}><NockerlIconButton … /></NockerlMenu>`. It lies above
 *     the whole page, so no column cuts it off, and it does the rest by itself.
 *   - with a function, for several buttons, for a point on the page (a click with the other button of the mouse), or for a
 *     stage of its own that it never leaves. Without a `stageRef`, this form lies above the page, too.
 *
 * For choosing a value there is `NockerlSelect`, and for anything else than a list `NockerlPopover`.
 *
 * It is raised, with a neutral shadow and a light edge at the top. The marked entry has a soft cyan ground, a check is cyan,
 * and what takes something away is red. Only size and opacity move, and with less motion nothing does. Every color, size and
 * font is a token.
 *
 * The keys: the arrows, Home, End, Tab and the first letters of an entry go through the entries, the right arrow opens the
 * list beside one and the left arrow leaves it, Enter and Space choose, and Escape closes one list after the other. The
 * focus goes back to the button.
 *
 * No forwardRef: it has no element of its own while it is closed. The button keeps its own ref.
 */
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from 'react';
import { useCallback, useId, useLayoutEffect, useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useOpening } from '../opening.js';
import { beside, passOn } from '../passOn.js';
import { alongside, dropdown, follow, type Box } from '../place.js';
import { AboveAll } from './Above.js';
import { enter, MenuList, type MenuItem } from './MenuList.js';

export const NOCKERL_MENU_STYLES = `
/* the MENU surface: an elevated, lit-from-above panel (card gradient + neutral shadow + catch-light, NO glow).
   NockerlSurface (variant="panel", level 3) supplies the hairline, the 12px panel radius and the shadow.
   The gradient fill REPLACES its flat surface1, which takes both classes. */
.nk-mn-menu { box-sizing: border-box; position: absolute; z-index: 30; min-width: var(--size-container-xs); max-width: var(--size-container-md); color: var(--color-on-card);
  padding: var(--space-1); overflow: visible; transform: scale(.94); opacity: 0; transform-origin: var(--nk-mn-origin, top left); transition: transform .16s var(--motion-easing-standard), opacity .13s ease; }
.nk-mn-menu.nk-surface { background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); }
.nk-mn-menu[data-shown="true"] { transform: scale(1); opacity: 1; }
.nk-mn-menu--sub { z-index: 31; }
/* a SECTION LABEL: small, muted, uppercase; the menu's wayfinding (Voice's caption row). */
.nk-mn-section { box-sizing: border-box; padding: var(--space-2) var(--space-3) var(--space-1); font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); }
/* a SEPARATOR: a full-width hairline (Compose HorizontalDivider / Swift NockerlDivider). */
.nk-mn-sep { height: var(--space-px); margin: var(--space-1) var(--space-2); background: var(--color-card-hairline); }
/* an ITEM ROW: [check col] · [icon col] · label · [number / shortcut / chevron]. One row = one name. */
.nk-mn-item { box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: var(--space-2); font: inherit; font-size: var(--font-size-14); font-weight: var(--font-weight-label); text-align: left; text-decoration: none; cursor: pointer; color: var(--color-on-card); background: transparent; border: 0; border-radius: var(--radius-control); padding: var(--space-2) var(--space-2); min-height: calc(var(--space-8) + var(--space-1)); transition: background-color .1s, color .1s; }
/* the leading CHECK column, fixed width so labels align whether or not a row is checkable. */
.nk-mn-item__check { flex: 0 0 auto; width: var(--space-5); display: inline-flex; align-items: center; justify-content: center; color: var(--color-accent-primary); }
.nk-mn-item__check svg { display: block; width: 16px; height: 16px; }
.nk-mn-item__ico { flex: 0 0 auto; width: var(--space-5); display: inline-flex; align-items: center; justify-content: center; color: var(--color-on-card-muted); }
.nk-mn-item__ico svg { display: block; width: 17px; height: 17px; }
.nk-mn-item__lbl { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* the trailing SHORTCUT hint: mono + muted (Swift's .keyboardShortcut surfaced visually). */
.nk-mn-item__kbd { box-sizing: border-box; flex: 0 0 auto; font-family: var(--font-family-mono); font-size: var(--font-size-12); color: var(--color-on-card-muted); letter-spacing: var(--font-tracking-normal); padding-left: var(--space-2); }
/* how many there are */
.nk-mn-item__count { box-sizing: border-box; flex: 0 0 auto; padding-inline: var(--space-2) var(--space-1); color: var(--color-accent-primary); font-weight: var(--font-weight-light); }
.nk-mn-item[aria-disabled="true"] .nk-mn-item__count { color: inherit; }
.nk-mn-item__chev { box-sizing: border-box; flex: 0 0 auto; display: inline-flex; color: var(--color-on-card-muted); padding-left: var(--space-1); }
.nk-mn-item__chev svg { display: block; width: 16px; height: 16px; }
/* active (roving) / hover: an accent-SOFT wash (not a fill swap, not a glow). */
.nk-mn-item:hover, .nk-mn-item[data-active="true"] { background: var(--color-accent-primary-soft); color: var(--color-on-card); }
.nk-mn-item[data-active="true"] .nk-mn-item__ico, .nk-mn-item:hover .nk-mn-item__ico { color: var(--color-accent-primary); }
.nk-mn-item:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-mn-item:active { background: color-mix(in srgb, var(--color-accent-primary) 18%, transparent); }
/* the destructive item: red words and a red sign, divider-separated above. */
.nk-mn-item--danger { color: var(--color-on-card-error); }
.nk-mn-item--danger .nk-mn-item__ico { color: var(--color-status-error); }
.nk-mn-item--danger:hover, .nk-mn-item--danger[data-active="true"] { background: color-mix(in srgb, var(--color-status-error) 14%, transparent); }
.nk-mn-item--danger:hover .nk-mn-item__ico, .nk-mn-item--danger[data-active="true"] .nk-mn-item__ico { color: var(--color-status-error); }
/* A mouse that does not count, because it lies still or is only on its way to the list beside an entry. */
.nk-mn-menu[data-mouse] .nk-mn-item:hover:not([data-active="true"]) { background: transparent; }
.nk-mn-menu[data-mouse] .nk-mn-item:hover:not([data-active="true"], .nk-mn-item--danger) .nk-mn-item__ico { color: var(--color-on-card-muted); }
/* one that nobody can choose. Its sign has the color of its words, and nothing happens under the mouse. */
.nk-mn-item[aria-disabled="true"], .nk-mn-item[aria-disabled="true"]:hover { background: transparent; color: var(--color-on-card-muted); cursor: not-allowed; }
.nk-mn-item[aria-disabled="true"] .nk-mn-item__ico { color: inherit; }
/* SCRIM: invisible click-catcher that closes on an outside click (no dim; a dropdown isn't modal). */
.nk-mn-scrim { position: absolute; inset: 0; z-index: 20; border: 0; padding: 0; margin: 0; background: transparent; cursor: default; }
/* DIM scrim: a modal ground dim for a POINT-anchored contextual menu (long-press-pop); opacity-only fade, NO blur / glow. */
.nk-mn-scrim--dim { background: var(--color-scrim); opacity: 0; transition: opacity .16s var(--motion-easing-standard); }
.nk-mn-scrim--dim[data-shown="true"] { opacity: 1; }
/* above the page, the layer itself takes the click */
.nk-above > .nk-mn-scrim { pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  .nk-mn-item, .nk-mn-menu, .nk-mn-scrim--dim { transition: none; }
  .nk-mn-menu { transform: scale(1); }   /* appear in place, no scale pop */
}
`;

/** The menu that is open, and where: its button, or a point, measured from the corner of its room. */
export interface OpenState {
  trigger: string;
  data: MenuItem[];
  ax: number; ay: number; aw: number; ah: number;
  viaKeyboard: boolean;
}

/** What a function as `children` gets, to open the menu from several buttons or from a point. */
export interface MenuTriggerApi {
  /** Opens it at a button. With a key, the focus begins on the first entry. */
  open: (trigger: string, data: MenuItem[], el: HTMLButtonElement, viaKeyboard: boolean) => void;
  /** Opens it at a point of the window, like the one of a click. `restoreEl` gets the focus afterwards. */
  openAt: (x: number, y: number, data: MenuItem[], restoreEl: HTMLElement | null, viaKeyboard: boolean) => void;
  /** Closes it. With `false`, the focus stays where it is. */
  close: (restore?: boolean) => void;
  /** For the `onClick` of a button: opens it, or closes it when it is open already. */
  toggle: (trigger: string, data: MenuItem[], e: MouseEvent<HTMLButtonElement>) => void;
  /** For the `onKeyDown` of a button: Enter, Space and the arrow down open it. */
  triggerKey: (trigger: string, data: MenuItem[]) => (e: KeyboardEvent<HTMLButtonElement>) => void;
  /** Which one is open, for the `aria-expanded` of its button. */
  openTrigger: string | null;
}

export interface NockerlMenuProps {
  /** The entries, for the form around one button. */
  items?: MenuItem[] | undefined;
  /** Called with the entry that somebody has chosen, and with the click. Then the menu closes, except for a `checkbox`. */
  onActivate?: ((item: MenuItem, event: MouseEvent<HTMLElement>) => void) | undefined;
  /** Which entries of the kind `checkbox` are on, by their `id`. */
  checks?: Record<string, boolean> | undefined;
  /** The `id` of the chosen entry of the kind `radio`. */
  radio?: string | undefined;
  /** The `id` of an entry that gets a check in front of it, because it is the current one. */
  current?: string | undefined;
  /** The one button that it belongs to. Or a function for several of them, which gets `{ open, openAt, close, toggle, triggerKey, openTrigger }`. */
  children: ReactElement | ((api: MenuTriggerApi) => ReactNode);
  /** An element that the menu never leaves. Without it, the menu lies above the whole page. */
  stageRef?: RefObject<HTMLDivElement | null> | undefined;
  /** The buttons by their names, when they may become other elements while the menu is open. */
  triggerRefs?: RefObject<Record<string, HTMLButtonElement | null>> | undefined;
  /** Dims the page behind it, as for a menu that comes up after a long press. */
  dim?: boolean | undefined;
  /** Without `onActivate`: gets the change of a `checkbox`. */
  setChecks?: ((updater: (c: Record<string, boolean>) => Record<string, boolean>) => void) | undefined;
  /** Without `onActivate`: gets the `id` of a chosen `radio`. */
  setRadio?: ((id: string) => void) | undefined;
  /** Without `onActivate`: gets the words of the chosen entry. */
  setLast?: ((label: string) => void) | undefined;
}

/** What stays free at each edge of its room, and between it and its button. */
const EDGE = 8;
const GAP = 6;
/** The name of a menu that opens at a point, and of the one around a single button. */
const [POINT, BUTTON] = ['__point__', 'button'];

interface Opened extends OpenState {
  /** The `id` of its button. */
  buttonId: string | undefined;
  /** Its button is the last one in its row. */
  isLast: boolean;
  /** Each one is a new one, also when the same menu opens again while it still goes away. */
  key: number;
}
let count = 0;

/**
 * A menu at a button:
 *
 * <NockerlMenu items={actions} onActivate={(item) => run(item.id)}>
 *   <NockerlIconButton icon={more} label="Session actions" />
 * </NockerlMenu>
 *
 * It opens below the button, or above it when there is no room, and scrolls when there is none anywhere. The page behind it
 * holds still, and a click beside it only closes it.
 */
export function NockerlMenu({
  items, onActivate, checks, radio, current, children, stageRef, triggerRefs, dim = false, setChecks, setRadio, setLast, ...fromAround
}: NockerlMenuProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { open, shown, leaves, button, show, hide } = useOpening<Opened>();
  const [listId, titleId, buttonId] = [useId(), useId(), useId()];
  const isAround = typeof children !== 'function';
  const data = isAround ? items : open?.data;
  const roomOf = useCallback((): HTMLElement | null => (stageRef ? stageRef.current : layerRef.current), [stageRef]);

  const close = useCallback((restore = true) => {
    // The button may be another element by now.
    const now = open && triggerRefs?.current?.[open.trigger];
    if (now) button.current = now;
    hide(restore ? document.querySelectorAll(`[role="menu"][id^="${CSS.escape(listId)}"]`) : null);
  }, [open, triggerRefs, button, hide, listId]);

  const openAtBox = (trigger: string, rows: MenuItem[], at: Box, el: HTMLElement | null, viaKeyboard: boolean): void => {
    const stage = stageRef?.current;
    if (stageRef && !stage) return;
    const from = stage?.getBoundingClientRect() ?? { left: 0, top: 0 };
    if (triggerRefs?.current) triggerRefs.current[trigger] = el as HTMLButtonElement | null;
    show({ trigger, data: rows, ax: at.left - from.left, ay: at.top - from.top, aw: at.width, ah: at.height, viaKeyboard, buttonId: el?.id, isLast: !el?.nextElementSibling, key: ++count }, el);
  };
  const openMenu = (trigger: string, rows: MenuItem[], el: HTMLElement, viaKeyboard: boolean): void => openAtBox(trigger, rows, el.getBoundingClientRect(), el, viaKeyboard);
  const isOpen = (trigger: string): boolean => open?.trigger === trigger && !leaves;
  const toggle = (trigger: string, rows: MenuItem[], el: HTMLElement, viaKeyboard: boolean): void => (isOpen(trigger) ? close() : openMenu(trigger, rows, el, viaKeyboard));

  useLayoutEffect(() => {
    const [list, room, el] = [listRef.current, roomOf(), button.current];
    if (!open || !list || !room) return;
    const put = (): void => {
      const size = room.getBoundingClientRect();
      // Above the page, it goes along with its button. A stage takes it along by itself, and a point stays where it is.
      const at = stageRef || !el || open.trigger === POINT ? { left: open.ax, top: open.ay, width: open.aw, height: open.ah } : el.getBoundingClientRect();
      // How high it would like to be, also when it is lower at the moment.
      const high = list.scrollHeight + list.offsetHeight - list.clientHeight;
      const left = alongside(at, list.offsetWidth, size.width, EDGE, !!stageRef);
      let top: number;
      if (stageRef) {
        const below = at.top + at.height + GAP;
        top = Math.max(EDGE, below + high + EDGE > size.height ? at.top - high - GAP : below);
      } else {
        const { side, from, high: most } = dropdown(at, high, size.height, { gap: GAP, edge: EDGE });
        top = side === 'bottom' ? from : from - Math.min(high, most);
        list.style.maxHeight = high > most ? `${most}px` : '';
        list.style.overflowY = high > most ? 'auto' : '';
      }
      list.style.left = `${left}px`;
      list.style.top = `${top}px`;
      list.style.setProperty('--nk-mn-origin', `${top < at.top ? 'bottom' : 'top'} ${left > at.left ? 'right' : 'left'}`);
    };
    put();
    if (!stageRef) return follow(el ?? document.body, list, put, () => close(false));
  }, [open, data, roomOf, stageRef, button, close]);

  useLayoutEffect(() => {
    if (open?.viaKeyboard) enter(listRef.current, true);
    else if (open) listRef.current?.focus({ focusVisible: false });
  }, [open]);

  const activate = (item: MenuItem, event: MouseEvent<HTMLElement>, parent?: MenuItem): void => {
    if (onActivate) {
      // First it closes. So the focus is back on the button when your app puts it somewhere else, or opens a dialog.
      if (item.kind !== 'checkbox') close();
      onActivate(item, event);
    } else if (item.kind === 'checkbox') {
      setChecks?.((c) => ({ ...c, [item.id]: !c[item.id] }));
      setLast?.(`${item.label} ${!checks?.[item.id] ? 'on' : 'off'}`);
    } else if (item.kind === 'radio') {
      setRadio?.(item.id);
      setLast?.(`Sort: ${item.label}`);
    } else {
      setLast?.(parent ? `${parent.label} → ${item.label}` : item.label);
      close();
    }
  };

  const list = open && (
    <MenuList
      key={open.key} listRef={listRef} id={listId} name={{ 'aria-labelledby': isAround ? open.buttonId : titleId }} items={data ?? []}
      byKey={open.viaKeyboard} shown={shown} checks={checks} radio={radio} current={current} roomOf={roomOf} onActivate={activate} onBack={close}
    >
      {!isAround && <span id={titleId} hidden>{open.trigger === POINT ? 'Menu' : `${open.trigger} menu`}</span>}
    </MenuList>
  );
  const scrim = `nk-mn-scrim${dim ? ' nk-mn-scrim--dim' : ''}`;
  const menu = open && (stageRef ? (
    <>
      <button type="button" className={scrim} data-shown={shown} tabIndex={-1} aria-hidden="true" onPointerDown={(e) => e.preventDefault()} onClick={() => close()} />
      {list}
    </>
  ) : (
    <AboveAll key={open.key} layerRef={layerRef} buttonRef={button} open={!leaves} onDismiss={close}>
      {dim && <div className={scrim} data-shown={shown} />}
      {list}
    </AboveAll>
  ));
  const styles = <ComponentStyles name="menu" css={NOCKERL_MENU_STYLES} />;

  if (!isAround) {
    const triggers = children({
      open: openMenu,
      openAt: (x, y, rows, restoreEl, viaKeyboard) => openAtBox(POINT, rows, { left: x, top: y, width: 0, height: 0 }, restoreEl, viaKeyboard),
      close,
      toggle: (trigger, rows, e) => toggle(trigger, rows, e.currentTarget, false),
      triggerKey: (trigger, rows) => (e) => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        toggle(trigger, rows, e.currentTarget, true);
      },
      openTrigger: open?.trigger ?? null,
    });
    // Above the page, it comes first. Behind the last button of a row, that button would get a margin.
    return stageRef ? <>{triggers}{menu}{styles}</> : <>{menu}{triggers}{styles}</>;
  }

  const isUp = isOpen(BUTTON);
  // A tooltip around it gives us what is for the button.
  const opener = passOn(passOn(children, fromAround), {
    id: buttonId, 'aria-haspopup': 'menu', 'aria-expanded': isUp, 'aria-controls': isUp ? listId : undefined,
    // With Enter and Space, a browser says that there were no clicks at all.
    onClick: (e: MouseEvent<HTMLElement>) => toggle(BUTTON, items ?? [], e.currentTarget, e.detail === 0),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'ArrowDown' || isUp) return;
      e.preventDefault();
      openMenu(BUTTON, items ?? [], e.currentTarget, true);
    },
  });
  return beside(opener, open && <>{menu}{styles}</>, !!open?.isLast);
}

// Its entries are data, and what it stands around keeps its own contract. A LEAF that owns the click beside it, in a stage.
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlMenu;
