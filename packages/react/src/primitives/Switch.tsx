/**
 * NockerlSwitch is the Tier-1 on/off toggle primitive. ONE home for the recessed-well track,
 * the static cyan ON gradient that CROSS-FADES in by opacity, the sliding lifted
 * thumb, the focus ring, and the switch RULE, so a future switch-rule change is ONE
 * edit, not many. Composes ONLY tokens.
 *
 * Sibling to the NockerlCheckbox, deliberately distinct: a SWITCH is an instant on/off
 * SETTING (track + sliding thumb); a CHECKBOX is a multi-SELECTION in a list or form
 * (a box that fills with a cyan tick). They share the selection-control vocabulary
 * (recessed well, static cyan accent fill, focus-visible ring) but the switch renders
 * a TRACK + sliding THUMB, never a box.
 *
 * Sourced from the shipped apps, never the web dashboard:
 *   • Android (Compose) Material3 NockerlSwitch(checked, onCheckedChange, enabled,
 *     colors = SwitchDefaults.colors(checkedTrackColor = accentPrimary)). The ON
 *     track is the brand cyan; everything else is the palette default.
 *   • Voice (Swift) Toggle("", isOn:).labelsHidden().toggleStyle(.switch): the
 *     system stadium switch, accent-tinted.
 *   • The web look continues the nk-li__switch precedent already in ListItemDemo
 *     (pill track + a thumb that translates + cyan when on).
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   • depth = neutral shadow + top catch-light, never a glow. The OFF track is a
 *     RECESSED WELL (darker + inner shadow) because fields sink; the thumb is a
 *     LIFTED disc (drop shadow + catch-light) because it rises. ON track is a
 *     STATIC cyan gradient lit from above.
 *   • flash-free feedback: the track fill never tweens between two fills. Only the
 *     thumb TRANSFORM (slide + press-scale) and track BRIGHTNESS animate; both are
 *     interpolatable. The OFF->ON track recolor is an opacity cross-fade of a
 *     static cyan layer over the static well, so nothing hard-cuts.
 *   • focus is an OUTLINE (focus-visible cyan ring), never a colored shadow.
 *   • cyan is the ON signal only; warm tones never appear here.
 *   • a real control: role="switch", aria-checked, Space/Enter toggles, >=24px hit.
 */

import { forwardRef, useId } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';

export type NockerlSwitchSize = 'sm' | 'md';

/**
 * NockerlSwitch renders a <button role="switch"> (not a native checkbox), so it extends the
 * native BUTTON attributes (minus the value-first `onChange` it redefines) + forwards a
 * ref to that <button>: `name`-less button controls still take `onFocus`/`onBlur`,
 * `id`, `title`, `tabIndex`, and aria-* / data-* straight through, and a form/focus
 * manager can reach the element via the ref. `onChange` keeps its `(next: boolean)`
 * value-first signature (Omitted from the DOM attrs); `checked`/`size` are not button
 * DOM attributes, so they need no Omit.
 */
export interface NockerlSwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  /** Controlled checked state. */
  checked: boolean;
  /** Fired with the next checked value. Ignored while disabled or loading. */
  onChange?: ((next: boolean) => void) | undefined;
  /** The words of the setting. They stand at the start of the row and the switch at its end, and a click on them switches, too. */
  label?: string | undefined;
  /** A second line below the label. */
  description?: string | undefined;
  /** Track + thumb scale. `md` matches the Material/system default. */
  size?: NockerlSwitchSize | undefined;
  /** Inert + clearly-seen (never invisible) state. */
  disabled?: boolean | undefined;
  /** Awaiting async confirmation. Shows a spinner in the thumb and blocks re-toggle. */
  loading?: boolean | undefined;
  /** The name for a screen reader, for a switch without a `label`. */
  ariaLabel?: string | undefined;
}

