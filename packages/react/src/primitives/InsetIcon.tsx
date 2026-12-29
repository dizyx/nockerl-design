/**
 * InsetIcon is a round, sunken icon that only says something. Nobody can press it, so it never stands out. Android and
 * the Mac have the same one. Here it is an inner part of NockerlEmptyState, and it is not published.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export type InsetIconTone = 'neutral' | 'brand' | 'error';

export interface InsetIconProps {
  /** The icon, an svg. */
  children: ReactNode;
  /** Gray, cyan or red. */
  tone?: InsetIconTone | undefined;
  /** 48 instead of 64. */
  small?: boolean | undefined;
}

export const INSET_ICON_STYLES = `
.nk-inset { box-sizing: border-box; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: var(--space-16); height: var(--space-16); border-radius: var(--radius-pill);
  background: var(--color-canvas-alt); border: var(--space-px) solid var(--color-card-hairline); color: var(--color-on-card-muted);
  box-shadow: inset 0 var(--space-px) var(--space-1) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent), inset 0 calc(-1 * var(--space-px)) 0 var(--color-surface-highlight); }
.nk-inset svg { display: block; width: var(--space-8); height: var(--space-8); }
.nk-inset--brand { background: var(--color-accent-primary-soft); border-color: color-mix(in srgb, var(--color-accent-primary) 24%, transparent); color: var(--color-accent-primary); }
.nk-inset--error { background: color-mix(in srgb, var(--color-status-error) 12%, transparent); border-color: color-mix(in srgb, var(--color-status-error) 30%, transparent); color: var(--color-status-error); }
.nk-inset--small { width: var(--space-12); height: var(--space-12); }
.nk-inset--small svg { width: var(--space-6); height: var(--space-6); }
`;

/** The words beside it say what it means, so a screen reader does not hear the icon. */
export function InsetIcon({ children, tone = 'neutral', small = false }: InsetIconProps) {
  return (
    <span className={`nk-inset nk-inset--${tone}${small ? ' nk-inset--small' : ''}`} aria-hidden="true">
      {children}
      <ComponentStyles name="inset-icon" css={INSET_ICON_STYLES} />
    </span>
  );
}

/** LEAF: one icon. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default InsetIcon;
