/**
 * navFrame.ts: what a page beside the line at the side of an app knows about that line. NockerlNavLine says it, and the pill with the sessions, the page of a
 * project and the tasks of all projects ask for it. Without a line around them, all of them work by themselves.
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
  /** The letters of each project that has some, by its `id`. So it has the same ones on a page. */
  letters?: ReadonlyMap<string, string> | undefined;
}

export const NavFrameContext = createContext<NavFrame | undefined>(undefined);
