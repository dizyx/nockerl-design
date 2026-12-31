/**
 * NockerlCopyButton copies something. After a click it shows a bare cyan check for two seconds, and a
 * screen reader says "Copied". Every place where something can be copied has this button, so it looks and
 * works the same everywhere.
 *
 * It does not write to the clipboard by itself, because only the caller knows what to copy.
 */
import { forwardRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useCopied } from '../useCopied.js';
import { NockerlIcon } from './Icon.js';
import { NockerlIconButton, type NockerlIconButtonProps } from './IconButton.js';

export interface NockerlCopyButtonProps extends Omit<NockerlIconButtonProps, 'icon' | 'label' | 'variant' | 'accent' | 'pressed' | 'onClick' | 'onCopy'> {
  /** Called when somebody clicks. Write to the clipboard here, and give back its promise. Then the check only comes when it worked. */
  onCopy: () => void | Promise<void>;
  /** Its name for a screen reader. */
  label?: string | undefined;
  /** What a screen reader says after a click. */
  copiedLabel?: string | undefined;
  /** What a screen reader says when nothing was copied, because the browser did not allow it. */
  failedLabel?: string | undefined;
  /** How large it is, in pixels. */
  size?: number | undefined;
  /** How large its sign is, in pixels. By default half of the button. */
  iconSize?: number | undefined;
}

/** The same sign everywhere. Lucide: copy */
const SIGN = (
  <NockerlIcon>
    <rect x="8" y="8" width="14" height="14" rx="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </NockerlIcon>
);

// Two classes of the button itself, so that the check stays bare under the mouse, too.
export const NOCKERL_COPY_BUTTON_STYLES = `
.nk-ico.nk-copy { color: inherit; }
.nk-ico.nk-copy.is-copied, .nk-ico.nk-copy.is-copied:hover { color: var(--color-accent-primary); background: transparent; }
.nk-ico.nk-copy svg { width: var(--nk-copy-sign); height: var(--nk-copy-sign); }
`;

/**
 * A button that copies.
 *
 * @example
 * <NockerlCopyButton onCopy={() => navigator.clipboard.writeText(text)} />
 */
export const NockerlCopyButton = forwardRef<HTMLButtonElement, NockerlCopyButtonProps>(function NockerlCopyButton({
  onCopy,
  label = 'Copy',
  copiedLabel = 'Copied',
  failedLabel = 'Not copied',
  size = 40,
  iconSize = size / 2,
  className,
  style,
  ...rest
}, ref) {
  const { copied, copy } = useCopied(onCopy, { said: copiedLabel, failed: failedLabel });
  return (
    <>
      <NockerlIconButton
        {...rest}
        ref={ref}
        size={size}
        label={label}
        className={['nk-copy', copied ? 'is-copied' : '', className].filter(Boolean).join(' ')}
        style={{ '--nk-copy-sign': `${iconSize}px`, ...style } as NockerlIconButtonProps['style']}
        onClick={() => void copy()}
        icon={copied ? <NockerlIcon name="check" /> : SIGN}
      />
      <ComponentStyles name="copy-button" css={NOCKERL_COPY_BUTTON_STYLES} />
    </>
  );
});

/** LEAF: one icon button. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlCopyButton;
