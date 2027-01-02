/**
 * FieldDropdown: the shared top-layer listbox popup for NockerlSelect and NockerlCombobox.
 * It sits above the whole page via AboveAll so no scrolling column, dialog, or window clips it,
 * stays clear of on-screen keyboards via visualViewport, flips above its field when room below
 * runs out, and keeps the active option scrolled into view. Internal; not published.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { MatchRange } from '../comboboxFilter.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { keyboardOver, pushedUp } from '../keyboard.js';
import { alongside, dropdown, follow } from '../place.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { AboveAll } from './Above.js';
import { listboxRun, NockerlListboxOption, type NockerlListboxOptionStatus } from './ListboxOption.js';

/** Maximum height of the scrollable option list, in pixels. */
export const DROPDOWN_HIGH = 248;
/** Maximum width that long option labels expand the list to when wider than its field. */
export const DROPDOWN_WIDE = 360;
/** Space between the field and the list, and margin from the viewport edges. */
export const DROPDOWN_GAP = 4;
export const DROPDOWN_EDGE = 8;

export const FIELD_DROPDOWN_STYLES = `
/* The lifted popover panel: depth comes from <NockerlSurface variant="panel" level={3}>.
   Motion grows out of the field and returns into it, flipping direction when placed above. */
.nk-dd__pop { position: absolute; pointer-events: auto; width: max-content; overflow: hidden; transform-origin: top center; transform: translateY(-4px) scale(.985); opacity: 0; }
.nk-dd__pop[data-side="top"] { transform-origin: bottom center; transform: translateY(4px) scale(.985); }
.nk-dd__pop.nk-dd__pop[data-shown="true"] { transform: none; opacity: 1; }
/* Side placement resolves on the first frame; only entry and exit animate. */
@media (prefers-reduced-motion: no-preference) {
  .nk-dd__pop[data-shown="true"], [inert] > .nk-dd__pop { transition: transform .14s var(--motion-easing-standard), opacity .14s var(--motion-easing-standard); }
}
.nk-dd__list { box-sizing: border-box; list-style: none; margin: 0; padding: var(--space-1); max-height: ${DROPDOWN_HIGH}px; overflow-y: auto; }
.nk-dd__list .nk-opt__primary, .nk-dd__list .nk-opt__secondary { white-space: normal; overflow-wrap: anywhere; }
/* Quiet group heading above its bucket of options. */
.nk-dd__group { box-sizing: border-box; font-size: var(--font-size-10); line-height: 1.75; letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); padding: var(--space-2) var(--space-2) var(--space-1); }
.nk-dd__group:not(:first-child) { border-top: var(--space-px) solid var(--color-card-hairline); margin-top: var(--space-1); }
`;

export interface FieldDropdownProps {
  /** Mounted in the DOM (true while open and during exit animation). */
  isThere: boolean;
  /** Interactive and open (false while leaving). */
  open: boolean;
  /** True after the first frame so the enter transition plays. */
  shown: boolean;
  /** The whole field wrapper (label + well + help) that the list anchors to without covering. */
  anchorRef: RefObject<HTMLElement | null>;
  /** The element that owns focus (trigger button for select, root/well for combobox). */
  buttonRef: RefObject<HTMLElement | null>;
  /** Whether the full-screen backdrop blocks outside clicks (true for select, false for combobox). */
  live?: boolean | undefined;
  /** Called on Escape, outside click (when live), or when the anchor leaves the document. */
  onDismiss: () => void;
  listId: string;
  labelledBy?: string | undefined;
  ariaLabel?: string | undefined;
  /** Gap between the anchor and the list, in pixels. Defaults to DROPDOWN_GAP (4). */
  gap?: number | undefined;
  /** Whether the list is at least as wide as its anchor ('anchor', default) or sized to its options ('content'). */
  minWidth?: 'anchor' | 'content' | undefined;
  multiselectable?: boolean | undefined;
  /** DOM id of the active option row to keep scrolled into view. */
  activeId?: string | undefined;
  /** Changes whenever the list content size may change (e.g. filtered options or count). */
  measureKey: unknown;
  popClassName?: string | undefined;
  listClassName?: string | undefined;
  /** Optional ref to the popup surface element (for outside-click checks when live is false). */
  popRef?: RefObject<HTMLDivElement | null> | undefined;
  children: ReactNode;
}

