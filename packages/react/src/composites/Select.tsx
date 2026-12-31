/**
 * NockerlSelect chooses one thing from a list: a model, a provider, a theme. The field shows what is chosen, and a click
 * on it opens the list.
 *
 * The list lies above the whole page (`Above.tsx`), so no column and no dialog cuts it off. It stands right below its field, or
 * above it when there is no room below. It is as wide as its longest name needs it, and never narrower than its field. A name
 * that still has no room goes on in a second line. The label and the line of help can still be read.
 *
 * For two to five short things there is `NockerlSegmentedControl`, for a few that need an explanation
 * `NockerlRadioGroup`, and for actions `NockerlMenu`.
 *
 * How it looks:
 *   - The field is sunken, and the list is raised, with a neutral shadow and a light edge at the top.
 *   - The chosen entry has a cyan edge, cyan words and a check at its end, but no fill. The entry at which the keys are has
 *     a neutral ground and a thin cyan ring. One entry can be both.
 *   - An error is red, and has a sign and words. A color alone tells nobody anything.
 *   - The dot of an entry has the color of a status.
 *   - Only place, size and opacity move, and with less motion nothing does. The list comes out of its field and goes back into it.
 *
 * The focus stays on the button all the time, and `aria-activedescendant` says at which entry the keys are. Enter, Space
 * and the arrows open the list. In it, the arrows, Home, End and the first letters go to an entry, Enter and Space take
 * it, and Escape and Tab close the list without taking one. While it is closed, the first letters take an entry at once, as
 * in the list of a browser.
 *
 * Every color, size and font is a token. The few numbers are only geometry.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { NockerlWell } from '../primitives/Well.js';
import { AboveAll } from '../behaviors/Above.js';
import { NockerlListboxOption } from '../behaviors/ListboxOption.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useOpening } from '../opening.js';
import { alongside, dropdown, follow } from '../place.js';
import { isLetter, Typed } from '../typing.js';

export type NockerlSelectStatus = 'success' | 'warning' | 'error' | 'info' | 'idle';
export type NockerlSelectSize = 'sm' | 'md';

export interface NockerlSelectOption {
  /** Names the entry. `onChange` is called with it. */
  value: string;
  /** The words of the entry. */
  label: string;
  /** A smaller line below them. */
  secondary?: string | undefined;
  /** A dot before the words, in the color of a status. The field shows the one of the chosen entry, too. */
  status?: NockerlSelectStatus | undefined;
  /** The heading above it, when `grouped` is on. Entries of the same group follow each other. */
  group?: string | undefined;
  /** Shows the entry, but nobody can choose it. */
  disabled?: boolean | undefined;
}

// Leading status dots use STATUS tokens only. Cyan is reserved for the selected
// check (selection != status on color).
const STATUS_COLOR: Record<NockerlSelectStatus, string> = {
  success: 'var(--color-status-success)',
  warning: 'var(--color-status-warning)',
  error: 'var(--color-status-error)',
  info: 'var(--color-status-info)',
  idle: 'var(--color-divider)',
};

/** How high the list gets, in pixels. A longer one scrolls. */
const HIGH = 248;
/** How wide its names make it, at most. A field that is wider has a list of the same width. */
const WIDE = 360;
/** What stays free between it and its field, and at each edge of the window. */
const GAP = 4;
const EDGE = 8;

