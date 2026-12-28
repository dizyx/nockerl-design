/**
 * NockerlLogo is the logo of Nockerl: three peaks in three grays on a cyan line. The grays give it its
 * depth, so it is never one flat color, and the line is part of it.
 *
 * Nobody draws it here. The shapes come from the official drawing in `logos/app-icons` (see marks.ts),
 * like on every other platform.
 *
 * It follows the theme like the tokens do: dark ink in the light theme, light ink in the dark one. For
 * a surface that does not follow the theme, `tone` says which kind it is.
 */
import { forwardRef } from 'react';
import type { SVGAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { CYAN, LOGO } from '../marks.js';

/** The kind of surface below a logo: 'on-dark' is light ink, 'on-light' is dark ink. */
export type NockerlLogoTone = 'on-dark' | 'on-light';

export interface NockerlLogoProps extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'width' | 'height' | 'viewBox'> {
  /** Height in pixels. The logo is a little wider than high, 72 to 56. */
  size?: number | undefined;
  /** `'on-dark'` or `'on-light'`, for a surface that does not follow the theme. Without it, the logo follows the theme. */
  tone?: NockerlLogoTone | undefined;
  /** All of it in one color, the one of the text around it. For print, or a very small sign. */
  mono?: boolean | undefined;
  /** What a screen reader says. `null` hides the logo, for one that stands beside its own name. */
  ariaLabel?: string | null | undefined;
}

// The colors of every logo and sign, as four variables that a drawing takes its ink from. They switch
// where the tokens switch. The weight of that rule is no more than one class, so that a tone, which
// stands below it, wins in both themes.
export const NOCKERL_LOGO_STYLES = `
.nk-mark { flex: 0 0 auto;
  --nk-mark-left: var(--color-core-logo-ink); --nk-mark-center: var(--color-core-logo-ink-hi); --nk-mark-right: var(--color-core-logo-ink-lo);
  --nk-mark-line: var(--color-accent-primary); }
:where(.dark, :root[data-theme='dark']) .nk-mark, .nk-mark:where(.dark) {
  --nk-mark-left: var(--color-core-logo-inverse); --nk-mark-center: var(--color-core-logo-inverse-hi); --nk-mark-right: var(--color-core-logo-inverse-lo); }
.nk-mark--on-light {
  --nk-mark-left: var(--color-core-logo-ink); --nk-mark-center: var(--color-core-logo-ink-hi); --nk-mark-right: var(--color-core-logo-ink-lo);
  --nk-mark-line: ${CYAN['on-light']}; }
.nk-mark--on-dark {
  --nk-mark-left: var(--color-core-logo-inverse); --nk-mark-center: var(--color-core-logo-inverse-hi); --nk-mark-right: var(--color-core-logo-inverse-lo);
  --nk-mark-line: ${CYAN['on-dark']}; }
.nk-mark--mono { --nk-mark-left: currentColor; --nk-mark-center: currentColor; --nk-mark-right: currentColor; --nk-mark-line: currentColor; }
.nk-mark__left { fill: var(--nk-mark-left); }
.nk-mark__center { fill: var(--nk-mark-center); }
.nk-mark__right { fill: var(--nk-mark-right); }
.nk-mark__line { fill: none; stroke: var(--nk-mark-line); stroke-linecap: round; stroke-linejoin: round; }
.nk-mark__glyph { fill: none; stroke: var(--nk-mark-center); stroke-linecap: round; stroke-linejoin: round; }
`;

/** The shapes of the logo, for the two components that show it. */
export const logoShapes = (
  <>
    <polygon className="nk-mark__left" points={LOGO.peaks[0]} />
    <polygon className="nk-mark__center" points={LOGO.peaks[1]} />
    <polygon className="nk-mark__right" points={LOGO.peaks[2]} />
    <path className="nk-mark__line" d={LOGO.line.path} strokeWidth={LOGO.line.width} />
  </>
);

/** What makes a drawing decoration, or gives it a name. */
export const markA11y = (name: string | null) => (name === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name });

/**
 * The logo of Nockerl, alone or beside text.
 *
 * @example
 * <NockerlLogo size={24} />
 * <NockerlLogo size={24} ariaLabel={null} />      // beside its own name
 * <NockerlLogo size={56} tone="on-dark" />        // on a surface that is always dark
 */
export const NockerlLogo = forwardRef<SVGSVGElement, NockerlLogoProps>(function NockerlLogo({
  size = 24,
  tone,
  mono = false,
  ariaLabel = 'Nockerl',
  className,
  ...rest
}, ref) {
  const cls = ['nk-mark', mono ? 'nk-mark--mono' : tone ? `nk-mark--${tone}` : '', className].filter(Boolean).join(' ');
  return (
    <>
      <svg {...rest} ref={ref} className={cls} viewBox={LOGO.viewBox} width={(size * LOGO.width) / LOGO.height} height={size} {...markA11y(ariaLabel)}>
        {logoShapes}
      </svg>
      <ComponentStyles name="logo" css={NOCKERL_LOGO_STYLES} />
    </>
  );
});

/** LEAF: a drawing (svg/polygon/path). It owns nothing and has no slot. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlLogo;
