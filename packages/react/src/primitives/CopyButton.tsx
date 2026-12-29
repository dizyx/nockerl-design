/**
 * NockerlCopyButton copies something. After a click it shows a bare cyan check for two seconds, and a
 * screen reader says "Copied". Every place where something can be copied has this button, so it looks and
 * works the same everywhere.
 *
 * It does not write to the clipboard by itself, because only the caller knows what to copy.
 */
import { createContext, forwardRef, useContext, useEffect, useRef, useState } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import type { ComposeContract } from '../compose-contract.js';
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

/** How long the check stays. */
const CHECK_FOR = 2000;

/** The sign on the button. */
export const CopySign = createContext(
  <NockerlIcon>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </NockerlIcon>,
);
/** The one that a box for code and a message were drawn with. It fills more of the same room. Lucide: copy */
export const COPY_TEXT = (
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
  const sign = useContext(CopySign);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announce = useAnnounce();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async (): Promise<void> => {
    try {
      await onCopy();
    } catch {
      return announce(failedLabel);
    }
    setCopied(true);
    announce(copiedLabel);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), CHECK_FOR);
  };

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
        icon={copied ? <NockerlIcon name="check" /> : sign}
      />
      <ComponentStyles name="copy-button" css={NOCKERL_COPY_BUTTON_STYLES} />
    </>
  );
});

/** LEAF: one icon button. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlCopyButton;