// The trigger WELL sinks; the popover CARD lifts. Fills are static: only brightness /
// transform / opacity animate. All values are tokens; the dark stage resolves cyan to #0cc0df.
// The recessed-well recipe lives in NockerlWell; the lifted-panel recipe lives in NockerlSurface;
// the option-row recipe lives in NockerlListboxOption. This block keeps ONLY the chrome those
// primitives do not set.
export const NOCKERL_SELECT_STYLES = `
/* In a row, it gets as narrow as the row wants it, and its words are cut. */
.nk-sel { min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); position: relative; overflow-wrap: break-word; }
.nk-sel__label { font-size: var(--font-size-12); font-weight: var(--font-weight-label); color: var(--color-on-card); line-height: var(--font-line-height-20); }
.nk-sel__req { color: var(--color-on-card-error); margin-left: var(--space-0-5); }
/* The TRIGGER: a recessed WELL (fields sink). It is a BUTTON, not an input (you pick,
   you don't type). The recessed-well recipe (fill / border / radius / inner sink shadow +
   top catch-light / hover / cyan focus OUTLINE ring / error red border + ring / disabled)
   lives in the NockerlWell primitive; the trigger passes is-focus (open OR focused) /
   is-error / is-disabled through NockerlWell's className and keeps its .nk-sel__trigger class
   so the descendant selectors below still match. This block keeps ONLY the button chrome
   NockerlWell does not set: width / text-align / cursor / color / font. */
.nk-well.nk-sel__trigger { width: 100%; text-align: left; cursor: pointer; color: var(--color-on-card); font: inherit; }
.nk-well.nk-sel__trigger--md { min-height: var(--size-min-touch); padding: var(--space-2) var(--space-2) var(--space-2) var(--space-3); }
.nk-well.nk-sel__trigger--sm { min-height: 34px; padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2); }
/* The well has our ring for the focus, and the one of the browser came on top of it. With the high contrast of Windows,
   shadows are gone, and this line gets a color. */
.nk-well.nk-sel__trigger:focus-visible { outline: var(--space-0-5) solid transparent; }
/* disabled: NockerlWell draws the flat recessed treatment; the trigger only tints its own
   descendants and swaps the cursor. Two-class specificity so it beats NockerlWell's hover. */
.nk-well.nk-sel__trigger.is-disabled { cursor: not-allowed; }
.nk-well.nk-sel__trigger.is-disabled .nk-sel__value, .nk-well.nk-sel__trigger.is-disabled .nk-sel__placeholder { color: var(--color-on-card-muted); }
/* the leading status dot inside the trigger (mirrors the chosen option's mark) */
.nk-sel__lead { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; }
.nk-sel__dot { width: 9px; height: 9px; border-radius: var(--radius-pill); }
/* the value area: the chosen label on one line, or the placeholder */
.nk-sel__value { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card);
  font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-sel__trigger--sm .nk-sel__value, .nk-sel__trigger--sm .nk-sel__placeholder { font-size: var(--font-size-12); }
.nk-sel__placeholder { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  color: color-mix(in srgb, var(--color-on-card-muted) 78%, transparent); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
/* the trailing chevron flips when open (transform, an interpolatable prop). Mirrors Android ArrowDropDown / Swift chevron. */
.nk-sel__chev { box-sizing: border-box; flex: 0 0 auto; color: var(--color-on-card-muted); display: inline-flex; padding-right: var(--space-1); transition: transform .16s var(--motion-easing-standard); }
.nk-sel__trigger.is-open .nk-sel__chev { transform: rotate(180deg); }
/* An OPEN trigger is a SELECTION state ("a choice is in progress"), not a focus state,
   so its EDGE takes the thin selection weight, matching the Swift/Compose twins and the
   NavItem reference. Three-class specificity beats NockerlWell's shared .is-focus border-color
   WITHOUT touching it, so every other field keeps its focus edge exactly as-is. The a11y focus
   RING (NockerlWell's box-shadow) is deliberately untouched: focus stays fully visible, and
   only the border (the part that says "chosen") softens. */
.nk-well.nk-sel__trigger.is-open { border-width: var(--border-width-selection); border-color: color-mix(in srgb, var(--color-accent-primary) 45%, transparent); }
.nk-sel__chev svg { display: block; width: 18px; height: 18px; }
.nk-sel__trigger--sm .nk-sel__chev svg { width: 16px; height: 16px; }
/* The LIFTED popover CARD: depth lives here (neutral drop shadow + top catch-light, never a glow).
   all of it comes from <NockerlSurface variant="panel" level={3}>; this rule adds only the motion. It comes out of
   its field and goes back into it, so above it, it comes from below. */
.nk-sel__pop { position: absolute; width: max-content; overflow: hidden; transform-origin: top center; transform: translateY(-4px) scale(.985); opacity: 0; }
.nk-sel__pop[data-side="top"] { transform-origin: bottom center; transform: translateY(4px) scale(.985); }
.nk-sel__pop.nk-sel__pop[data-shown="true"] { transform: none; opacity: 1; }
/* On which side it stands is known a moment after it is there. That is no movement, so only its way in and its way out are one. */
@media (prefers-reduced-motion: no-preference) {
  .nk-sel__pop[data-shown="true"], [inert] > .nk-sel__pop { transition: transform .14s var(--motion-easing-standard), opacity .14s var(--motion-easing-standard); }
}
.nk-sel__list { box-sizing: border-box; list-style: none; margin: 0; padding: var(--space-1); max-height: ${HIGH}px; overflow-y: auto; }
.nk-sel__list .nk-opt__primary, .nk-sel__list .nk-opt__secondary { white-space: normal; overflow-wrap: anywhere; }
/* group header: a quiet caption above its bucket of options (aligns over the option text column) */
.nk-sel__group { box-sizing: border-box; font-size: var(--font-size-10); line-height: 1.75; letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); padding: var(--space-2) var(--space-2) var(--space-1); }
.nk-sel__group:not(:first-child) { border-top: var(--space-px) solid var(--color-card-hairline); margin-top: var(--space-1); }
/* the option ROW is the NockerlListboxOption primitive (the .nk-opt* recipe). */
/* helper / error line under the well. Error turns warm and leads with an icon (color + icon + text). */
.nk-sel__help { margin: 0; overflow-wrap: anywhere; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); min-height: var(--font-line-height-16); display: inline-flex; align-items: center; gap: var(--space-1); }
.nk-sel__help.is-error { color: var(--color-on-card-error); }
.nk-sel__help svg { display: block; width: var(--icon-xs); height: var(--icon-xs); flex: 0 0 auto; }
@media (prefers-reduced-motion: reduce) {
  .nk-sel__chev { transition: none; }
}
`;