// The track is a recessed WELL when off and a static cyan gradient when on; the
// thumb is a lifted disc. Feedback animates the thumb transform + track
// brightness ONLY. The cyan layer cross-fades by opacity so no fill hard-cuts.
export const NOCKERL_SWITCH_STYLES = `
/* ── The control ─────────────────────────────────────────────────────────── */
.nk-sw {
  --sw-w: 44px; --sw-h: 26px; --sw-thumb: 20px; --sw-pad: 3px;
  position: relative; flex: 0 0 auto; display: inline-flex; align-items: center;
  width: var(--sw-w); height: var(--sw-h); padding: 0; border: 0; background: none;
  border-radius: var(--radius-pill); cursor: pointer; isolation: isolate;
  -webkit-tap-highlight-color: transparent;
}
.nk-sw--sm { --sw-w: 36px; --sw-h: 22px; --sw-thumb: 16px; --sw-pad: 3px; }
.nk-sw:disabled, .nk-sw[aria-disabled="true"] { cursor: not-allowed; }
.nk-sw:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }

/* The TRACK is a recessed well (fields sink): darker than the card + inner shadow. */
.nk-sw__track {
  box-sizing: border-box;
  position: absolute; inset: 0; border-radius: var(--radius-pill);
  background: var(--color-card-surface3);
  border: var(--space-px) solid var(--color-divider);
  box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent);
  transition: filter .16s, border-color .16s;
}
/* The cyan ON layer, a STATIC gradient lit from above, CROSS-FADES in by opacity
   (interpolatable), so the track never tweens between two fills. */
.nk-sw__track::after {
  content: ""; position: absolute; inset: -1px; border-radius: var(--radius-pill);
  background: linear-gradient(180deg, var(--color-accent-primary-hi), var(--color-accent-primary));
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight);
  opacity: 0; transition: opacity .16s;
}
.nk-sw[aria-checked="true"] .nk-sw__track { border-color: transparent; box-shadow: none; }
.nk-sw[aria-checked="true"] .nk-sw__track::after { opacity: 1; }
.nk-sw:hover:not(:disabled) .nk-sw__track { filter: brightness(1.08); }
.nk-sw:active:not(:disabled) .nk-sw__track { filter: brightness(.94); }

/* The THUMB is a lifted disc: catch-light + neutral drop shadow. It SLIDES
   (transform), the one true interpolatable property. */
.nk-sw__thumb {
  position: absolute; top: 50%; left: var(--sw-pad);
  width: var(--sw-thumb); height: var(--sw-thumb); border-radius: var(--radius-pill);
  background: var(--color-card-surface1);
  box-shadow: ${dropShadow('level1')},
              inset 0 var(--space-px) 0 var(--color-surface-highlight);
  display: inline-flex; align-items: center; justify-content: center;
  transform: translate(0, -50%);
  transition: transform .18s var(--motion-easing-standard), width .18s var(--motion-easing-standard);
}
.nk-sw[aria-checked="true"] .nk-sw__thumb {
  transform: translate(calc(var(--sw-w) - var(--sw-thumb) - var(--sw-pad) * 2), -50%);
}
/* Press = the thumb squashes wider (physical), not a fill change. */
.nk-sw:active:not(:disabled) .nk-sw__thumb { width: calc(var(--sw-thumb) + var(--space-1)); }
.nk-sw[aria-checked="true"]:active:not(:disabled) .nk-sw__thumb {
  transform: translate(calc(var(--sw-w) - var(--sw-thumb) - var(--space-1) - var(--sw-pad) * 2), -50%);
}

/* Disabled stays inert but still clearly legible (never faded to invisible). */
.nk-sw:disabled .nk-sw__track, .nk-sw[aria-disabled="true"] .nk-sw__track { filter: none; }
.nk-sw:disabled .nk-sw__thumb, .nk-sw[aria-disabled="true"] .nk-sw__thumb { box-shadow: none; }
.nk-sw--off-disabled { opacity: .55; }
.nk-sw--on-disabled .nk-sw__track::after { opacity: .5; }
.nk-sw--on-disabled .nk-sw__thumb { background: var(--color-card-surface1); }

/* While loading, a spinner rides inside the thumb; rotation is interpolatable. */
.nk-sw__spin {
  box-sizing: border-box;
  width: calc(var(--sw-thumb) - var(--space-2)); height: calc(var(--sw-thumb) - var(--space-2));
  border-radius: var(--radius-pill); border: var(--space-px) solid var(--color-card-surface3);
  border-top-color: var(--color-accent-primary); animation: nk-sw-spin .7s linear infinite;
}
@keyframes nk-sw-spin { to { transform: rotate(360deg); } }

/* With a label it is a row: the words at the start, the switch at the end. */
.nk-sw-row { display: flex; align-items: center; gap: var(--space-4); font-family: var(--font-family-sans); color: var(--color-on-card); }
.nk-sw-row__text { flex: 1 1 auto; min-width: 0; overflow-wrap: break-word; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-sw-row__label { font-size: var(--font-size-14); font-weight: var(--font-weight-medium); line-height: var(--font-line-height-20); cursor: pointer; }
.nk-sw-row__desc { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
.nk-sw-row:has(> .nk-sw:disabled) .nk-sw-row__label { cursor: not-allowed; }
.nk-sw-row--disabled .nk-sw-row__label { color: var(--color-on-card-muted); }

@media (prefers-reduced-motion: reduce) {
  .nk-sw__track, .nk-sw__track::after, .nk-sw__thumb { transition: none; }
  .nk-sw__spin { animation-duration: 1.4s; }
}
`;

