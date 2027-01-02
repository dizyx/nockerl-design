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
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlWell } from '../primitives/Well.js';
import { FieldDropdown } from '../behaviors/FieldDropdown.js';
import { NockerlListboxOption } from '../behaviors/ListboxOption.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useOpening } from '../opening.js';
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
  /** Gray words behind the name in the closed field, such as "38% left". When room runs out, these are cut off first. */
  note?: string | undefined;
  /** A dot before the words, in the color of a status. The field shows the one of the chosen entry, too. */
  status?: NockerlSelectStatus | undefined;
  /** The heading above it, when `grouped` is on. Entries of the same group follow each other. */
  group?: string | undefined;
  /** Shows the entry, but nobody can choose it. */
  disabled?: boolean | undefined;
}

/** Gap between a quiet trigger and its open list, in pixels (matches NockerlMenu). */
const QUIET_GAP = 6;

// Leading status dots use STATUS tokens only. Cyan is reserved for the selected
// check (selection != status on color).
const STATUS_COLOR: Record<NockerlSelectStatus, string> = {
  success: 'var(--color-status-success)',
  warning: 'var(--color-status-warning)',
  error: 'var(--color-status-error)',
  info: 'var(--color-status-info)',
  idle: 'var(--color-divider)',
};

// The trigger WELL sinks; the popover CARD lifts. Fills are static: only brightness /
// transform / opacity animate. All values are tokens; the dark stage resolves cyan to #0cc0df.
// The recessed-well recipe lives in NockerlWell; the lifted-panel and listbox recipe lives in
// FieldDropdown; the option-row recipe lives in NockerlListboxOption. This block keeps ONLY
// the chrome those primitives do not set.
export const NOCKERL_SELECT_STYLES = `
@property --nk-sel-wash { syntax: "<color>"; inherits: false; initial-value: transparent; }
/* In a row, it gets as narrow as the row wants it, and its words are cut. */
.nk-sel { min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); position: relative; overflow-wrap: break-word; }
.nk-sel--quiet { display: inline-flex; max-width: 100%; gap: 0; }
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
/* the value area: the chosen label on one line, or the placeholder, with an optional muted note behind it */
.nk-sel__text { flex: 1 1 auto; min-width: 0; display: flex; align-items: baseline; gap: var(--space-2); }
.nk-sel__value { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card);
  font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-sel__text > .nk-sel__value { flex: 0 1 auto; }
.nk-sel__note { flex: 0 999999 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card-muted);
  font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-sel__trigger--sm .nk-sel__value, .nk-sel__trigger--sm .nk-sel__placeholder, .nk-sel__trigger--sm .nk-sel__note { font-size: var(--font-size-12); }
.nk-sel__placeholder { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  color: color-mix(in srgb, var(--color-on-card-muted) 78%, transparent); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
/* Quiet trigger: for a place that already has a ground of its own. 32 high, words aligned with the field above
   (no border, 12 inline padding = 13 from the well edge), 14/20 light label and 12/16 muted note on one baseline,
   16 arrow (drawn 8 wide), hover/press wash and focus outline like a ghost button, and a 44px touch target that
   takes no extra room in the line. */
.nk-sel__trigger--quiet {
  box-sizing: border-box; position: relative; display: inline-flex; align-items: center; justify-content: flex-start;
  gap: calc(var(--space-1) + var(--space-0-5)); max-width: 100%; min-width: 0; height: var(--space-8); padding: var(--space-1) var(--space-3);
  border: 0; border-radius: var(--radius-control); background-color: var(--nk-sel-wash);
  color: var(--color-on-card); font-family: var(--font-family-sans); font-size: var(--font-size-14);
  font-weight: var(--font-weight-light); letter-spacing: var(--font-tracking-normal); line-height: var(--font-line-height-20); text-align: left;
  cursor: pointer; transition: transform .12s var(--motion-easing-standard), --nk-sel-wash .12s;
}
.nk-sel__trigger--quiet::after {
  content: ""; position: absolute; left: 50%; transform: translateX(-50%);
  top: calc((var(--space-8) - var(--size-min-touch)) / 2); bottom: calc((var(--space-8) - var(--size-min-touch)) / 2);
  width: max(100%, var(--size-min-touch));
}
.nk-sel__trigger--quiet:hover:not(:disabled) { --nk-sel-wash: color-mix(in srgb, var(--color-on-card) 6%, transparent); }
.nk-sel__trigger--quiet:active:not(:disabled) { transform: scale(.985); --nk-sel-wash: color-mix(in srgb, var(--color-on-card) 3%, transparent); }
.nk-sel__trigger--quiet:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-sel__trigger--quiet:disabled { cursor: not-allowed; color: var(--color-on-card-muted); }
.nk-sel__trigger--quiet:disabled .nk-sel__value, .nk-sel__trigger--quiet:disabled .nk-sel__placeholder { color: var(--color-on-card-muted); }
/* overflow: clip preserves baseline alignment while still allowing text-overflow: ellipsis. */
.nk-sel__trigger--quiet .nk-sel__text { flex: 0 1 auto; align-items: baseline; }
.nk-sel__trigger--quiet .nk-sel__value { flex: 0 1 auto; overflow: clip; font-size: var(--font-size-14); line-height: var(--font-line-height-20); color: inherit; }
.nk-sel__trigger--quiet .nk-sel__placeholder { flex: 0 1 auto; overflow: clip; font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-sel__trigger--quiet .nk-sel__note { overflow: clip; font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
/* the trailing chevron flips when open (transform, an interpolatable prop). Mirrors Android ArrowDropDown / Swift chevron. */
.nk-sel__chev { box-sizing: border-box; flex: 0 0 auto; color: var(--color-on-card-muted); display: inline-flex; padding-right: var(--space-1); transition: transform .16s var(--motion-easing-standard); }
.nk-sel__trigger--quiet .nk-sel__chev { padding-right: 0; }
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
.nk-sel__trigger--quiet .nk-sel__chev svg { width: var(--icon-md); height: var(--icon-md); }
/* the option ROW is the NockerlListboxOption primitive (the .nk-opt* recipe); the popup panel
   and group header recipes live in FieldDropdown (.nk-dd*). */
/* helper / error line under the well. Error turns warm and leads with an icon (color + icon + text). */
.nk-sel__help { margin: 0; overflow-wrap: anywhere; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); min-height: var(--font-line-height-16); display: inline-flex; align-items: center; gap: var(--space-1); }
.nk-sel__help.is-error { color: var(--color-on-card-error); }
.nk-sel__help svg { display: block; width: var(--icon-xs); height: var(--icon-xs); flex: 0 0 auto; }
@media (prefers-reduced-motion: reduce) {
  .nk-sel__chev, .nk-sel__trigger--quiet { transition: none; }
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
  /** For a place that already has a ground of its own. Closed, it is only words, an optional `note`, and a small arrow, with no ground, edge, visible label, or line below. */
  quiet?: boolean | undefined;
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
  errorText, required = false, size = 'md', grouped = false, disabled = false, quiet = false,
}: NockerlSelectProps) {
  const id = useId();
  const fieldId = `${id}-field`;
  const listId = `${id}-list`;
  const errId = `${id}-err`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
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
        {header && <div className="nk-dd__group nk-sel__group" role="presentation">{header}</div>}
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

  const triggerBody = (
    <>
      {selectedOption?.status && (
        <span className="nk-sel__lead" aria-hidden="true">
          <span className="nk-sel__dot" style={{ background: STATUS_COLOR[selectedOption.status] }} />
        </span>
      )}
      {selectedOption ? (
        selectedOption.note ? (
          <span className="nk-sel__text">
            <span className="nk-sel__value">{selectedOption.label}</span>
            <span className="nk-sel__note">{selectedOption.note}</span>
          </span>
        ) : (
          <span className="nk-sel__value">{selectedOption.label}</span>
        )
      ) : (
        <span className="nk-sel__placeholder">{placeholder}</span>
      )}
      <span className="nk-sel__chev" aria-hidden="true">{IconChevron}</span>
    </>
  );

  return (
    <div ref={rootRef} className={quiet ? 'nk-sel nk-sel--quiet' : 'nk-sel'}>
      {!quiet && (
        /* A browser would make a click on the button out of it, and the list would open. At its own list, a click there only gives the focus. */
        <label className="nk-sel__label" id={`${id}-lbl`} htmlFor={fieldId} onClick={(e) => { e.preventDefault(); triggerRef.current?.focus(); }}>
          {label}
          {required && <span className="nk-sel__req" aria-hidden="true">*</span>}
        </label>
      )}
      {quiet ? (
        <button
          ref={triggerRef}
          id={fieldId}
          type="button"
          disabled={disabled}
          className={['nk-sel__trigger', 'nk-sel__trigger--quiet', open ? 'is-open' : '', disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={activeId}
          aria-label={label}
          aria-required={required || undefined}
          onClick={() => (open ? close() : openPop())}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); close(); }}
        >
          {triggerBody}
        </button>
      ) : (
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
          {triggerBody}
        </NockerlWell>
      )}

      <FieldDropdown
        isThere={isThere && !disabled}
        open={open}
        shown={shown}
        anchorRef={quiet ? triggerRef : rootRef}
        buttonRef={triggerRef}
        onDismiss={close}
        listId={listId}
        labelledBy={quiet ? undefined : `${id}-lbl`}
        ariaLabel={quiet ? label : undefined}
        gap={quiet ? QUIET_GAP : undefined}
        minWidth={quiet ? 'content' : 'anchor'}
        activeId={activeId}
        measureKey={options}
        popClassName="nk-sel__pop"
        listClassName="nk-sel__list"
      >
        {rows}
      </FieldDropdown>

      {!quiet && (errorText || helperText) && (
        <p className={['nk-sel__help', invalid ? 'is-error' : ''].filter(Boolean).join(' ')} id={invalid ? errId : undefined}>
          {invalid && <NockerlIcon name="x" />}
          {errorText ?? helperText}
        </p>
      )}
      <ComponentStyles name="select" css={NOCKERL_SELECT_STYLES} />
    </div>
  );
}

// LEAF: the single-value picker. The normal trigger is composed via <NockerlWell as="button">; the quiet trigger owns its
// raw <button> so it carries no well ground or edge. Option rows compose NockerlListboxOption, and the popover composes NockerlSurface.
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlSelect;
