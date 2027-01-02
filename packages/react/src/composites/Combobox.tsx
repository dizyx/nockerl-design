/**
 * NockerlCombobox chooses one or several entries from a long list that shrinks as somebody types.
 * Shares the option type and prop vocabulary of `NockerlSelect` so an app can swap one for the other,
 * and shares `FieldDropdown` so the list sits in the top layer above scrolling columns, dialogs,
 * windows, and on-screen keyboards.
 *
 * Follows the ARIA editable combobox with listbox popup pattern: DOM focus stays on the `<input>`
 * while `aria-activedescendant` tracks the highlighted option, and a debounced live announcement
 * reports the remaining match count when typing pauses. Uncommitted text never persists on blur.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useAnnounce } from '../announce.js';
import { DropdownRow, FieldDropdown } from '../behaviors/FieldDropdown.js';
import { listboxRun } from '../behaviors/ListboxOption.js';
import { filterOptions, indexOptions } from '../comboboxFilter.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { endsAWord } from '../composing.js';
import type { ComposeContract } from '../compose-contract.js';
import { useOpening } from '../opening.js';
import { NockerlChip } from '../primitives/Chip.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { NockerlWell } from '../primitives/Well.js';
import type { NockerlSelectOption, NockerlSelectSize, NockerlSelectStatus } from './Select.js';

export type NockerlComboboxOption = NockerlSelectOption;
export type NockerlComboboxSize = NockerlSelectSize;
export type NockerlComboboxStatus = NockerlSelectStatus;

/** Wait after typing stops before announcing the match count so rapid keystrokes stay quiet. */
const ANNOUNCE_DELAY = 300;

