/**
 * Opens is one thing in a card that somebody may open: a link when it has an address, a button when the app opens it by itself, and otherwise only what stands in it.
 * It is an inner part of the widgets, and it is not published.
 */
import type { ReactNode } from 'react';
import { isPlainClick } from '../asLink.js';
import type { ComposeContract } from '../compose-contract.js';

/** What a row, or anything else in a card, says about where it leads. */
export interface OpensProps {
  id: string;
  /** Where it leads. With `null` it leads nowhere, also when the app has an `onOpen`. */
  href?: string | null | undefined;
  /** A plain click calls it with the `id`. Any other one on a link is for the browser. */
  onOpen?: ((id: string) => void) | undefined;
}

export function Opens({ id, href, onOpen, className, children }: OpensProps & { className: string; children: ReactNode }) {
  if (typeof href === 'string')
    return (
      <a
        className={className}
        href={href}
        onClick={(event) => {
          if (!onOpen || !isPlainClick(event)) return;
          event.preventDefault();
          onOpen(id);
        }}
      >
        {children}
      </a>
    );
  if (onOpen && href !== null)
    return (
      <button type="button" className={className} onClick={() => onOpen(id)}>
        {children}
      </button>
    );
  return <span className={className}>{children}</span>;
}

/** LEAF: whatever stands in it. OWNS button and a. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default Opens;
