/**
 * navFrame.ts: what a page beside the line at the side of an app knows about that line. NockerlNavLine says it, and the pill with the sessions and the page
 * of a project ask for it. Without a line around them, both of them work by themselves.
 */
import { createContext } from 'react';

export interface NavFrame {
  /** How wide the app is, together with the line. */
  width: number;
  /** The line lies across the top, and the tip of its peak reaches into the page. */
  isAcross: boolean;
  /** All names stand beside the page. So the one of the project does not have to stand above it, too. */
  hasNames: boolean;
  /** Brings all names, or takes them away. */
  toggleNames: () => void;
}

export const NavFrameContext = createContext<NavFrame | undefined>(undefined);
