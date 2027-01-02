/**
 * NockerlButton - the Tier-1 button primitive. ONE home for the cyan fill-ladder, the
 * flash-free feedback, and the button RULE - so a future button-rule change is ONE
 * edit, not ~21. Composes ONLY tokens.
 *
 * What it keeps to:
 *   - fill-ladder: primary (solid cyan) -> secondary (soft) -> tertiary (outline)
 *     -> ghost (text) -> destructive (outline red, fill reserved for the final confirm).
 *   - 12px control radius (never a pill); the fill is STATIC - hover/active animate
 *     brightness + transform + a NEUTRAL shadow only (no fill tween, no glow).
 *   - focus is an OUTLINE (focus-visible cyan ring), never a colored shadow.
 *   - the label is in normal words and light (300). Capitals are for small headings only,
 *     and nothing goes heavier than 500.
 */
import { forwardRef, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { asLink, LINK_AS_BUTTON, type LinkAttributes } from '../asLink.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID, ON_TRIANGLES } from '../onTriangles.js';

export type NockerlButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'destructive';
export type NockerlButtonSize = 'xs' | 'sm' | 'md' | 'lg';

/**
 * NockerlButton extends the native button attributes (minus the ones it owns) so it is fully
 * TRIGGER-COMPOSABLE: an overlay/menu/tooltip trigger passes onClick (WITH the event, to
 * anchor to e.currentTarget), onKeyDown / onFocus / onBlur / onPointer*, tabIndex, id,
 * title, style, and aria-haspopup / aria-expanded / aria-controls / aria-describedby
 * straight through to the <button>, no bespoke trigger element needed. The ref forwards
 * to the underlying <button> so positioners can measure/focus it. `disabled`/`loading`
 * still gate onClick. `onClick` now receives the MouseEvent (back-compatible with the
 * old `() => void` callers).
 */
export interface NockerlButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children' | 'type'>, LinkAttributes {
  /** The words on the button. */
  text: string;
  /** From the strongest to the quietest: `primary`, `secondary`, `tertiary`, `ghost`. And `destructive`, in red. */
  variant?: NockerlButtonVariant | undefined;
  /**
   * `sm` is 32 high, `md` 40 and `lg` 48. `xs` is 22 high, for a row of small words in a card, like "Stop" or "Refresh". It always has the same
   * quiet look, with a thin gray edge, so the `variant` does not count there.
   */
  size?: NockerlButtonSize | undefined;
  /** Shows a turning ring before the words, and nobody can click it again. */
  loading?: boolean | undefined;
  /** An icon before the words. */
  leadingIcon?: ReactNode;
  /** An icon behind the words, like an arrow. */
  trailingIcon?: ReactNode;
  /** Other words while it loads, like "Saving…". With them, the button has the same width in both states. */
  loadingText?: string | undefined;
  /**
   * Makes a real link of it that looks like the button. For a router, call `event.preventDefault()` in `onClick`. One that is off
   * or still loading leads nowhere.
   */
  href?: string | undefined;
  /** `submit` sends the form around it, and `reset` empties it. */
  type?: 'button' | 'submit' | 'reset' | undefined;
  /** As wide as what is around it. */
  fullWidth?: boolean | undefined;
  /** Other words for a screen reader, when the ones on the button don't say enough. */
  ariaLabel?: string | undefined;
  /** For a button that stays on, like "Wrap lines". `true` gives it a cyan outline and cyan words. A button that does something once goes without it. */
  pressed?: boolean | undefined;
}

