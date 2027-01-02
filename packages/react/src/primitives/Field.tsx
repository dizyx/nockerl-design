/**
 * Field - the text field, for one line. The one for several lines is NockerlTextArea, in
 * composites/TextArea.tsx, with the same chrome: a persistent label, the help line + counter.
 * The recessed-well recipe itself lives in <NockerlWell>, and both take it from there; the
 * only divergence between the two wells is LAYOUT (NockerlWell's layout prop). Composes ONLY
 * tokens.
 *
 * What it keeps to:
 *   - fields SINK: a recessed well (darker inset surface + INNER shadow), never
 *     a raised/lifted surface and never a colored glow. (recipe: see NockerlWell)
 *   - 12px control radius - a rounded rectangle, never a pill.
 *   - persistent label above the well (never placeholder-as-label).
 *   - focus is an OUTLINE (focus-visible cyan ring), never a colored shadow/glow.
 *   - error = red border + helper text + the x of everything that has failed (color is NEVER the only signal).
 *   - disabled stays visible (>= 3:1), clearly inert - never faded to invisible.
 *
 * It keeps its class .nk-field__well on the <NockerlWell> element plus the state classes, so
 * the field-owned descendant rule (.nk-field__well.is-error .nk-field__icon--err) matches.
 */
import { forwardRef, useId, useState } from 'react';
import { NockerlWell } from './Well.js';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS } from './SignChip.js';

export type FieldState = 'rest' | 'error' | 'disabled' | 'readonly';

/** The field validation status. Feeds the well border + the help-line tone/icon. */
export type FieldStatus = 'error' | 'warning' | 'success';

/**
 * NockerlTextField extends the native input attributes (minus the ones it redefines) + forwards
 * a ref to the underlying <input>, so it works in a real form: `name`, `onBlur`,
 * `required`, and aria-* / data-* pass straight through to the <input>,
 * and a form library can register/focus it via the ref. `value` is narrowed to `string`
 * and `type` is its own string, so both are Omitted; the value-change callback is the
 * unified `onChange` (value-first `(value) => void`). The native DOM `onChange` is also
 * Omitted so the custom value-first handler doesn't collide with it.
 */
export interface NockerlTextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'type' | 'onChange'> {
  /** What goes into the field. It stands above it. */
  label: string;
  /** The text in the field. */
  value: string;
  /** Called with the new text when it changes. */
  onChange?: ((value: string) => void) | undefined;
  /** Stands in the field while it is empty. */
  placeholder?: string | undefined;
  /** A line below the field. An error or `statusText` takes its place. */
  helperText?: string | undefined;
  /** What is wrong. The edge of the field turns red, and these words stand below it. */
  errorText?: string | undefined;
  /** Says how it is, with a sign: `error` is red, `warning` yellow, and `success` has a gray check and no color. `errorText` counts more. */
  status?: FieldStatus | undefined;
  /** The words below the field for its `status`. */
  statusText?: string | undefined;
  /** Puts a red star behind the label. A form can't be sent while the field is empty. */
  required?: boolean | undefined;
  /** Counts the letters below the field. Somebody can write more than that, and then it is an error. */
  maxLength?: number | undefined;
  /** Dims the field, and nobody can write in it. */
  disabled?: boolean | undefined;
  /** Nobody can change the text, only read and copy it. */
  readOnly?: boolean | undefined;
  /** A sign before the text, like "@". */
  leadingIcon?: string | undefined;
  /** What kind of text it is, as in HTML: `email`, `url`, `password`. */
  type?: string | undefined;
}

// The recessed WELL recipe itself (fill / border / radius / inner shadow / focus
// OUTLINE / state ladder) now lives in <NockerlWell>; this block keeps only the field
// CHROME around it: the column layout, the label, the input, the icons, the help line.
// The one cross-cut rule below (.nk-field__well.is-error .nk-field__icon--err) stays
// here because the err icon is a field-owned descendant of the well; the well keeps its
// .nk-field__well class (passed through NockerlWell) so this selector still matches.
export const NOCKERL_TEXT_FIELD_STYLES = `
/* Without this, a field in a row is never narrower than a browser makes an <input>, about 200. */
.nk-field { min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); overflow-wrap: break-word; }
.nk-field__label { font-size: var(--font-size-12); font-weight: var(--font-weight-label); color: var(--color-on-card); line-height: var(--font-line-height-20); }
.nk-field__req { color: var(--color-on-card-error); margin-left: var(--space-0-5); }
.nk-field__input {
  box-sizing: border-box;
  flex: 1 1 auto; min-width: 0;
  background: transparent; border: 0; outline: none;
  color: var(--color-on-card); font: inherit; font-size: var(--font-size-14); line-height: var(--font-line-height-20);
  padding: var(--space-3) 0;
}
.nk-field__input::placeholder { color: color-mix(in srgb, var(--color-on-card-muted) 70%, transparent); }
.nk-field__input:disabled { color: var(--color-on-card-muted); cursor: not-allowed; -webkit-text-fill-color: var(--color-on-card-muted); }
.nk-field__icon { color: var(--color-on-card-muted); font-size: var(--font-size-14); display: inline-flex; flex: 0 0 auto; }
.nk-field__well.is-error .nk-field__icon--err { color: var(--color-status-error); }
.nk-field__icon--status > svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-field__icon--err > svg { display: block; width: var(--icon-md); height: var(--icon-md); }
/* the sign of a warning is yellow, and the check of a field that is right as gray as any other icon. */
.nk-field__well.is-warning .nk-field__icon--status { color: var(--color-status-warning); }
.nk-field__help { margin: 0; overflow-wrap: anywhere; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); min-height: var(--font-line-height-16); }
/* The x stands in the field, so the words below it have none. */
.nk-field__help.is-error { color: var(--color-on-card-error); }
/* the help line tone for the warning / success rungs of the ladder (icon + text). */
.nk-field__help.is-warning { color: var(--color-status-warning); display: flex; align-items: center; gap: var(--space-1); }
.nk-field__help.is-success { display: flex; align-items: center; gap: var(--space-1); }
.nk-field__help > span { flex: 0 0 auto; }
.nk-field__help svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
/* the NockerlTextField footer row (added ONLY when maxLength is set): help left, counter right. */
.nk-field__footer { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); min-height: var(--font-line-height-16); }
.nk-field__footer .nk-field__help { min-height: 0; }
.nk-field__count { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.nk-field__count.is-error { color: var(--color-on-card-error); font-weight: var(--font-weight-label); }
`;

