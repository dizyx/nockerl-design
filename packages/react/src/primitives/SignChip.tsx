/**
 * SignChip says how something is doing: a sign, a word, and how long it took, on a wash of its color. It is
 * an inner part of the cards for tools and subagents, and it is not published.
 *
 * It is only for the eye. What a screen reader hears comes from the card, in one sentence.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { softInk } from '../softInk.js';
import { NockerlIcon } from './Icon.js';
import { RunningSign } from './Spinner.js';

export interface SignChipProps {
  /** The color of the wash. Its words have half of it, so that they can be read. */
  tone: string;
  sign?: ReactNode;
  word?: string | undefined;
  /** The sign says it, too. So on a narrow card the word leaves its room to the other ones. */
  wordCanGo?: boolean | undefined;
  /** Ready to read: "6s". */
  time?: string | undefined;
}

export const SIGN_CHIP_STYLES = `
.nk-sign { box-sizing: border-box; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); padding: var(--space-0-5) var(--space-2); border-radius: var(--radius-control);
  background: color-mix(in srgb, var(--nk-sign-tone) 14%, transparent); color: ${softInk('var(--nk-sign-tone)')};
  font: var(--font-weight-label) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-sign svg { flex: 0 0 auto; display: block; width: 13px; aspect-ratio: 1; }
.nk-sign__time { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); white-space: nowrap; }
`;

/** The signs, all from the same set of drawings. Lucide: triangle-alert, zap, corner-down-right, clock, square, hand, scissors, brain, cog, bot, git-branch, cpu, ban, alarm-clock, undo-2, mic. */
export const SIGNS = {
  /** Something runs. */
  ring: <RunningSign />,
  /** It is done. */
  check: <NockerlIcon name="check" />,
  /** It has failed. */
  x: <NockerlIcon name="x" />,
  /** Careful. */
  risk: <NockerlIcon path="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3M12 9v4M12 17h.01" />,
  flash: <NockerlIcon path="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />,
  turn: <NockerlIcon path="m15 10 5 5-5 5M4 4v7a4 4 0 0 0 4 4h12" />,
  clock: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </NockerlIcon>
  ),
  /** Somebody has stopped it. The square is empty. */
  square: (
    <NockerlIcon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </NockerlIcon>
  ),
  /** To press: this one is full, and stops something. */
  stop: (
    <NockerlIcon>
      <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" />
    </NockerlIcon>
  ),
  /** It waits for somebody. */
  hand: (
    <NockerlIcon path="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  ),
  mic: (
    <NockerlIcon>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </NockerlIcon>
  ),
  scissors: (
    <NockerlIcon>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.1 8.1 12 12M20 4 8.1 15.9M14.8 14.8 20 20" />
    </NockerlIcon>
  ),
  brain: (
    <NockerlIcon path="M12 18V5M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4M17.7 6.3A3 3 0 1 0 12 5a3 3 0 1 0-5.7 1.3M18 5.1a4 4 0 0 1 2.5 5.8M18 18a4 4 0 0 0 2-7.5M20 17.5a4 4 0 1 1-8 .5 4 4 0 1 1-8-.5M6 18a4 4 0 0 1-2-7.5M6 5.1a4 4 0 0 0-2.5 5.8" />
  ),
  /** What somebody says. Feather: message-square */
  speech: <NockerlIcon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  cog: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="12" r="8" />
      <path d="M11 10.3 7 3.3M11 13.7l-4 7M12 22v-2M12 2v2M14 12h8M17 20.7l-1-1.8M17 3.3l-1 1.8M2 12h2M20.7 17l-1.8-1M20.7 7l-1.8 1M3.3 17l1.8-1M3.3 7l1.8 1" />
    </NockerlIcon>
  ),
  robot: (
    <NockerlIcon>
      <rect x="4" y="8" width="16" height="12" rx="2" />
      <path d="M12 8V4H8M2 14h2M20 14h2M15 13v2M9 13v2" />
    </NockerlIcon>
  ),
  branch: (
    <NockerlIcon>
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M15 6a9 9 0 0 0-9 9V3" />
    </NockerlIcon>
  ),
  chip: (
    <NockerlIcon>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="8" y="8" width="8" height="8" rx="1" />
      <path d="M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2" />
    </NockerlIcon>
  ),
  ban: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="10" />
      <path d="M4.9 4.9 19.1 19.1" />
    </NockerlIcon>
  ),
  /** Back to where it was. */
  back: (
    <NockerlIcon>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
    </NockerlIcon>
  ),
  /** It goes on by itself. */
  alarm: (
    <NockerlIcon>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3M6.38 18.7 4 21M17.64 18.67 20 21" />
    </NockerlIcon>
  ),
};

export function SignChip({ tone, sign, word, wordCanGo = false, time }: SignChipProps) {
  return (
    <span className="nk-sign" style={{ '--nk-sign-tone': tone } as CSSProperties}>
      {sign}
      {word && <span className={wordCanGo ? 'nk-sign__can-go' : undefined}>{word}</span>}
      {time && <span className="nk-sign__time">{time}</span>}
      <ComponentStyles name="sign-chip" css={SIGN_CHIP_STYLES} />
    </span>
  );
}

/** LEAF: a sign and a few words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default SignChip;