/** The .nk-btn recipe - the fill ladder, in one place. */
export const NOCKERL_BUTTON_STYLES = `
@property --nk-btn-wash { syntax: "<color>"; inherits: false; initial-value: transparent; }
.nk-btn {
  box-sizing: border-box;
  background-color: var(--nk-btn-wash);
  font-family: var(--font-family-sans);
  font-weight: var(--font-weight-light);
  letter-spacing: var(--font-tracking-normal);
  line-height: 1;
  box-sizing: border-box;
  cursor: pointer;
  border: var(--space-px) solid transparent;
  border-radius: var(--radius-control);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  color: var(--color-on-card);
  transition: transform .12s var(--motion-easing-standard), --nk-btn-wash .12s, box-shadow .12s, border-color .12s, filter .12s;
}
:where(a).nk-btn { ${LINK_AS_BUTTON} }
/* leading-icon + spinner slot: a fixed 1em box so a glyph can never exceed the
   text line-box and inflate the button height (centers the icon row) */
.nk-btn__icon { display: inline-flex; align-items: center; justify-content: center;
  width: 1em; height: 1em; line-height: 1; flex: 0 0 auto; font-size: inherit; }
.nk-btn:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-btn:disabled { cursor: not-allowed; }
/* sizes */
.nk-btn--sm { font-size: var(--font-size-12); padding: var(--space-1) var(--space-3); height: var(--space-8); }
.nk-btn--md { font-size: var(--font-size-14); padding: var(--space-2) var(--space-4); height: var(--space-10); }
.nk-btn--lg { font-size: var(--font-size-14); padding: var(--space-3) var(--space-5); height: var(--space-12); }
.nk-btn--full { width: 100%; }
/* primary - filled cyan, lit from above (sheen = catch-light, NOT a glow) */
.nk-btn--primary { background: var(--color-accent-primary); color: var(--color-on-accent);
  box-shadow: ${dropShadow('level1')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-btn--primary:hover:not(:disabled) { filter: brightness(1.06); transform: translateY(-1px);
  box-shadow: ${dropShadow('level2')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-btn--primary:active:not(:disabled) { filter: brightness(.9); transform: translateY(0) scale(.985);
  box-shadow: ${dropShadow('level1')}, inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 25%, transparent); }
/* A primary that cannot be pressed has the ground and the edge of a secondary that cannot be pressed, so on a card one still sees a button. */
.nk-btn--primary:disabled { --nk-btn-wash: color-mix(in srgb, var(--color-on-card) 4%, transparent); background-color: var(--nk-btn-wash); color: var(--color-on-card-muted); box-shadow: none; border-color: var(--color-card-hairline); }
/* On the triangles each of these is solid like a card, and lies on them. On a card it is only its edge and its wash. */
.nk-btn--secondary, .nk-btn--tertiary, .nk-btn--destructive, .nk-btn--primary:disabled, .nk-btn.is-pressed {
  background-image: ${ON_TRIANGLES} linear-gradient(var(--nk-btn-wash), var(--nk-btn-wash)), linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1));
  background-origin: border-box; }
.nk-btn--secondary, .nk-btn--tertiary, .nk-btn--destructive, .nk-btn.is-pressed:not(.nk-btn--primary) {
  box-shadow: ${ON_TRIANGLES} ${dropShadow('level1')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-btn:is(.nk-btn--secondary, .nk-btn--tertiary, .nk-btn--destructive, .nk-btn--ghost):disabled { box-shadow: none; }
:where(.nk-btn:is(.nk-btn--primary, .nk-btn--secondary, .nk-btn--tertiary, .nk-btn--destructive, .is-pressed)) > * { ${IS_SOLID} }
/* secondary - cyan-soft + thin cyan border (semantic accent adapts per theme) */
.nk-btn--secondary { --nk-btn-wash: var(--color-accent-primary-soft); color: var(--color-on-accent-primary-soft); border-color: color-mix(in srgb, var(--color-accent-primary) 28%, transparent); }
.nk-btn--secondary:hover:not(:disabled) { --nk-btn-wash: color-mix(in srgb, var(--color-accent-primary) 24%, transparent); transform: translateY(-1px); }
.nk-btn--secondary:active:not(:disabled) { transform: scale(.985); --nk-btn-wash: color-mix(in srgb, var(--color-accent-primary) 12%, transparent); }
.nk-btn--secondary:disabled { --nk-btn-wash: color-mix(in srgb, var(--color-on-card) 4%, transparent); color: var(--color-on-card-muted); border-color: var(--color-card-hairline); }
/* tertiary - outlined cyan (semantic accent adapts per theme) */
.nk-btn--tertiary { color: var(--color-accent-primary); border-color: var(--color-accent-primary); }
.nk-btn--tertiary:hover:not(:disabled) { --nk-btn-wash: var(--color-accent-primary-soft); transform: translateY(-1px); }
.nk-btn--tertiary:active:not(:disabled) { transform: scale(.985); --nk-btn-wash: color-mix(in srgb, var(--color-accent-primary) 10%, transparent); }
.nk-btn--tertiary:disabled { color: var(--color-on-card-muted); border-color: var(--color-card-hairline); }
/* ghost - text only */
.nk-btn--ghost { color: var(--color-on-card); }
.nk-btn--ghost:hover:not(:disabled) { --nk-btn-wash: color-mix(in srgb, var(--color-on-card) 6%, transparent); }
.nk-btn--ghost:active:not(:disabled) { transform: scale(.985); --nk-btn-wash: color-mix(in srgb, var(--color-on-card) 3%, transparent); }
.nk-btn--ghost:disabled { color: var(--color-on-card-muted); }
/* destructive - outline red (fill reserved for the final confirm only) */
.nk-btn--destructive { color: var(--color-on-card-error); border-color: color-mix(in srgb, var(--color-status-error) 50%, transparent); }
.nk-btn--destructive:hover:not(:disabled) { --nk-btn-wash: color-mix(in srgb, var(--color-status-error) 12%, transparent); transform: translateY(-1px); }
.nk-btn--destructive:active:not(:disabled) { transform: scale(.985); --nk-btn-wash: color-mix(in srgb, var(--color-status-error) 6%, transparent); }
.nk-btn--destructive:disabled { color: var(--color-on-card-muted); border-color: var(--color-card-hairline); }
/* xs - a button among small words in a card. It has this one look, and none of the variants. */
.nk-btn--xs { position: relative; flex: 0 0 auto; height: calc(var(--space-5) + var(--space-0-5)); padding: 0 var(--space-2); border-color: var(--color-card-hairline); border-radius: var(--radius-small);
  background: transparent; font-size: var(--font-size-12); font-weight: var(--font-weight-regular); line-height: var(--font-line-height-16); white-space: nowrap; transition: background-color var(--motion-duration-fast); }
.nk-btn--xs, .nk-btn--xs .nk-btn__stack > .nk-btn__face { gap: calc(var(--space-1) + var(--space-px)); }
.nk-btn--xs .nk-btn__icon { width: calc(var(--space-3) - var(--space-px)); height: calc(var(--space-3) - var(--space-px)); }
.nk-btn--xs .nk-btn__icon > svg { width: 100%; height: 100%; }
/* A finger or a mouse needs 24. */
.nk-btn--xs::after { content: ""; position: absolute; inset: calc(-1 * var(--space-0-5)); }
.nk-btn--xs:hover:not(:disabled) { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-btn--xs:focus-visible { outline-offset: 0; }
.nk-btn--xs:disabled { cursor: default; color: var(--color-on-card-muted); }
/* pressed (toggle ON) reads by OUTLINE, not fill:
   the selection-weight cyan border plus cyan ink, with no wash. Toggle ON is a STATE, so it
   converts, and the border already existed, so the box is unchanged. Sits after the variant
   rules so it still wins the treatment for whatever variant hosts the toggle. Hover keeps the
   lift only, rather than deepening a tint that is no longer there. */
.nk-btn.is-pressed { --nk-btn-wash: transparent; color: var(--color-accent-primary); border-color: color-mix(in srgb, var(--color-accent-primary) 45%, transparent); }
.nk-btn--primary.is-pressed { background-color: transparent; }
.nk-btn.is-pressed:hover:not(:disabled) { filter: none; transform: translateY(-1px); }
.nk-btn.is-pressed:active:not(:disabled) { transform: scale(.985); }
/* None of the smallest size moves, so this one does not either. */
.nk-btn--xs.is-pressed:is(:hover, :active):not(:disabled) { transform: none; }
/* two-face width RESERVATION: the resting composition ([icon] text [icon]) and the
   loading composition (spinner + loadingText) BOTH render, stacked in one grid cell; the
   hidden face keeps its layout (visibility, not display), so the button's width is
   max(resting, loading) in EVERY state - toggling loading can never shift geometry. */
.nk-btn__stack { display: inline-grid; }
.nk-btn__stack > .nk-btn__face { grid-area: 1 / 1; display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-width: 0; }
.nk-btn__face--ghost { visibility: hidden; }
.nk-btn__face--ghost .nk-btn__spin { animation: none; }
/* loading spinner - interpolatable (rotation). Box comes from .nk-btn__icon (1em) so it
   cannot inflate height; this rule owns only the ring. */
.nk-btn__spin { box-sizing: border-box; border-radius: var(--radius-pill); border: var(--space-0-5) solid currentColor;
  border-top-color: transparent; animation: nk-sp .7s linear infinite; }
@keyframes nk-sp { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .nk-btn { transition: none; }
  .nk-btn__spin { animation-duration: 1.4s; }
}
`;