/** The sign of a field and of the words below it: an x when it is wrong, a check when it is right, and a triangle when somebody should be careful. */
export const FIELD_SIGN: Record<FieldStatus, ReactNode> = { error: SIGNS.x, warning: SIGNS.risk, success: SIGNS.check };

/** A single Nockerl text field, the unit the spec documents. */
export const NockerlTextField = forwardRef<HTMLInputElement, NockerlTextFieldProps>(function NockerlTextField({
  label,
  value,
  onChange,
  placeholder,
  helperText,
  errorText,
  status,
  statusText,
  required = false,
  maxLength,
  disabled = false,
  readOnly = false,
  leadingIcon,
  type = 'text',
  className,
  style,
  id: givenId,
  'aria-describedby': describedBy,
  onFocus,
  onBlur,
  ...rest
}, ref) {
  const ownId = useId();
  const id = givenId ?? ownId;
  const helpId = `${id}-help`;
  const [focused, setFocused] = useState(false);
  const inert = disabled || readOnly;

  // Validation ladder precedence: errorText / over-cap force 'error'; otherwise the
  // caller's `status` (warning / success) drives the treatment. Color is never the only
  // signal. Every rung pairs the well border with an icon-carrying help line.
  const overCap = maxLength != null && value.length > maxLength;
  const effectiveStatus: FieldStatus | undefined = errorText || overCap ? 'error' : status;
  const invalid = effectiveStatus === 'error';

  let message: string | undefined;
  if (errorText) message = errorText;
  else if (overCap) message = `${value.length - maxLength!} characters over the limit.`;
  else if (effectiveStatus && statusText) message = statusText;
  else message = helperText;

  const sign = effectiveStatus && FIELD_SIGN[effectiveStatus];
  const help = message ? (
    <p
      id={helpId}
      className={`nk-field__help${effectiveStatus ? ` is-${effectiveStatus}` : ''}`}
      role={invalid ? 'alert' : undefined}
    >
      {sign && !invalid && <span aria-hidden="true">{sign}</span>}
      {message}
    </p>
  ) : null;

  return (
    <div className={['nk-field', className].filter(Boolean).join(' ')} style={style}>
      <label className="nk-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="nk-field__req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <NockerlWell
        layout="field"
        className={[
          'nk-field__well',
          focused && !inert ? 'is-focus' : '',
          effectiveStatus ? `is-${effectiveStatus}` : '',
          disabled ? 'is-disabled' : '',
          readOnly ? 'is-readonly' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {leadingIcon && (
          <span className="nk-field__icon" aria-hidden="true">
            {leadingIcon}
          </span>
        )}
        <input
          {...rest}
          ref={ref}
          id={id}
          type={type}
          className="nk-field__input"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required || undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={[describedBy, message ? helpId : ''].filter(Boolean).join(' ') || undefined}
          onChange={inert ? undefined : (e) => onChange?.(e.target.value)}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {effectiveStatus && (
          <span
            className={`nk-field__icon ${effectiveStatus === 'error' ? 'nk-field__icon--err' : 'nk-field__icon--status'}`}
            aria-hidden="true"
          >
            {sign}
          </span>
        )}
      </NockerlWell>
      {maxLength != null ? (
        <div className="nk-field__footer">
          {help ?? <span />}
          <span className={`nk-field__count${overCap ? ' is-error' : ''}`} aria-hidden="true">
            {value.length} / {maxLength}
          </span>
        </div>
      ) : (
        help
      )}
      <ComponentStyles name="text-field" css={NOCKERL_TEXT_FIELD_STYLES} />
    </div>
  );
});

/** LEAF: the text-field primitive; owns its raw <input> (it IS that primitive) and composes
 *  NockerlWell for the recessed chrome. leadingIcon is a glyph string, not a component slot;
 *  there is no child-component slot prop. */
export const compose = { tier: 'leaf', owns: ['input'] } satisfies ComposeContract;

export default NockerlTextField;
