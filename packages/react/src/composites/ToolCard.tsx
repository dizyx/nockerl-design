/**
 * NockerlToolCard is one call of a tool: which one it is, what it does, and how it is doing.
 *
 * Whatever is cut off opens in full with a click, also while the tool waits, runs or needs an answer. So the
 * card has an arrow when something is inside of it, or when its row has no room for all of its words. It
 * finds that out by itself, and again when the width changes. Without an arrow, nothing is hidden.
 */
import { forwardRef, useEffect, useRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import { CardFrame } from '../behaviors/CardFrame.js';
import { SecondWords, type CardSecondLine } from '../behaviors/CardHead.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS, SignChip } from '../primitives/SignChip.js';
import { spokenTime } from '../spokenTime.js';
import { NockerlCodeBlock } from './CodeBlock.js';

/** What a tool is for. It decides the color of the tile. `agent` is only for subagents. */
export type NockerlToolFamily = 'shellFs' | 'agent' | 'scheduling' | 'planning' | 'external' | 'default';
/** How a call is doing. `unknown` is for one whose result was never written down. */
export type NockerlToolStatus = 'waiting' | 'running' | 'done' | 'failed' | 'stopped' | 'needsAnswer' | 'denied' | 'unknown';
/** The second line of a card: `mono` is for a command, and `href` makes it a link. */
export type NockerlToolSecondLine = CardSecondLine;

export interface NockerlToolCardProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The name of the tool: "Bash". */
  name: string;
  /** What it does, behind the name: the command, or the file. Of several lines, the first is shown, and all of them stand inside. */
  line?: string;
  /** The sign in the tile, an svg. */
  icon: ReactNode;
  /** What the tool is for. It decides the color of the tile. */
  family?: NockerlToolFamily;
  /** Short facts beside the name: "in 10 min". */
  labels?: string[];
  /** Below the name: words, or `{ text, mono, href }` for a command or a link. */
  secondLine?: string | NockerlToolSecondLine;
  /** How the call is doing, as a sign, a word and a color. */
  status?: NockerlToolStatus;
  /** Another word than ours for the status. */
  statusText?: string;
  /** How long it took, ready to read: "2m 5s". */
  time?: string;
  /** What stands behind the line in full, also with many lines: the whole command. */
  fullText?: string;
  /** What the full text is: "File". Without it, it says "Command". */
  fullTextLabel?: string;
  /** Whether the card is open, when the caller keeps track of it. */
  expanded?: boolean;
  /** Whether the card is open in the beginning. */
  defaultExpanded?: boolean;
  /** Called when somebody opens or closes the card. */
  onExpandedChange?: (expanded: boolean) => void;
  /** What is inside: values, output, a text. It is only created while the card is open. */
  children?: ReactNode;
}

const FAMILY: Record<NockerlToolFamily, string> = {
  shellFs: 'var(--color-family-shell-fs)',
  agent: 'var(--color-family-agent)',
  scheduling: 'var(--color-family-scheduling)',
  planning: 'var(--color-family-planning)',
  external: 'var(--color-family-external)',
  default: 'var(--color-family-default)',
};

const MUTED = 'var(--color-on-card-muted)';
/** `word` is what everybody sees, and `said` what a screen reader hears where there is no word. */
const STATUS: Record<NockerlToolStatus, { tone: string; sign?: ReactNode; word?: string; said?: string }> = {
  waiting: { tone: MUTED, sign: SIGNS.clock, word: 'Waiting' },
  running: { tone: 'var(--color-accent-primary)', sign: SIGNS.dot, word: 'Running' },
  done: { tone: 'var(--color-status-success)', sign: SIGNS.check, said: 'Done' },
  failed: { tone: 'var(--color-status-error)', sign: SIGNS.x, word: 'Failed' },
  stopped: { tone: MUTED, sign: SIGNS.square, word: 'Stopped' },
  needsAnswer: { tone: 'var(--color-status-warning)', sign: SIGNS.hand, word: 'Needs your answer' },
  denied: { tone: MUTED, sign: SIGNS.ban, word: 'Denied' },
  unknown: { tone: MUTED, said: 'Result not known' },
};

/** A change to one of these is read out. The others can wait until somebody comes by. */
const WORTH_HEARING: NockerlToolStatus[] = ['failed', 'needsAnswer'];

export const NOCKERL_TOOL_CARD_STYLES = `
.nk-tool__full { white-space: pre-wrap; }
.nk-tool__full--name { font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
`;

/**
 * One call of a tool.
 *
 * @example
 * <NockerlToolCard name="Bash" line="bun test" family="shellFs" icon={<TerminalIcon />} status="running" time="6s" fullText={command} />
 */
export const NockerlToolCard = forwardRef<HTMLElement, NockerlToolCardProps>(function NockerlToolCard({
  name,
  line,
  icon,
  family = 'default',
  labels = [],
  secondLine,
  status = 'unknown',
  statusText,
  time,
  fullText,
  fullTextLabel,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  className,
  children,
  ...rest
}, ref) {
  const second = typeof secondLine === 'string' ? { text: secondLine } : secondLine;
  const inside = children !== undefined && children !== null && children !== false;

  const { tone, sign, word, said } = STATUS[status];
  const shownWord = statusText ?? word;
  const sentence = [name, line, ...labels, second && !second.href && second.text, shownWord ?? said, time && spokenTime(time)].filter(Boolean).join(', ');

  const announce = useAnnounce();
  const before = useRef(status);
  useEffect(() => {
    if (status === before.current) return;
    before.current = status;
    if (WORTH_HEARING.includes(status)) announce(`${name}: ${shownWord}`);
  }, [announce, name, shownWord, status]);

  return (
    <CardFrame
      {...rest}
      ref={ref}
      className={['nk-tool', className].filter(Boolean).join(' ')}
      head={{
        color: FAMILY[family],
        icon,
        name,
        line,
        labels,
        secondLine: second,
        end: (sign || shownWord || time) && <SignChip tone={tone} sign={sign} {...(shownWord && { word: shownWord })} {...(time && { time })} />,
        said: sentence,
      }}
      // A full text that only says the line again is nothing to see, as long as the whole line is there.
      filled={inside || (fullText !== undefined && fullText !== line)}
      expanded={expanded}
      defaultExpanded={defaultExpanded}
      onExpandedChange={onExpandedChange}
    >
      {(cut) => {
        const full = fullText ?? (cut.line ? line : undefined);
        // The box of a line that was cut off has the name of the tool, unless the name stands above it already.
        const boxName = fullTextLabel ?? (fullText !== undefined ? 'Command' : cut.name ? undefined : name);
        return (
          <>
            {cut.name && <p className="nk-tool__full nk-tool__full--name">{name}</p>}
            {full && <NockerlCodeBlock size="slim" {...(boxName && { filename: boxName })} code={full} wrap />}
            {cut.labels.map((label, i) => (
              <p key={i} className="nk-tool__full">
                {label}
              </p>
            ))}
            {cut.secondLine && second && (second.mono ? <NockerlCodeBlock size="slim" code={second.text} wrap /> : (
              <p className="nk-tool__full">
                <SecondWords {...second} />
              </p>
            ))}
            {children}
            <ComponentStyles name="tool-card" css={NOCKERL_TOOL_CARD_STYLES} />
          </>
        );
      }}
    </CardFrame>
  );
});

/** CONTAINER: the card takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlToolCard;
