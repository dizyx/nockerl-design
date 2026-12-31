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
import { rulesFor } from '../codeColors.js';
import type { ComposeContract } from '../compose-contract.js';
import { isFilled } from '../isFilled.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { SignChip } from '../primitives/SignChip.js';
import { spokenTime } from '../spokenTime.js';
import type { NockerlToolFamily } from '../toolFamily.js';
import { TOOL_STATUS, type NockerlToolStatus } from './toolStatus.js';
import { unseen, unseenSaid } from '../unseen.js';
import { NockerlCodeBlock } from './CodeBlock.js';

export type { NockerlToolFamily } from '../toolFamily.js';
export type { NockerlToolStatus } from './toolStatus.js';
/** The second line of a card: `mono` is for a command, and `href` makes it a link. */
export type NockerlToolSecondLine = CardSecondLine;

export interface NockerlToolCardProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The name of the tool: "Bash". */
  name: string;
  /** What it does, behind the name: the command, or the file. Of several lines, the first is shown, and all of them stand inside. */
  line?: string | undefined;
  /** The sign in the tile, an svg. */
  icon: ReactNode;
  /**
   * Outdated: the tile of every tool is gray since 2.9, so this changes nothing any more.
   * @deprecated The tile of every tool is gray.
   */
  family?: NockerlToolFamily | undefined;
  /** Short facts beside the name: "in 10 min". */
  labels?: string[] | undefined;
  /** Below the name: words, or `{ text, mono, href }` for a command or a link. What has no room there stands inside in full, and a button copies it, or its `copyText`. */
  secondLine?: string | NockerlToolSecondLine | undefined;
  /** How the call is doing, as a sign, a word and a color. On a card that is narrower than 480, "Running" and "Failed" leave their room to the command when there is a `time`. */
  status?: NockerlToolStatus | undefined;
  /** Another word for the status. */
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

/** A change to one of these is read out. The others can wait until somebody comes by. */
const WORTH_HEARING: NockerlToolStatus[] = ['failed', 'needsAnswer'];

/** Their sign and their color say it already. "Stopped" and the others are too rare for that, and an own text of the app says more. */
const SIGN_SAYS_IT: NockerlToolStatus[] = ['running', 'failed'];

/** An address can be opened somewhere else only when all of it is there, and a row shows it without its beginning. */
const copyOf = ({ text, href, code, copyText }: CardSecondLine): string => copyText ?? href ?? [text, code].filter(Boolean).join(' ');

export const NOCKERL_TOOL_CARD_STYLES = `
.nk-tool__full { white-space: pre-wrap; tab-size: 4; }
/* The words in full, and the sign that copies them. It stands in one column with the signs of the boxes, and does not make a line higher. */
.nk-tool__second { display: flex; align-items: flex-start; gap: var(--space-2); }
.nk-tool__second > p { flex: 1 1 auto; min-width: 0; margin: 0; overflow-wrap: anywhere; }
.nk-ico.nk-tool__copy { --nk-tool-hit: calc(-1 * (var(--space-1) + var(--space-px))); margin: var(--nk-tool-hit) calc(var(--space-2) - var(--space-px)) var(--nk-tool-hit) 0; }
.nk-tool__full--name { font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
`;

/**
 * One call of a tool.
 *
 * @example
 * <NockerlToolCard name="Bash" line="bun test" icon={<TerminalIcon />} status="running" time="6s" fullText={command} />
 */
export const NockerlToolCard = forwardRef<HTMLElement, NockerlToolCardProps>(function NockerlToolCard({
  name,
  line,
  icon,
  family,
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
        icon,
        name,
        line,
        labels,
        secondLine: second,
        end: (sign || shownWord || time) && <SignChip tone={tone} sign={sign} word={shownWord} wordCanGo={Boolean(time) && !statusText && SIGN_SAYS_IT.includes(status)} time={time} />,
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
        // The box of a line that was cut off has the name of the tool. What a shell was given is a command there as well.
        const boxName = fullTextLabel ?? (fullText ? 'Command' : name);
        const language = boxName === name && rulesFor(undefined, name) === 'bash' ? 'command' : undefined;
        return (
          <>
            {cut.name && !(full && boxName === name) && <p className="nk-tool__full nk-tool__full--name">{unseen(name)}</p>}
            {full && <NockerlCodeBlock filename={boxName} language={language} code={full} wrap />}
            {cut.labels.map((label, i) => (
              <p key={i} className="nk-tool__full">
                {unseen(label)}
              </p>
            ))}
            {cut.secondLine && second && (second.mono ? <NockerlCodeBlock filename="Command" code={second.text} copyText={second.copyText} wrap /> : (
              <div className="nk-tool__second">
                <p className="nk-tool__full">
                  <SecondWords {...second} />
                </p>
                <NockerlCopyButton className="nk-tool__copy" size={28} iconSize={16} label={second.href ? 'Copy the address' : 'Copy these words'} onCopy={() => navigator.clipboard.writeText(copyOf(second))} />
              </div>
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
