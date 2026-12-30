/**
 * NockerlSurface - the Tier-1 lifted-surface primitive. ONE home for the catch-light +
 * elevation recipe ~60 demos hand-roll: the card-surface1 fill, a hairline border, the
 * surface radius, a NEUTRAL shadow-tint drop shadow per L1-L4 rung, and the inset
 * surface-highlight sheen (the top catch-light). Composes ONLY tokens.
 *
 * Design law, encoded so a surface-depth change is one edit: surfaces LIFT off the dark
 * ground; the fill is STATIC per rung (the shadow grows, never the lightness); depth is
 * shadow + sheen with NO glow and NO colored shadow.
 *
 * Two sanctioned axes (a divergence that the SYSTEM has = a variant prop, not drift):
 *   - variant: 'card' (--radius-card, 16) | 'panel' (--radius-panel, 12). Default card.
 *   - level:   1-4, the canonical neutral shadow ladder. OPTIONAL - omit it for a surface
 *              that lies flat, or that sits at the edge of the screen (a bottom sheet). With
 *              no level, NockerlSurface emits no shadow class.
 *
 * The sheen is exposed as --nk-surface-sheen so a consumer's own hover/press/own-shadow
 * rules can reference it. Renders an element with the shared .nk-surface classes. What they
 * set, a consumer replaces with both classes: .nk-x__card.nk-surface { background: ... }.
 *
 *   <NockerlSurface level={2} className="nk-x__card">...</NockerlSurface>          // canonical card
 *   <NockerlSurface variant="panel" level={3}>...</NockerlSurface>                 // floating panel
 */
import { forwardRef } from 'react';
import type { AllHTMLAttributes, CSSProperties, ElementType, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { assertComposeChildren, type ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';

export type NockerlSurfaceVariant = 'card' | 'panel';
export type NockerlSurfaceLevel = 1 | 2 | 3 | 4;

const SURFACE_CSS = `
.nk-surface{
  box-sizing: border-box;
  overflow-wrap: break-word;   /* a long path breaks and never runs out of the card */
  background: var(--color-card-surface1);
  border-radius: var(--radius-card);
  border: var(--space-px) solid var(--color-card-hairline); ${IS_SOLID}
  --nk-surface-sheen: inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
.nk-surface--panel{ border-radius: var(--radius-panel); }
.nk-surface--flat{ border: none; }
.nk-surface--l1{ box-shadow: ${dropShadow('level1')}, var(--nk-surface-sheen); }
.nk-surface--l2{ box-shadow: ${dropShadow('level2')}, var(--nk-surface-sheen); }
.nk-surface--l3{ box-shadow: ${dropShadow('level3')}, var(--nk-surface-sheen); }
.nk-surface--l4{ box-shadow: ${dropShadow('sheet')}, var(--nk-surface-sheen); }
`;

export interface NockerlSurfaceProps
  extends Omit<AllHTMLAttributes<HTMLElement>, 'className' | 'style' | 'children' | 'as'> {
  /** Its corners: `card` has 16, and `panel` 12. */
  variant?: NockerlSurfaceVariant | undefined;
  /**
   * How high it lies. The higher, the longer its shadow: 1 for a card in a chat, 2 for any other card, 3 for what floats over the page, and
   * 4 for a dialog or a toast. Without it, there is no shadow.
   */
  level?: NockerlSurfaceLevel | undefined;
  /** Leaves out the thin line around it. */
  flat?: boolean | undefined;
  /** Another element, like `section`, or `button` for a card that somebody can press. */
  as?: ElementType | undefined;
  /** A class for the surface. */
  className?: string | undefined;
  /** Styles for the surface, like `padding`. By itself, it has no space around its content. */
  style?: CSSProperties | undefined;
  /** What stands on it. */
  children?: ReactNode;
}

export const NockerlSurface = forwardRef<HTMLElement, NockerlSurfaceProps>(function NockerlSurface({ variant = 'card', level, flat = false, as: Tag = 'div', className, children, ...rest }, ref) {
  const cls = [
    'nk-surface',
    variant === 'panel' ? 'nk-surface--panel' : '',
    level ? `nk-surface--l${level}` : '',
    flat ? 'nk-surface--flat' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  assertComposeChildren('NockerlSurface', '*', children);
  return (
    <Tag {...rest} ref={ref} className={cls}>
      {children}
      <ComponentStyles name="surface" css={SURFACE_CSS} />
    </Tag>
  );
});

/** CONTAINER: a generic lifted wrapper; its children may be ANY design component
 *  (raw facsimile elements are still forbidden in the slot). */
export const compose = {
  slots: { default: { accepts: '*' } },
} satisfies ComposeContract;

export default NockerlSurface;
