/**
 * NockerlSearchField filters what is already on the screen as somebody types: a list of sessions,
 * an inbox, a table. Nothing is chosen from a dropdown; for picking from a long list, take
 * `NockerlCombobox`.
 *
 * It sits in a sunken `NockerlWell` with a leading magnifier and a trailing slot that shows a
 * turning ring while loading, a clear x while there is text, or a keyboard hint while empty.
 * Clicking the x or pressing Escape empties the field and keeps focus inside; Escape on an empty
 * field bubbles up so an enclosing window or dialog can close.
 */
import { forwardRef, useRef, useState } from 'react';
import type { InputHTMLAttributes, KeyboardEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { endsAWord } from '../composing.js';
import type { ComposeContract } from '../compose-contract.js';
import { isEscape, spendEscape } from '../layers.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlKbd } from '../primitives/Kbd.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { NockerlWell } from '../primitives/Well.js';

export type NockerlSearchFieldShape = 'control' | 'pill';
export type NockerlSearchFieldSize = 'md' | 'sm';

export interface NockerlSearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'type' | 'onChange' | 'size'> {
  /** What the field searches, for a screen reader. Nothing of it is shown on screen. */
  label: string;
  /** The text in the field. */
  value: string;
  /** Called with the new text when it changes. */
  onChange: (value: string) => void;
  /** Called with the text when somebody presses Enter. */
  onSearch?: ((value: string) => void) | undefined;
  /** Stands in the field while it is empty. */
  placeholder?: string | undefined;
  /** `md` is 44 high. `sm` is 36, for a bar with tools. */
  size?: NockerlSearchFieldSize | undefined;
  /** `control` has corners of 12. `pill` is for a bar with tools. */
  shape?: NockerlSearchFieldShape | undefined;
  /** A key hint at the end, such as `"/"` or `"⌘K"`. Shown only while the field is empty. */
  shortcut?: string | undefined;
  /** Shows a turning ring where the x is while the app searches. */
  loading?: boolean | undefined;
  /** Dims the field, and nobody can write in it. */
  disabled?: boolean | undefined;
}

export const NOCKERL_SEARCH_FIELD_STYLES = `
/* In a flex or grid row, shrink down to the available column instead of the browser's default input width. */
.nk-sf { box-sizing: border-box; min-width: 0; }
.nk-well.nk-sf__well { cursor: text; }
.nk-well.nk-sf__well.is-disabled { cursor: not-allowed; }
/* Two-class specificity keeps size and shape overrides deterministic regardless of stylesheet order. */
.nk-well.nk-sf__well--pill { border-radius: var(--radius-pill); padding: 0 var(--space-4); }
.nk-well.nk-sf__well--sm { min-height: calc(var(--space-8) + var(--space-1)); padding: 0 var(--space-2); gap: var(--space-1); }
.nk-well.nk-sf__well--sm.nk-sf__well--pill { padding: 0 var(--space-3); }
.nk-sf__icon { color: var(--color-on-card-muted); display: inline-flex; flex: 0 0 auto; }
.nk-sf__icon svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-sf__well--sm .nk-sf__icon svg { width: var(--icon-md); height: var(--icon-md); }
/* Strip native type="search" chrome across Chromium, Safari/WebKit, Firefox, and legacy engines. */
.nk-sf__input {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  width: 0;
  margin: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
  color: var(--color-on-card);
  font: inherit;
  font-size: var(--font-size-14);
  line-height: var(--font-line-height-20);
  padding: var(--space-2) 0;
}
.nk-sf__well--sm .nk-sf__input { font-size: var(--font-size-12); padding: var(--space-1) 0; }
/* Mobile browsers zoom the page when focusing an input below 16px. */
@media (pointer: coarse) {
  .nk-sf__input, .nk-sf__well--sm .nk-sf__input { font-size: var(--font-size-16); }
}
.nk-sf__input::placeholder { color: color-mix(in srgb, var(--color-on-card-muted) 70%, transparent); }
.nk-sf__input::-webkit-search-decoration,
.nk-sf__input::-webkit-search-cancel-button,
.nk-sf__input::-webkit-search-results-button,
.nk-sf__input::-webkit-search-results-decoration {
  -webkit-appearance: none;
  appearance: none;
  display: none;
}
.nk-sf__input::-ms-clear,
.nk-sf__input::-ms-reveal {
  display: none;
  width: 0;
  height: 0;
}
.nk-sf__input:disabled { color: var(--color-on-card-muted); cursor: not-allowed; -webkit-text-fill-color: var(--color-on-card-muted); }
.nk-sf__trail { display: inline-flex; align-items: center; gap: var(--space-1); flex: 0 0 auto; }
.nk-sf__spin { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
/* Visually compact 28px clear button with a full 44px touch target so a finger hits it reliably. */
.nk-sf__clear { position: relative; }
.nk-sf__clear::before { content: ""; position: absolute; inset: calc((100% - var(--size-min-touch)) / 2); }
.nk-sf__well .nk-kbd.nk-sf__kbd { font-size: var(--font-size-10); min-width: 0; white-space: nowrap; flex: 0 0 auto; }
`;

const IconSearch = (
  <NockerlIcon>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </NockerlIcon>
);
const IconX = <NockerlIcon name="x" />;

/**
 * A single search field with a leading magnifier, a clear x, an optional shortcut hint, and a loading ring.
 * Forwards its ref to the underlying `<input>` element.
 */
export const NockerlSearchField = forwardRef<HTMLInputElement, NockerlSearchFieldProps>(function NockerlSearchField(
  {
    label,
    value,
    onChange,
    onSearch,
    placeholder = 'Search',
    size = 'md',
    shape = 'control',
    shortcut,
    loading = false,
    disabled = false,
    className,
    style,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  const bindRef = (node: HTMLInputElement | null): void => {
    inputRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const clear = (): void => {
    if (disabled) return;
    onChange('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    onKeyDown?.(e);
    if (disabled || e.defaultPrevented || endsAWord(e.nativeEvent)) return;
    if (isEscape(e.nativeEvent)) {
      // Only consume Escape when there is text to clear; when empty it belongs to an enclosing window or dialog.
      if (value.length > 0) {
        spendEscape(e);
        clear();
      }
      return;
    }
    if (e.key === 'Enter' && onSearch) {
      e.preventDefault();
      onSearch(value);
    }
  };

  const showClear = !loading && value.length > 0 && !disabled;
  const showShortcut = !loading && value.length === 0 && !!shortcut;
  const hasTrail = loading || showClear || showShortcut;

  return (
    <div className={['nk-sf', className].filter(Boolean).join(' ')} style={style}>
      <NockerlWell
        layout="field"
        className={[
          'nk-sf__well',
          shape === 'pill' ? 'nk-sf__well--pill' : '',
          size === 'sm' ? 'nk-sf__well--sm' : '',
          focused && !disabled ? 'is-focus' : '',
          disabled ? 'is-disabled' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => !disabled && inputRef.current?.focus()}
      >
        <span className="nk-sf__icon" aria-hidden="true">
          {IconSearch}
        </span>
        <input
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          {...rest}
          ref={bindRef}
          type="search"
          className="nk-sf__input"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          aria-busy={loading || undefined}
          disabled={disabled}
          onChange={disabled ? undefined : (e) => onChange(e.target.value)}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          onKeyDown={handleKeyDown}
        />
        {hasTrail && (
          <span className="nk-sf__trail">
            {loading && (
              <span className="nk-sf__spin" aria-hidden="true">
                <NockerlSpinner size="xs" />
              </span>
            )}
            {showClear && (
              <NockerlIconButton
                className="nk-sf__clear"
                icon={IconX}
                label="Clear search"
                variant="plain"
                size={28}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  clear();
                }}
              />
            )}
            {showShortcut && (
              <NockerlKbd className="nk-sf__kbd" aria-hidden="true">
                {shortcut}
              </NockerlKbd>
            )}
          </span>
        )}
      </NockerlWell>
      <ComponentStyles name="search-field" css={NOCKERL_SEARCH_FIELD_STYLES} />
    </div>
  );
});

/** LEAF: owns its raw `<input type="search">` inside `NockerlWell` and composes icons, spinner, clear button, and keycap. */
export const compose = { tier: 'leaf', owns: ['input'] } satisfies ComposeContract;

export default NockerlSearchField;