// ─── Inline glyphs (stroke icons in currentColor, so each slot tints correctly) ──
const IconChevron = <NockerlIcon path="m6 9 6 6 6-6" />;

interface OptionRowProps {
  option: NockerlSelectOption; id: string; selected: boolean; active: boolean;
  onActivate: () => void; onCommit: () => void;
}

/** One flat option ROW, the shared NockerlListboxOption primitive (a11y: a non-focusable
 *  role=option row; the parent listbox keeps focus + drives aria-activedescendant). */
function OptionRow({ option: o, id, selected, active, onActivate, onCommit }: OptionRowProps) {
  return (
    <NockerlListboxOption
      id={id}
      primary={o.label}
      selected={selected}
      active={active}
      disabled={o.disabled ?? false}
      onActivate={onActivate}
      onSelect={onCommit}
      secondary={o.secondary}
      status={o.status}
    />
  );
}

export interface NockerlSelectProps {
  /** What there is to choose. It stands above the field. */
  label: string;
  /** What there is to choose from, in this order. */
  options: readonly NockerlSelectOption[];
  /** The `value` of the chosen one, or `null` while nothing is chosen. */
  value: string | null;
  /** Called with the `value` of the one that somebody chooses. */
  onChange: (value: string) => void;
  /** Stands in the field while nothing is chosen. */
  placeholder?: string | undefined;
  /** A line below the field. An error takes its place. */
  helperText?: string | undefined;
  /** What is wrong. The edge of the field turns red, and these words stand below it. */
  errorText?: string | undefined;
  /** Puts a red star behind the label. This is no field of HTML, so a form can be sent without it: the app looks by itself whether something is chosen. */
  required?: boolean | undefined;
  /** `md` is 44 high. `sm` is 34, with smaller letters. */
  size?: NockerlSelectSize | undefined;
  /** Shows the `group` of the entries as a heading above them. */
  grouped?: boolean | undefined;
  /** Dims the field, and nobody can open it. */
  disabled?: boolean | undefined;
}

/**
 * Chooses one thing from a list:
 *
 * <NockerlSelect label="Model" options={models} value={model} onChange={setModel} />
 *
 * No forwardRef: a label, a button and a line of help are three things, and a ref could only mean one of them.
 */
