/**
 * _CopyButton: NockerlCopyButton with a text to copy, for the demos. The button leaves the clipboard to its
 * caller, and here that is the same few lines every time.
 */
import { NockerlCopyButton } from '@dizyx/nockerl-react';

export interface CopyButtonProps {
  /** What ends up on the clipboard: a text, or a function that makes it when somebody clicks. */
  text: string | (() => string);
  label?: string;
  copiedLabel?: string;
  /** Size of the button in pixels. */
  size?: number;
  className?: string;
  /** Called after copying, for the counters in the demos. */
  onCopied?: () => void;
}

export function CopyButton({ text, onCopied, size = 28, ...rest }: CopyButtonProps) {
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
    onCopied?.();
  };
  return <NockerlCopyButton {...rest} size={size} iconSize={size === 28 ? 16 : size / 2} onCopy={copy} />;
}

export default CopyButton;
