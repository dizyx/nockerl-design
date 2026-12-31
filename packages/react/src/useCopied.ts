/**
 * useCopied.ts: what stands behind everything that copies. It writes to the clipboard, tells a screen reader how that went, and knows for two seconds that
 * it has worked, so a check or a word can show it to everybody else.
 */
import { useEffect, useRef, useState } from 'react';
import { useAnnounce } from './announce.js';

/** How long the check stays. */
const CHECK_FOR = 2000;

export interface Copied {
  /** It has worked, at most two seconds ago. */
  copied: boolean;
  /** Copies, and says whether it has worked. */
  copy: () => Promise<boolean>;
}

/** `write` is what puts it into the clipboard. When its promise fails, nothing was copied, and nothing shows a check. */
export function useCopied(write: () => void | Promise<void>, { said = 'Copied', failed = 'Not copied' } = {}): Copied {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announce = useAnnounce();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async (): Promise<boolean> => {
    try {
      await write();
    } catch {
      announce(failed);
      return false;
    }
    setCopied(true);
    announce(said);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), CHECK_FOR);
    return true;
  };
  return { copied, copy };
}