/**
 * A single Nockerl switch: the unit the spec documents. The track is a recessed
 * well that lifts to a static cyan gradient when on; the thumb is a lifted disc
 * that slides. role="switch" + aria-checked; Space/Enter toggle. With a `label` it is a
 * whole row. `className` and `style` are then for the row, and everything else for the switch.
 */
export const NockerlSwitch = forwardRef<HTMLButtonElement, NockerlSwitchProps>(function NockerlSwitch({
  checked,
  onChange,
  size = 'md',
  disabled = false,
  loading = false,
  ariaLabel,
  label,
  description,
  className,
  style,
  id,
  'aria-describedby': describedBy,
  ...rest
}, ref) {
  const ownId = useId();
  const switchId = id ?? ownId;
  const inert = disabled || loading;
  const stateClass = disabled
    ? checked
      ? 'nk-sw--on-disabled'
      : 'nk-sw--off-disabled'
    : '';
  const control = (
    <button
      {...rest}
      ref={ref}
      id={label ? switchId : id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={loading || undefined}
      aria-label={label ? undefined : ariaLabel}
      aria-describedby={[describedBy, label && description ? `${switchId}-description` : ''].filter(Boolean).join(' ') || undefined}
      disabled={inert}
      className={['nk-sw', `nk-sw--${size}`, stateClass, label ? '' : className].filter(Boolean).join(' ')}
      style={label ? undefined : style}
      onClick={inert ? undefined : () => onChange?.(!checked)}
    >
      <span className="nk-sw__track" aria-hidden="true" />
      <span className="nk-sw__thumb" aria-hidden="true">
        {loading && <span className="nk-sw__spin" />}
      </span>
      <ComponentStyles name="switch" css={NOCKERL_SWITCH_STYLES} />
    </button>
  );
  if (!label) return control;
  return (
    <div className={['nk-sw-row', disabled ? 'nk-sw-row--disabled' : '', className].filter(Boolean).join(' ')} style={style}>
      <span className="nk-sw-row__text">
        <label className="nk-sw-row__label" htmlFor={switchId}>
          {label}
        </label>
        {description && (
          <span className="nk-sw-row__desc" id={`${switchId}-description`}>
            {description}
          </span>
        )}
      </span>
      {control}
    </div>
  );
});

/** LEAF: the on/off toggle primitive; renders a <button role="switch"> (aria-checked).
 *  It owns that raw button + switch role; holds no child slots. */
export const compose = { tier: 'leaf', owns: ['button', 'role=switch'] } satisfies ComposeContract;

export default NockerlSwitch;