/** A single Nockerl button - the unit the spec documents. Forwards a ref to the
 * underlying <button> so consumers can focus/measure it, or to the link when it has an `href`. */
export const NockerlButton = forwardRef<HTMLButtonElement, NockerlButtonProps>(function NockerlButton({
  text,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leadingIcon,
  trailingIcon,
  loadingText,
  type = 'button',
  fullWidth = false,
  ariaLabel,
  pressed,
  className,
  href,
  target,
  rel,
  download,
  ...rest
}, ref) {
  const inert = disabled || loading;
  const isLink = href !== undefined && !inert;
  //  width reservation is STICKY: once a button has entered loading it keeps reserving,
  // so rest -> loading -> rest never shifts. loadingText is the explicit opt-in that reserves
  // from mount (full stability); loading-without-loadingText reserves from the first load
  // (one entry shift, then stable), pass loadingText for zero-shift buttons.
  const everLoaded = useRef(false);
  if (loading) everLoaded.current = true;
  const reserve = loadingText !== undefined || loading || everLoaded.current;
  const cls = ['nk-btn', size !== 'xs' && `nk-btn--${variant}`, `nk-btn--${size}`, fullWidth ? 'nk-btn--full' : '', pressed && !isLink ? 'is-pressed' : '', className]
    .filter(Boolean)
    .join(' ');
  const inside = (
    <>
      {/* : a LOADING-CAPABLE button (loadingText passed, loading now, or has ever
          loaded) renders BOTH faces stacked in one grid cell, the hidden one reserves its
          width, so the button is max(resting, loading) wide in every state and toggling
          loading can never shift geometry. A plain button keeps the original single-face
          markup (and its exact resting pixels). */}
      {reserve ? (
        <span className="nk-btn__stack">
          <span className={`nk-btn__face${loading ? ' nk-btn__face--ghost' : ''}`} aria-hidden={loading || undefined}>
            {leadingIcon && <span className="nk-btn__icon" aria-hidden="true">{leadingIcon}</span>}
            <span>{text}</span>
            {trailingIcon && <span className="nk-btn__icon" aria-hidden="true">{trailingIcon}</span>}
          </span>
          <span className={`nk-btn__face${loading ? '' : ' nk-btn__face--ghost'}`} aria-hidden={!loading || undefined}>
            <span className="nk-btn__icon nk-btn__spin" aria-hidden="true" />
            <span>{loadingText ?? text}</span>
          </span>
        </span>
      ) : (
        <>
          {leadingIcon && <span className="nk-btn__icon" aria-hidden="true">{leadingIcon}</span>}
          <span>{text}</span>
          {trailingIcon && <span className="nk-btn__icon" aria-hidden="true">{trailingIcon}</span>}
        </>
      )}
      <ComponentStyles name="button" css={NOCKERL_BUTTON_STYLES} />
    </>
  );
  if (isLink) return <a {...asLink({ ...rest, ref, onClick })} href={href} target={target} rel={rel} download={download} className={cls} aria-label={ariaLabel}>{inside}</a>;
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={cls}
      disabled={inert}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onClick={inert ? undefined : onClick}
    >
      {inside}
    </button>
  );
});

/** LEAF: the button primitive; owns its raw <button>, and the link that takes its place. leadingIcon/trailingIcon are
 *  glyph ornamentation (pass an <NockerlIcon>), not composition slots. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default NockerlButton;
