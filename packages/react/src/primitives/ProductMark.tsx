/**
 * NockerlProductMark is the sign of one product: a drawing in one ink with a cyan line around it. Voice
 * is a microphone, CtxMS a document, Security a padlock, Design a palette. It stands in front of the
 * name of the product, where the logo of Nockerl stands in front of "Nockerl".
 *
 * Nobody draws it here. The shapes come from the official drawings in `logos/app-icons` (see marks.ts).
 */
import { forwardRef } from 'react';
import type { SVGAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { LOGO, SIGNS } from '../marks.js';
import { markA11y } from '../markA11y.js';
import { NOCKERL_LOGO_STYLES, logoShapes, type NockerlLogoTone } from './Logo.js';

/** Nockerl itself and its products. */
export type NockerlProduct = 'nockerl' | keyof typeof SIGNS;

export interface NockerlProductMarkProps extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'width' | 'height' | 'viewBox'> {
  /** Whose sign it is: `'voice'`, `'ctxms'`, `'security'` or `'design'`. `'nockerl'` is the logo itself, in the square of an app icon. */
  product: NockerlProduct;
  /** Height and width in pixels. Every sign is a square. */
  size?: number | undefined;
  /** `'on-dark'` or `'on-light'`, for a surface that does not follow the theme. Without it, the sign follows the theme. */
  tone?: NockerlLogoTone | undefined;
  /** What a screen reader says. By default the name, such as "Nockerl Voice". `null` hides the sign, for one that stands beside that name. */
  ariaLabel?: string | null | undefined;
}

/**
 * The sign of a product.
 *
 * @example
 * <NockerlProductMark product="voice" size={32} />
 * <NockerlProductMark product="voice" ariaLabel={null} />   // beside the word "Nockerl Voice"
 */
export const NockerlProductMark = forwardRef<SVGSVGElement, NockerlProductMarkProps>(function NockerlProductMark({
  product,
  size = 24,
  tone,
  ariaLabel,
  className,
  ...rest
}, ref) {
  const sign = product === 'nockerl' ? null : SIGNS[product];
  const cls = ['nk-mark', tone ? `nk-mark--${tone}` : '', className].filter(Boolean).join(' ');
  return (
    <>
      <svg
        {...rest}
        ref={ref}
        className={cls}
        viewBox={sign ? sign.viewBox : LOGO.square}
        width={size}
        height={size}
        {...markA11y(ariaLabel === undefined ? (sign ?? LOGO).name : ariaLabel)}
      >
        {sign ? (
          <>
            <path className="nk-mark__line" d={sign.outline.path} strokeWidth={sign.outline.width} />
            {sign.glyph.paths.map((path) => (
              <path key={path} className="nk-mark__glyph" d={path} strokeWidth={sign.glyph.width} />
            ))}
          </>
        ) : (
          logoShapes
        )}
      </svg>
      <ComponentStyles name="logo" css={NOCKERL_LOGO_STYLES} />
    </>
  );
});

/** LEAF: a drawing (svg/polygon/path). It owns nothing and has no slot. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlProductMark;
