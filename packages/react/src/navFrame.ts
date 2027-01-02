/**
 * navFrame.ts: what a page beside the line at the side of an app knows about that line. NockerlNavLine says it, and the pill with the sessions, the page of a
 * project and the tasks of all projects ask for it. Without a line around them, all of them work by themselves.
 */
import { createContext } from 'react';

/** What a page with a tool that says what the project is tells the line: a click on the open name opens that tool, or puts it away. */
export interface NavAbout {
  /** Whether the tool is open now. */
  isOpen: boolean;
  /** The word of the tool, like "About". */
  label: string;
  /** Opens the tool, or puts it away when it is open already. */
  toggle: () => void;
}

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
  /**
   * Tells the line what a click on the name of the open project does. Without it, it does nothing there. It answers with what takes that back, and a page
   * that goes away calls it.
   */
  setAbout?: ((about: NavAbout) => () => void) | undefined;
  /** Puts the keyboard on the open project in the line, while its names stand beside the page. */
  focusOpen?: (() => void) | undefined;
}

export const NavFrameContext = createContext<NavFrame | undefined>(undefined);
