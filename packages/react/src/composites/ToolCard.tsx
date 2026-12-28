/**
 * NockerlToolCard is one call of a tool: which one it is, what it does, and how it is doing.
 *
 * Whatever is cut off opens in full with a click, also while the tool waits, runs or needs an answer. So the
 * card has an arrow when something is inside of it, or when its row has no room for all of its words. It
 * finds that out by itself, and again when the width changes. Without an arrow, nothing is hidden.
 *
 * What is inside is only created while the card is open. So a long conversation with many closed cards
 * stays fast.
 */
import { forwardRef, useEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import { CardHead, NOTHING_CUT, SecondWords, type CardSecondLine } from '../behaviors/CardHead.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS, SignChip } from '../primitives/SignChip.js';
import { NockerlSurface } from '../primitives/Surface.js';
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
.nk-tool { width: 100%; max-width: var(--size-chat-tool-card-max); min-width: 0; overflow: clip; color: var(--color-on-card); }
/* In a message it is as wide as the message. */
.nk-msg .nk-tool { max-width: none; }
.nk-tool__body { --nk-tool-gap: calc(var(--space-2) + var(--space-0-5)); display: flex; flex-direction: column; gap: var(--nk-tool-gap); padding: var(--nk-tool-gap) var(--space-3) var(--space-3); border-top: var(--space-px) solid var(--color-card-hairline);
  font: var(--font-weight-light) var(--font-size-12)/1.5 var(--font-family-sans); }
.nk-tool__body > * { min-width: 0; }
.nk-tool__body > p { margin: 0; overflow-wrap: break-word; }
/* Text from a parser has small letters here, too. */
.nk-tool__body .nk-prose--compact { --nk-prose-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-prose-text: var(--font-size-12)/var(--nk-prose-line); --nk-prose-h1: var(--font-size-14)/var(--font-line-height-20);
  --nk-prose-gap: var(--space-2); --nk-prose-above: var(--space-3); }
.nk-tool__full { white-space: pre-wrap; overflow-wrap: anywhere; }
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
  style,
  children,
  ...rest
}, ref) {
  const [cut, setCut] = useState(NOTHING_CUT);
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);

  const second = typeof secondLine === 'string' ? { text: secondLine } : secondLine;
  const inside = children !== undefined && children !== null && children !== false;
  // A full text that only says the line again is nothing to see, as long as the whole line is there.
  const more = inside || (fullText !== undefined && fullText !== line) || cut.line || cut.labels.length > 0 || cut.secondLine;
  const open = more && (expanded ?? ownOpen);
  const full = fullText ?? (cut.line ? line : undefined);
  // The box of a line that was cut off has the name of the tool, unless the name stands above it already.
  const boxName = fullTextLabel ?? (fullText !== undefined ? 'Command' : cut.name ? undefined : name);
  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };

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
    <NockerlSurface {...rest} {...(style && { style })} ref={ref} variant="panel" level={1} className={['nk-tool', className].filter(Boolean).join(' ')}>
      <CardHead
        color={FAMILY[family]}
        icon={icon}
        name={name}
        line={line}
        labels={labels}
        secondLine={second}
        end={(sign || shownWord || time) && <SignChip tone={tone} sign={sign} {...(shownWord && { word: shownWord })} {...(time && { time })} />}
        said={sentence}
        open={open}
        onToggle={more ? toggle : undefined}
        onCut={setCut}
      />
      {open && (
        <div className="nk-tool__body">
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
        </div>
      )}
      <ComponentStyles name="tool-card" css={NOCKERL_TOOL_CARD_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: the card takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlToolCard;