export function NockerlSelect({
  label, options, value, onChange, placeholder = 'Select…', helperText,
  errorText, required = false, size = 'md', grouped = false, disabled = false,
}: NockerlSelectProps) {
  const id = useId();
  const fieldId = `${id}-field`;
  const listId = `${id}-list`;
  const errId = `${id}-err`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [typed] = useState(() => new Typed());
  // While it goes away, one still sees the list, but it is not open any more.
  const { open: opened, shown, leaves, show, hide } = useOpening<object>();
  const isThere = !!opened;
  const open = isThere && !leaves;
  const [focused, setFocused] = useState(false); // tracked focus → NockerlWell's is-focus ring (mirrors NockerlTextField)
  const [active, setActive] = useState(0); // index into `navigable` (the keyboard cursor)

  // The keyboard cursor walks only the selectable (non-disabled) rows.
  const navigable = useMemo(() => options.filter((o) => !o.disabled), [options]);
  const selectedOption = value != null ? options.find((o) => o.value === value) : undefined;
  const invalid = !!errorText;
  const clampActive = (i: number) => (navigable.length === 0 ? 0 : (i + navigable.length) % navigable.length);

  const openPop = () => {
    if (disabled) return;
    // Open with the cursor parked on the current selection (or the first row).
    const i = navigable.findIndex((o) => o.value === value);
    setActive(i >= 0 ? i : 0);
    show({}, triggerRef.current);
    // The keys go to the button. Safari gives it no focus when somebody clicks on it, and then nobody needs a ring either.
    triggerRef.current?.focus({ focusVisible: false });
  };
  // The focus was on the button all the time.
  const close = useCallback(() => {
    typed.forget();
    hide(null);
  }, [typed, hide]);
  const commit = (option: NockerlSelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const k = e.key;
    const names = navigable.map((o) => o.label);
    if (!open) {
      // A space in the middle of a name belongs to it, and does not open the list.
      if (k === 'Enter' || (k === ' ' && !typed.goesOn) || k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); openPop(); }
      else if (isLetter(e)) {
        e.preventDefault();
        const next = navigable[typed.add(k, names, navigable.findIndex((o) => o.value === value))];
        if (next && next.value !== value) onChange(next.value);
      }
      return;
    }
    if (k === 'ArrowDown') { e.preventDefault(); setActive((i) => clampActive(i + 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((i) => clampActive(i - 1)); }
    else if (k === 'Home') { e.preventDefault(); setActive(0); }
    else if (k === 'End') { e.preventDefault(); setActive(navigable.length - 1); }
    else if (k === 'Enter' || (k === ' ' && !typed.goesOn)) { e.preventDefault(); if (navigable[active]) commit(navigable[active]!); }
    else if (k === 'Tab') close(); // Tab commits nothing, just dismisses
    else if (isLetter(e)) {
      e.preventDefault();
      const to = typed.add(k, names, active);
      if (to >= 0) setActive(to);
    }
  };

  // Right below the field, or right above it when there is no room, and lower when there is none anywhere. The label and the
  // line of help belong to the field, so the list never covers them. A list that is wider than its field begins in line with
  // it, or ends in line with it when it would leave the window.
  useLayoutEffect(() => {
    const [root, layer, pop, list] = [rootRef.current, layerRef.current, popRef.current, listRef.current];
    if (!isThere || !root || !layer || !pop || !list) return;
    const put = (): void => {
      const field = root.getBoundingClientRect();
      const room = layer.getBoundingClientRect();
      // Its width comes first, because a name in two lines is higher.
      pop.style.minWidth = `${field.width}px`;
      pop.style.maxWidth = `${Math.max(field.width, Math.min(WIDE, room.width - 2 * EDGE))}px`;
      const edges = pop.offsetHeight - list.offsetHeight;
      const { side, from, high } = dropdown(field, Math.min(list.scrollHeight, HIGH) + edges, room.height, { gap: GAP, edge: EDGE });
      const left = pop.offsetWidth > Math.ceil(field.width) ? alongside(field, pop.offsetWidth, room.width, EDGE, false) : field.left;
      pop.dataset['side'] = side;
      pop.style.inset = side === 'bottom' ? `${from}px auto auto ${left}px` : `auto auto ${room.height - from}px ${left}px`;
      list.style.maxHeight = `${Math.min(HIGH, high - edges)}px`;
    };
    put();
    return follow(root, pop, put, close);
  }, [isThere, options, close]);

  // Keep the active row scrolled into view as the cursor moves.
  useEffect(() => {
    if (!open || !navigable[active]) return;
    listRef.current?.querySelector<HTMLDivElement>(`#${CSS.escape(`${id}-opt-${navigable[active]!.value}`)}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, open, navigable, id]);

  const activeId = open && navigable[active] ? `${id}-opt-${navigable[active]!.value}` : undefined;

  // Build the rendered list (with optional group headers), tracking the running
  // navigable index so the keyboard cursor lines up with what is on screen.
  let navIndex = -1;
  let lastGroup: string | undefined;
  const rows = options.map((o) => {
    if (!o.disabled) navIndex += 1;
    const thisNav = navIndex;
    const header = grouped && o.group && o.group !== lastGroup ? ((lastGroup = o.group), o.group) : null;
    return (
      <li key={o.value} role="presentation" style={{ listStyle: 'none' }}>
        {header && <div className="nk-sel__group" role="presentation">{header}</div>}
        <OptionRow
          option={o}
          id={`${id}-opt-${o.value}`}
          selected={o.value === value}
          active={!o.disabled && thisNav === active}
          onActivate={() => !o.disabled && setActive(thisNav)}
          onCommit={() => commit(o)}
        />
      </li>
    );
  });

  return (
    <div ref={rootRef} className="nk-sel">
      {/* A browser would make a click on the button out of it, and the list would open. At its own list, a click there only gives the focus. */}
      <label className="nk-sel__label" id={`${id}-lbl`} htmlFor={fieldId} onClick={(e) => { e.preventDefault(); triggerRef.current?.focus(); }}>
        {label}
        {required && <span className="nk-sel__req" aria-hidden="true">*</span>}
      </label>
      <NockerlWell
        as="button"
        layout="field"
        ref={triggerRef}
        id={fieldId}
        type="button"
        disabled={disabled}
        // is-open keeps the chevron flip; is-focus (open OR tracked focus) draws NockerlWell's cyan ring.
        className={['nk-sel__trigger', `nk-sel__trigger--${size}`, open ? 'is-open' : '', (open || focused) && !disabled ? 'is-focus' : '', disabled ? 'is-disabled' : '', invalid ? 'is-error' : ''].filter(Boolean).join(' ')}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={activeId}
        aria-labelledby={`${id}-lbl`}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errId : undefined}
        onClick={() => (open ? close() : openPop())}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); close(); }}
      >
        {selectedOption?.status && (
          <span className="nk-sel__lead" aria-hidden="true">
            <span className="nk-sel__dot" style={{ background: STATUS_COLOR[selectedOption.status] }} />
          </span>
        )}
        {selectedOption ? (
          <span className="nk-sel__value">{selectedOption.label}</span>
        ) : (
          <span className="nk-sel__placeholder">{placeholder}</span>
        )}
        <span className="nk-sel__chev" aria-hidden="true">{IconChevron}</span>
      </NockerlWell>

      {isThere && !disabled && (
        <AboveAll layerRef={layerRef} buttonRef={triggerRef} open={open} onDismiss={close}>
          {/* The focus stays on the button, whatever somebody presses in here: a heading, or the bar on the right. */}
          <NockerlSurface ref={popRef} variant="panel" level={3} className="nk-sel__pop" data-shown={shown} onMouseDown={(e) => e.preventDefault()}>
            <ul ref={listRef} className="nk-sel__list" id={listId} role="listbox" aria-labelledby={`${id}-lbl`}>
              {rows}
            </ul>
          </NockerlSurface>
        </AboveAll>
      )}

      {(errorText || helperText) && (
        <p className={['nk-sel__help', invalid ? 'is-error' : ''].filter(Boolean).join(' ')} id={invalid ? errId : undefined}>
          {invalid && <NockerlIcon name="x" />}
          {errorText ?? helperText}
        </p>
      )}
      <ComponentStyles name="select" css={NOCKERL_SELECT_STYLES} />
    </div>
  );
}

// LEAF: the single-value picker. It owns NO raw facsimiles: the trigger is composed via <NockerlWell as="button"> (not a hand-rolled <button>), the option rows via NockerlListboxOption, the popover via NockerlSurface. `options` is a data array rendered internally, not a slot.
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlSelect;
