/**
 * NockerlLockup is the name beside its sign: the logo and "Nockerl", or the sign of a product and
 * "Nockerl Voice". It is the one way to write the name, on every surface.
 *
 * "Nockerl" is very light (200), the word of the product regular (400) and cyan. Both are in normal
 * words, close together, and a little smaller than the sign (design-laws section 11).
 *
 * The sign comes by itself. A word that is a product of Nockerl brings its own, and any other word, or
 * none, keeps the peaks. "Nockerl" takes the text color around it. A tone sets all colors, for a surface
 * that does not follow the theme.
 */
import { forwardRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { CYAN, SIGNS } from '../marks.js';
import { NockerlLogo, type NockerlLogoTone } from './Logo.js';
import { NockerlProductMark } from './ProductMark.js';

export interface NockerlLockupProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The word after "Nockerl", in cyan. Voice, CtxMS, Security and Design bring their own sign. */
  product?: string | undefined;
  /** Height of the sign in pixels. The words follow it. */
  size?: number | undefined;
  /** `'on-dark'` or `'on-light'`, for a surface that does not follow the theme. It sets the colors of the sign and of both words. */
  tone?: NockerlLogoTone | undefined;
  /** Puts the words below the sign. */
  stacked?: boolean | undefined;
  /** Another sign instead of the one that comes by itself. It is drawn as high as `size`. */
  mark?: ReactNode;
}

// The sizes and gaps are parts of the height of the sign, and they are the same on every platform.
export const NOCKERL_LOCKUP_STYLES = `
.nk-lock { display: inline-flex; align-items: center; gap: calc(var(--nk-lock-size) * 0.34);
  font-family: var(--font-family-sans); line-height: 1; }
.nk-lock--stacked { flex-direction: column; gap: calc(var(--nk-lock-size) * 0.2); }
.nk-lock--on-light { color: var(--color-core-logo-ink-hi); --nk-lock-cyan: ${CYAN['on-light']}; }
.nk-lock--on-dark { color: var(--color-core-logo-inverse-hi); --nk-lock-cyan: ${CYAN['on-dark']}; }
.nk-lock__words { display: inline-flex; align-items: baseline; gap: 0.14em;
  font-size: calc(var(--nk-lock-size) * 0.9); letter-spacing: var(--font-tracking-tight); white-space: nowrap; }
.nk-lock__name { font-weight: var(--font-weight-extralight); }
.nk-lock__product { font-weight: var(--font-weight-regular); color: var(--nk-lock-cyan, var(--color-accent-primary)); }
`;

const isOurs = (word: string): word is keyof typeof SIGNS => Object.hasOwn(SIGNS, word);

/**
 * The name of Nockerl or of one of its products, with its sign.
 *
 * @example
 * <NockerlLockup />
 * <NockerlLockup product="Voice" />
 * <NockerlLockup product="Security" size={48} stacked />
 */
export const NockerlLockup = forwardRef<HTMLSpanElement, NockerlLockupProps>(function NockerlLockup({
  product,
  size = 28,
  tone,
  stacked = false,
  mark,
  className,
  style,
  ...rest
}, ref) {
  const ours = product?.toLowerCase() ?? '';
  // The words say the name, so the sign beside them is decoration.
  const sign = isOurs(ours) ? (
    <NockerlProductMark product={ours} size={size} tone={tone} ariaLabel={null} />
  ) : (
    <NockerlLogo size={size} tone={tone} ariaLabel={null} />
  );
  const cls = ['nk-lock', stacked ? 'nk-lock--stacked' : '', tone ? `nk-lock--${tone}` : '', className].filter(Boolean).join(' ');
  return (
    <span {...rest} ref={ref} className={cls} style={{ '--nk-lock-size': `${size}px`, ...style } as CSSProperties}>
      {mark ?? sign}
      <span className="nk-lock__words">
        <span className="nk-lock__name">Nockerl</span>
        {product && (
          <>
            {' '}
            <span className="nk-lock__product">{product}</span>
          </>
        )}
      </span>
      <ComponentStyles name="lockup" css={NOCKERL_LOCKUP_STYLES} />
    </span>
  );
});

/** LEAF: the sign and the words. `mark` takes a drawing, not a component. Owns nothing. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlLockup;
