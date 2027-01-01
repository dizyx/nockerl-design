/**
 * EdgeLabel is a small label in the middle of an edge of a pill: the name of a project in the upper one, and what a session runs on in the lower one.
 * It lies on the edge and covers the piece behind it. It is an inner part, and it is not published.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { PANEL_WIDE } from '../sessionPanelMovement.js';
import { TAG_LOOK } from './LineTag.js';

export interface EdgeLabelProps {
  edge: 'upper' | 'lower';
  /** In front of the words. */
  sign?: ReactNode;
  /** Gray, for what is only good to know. */
  quiet?: boolean | undefined;
  /** The color of its edge and of its sign, when somebody should notice it. */
  tone?: string | undefined;
  /** Without it, the label is no button and only says something. */
  onClick?: (() => void) | undefined;
  /** Its words stand somewhere else right now, so it fades and nobody finds it. */
  isAway?: boolean | undefined;
  children: ReactNode;
}

export const EDGE_LABEL_STYLES = `
/* A row that ends where the pill begins to get round. So its label stands exactly in the middle, on whole pixels. */
.nk-edge { position: absolute; z-index: 2; left: calc(var(--space-8) + var(--space-0-5)); right: calc(var(--space-8) + var(--space-0-5)); display: flex; justify-content: center; pointer-events: none; transition: opacity var(--motion-duration-base) var(--motion-easing-standard), visibility var(--motion-duration-base); }
.nk-edge--away { visibility: hidden; opacity: 0; }
.nk-edge--upper { top: calc(var(--space-px) - var(--space-3) - var(--border-width-floating)); }
.nk-edge--lower { bottom: calc(var(--space-px) - var(--space-3) - var(--border-width-floating)); }
.nk-edge__label { border: 0; margin: 0; min-width: 0; ${TAG_LOOK} pointer-events: auto; }
/* From 600 on, a pill is only as wide as its sessions. With a single short one its edge is shorter than these words, and then they reach out of it at both ends. */
@media (width >= ${PANEL_WIDE}px) { .nk-edge__label { flex: 0 0 auto; max-width: max(100%, calc(5 * var(--space-16))); } }
.nk-edge__label::after { content: ""; box-sizing: border-box; position: absolute; inset: 0; border: var(--border-width-floating) solid var(--nk-edge-tone, var(--color-accent-primary)); border-radius: inherit; pointer-events: none; }
.nk-edge__label--quiet { color: var(--color-on-chrome-muted); }
.nk-edge__label b { color: var(--color-on-chrome); font-weight: inherit; }
.nk-edge__sign { flex: 0 0 auto; margin: 0 calc(var(--space-1) + var(--space-0-5)) 0 calc(-1 * var(--space-0-5)); color: var(--nk-edge-tone, inherit); }
.nk-edge__sign svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-edge__words { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
button.nk-edge__label { cursor: pointer; }
button.nk-edge__label:hover { filter: brightness(1.1); }
button.nk-edge__label:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* A finger needs 48. Inside of the pill something else begins, so it reaches further out of it. */
button.nk-edge__label::before { content: ""; position: absolute; inset: calc(-1 * var(--space-5)) calc(-1 * var(--space-1) - var(--space-0-5)) calc(-1 * var(--space-1) - var(--space-0-5)); }
.nk-edge--lower > button.nk-edge__label::before { top: calc(-1 * var(--space-1) - var(--space-0-5)); bottom: calc(-1 * var(--space-5)); }
`;

export function EdgeLabel({ edge, sign, quiet = false, tone, onClick, isAway = false, children }: EdgeLabelProps) {
  const Label = onClick ? 'button' : 'span';
  return (
    <span className={`nk-edge nk-edge--${edge}${isAway ? ' nk-edge--away' : ''}`}>
      <Label {...(onClick && { type: 'button', onClick: () => onClick() })} className={quiet ? 'nk-edge__label nk-edge__label--quiet' : 'nk-edge__label'} style={{ '--nk-edge-tone': tone } as React.CSSProperties}>
        {sign && <span className="nk-edge__sign">{sign}</span>}
        <span className="nk-edge__words">{children}</span>
      </Label>
      <ComponentStyles name="edge-label" css={EDGE_LABEL_STYLES} />
    </span>
  );
}

/** LEAF: a few words on an edge. OWNS button: it has the edge that it lies on, and is no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default EdgeLabel;
