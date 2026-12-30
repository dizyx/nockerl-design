/**
 * CopyCorner is the button that copies a text, in the top right corner of it, where a box with code has it, too. It stands in front of
 * the text, as the first thing in its box, and the first two lines go around it. It is an inner part, and it is not published.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { unseenSaid } from '../unseen.js';

export interface CopyCornerProps {
  /** What it copies, for a screen reader. */
  about: string;
  onCopy: () => void | Promise<void>;
}

export const COPY_CORNER_STYLES = `
/* Its sign stands in the middle of the first line, and ends where the lines end. */
.nk-ico.nk-copies { float: right; margin: calc((var(--nk-copies-line, var(--font-line-height-20)) - var(--space-6)) / 2) calc(-1 * var(--space-1) - var(--space-px)) 0 var(--space-2); }
`;

export function CopyCorner({ about, onCopy }: CopyCornerProps) {
  return (
    <>
      <NockerlCopyButton className="nk-copies" size={24} iconSize={14} label={unseenSaid(`Copy: ${about}`)} onCopy={onCopy} />
      <ComponentStyles name="copy-corner" css={COPY_CORNER_STYLES} />
    </>
  );
}

/** LEAF: one button. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default CopyCorner;
