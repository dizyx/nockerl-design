/**
 * NavClose is the x that takes a project off the line of an app. It stands at the end of its row, in the place of what goes on there. It is an inner part,
 * and it is not published.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NavSign } from '../navLine.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';

export interface NavCloseProps {
  sign: NavSign;
  /** The x of the open one is cyan, and the keyboard gets there. Every other one is only for a mouse, and the Delete key does the same. */
  isOpen: boolean;
  isShown: boolean;
  onClose: (sign: NavSign) => void;
}

export const NAV_CLOSE_STYLES = `
/* Nobody can click on one that he doesn't see. A finger there means the row. */
.nk-ico.nk-nx { position: absolute; color: var(--color-on-chrome-muted); opacity: 0; pointer-events: none; transition: opacity var(--motion-duration-base) var(--motion-easing-standard); }
.nk-ico.nk-nx--open { color: var(--color-accent-primary); }
.nk-ico.nk-nx--shown, .nk-ico.nk-nx:focus-visible { opacity: 1; pointer-events: auto; }
`;

export function NavClose({ sign, isOpen, isShown, onClose }: NavCloseProps) {
  return (
    <>
      <NockerlIconButton
        icon={<NockerlIcon name="x" strokeWidth={1.5} />}
        label={`Close ${sign.stop.name}`}
        size={44}
        tabIndex={isOpen ? 0 : -1}
        className={`nk-nx${isOpen ? ' nk-nx--open' : ''}${isShown ? ' nk-nx--shown' : ''}`}
        onClick={() => onClose(sign)}
      />
      <ComponentStyles name="nav-close" css={NAV_CLOSE_STYLES} />
    </>
  );
}

/** LEAF: one of our buttons, at a place of its own. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NavClose;
