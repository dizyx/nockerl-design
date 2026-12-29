import type { ReactNode } from 'react';
import { SIGNS } from '../primitives/SignChip.js';

/** How a call is doing. `unknown` is for one whose result was never written down. */
export type NockerlToolStatus = 'waiting' | 'running' | 'done' | 'failed' | 'stopped' | 'needsAnswer' | 'denied' | 'unknown';

export const MUTED = 'var(--color-on-card-muted)';
export const CYAN = 'var(--color-accent-primary)';
export const ERROR = 'var(--color-status-error)';

/**
 * A color says that something runs, waits for somebody, or went wrong. Everything else is gray, also what is done.
 * `word` is what everybody sees, and `said` what a screen reader hears where there is no word.
 */
export const TOOL_STATUS: Record<NockerlToolStatus, { tone: string; sign?: ReactNode; word?: string | undefined; said?: string | undefined }> = {
  waiting: { tone: MUTED, sign: SIGNS.clock, word: 'Waiting' },
  running: { tone: CYAN, sign: SIGNS.ring, word: 'Running' },
  done: { tone: MUTED, sign: SIGNS.check, said: 'Done' },
  failed: { tone: ERROR, sign: SIGNS.x, word: 'Failed' },
  stopped: { tone: MUTED, sign: SIGNS.square, word: 'Stopped' },
  needsAnswer: { tone: 'var(--color-status-warning)', sign: SIGNS.hand, word: 'Needs your answer' },
  denied: { tone: MUTED, sign: SIGNS.ban, word: 'Denied' },
  unknown: { tone: MUTED, said: 'Result not known' },
};