export const NOCKERL_COMBOBOX_STYLES = `
/* In a row, shrink to the column width rather than the browser's default input width. */
.nk-cmb { box-sizing: border-box; min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); position: relative; overflow-wrap: break-word; }
.nk-cmb__label { font-size: var(--font-size-12); font-weight: var(--font-weight-label); color: var(--color-on-card); line-height: var(--font-line-height-20); }
.nk-cmb__req { color: var(--color-on-card-error); margin-left: var(--space-0-5); }
/* Two-class specificity keeps well overrides deterministic regardless of stylesheet order. */
.nk-well.nk-cmb__well { padding: var(--space-1) var(--space-3); cursor: text; }
.nk-well.nk-cmb__well--sm { min-height: calc(var(--space-8) + var(--space-0-5)); padding: var(--space-0-5) var(--space-2); gap: var(--space-1); }
.nk-well.nk-cmb__well.is-disabled { cursor: not-allowed; }
.nk-cmb__icon { color: var(--color-on-card-muted); display: inline-flex; flex: 0 0 auto; }
.nk-cmb__icon svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-cmb__well--sm .nk-cmb__icon svg { width: var(--icon-md); height: var(--icon-md); }
/* Chips and input wrap together in the center column while the leading magnifier and trailing chevron stay anchored. */
.nk-cmb__body { position: relative; flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); }
.nk-cmb__input { box-sizing: border-box; flex: 1 1 var(--space-16); min-width: 0; width: 0; margin: 0; background: transparent; border: 0; outline: none;
  color: var(--color-on-card); font: inherit; font-size: var(--font-size-14); line-height: var(--font-line-height-20); padding: var(--space-1) 0; }
/* When chips are chosen and nobody is in the field, take the empty input out of flex flow so it never adds a blank row below the chips. */
.nk-cmb__input--idle { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; opacity: 0; cursor: text; z-index: 1; }
.nk-cmb__well--sm .nk-cmb__input { font-size: var(--font-size-12); line-height: var(--font-line-height-16); padding: var(--space-0-5) 0; }
.nk-cmb__well--sm .nk-cmb__input--idle { padding: 0; }
@media (pointer: coarse) { .nk-cmb__list .nk-opt { min-height: var(--size-min-touch); } }
.nk-cmb__input::placeholder { color: color-mix(in srgb, var(--color-on-card-muted) 70%, transparent); }
.nk-cmb__input:disabled { color: var(--color-on-card-muted); cursor: not-allowed; -webkit-text-fill-color: var(--color-on-card-muted); }
/* Expand each chip's remove button and the chevron to a 44px touch target without changing their visual footprint. */
.nk-cmb__well .nk-chip__x { position: relative; z-index: 2; }
.nk-cmb__well .nk-chip__x::before { content: ""; position: absolute; inset: calc((100% - var(--size-min-touch)) / 2); }
.nk-cmb__spin { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.nk-cmb__chev { position: relative; color: var(--color-on-card-muted); display: inline-flex; flex: 0 0 auto; cursor: pointer; transition: transform .16s var(--motion-easing-standard); }
.nk-cmb__chev::before { content: ""; position: absolute; inset: calc((100% - var(--size-min-touch)) / 2); }
.nk-cmb__well.is-disabled .nk-cmb__chev { cursor: not-allowed; }
.nk-cmb__chev svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-cmb__well--sm .nk-cmb__chev svg { width: var(--icon-md); height: var(--icon-md); }
.nk-cmb__well.is-open .nk-cmb__chev { transform: rotate(180deg); }
/* Highlight matched runs in the secondary line with the same mark style ListboxOption uses on primary. */
.nk-cmb__list .nk-opt__secondary mark { box-sizing: border-box; background: color-mix(in srgb, var(--color-accent-primary) 26%, transparent); color: inherit; border-radius: var(--radius-track); padding: 0 var(--space-px); }
/* Skip layout and paint for off-screen rows in long lists so 264+ options stay responsive while typing. */
.nk-cmb__list > li { content-visibility: auto; contain-intrinsic-block-size: auto var(--space-12); }
/* Quiet empty and loading rows inside the list, never styled as errors. */
.nk-cmb__empty { box-sizing: border-box; padding: var(--space-4) var(--space-3); text-align: center; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
.nk-cmb__loading { box-sizing: border-box; padding: var(--space-2) var(--space-3); text-align: center; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); border-top: var(--space-px) solid var(--color-card-hairline); }
/* Helper and error line under the well; error pairs color with an x sign and text. */
.nk-cmb__help { margin: 0; overflow-wrap: anywhere; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); min-height: var(--font-line-height-16); display: inline-flex; align-items: center; gap: var(--space-1); }
.nk-cmb__help.is-error { color: var(--color-on-card-error); }
.nk-cmb__help svg { display: block; width: var(--icon-xs); height: var(--icon-xs); flex: 0 0 auto; }
@media (prefers-reduced-motion: reduce) {
  .nk-cmb__chev { transition: none; }
}
`;

const IconSearch = <NockerlIcon strokeWidth={1.5}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></NockerlIcon>;
const IconChevron = <NockerlIcon name="chevronDown" />;

export interface NockerlComboboxProps<Multiple extends boolean = false> {
  /** What there is to choose. It stands above the field. */
  label: string;
  /** What there is to choose from, in this order. */
  options: readonly NockerlComboboxOption[];
  /** Allows choosing several entries, shown as removable chips in the field. */
  multiple?: Multiple | undefined;
  /** The `value` of the chosen entry (or `null`), or a list of values when `multiple` is `true`. */
  value: Multiple extends true ? readonly string[] : string | null;
  /** Called with the new choice, or the new list of values when `multiple` is `true`. */
  onChange: Multiple extends true ? (value: string[]) => void : (value: string) => void;
  /** Stands in the field while it is empty. */
  placeholder?: string | undefined;
  /** A line below the field. An error takes its place. */
  helperText?: string | undefined;
  /** What is wrong. The edge of the field turns red, and these words stand below it. */
  errorText?: string | undefined;
  /** Puts a red star behind the label. */
  required?: boolean | undefined;
  /** `md` is 44 high. `sm` is 34, with smaller letters. */
  size?: NockerlComboboxSize | undefined;
  /** Shows the `group` of the entries as a heading above them, keeping groups in their order. */
  grouped?: boolean | undefined;
  /** Shows a turning ring in the field and says so in the list while entries are on their way. */
  loading?: boolean | undefined;
  /** Dims the field, and nobody can open or edit it. */
  disabled?: boolean | undefined;
}

