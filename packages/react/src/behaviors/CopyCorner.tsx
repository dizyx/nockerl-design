/**
 * CopyCorner is the button that copies a text, in the top right corner of it, where a box with code has it, too. It stands in front of
 * the text, as the first thing in its box, and the first two lines go around it. Or it is the last one in a row. It is an inner part, and
 * it is not published.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { unseenSaid } from '../unseen.js';

export interface CopyCornerProps {
  /** What it copies, for a screen reader. */
  about: string;
  /** It stands at the end of a row, which is a flex box and gets no higher by it. */
  inRow?: boolean | undefined;
  onCopy: () => void | Promise<void>;
}

export const COPY_CORNER_STYLES = `
/* Its sign stands in the middle of the first line, and ends where the lines end. */
.nk-ico.nk-copies { --nk-copies-up: calc((var(--nk-copies-line, var(--font-line-height-20)) - var(--space-6)) / 2); float: right; margin: var(--nk-copies-up) calc(-1 * var(--space-1) - var(--space-px)) 0 var(--space-2); }
/* A row can be a button as a whole, and that one lies over all of it. */
.nk-ico.nk-copies--row { position: relative; margin-bottom: var(--nk-copies-up); margin-left: auto; }
`;

/** For the `along` of a text that unfolds: a button that is only there while it is open comes with it, and goes with it. */
export function comesAlong(box: Element, at: number | undefined): void {
  const button = box.querySelector<HTMLElement>(':scope > .nk-copies');
  if (button) button.style.opacity = at === undefined ? '' : `${at}`;
}

export function CopyCorner({ about, inRow = false, onCopy }: CopyCornerProps) {
  return (
    <>
      <NockerlCopyButton className={inRow ? 'nk-copies nk-copies--row' : 'nk-copies'} size={24} iconSize={14} label={unseenSaid(`Copy: ${about}`)} onCopy={onCopy} />
      <ComponentStyles name="copy-corner" css={COPY_CORNER_STYLES} />
    </>
  );
}

/** LEAF: one button. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default CopyCorner;
