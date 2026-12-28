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
import { isFilled } from '../isFilled.js';
import { SignChip } from '../primitives/SignChip.js';
import { spokenTime } from '../spokenTime.js';
import { TOOL_STATUS, type NockerlToolStatus } from '../toolStatus.js';
import { unseen, unseenSaid } from '../unseen.js';
import { NockerlCodeBlock } from './CodeBlock.js';

/** What a tool is for. It decides the color of the tile. `agent` is only for subagents. */
export type NockerlToolFamily = 'shellFs' | 'agent' | 'scheduling' | 'planning' | 'external' | 'default';
export type { NockerlToolStatus } from '../toolStatus.js';
/** The second line of a card: `mono` is for a command, and `href` makes it a link. */
export type NockerlToolSecondLine = CardSecondLine;

export interface NockerlToolCardProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The name of the tool: "Bash". */
  name: string;
  /** What it does, behind the name: the command, or the file. Of several lines, the first is shown, and all of them stand inside. */
  line?: string | undefined;
  /** The sign in the tile, an svg. */
  icon: ReactNode;
  /** What the tool is for. It decides the color of the tile. */
  family?: NockerlToolFamily | undefined;
  /** Short facts beside the name: "in 10 min". */
  labels?: string[] | undefined;
  /** Below the name: words, or `{ text, mono, href }` for a command or a link. */
  secondLine?: string | NockerlToolSecondLine | undefined;
  /** How the call is doing, as a sign, a word and a color. */
  status?: NockerlToolStatus | undefined;
  /** Another word than ours for the status. */
  statusText?: string | undefined;
  /** How long it took, ready to read: "2m 5s". */
  time?: string | undefined;
  /** What stands behind the line in full, also with many lines: the whole command. */
  fullText?: string | undefined;
  /** What the full text is: "File". Without it, it says "Command". */
  fullTextLabel?: string | undefined;
  /** Whether the card is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Whether the card is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Called when somebody opens or closes the card. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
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

/** A change to one of these is read out. The others can wait until somebody comes by. */
const WORTH_HEARING: NockerlToolStatus[] = ['failed', 'needsAnswer'];

export const NOCKERL_TOOL_CARD_STYLES = `
.nk-tool__full { white-space: pre-wrap; tab-size: 4; }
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

  const { tone, sign, word, said } = TOOL_STATUS[status];
  const shownWord = statusText ?? word;
  const sentence = [name, line, ...labels, second && !second.href && second.text, shownWord ?? said, time && spokenTime(time)].filter(Boolean).join(', ');

  const announce = useAnnounce();
  const before = useRef(status);
  useEffect(() => {
    if (status === before.current) return;
    before.current = status;
    if (WORTH_HEARING.includes(status)) announce(unseenSaid(`${name}: ${shownWord}`));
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
        end: (sign || shownWord || time) && <SignChip tone={tone} sign={sign} word={shownWord} time={time} />,
        said: sentence,
      }}
      // A full text that only says the line again is nothing to see, as long as the whole line is there.
      filled={isFilled(children) || (Boolean(fullText) && fullText !== line)}
      expanded={expanded}
      defaultExpanded={defaultExpanded}
      onExpandedChange={onExpandedChange}
    >
      {(cut) => {
        const full = fullText || (cut.line ? line : undefined);
        // The box of a line that was cut off has the name of the tool.
        const boxName = fullTextLabel ?? (fullText ? 'Command' : name);
        return (
          <>
            {cut.name && !(full && boxName === name) && <p className="nk-tool__full nk-tool__full--name">{unseen(name)}</p>}
            {full && <NockerlCodeBlock filename={boxName} code={full} wrap />}
            {cut.labels.map((label, i) => (
              <p key={i} className="nk-tool__full">
                {unseen(label)}
              </p>
            ))}
            {cut.secondLine && second && (second.mono ? <NockerlCodeBlock filename="Command" code={second.text} wrap /> : (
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