/**
 * Chooses one or several entries from a filterable list:
 *
 * `<NockerlCombobox label="Model" options={models} value={model} onChange={setModel} />`
 *
 * No forwardRef: label, well, chips, input, and help line form a composite without a single DOM root.
 */
export function NockerlCombobox<Multiple extends boolean = false>({
  label, options, multiple, value, onChange, placeholder = 'Search…', helperText, errorText,
  required = false, size = 'md', grouped = false, loading = false, disabled = false,
}: NockerlComboboxProps<Multiple>) {
  const isMultiple = multiple === true;
  const id = useId();
  const fieldId = `${id}-field`;
  const listId = `${id}-list`;
  const helpId = `${id}-help`;

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const didTypeRef = useRef(false);

  const announce = useAnnounce();
  const { open: opened, shown, leaves, show, hide } = useOpening<object>();
  const isThere = !!opened;
  const open = isThere && !leaves;

  const [focused, setFocused] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const indexed = useMemo(() => indexOptions(options), [options]);
  const optionByValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);

  const selectedList = useMemo<readonly string[]>(() => {
    if (isMultiple) return Array.isArray(value) ? value : [];
    return typeof value === 'string' && value.length > 0 ? [value] : [];
  }, [isMultiple, value]);

  const selectedSet = useMemo(() => new Set(selectedList), [selectedList]);
  const selectedOption = !isMultiple && typeof value === 'string' ? optionByValue.get(value) : undefined;

  const filtered = useMemo(() => filterOptions(indexed, query, grouped), [indexed, query, grouped]);
  const navigable = useMemo(() => filtered.filter(({ option }) => !option.disabled), [filtered]);
  const safeActive = navigable.length === 0 ? -1 : Math.min(active, navigable.length - 1);
  const invalid = !!errorText;

  const openPop = useCallback(
    (startAt?: 'first' | 'last'): void => {
      if (disabled) return;
      if (!open) {
        if (startAt === 'last') {
          setActive(Math.max(0, navigable.length - 1));
        } else if (!isMultiple && typeof value === 'string') {
          const i = navigable.findIndex(({ option }) => option.value === value);
          setActive(i >= 0 ? i : 0);
        } else {
          setActive(0);
        }
        show({}, rootRef.current);
      }
    },
    [disabled, open, navigable, isMultiple, value, show],
  );

  const close = useCallback((): void => {
    didTypeRef.current = false;
    setQuery('');
    hide(null);
  }, [hide]);

  // Dismiss on outside pointerdown because the top-layer backdrop stays click-through for the input and chips.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target) || popRef.current?.contains(target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open, close]);

  // Announce the remaining match count once typing pauses while the list is open.
  useEffect(() => {
    if (!open || !didTypeRef.current || loading) return;
    const count = filtered.length;
    const timer = window.setTimeout(() => {
      announce(count === 0 ? 'No matches' : count === 1 ? '1 match' : `${count} matches`);
    }, ANNOUNCE_DELAY);
    return () => window.clearTimeout(timer);
  }, [open, filtered.length, loading, query, announce]);

  const emitSingle = onChange as (next: string) => void;
  const emitMultiple = onChange as (next: string[]) => void;

  const removeValue = useCallback(
    (target: string): void => {
      if (disabled || !isMultiple) return;
      emitMultiple(selectedList.filter((one) => one !== target));
      inputRef.current?.focus();
    },
    [disabled, isMultiple, emitMultiple, selectedList],
  );

  const commit = useCallback(
    (option: NockerlComboboxOption): void => {
      if (option.disabled || disabled) return;
      if (isMultiple) {
        const next = selectedSet.has(option.value)
          ? selectedList.filter((one) => one !== option.value)
          : [...selectedList, option.value];
        emitMultiple(next);
        didTypeRef.current = false;
        // Without the letters, all entries are there again. The keyboard stays on the one that somebody has just chosen.
        setQuery('');
        setActive(filterOptions(indexed, '', grouped).filter((one) => !one.option.disabled).findIndex((one) => one.option.value === option.value));
      } else {
        emitSingle(option.value);
        close();
      }
      inputRef.current?.focus();
    },
    [disabled, isMultiple, selectedSet, selectedList, emitMultiple, emitSingle, close, indexed, grouped],
  );

  const moveActive = (delta: number): void => {
    if (navigable.length === 0) return;
    setActive((i) => {
      const base = Math.min(i, navigable.length - 1);
      return (base + delta + navigable.length) % navigable.length;
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (disabled || endsAWord(e.nativeEvent)) return;
    const k = e.key;
    if (k === 'ArrowDown') {
      e.preventDefault();
      if (!open) openPop('first');
      else moveActive(1);
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      if (!open) openPop('last');
      else moveActive(-1);
    } else if (k === 'Enter') {
      if (open) {
        e.preventDefault();
        if (safeActive >= 0 && navigable[safeActive]) commit(navigable[safeActive]!.option);
      }
    } else if (k === 'Tab') {
      // Tab moves on and commits nothing; Escape is handled on the top layer by AboveAll.
      if (open) close();
    } else if (k === 'Backspace' && isMultiple && query === '' && selectedList.length > 0) {
      e.preventDefault();
      removeValue(selectedList[selectedList.length - 1]!);
    }
    // Home and End stay unhandled so the native input moves the text cursor.
  };

  const activeOption = safeActive >= 0 ? navigable[safeActive]?.option : undefined;
  const activeId = open && activeOption ? `${id}-opt-${activeOption.value}` : undefined;

  let navIndex = -1;
  let lastGroup: string | undefined;
  const rows = filtered.map((entry, idx) => {
    const o = entry.option;
    if (!o.disabled) navIndex += 1;
    const thisNav = navIndex;
    const header = grouped && o.group && o.group !== lastGroup ? ((lastGroup = o.group), o.group) : null;
    const isSelected = selectedSet.has(o.value);
    const prev = idx > 0 ? filtered[idx - 1]!.option : undefined;
    const next = idx + 1 < filtered.length ? filtered[idx + 1]!.option : undefined;
    const prevSame = !!prev && selectedSet.has(prev.value) && (!grouped || prev.group === o.group);
    const nextSame = !!next && selectedSet.has(next.value) && (!grouped || next.group === o.group);
    return (
      <DropdownRow
        key={o.value}
        id={`${id}-opt-${o.value}`}
        option={o}
        header={header}
        groupClassName="nk-cmb__group"
        labelHit={entry.labelHit}
        secondaryHit={entry.secondaryHit}
        selected={isSelected}
        run={isMultiple && isSelected ? listboxRun(prevSame, nextSame) : 'single'}
        active={!o.disabled && thisNav === safeActive}
        navIndex={thisNav}
        onActivate={setActive}
        onCommit={commit}
      />
    );
  });

  // Closed single-select displays the chosen label; open or multi-select displays the typed query.
  const inputValue = isMultiple ? query : open ? query : (selectedOption?.label ?? '');
  const showPlaceholder = isMultiple && selectedList.length > 0 ? '' : placeholder;
  const idleMulti = isMultiple && selectedList.length > 0 && !focused && !open && query === '';
  const helpMessage = errorText ?? helperText;

  return (
    <div ref={rootRef} className="nk-cmb">
      <label className="nk-cmb__label" id={`${id}-lbl`} htmlFor={fieldId}>
        {label}
        {required && <span className="nk-cmb__req" aria-hidden="true">*</span>}
      </label>
      <NockerlWell
        layout="field"
        className={[
          'nk-cmb__well',
          size === 'sm' ? 'nk-cmb__well--sm' : '',
          open && !disabled ? 'is-open' : '',
          (open || focused) && !disabled ? 'is-focus' : '',
          disabled ? 'is-disabled' : '',
          invalid ? 'is-error' : '',
        ].filter(Boolean).join(' ')}
        onClick={() => {
          if (disabled) return;
          inputRef.current?.focus();
          if (!open) openPop('first');
        }}
      >
        <span className="nk-cmb__icon" aria-hidden="true">{IconSearch}</span>
        <span className="nk-cmb__body">
          {isMultiple && selectedList.map((v) => (
            <NockerlChip key={v} token text={optionByValue.get(v)?.label ?? v} disabled={disabled} onRemove={() => removeValue(v)} />
          ))}
          <input
            id={fieldId}
            ref={inputRef}
            type="text"
            className={idleMulti ? 'nk-cmb__input nk-cmb__input--idle' : 'nk-cmb__input'}
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={activeId}
            aria-required={required || undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={helpMessage ? helpId : undefined}
            aria-busy={loading || undefined}
            autoComplete="off"
            spellCheck={false}
            value={inputValue}
            placeholder={showPlaceholder}
            disabled={disabled}
            onChange={(e) => {
              didTypeRef.current = true;
              setQuery(e.target.value);
              setActive(0);
              if (!open) show({}, rootRef.current);
            }}
            onFocus={(e) => {
              setFocused(true);
              if (!open && !isMultiple && selectedOption) e.currentTarget.select();
            }}
            onBlur={(e) => {
              setFocused(false);
              const next = e.relatedTarget;
              if (next instanceof Node && (rootRef.current?.contains(next) || popRef.current?.contains(next))) return;
              if (open) close();
            }}
            onKeyDown={onKeyDown}
          />
        </span>
        {loading && <span className="nk-cmb__spin" aria-hidden="true"><NockerlSpinner size="xs" /></span>}
        <span
          className="nk-cmb__chev"
          aria-hidden="true"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (disabled) return;
            if (open) close();
            else { inputRef.current?.focus(); openPop('first'); }
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {IconChevron}
        </span>
      </NockerlWell>

      <FieldDropdown
        isThere={isThere && !disabled}
        open={open}
        shown={shown}
        anchorRef={rootRef}
        buttonRef={rootRef}
        live={false}
        onDismiss={close}
        listId={listId}
        labelledBy={`${id}-lbl`}
        multiselectable={isMultiple}
        activeId={activeId}
        measureKey={`${filtered.length}:${loading ? 1 : 0}`}
        popClassName="nk-cmb__pop"
        listClassName="nk-cmb__list"
        popRef={popRef}
      >
        {filtered.length === 0 ? (
          <li role="presentation" style={{ listStyle: 'none' }}>
            <div className="nk-cmb__empty">{loading ? 'Loading…' : 'No matches'}</div>
          </li>
        ) : (
          <>
            {rows}
            {loading && (
              <li role="presentation" style={{ listStyle: 'none' }}>
                <div className="nk-cmb__loading">Loading…</div>
              </li>
            )}
          </>
        )}
      </FieldDropdown>

      {helpMessage && (
        <p className={['nk-cmb__help', invalid ? 'is-error' : ''].filter(Boolean).join(' ')} id={helpId} role={invalid ? 'alert' : undefined}>
          {invalid && <NockerlIcon name="x" />}
          {helpMessage}
        </p>
      )}
      <ComponentStyles name="combobox" css={NOCKERL_COMBOBOX_STYLES} />
    </div>
  );
}

/** LEAF: owns its editable `<input role="combobox">` inside `NockerlWell`, composing `NockerlChip`, `NockerlListboxOption`, `NockerlSpinner`, and `FieldDropdown`. */
export const compose = { tier: 'leaf', owns: ['input'] } satisfies ComposeContract;

export default NockerlCombobox;
