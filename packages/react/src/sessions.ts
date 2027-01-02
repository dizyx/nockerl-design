/** sessions.ts: what a session of a project is for the parts that show one, and what a screen reader hears of it. */
import type { ReactNode } from 'react';

/** How a session is doing. It is never two of these at once. */
export type NockerlSessionState = 'asks' | 'failed' | 'works' | 'new' | 'rests';

/** One session of a project, for a `NockerlSessionChipsBar`. */
export interface NockerlSession {
  /** Its own name for the app. No other session of the project has the same one. */
  id: string;
  /** What it is called. */
  name: string;
  /**
   * `asks` is a yellow hand, `failed` a red sign, `works` a thin ring that turns, `new` a cyan dot for something that nobody has read yet, and `rests`
   * a gray dot, as without it.
   */
  state?: NockerlSessionState | undefined;
  /** How full its context is, from 0 to 1. The line below the name is cyan, yellow from 0.6 on and red from 0.85 on. Without it, the line stays empty. */
  context?: number | undefined;
  /** How many subagents run for it. */
  subagents?: number | undefined;
  /**
   * The program that runs the session. Its logo is the sign of the session then: a ring turns around it while the session works, a dot at its corner says that
   * something is new, and the yellow hand and the red x take its place.
   */
  harness?: NockerlHarness | undefined;
  /**
   * Which model answers there, and whose budget that uses. For the open session it stands in the lower edge of the pill.
   */
  runsOn?: NockerlRunsOn | undefined;
  /** The address of its page. With it, the session is a link, so the middle button of the mouse opens it in a new tab. */
  href?: string | undefined;
  /** The `id` of the `NockerlPanelRow` that this session came out of. Counts only when the session arrives as the panel closes. */
  from?: string | undefined;
}

/** What program runs a session, shown as its logo in front of the session name. */
export interface NockerlHarness {
  /** What the program is called, like "Large". A screen reader says it after the name of the session. */
  name: string;
  /** Its logo, kept in its own colors. A screen reader does not read it. */
  logo: ReactNode;
}

/** What a session runs on. */
export interface NockerlRunsOn {
  /** What answers. */
  model: string;
  /** Whose budget it uses. A model on a machine of one's own has none. */
  account?: string | undefined;
  /** A sign for where it runs, like a cloud. */
  icon?: ReactNode;
  /** How much of that budget is left, from 0 to 1. From 0.15 down the label is yellow and says it, and at 0 it is red. Without it, nobody knows. */
  left?: number | undefined;
  /** When the budget begins anew, ready to read, like "7 AM". */
  until?: string | undefined;
}

/** Something that belongs to a whole project, like its tasks or its files. */
export interface NockerlTool {
  /** Its own name for the app. */
  id: string;
  /** What it is called. In a window below 600 only a screen reader says it. */
  label: string;
  /** Its sign. */
  icon: ReactNode;
  /** A number behind its name, like how many tasks are open. */
  count?: number | undefined;
  /** It says what the project is. A click on the name of the project opens it, and it has no sign in the pill. There is one of them at most. */
  isAbout?: boolean | undefined;
}

/** All of it as one sentence, because nobody hears a sign or a line: "Builder 1, Large, works, 2 subagents, context 72 percent full". */
export const saidOfSession = (name: string, does: string | undefined, subagents = 0, context: number | null | undefined = null, harness?: string | undefined): string =>
  [name, harness?.trim() || undefined, does, subagents > 0 && `${subagents} ${subagents === 1 ? 'subagent' : 'subagents'}`, context !== null && `context ${Math.round(Math.min(1, Math.max(0, context)) * 100)} percent full`].filter(Boolean).join(', ');

/** From here on, somebody should know how much is left. */
const LOW = 0.15;

/** How much of a budget is left, when that is little: `low` is yellow, and `empty` red. */
export function warningOf({ left, until }: NockerlRunsOn): { tone: 'low' | 'empty'; words: string } | undefined {
  if (left === undefined || left > LOW) return undefined;
  if (left <= 0) return { tone: 'empty', words: until ? `empty until ${until}` : 'empty' };
  // Whatever is left is never nothing.
  return { tone: 'low', words: `${Math.max(1, Math.round(left * 100))}% left` };
}
