/**
 * Unfolds is what a button opens below itself. It exists only while it is open, so a long conversation with many closed
 * cards stays fast. It is an inner part, and it is not published.
 */
import type { ReactNode } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { useUnfolds } from '../unfolds.js';

export interface UnfoldsProps {
  open: boolean;
  /** Whether there is anything to open. When there is nothing any more, it is gone at once. */
  can?: boolean | undefined;
  /** A name for what is in it, when that can become something else, like rows that had to load first. */
  holds?: string | undefined;
  /** It calls this with what it draws, for each picture, as `useUnfolds` does. */
  around?: ((draw: () => void) => void) | undefined;
  /** What is in it. It is only asked for while it is there. */
  children: () => ReactNode;
}

export function Unfolds({ open, can, holds, around, children }: UnfoldsProps) {
  const { there, box } = useUnfolds<HTMLDivElement>(open, { can, holds, around });
  if (!there) return null;
  // While it goes away, nobody can click on something in it. And its own margins belong to its height.
  return (
    <div ref={box} inert={!open} style={{ display: 'flow-root' }}>
      {children()}
    </div>
  );
}

/** CONTAINER: it takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default Unfolds;