export function FieldDropdown({
  isThere,
  open,
  shown,
  anchorRef,
  buttonRef,
  live = true,
  onDismiss,
  listId,
  labelledBy,
  ariaLabel,
  gap = DROPDOWN_GAP,
  minWidth = 'anchor',
  multiselectable = false,
  activeId,
  measureKey,
  popClassName,
  listClassName,
  popRef: externalPopRef,
  children,
}: FieldDropdownProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const innerPopRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const popRef = externalPopRef ?? innerPopRef;
  const [vanished, setVanished] = useState(false);

  useEffect(() => {
    if (!isThere) setVanished(false);
  }, [isThere]);

  useLayoutEffect(() => {
    const [anchor, layer, pop, list] = [anchorRef.current, layerRef.current, popRef.current, listRef.current];
    if (!isThere || (vanished && !open) || !anchor || !layer || !pop || !list) return;
    const vanish = (): void => {
      layer.hidePopover?.();
      setVanished(true);
      onDismiss();
    };
    if (anchor.closest('[inert]') !== null) {
      vanish();
      return;
    }
    const put = (): void => {
      if (anchor.closest('[inert]') !== null) {
        vanish();
        return;
      }
      const field = anchor.getBoundingClientRect();
      const room = layer.getBoundingClientRect();
      // Account for an on-screen keyboard so the list flips above or shrinks instead of hiding behind it.
      const topCut = pushedUp(room.top);
      const bottomCut = keyboardOver(room.bottom);
      const visibleHeight = Math.max(0, room.height - topCut - bottomCut);
      // Width comes first because wrapped labels affect scrollHeight.
      if (minWidth === 'anchor') {
        pop.style.minWidth = `${field.width}px`;
        pop.style.maxWidth = `${Math.max(field.width, Math.min(DROPDOWN_WIDE, room.width - 2 * DROPDOWN_EDGE))}px`;
      } else {
        pop.style.minWidth = '';
        pop.style.maxWidth = `${Math.min(DROPDOWN_WIDE, room.width - 2 * DROPDOWN_EDGE)}px`;
      }
      const edges = pop.offsetHeight - list.offsetHeight;
      const { side, from, high } = dropdown(
        { top: field.top - topCut, height: field.height },
        Math.min(list.scrollHeight, DROPDOWN_HIGH) + edges,
        visibleHeight,
        { gap, edge: DROPDOWN_EDGE },
      );
      const actualFrom = from + topCut;
      const left = minWidth === 'anchor' && pop.offsetWidth <= Math.ceil(field.width)
        ? field.left
        : alongside(field, pop.offsetWidth, room.width, DROPDOWN_EDGE, false);
      pop.dataset['side'] = side;
      pop.style.inset = side === 'bottom' ? `${actualFrom}px auto auto ${left}px` : `auto auto ${room.height - actualFrom}px ${left}px`;
      list.style.maxHeight = `${Math.max(0, Math.min(DROPDOWN_HIGH, high - edges))}px`;
    };
    put();
    const stopFollow = follow(anchor, pop, put, onDismiss);
    const mo = typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          if (anchor.closest('[inert]') !== null) vanish();
        })
      : undefined;
    if (mo) {
      for (let el: Element | null = anchor; el && el !== document.documentElement; el = el.parentElement) {
        mo.observe(el, { attributes: true, attributeFilter: ['inert'] });
      }
    }
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', put);
      vv.addEventListener('scroll', put);
    }
    return () => {
      stopFollow();
      mo?.disconnect();
      if (vv) {
        vv.removeEventListener('resize', put);
        vv.removeEventListener('scroll', put);
      }
    };
  }, [isThere, open, vanished, measureKey, onDismiss, anchorRef, popRef, gap, minWidth]);

  // The active row is always in view: when the keyboard goes on, and when the list around it gets longer or shorter.
  useEffect(() => {
    if (!open || !activeId) return;
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(activeId)}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeId, open, measureKey]);

  if (!isThere || (vanished && !open)) return null;

  return (
    <AboveAll layerRef={layerRef} buttonRef={buttonRef} open={open} live={live} onDismiss={onDismiss}>
      {/* Keep focus in the trigger/input when clicking headings, empty states, or scrollbars. */}
      <NockerlSurface
        ref={popRef}
        variant="panel"
        level={3}
        className={['nk-dd__pop', popClassName].filter(Boolean).join(' ')}
        data-shown={shown}
        onMouseDown={(e) => e.preventDefault()}
      >
        <ul
          ref={listRef}
          className={['nk-dd__list', listClassName].filter(Boolean).join(' ')}
          id={listId}
          role="listbox"
          aria-labelledby={labelledBy}
          aria-label={labelledBy ? undefined : ariaLabel}
          aria-multiselectable={multiselectable || undefined}
        >
          {children}
        </ul>
        <ComponentStyles name="field-dropdown" css={FIELD_DROPDOWN_STYLES} />
      </NockerlSurface>
    </AboveAll>
  );
}

/** CONTAINER: hosts option rows and empty/loading states inside the lifted listbox panel. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export interface DropdownOption {
  value: string;
  label: string;
  secondary?: string | undefined;
  status?: NockerlListboxOptionStatus | undefined;
  disabled?: boolean | undefined;
}

export function highlightRange(text: string, range: MatchRange | null): ReactNode {
  if (!range) return text;
  const [start, end] = range;
  return (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export interface DropdownRowProps<T extends DropdownOption> {
  id: string;
  option: T;
  header: string | null;
  groupClassName: string;
  labelHit: MatchRange | null;
  secondaryHit: MatchRange | null;
  selected: boolean;
  run: ReturnType<typeof listboxRun>;
  active: boolean;
  navIndex: number;
  onActivate: (index: number) => void;
  onCommit: (option: T) => void;
}

/** Memoized option row so large lists (264+ entries) skip redundant row renders on navigation or typing. */
export const DropdownRow = memo(function DropdownRow<T extends DropdownOption>({
  id,
  option,
  header,
  groupClassName,
  labelHit,
  secondaryHit,
  selected,
  run,
  active,
  navIndex,
  onActivate,
  onCommit,
}: DropdownRowProps<T>) {
  return (
    <li role="presentation" style={{ listStyle: 'none' }}>
      {header && (
        <div className={`nk-dd__group ${groupClassName}`} role="presentation">
          {header}
        </div>
      )}
      <NockerlListboxOption
        id={id}
        primary={highlightRange(option.label, labelHit)}
        secondary={option.secondary != null ? highlightRange(option.secondary, secondaryHit) : undefined}
        status={option.status}
        selected={selected}
        run={run}
        active={active}
        disabled={option.disabled ?? false}
        onActivate={() => !option.disabled && onActivate(navIndex)}
        onSelect={() => onCommit(option)}
      />
    </li>
  );
}) as <T extends DropdownOption>(props: DropdownRowProps<T>) => ReactNode;

export default FieldDropdown;
