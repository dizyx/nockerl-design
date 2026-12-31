/**
 * NockerlSubagentCard is one subagent: what it does, on which model and where, its last steps, and how it ended.
 *
 * Alone it is as large as the card of a tool, with its prompt and its result. In a NockerlSubagentGroup it is smaller
 * and has no prompt, because several of them stand below each other there.
 *
 * What belongs to it but is long, all of its steps and its model calls, stands in rows that open. Their content is only
 * created then.
 */
import { createContext, forwardRef, useContext, useEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import { CARD_FRAME_STYLES } from '../behaviors/CardFrame.js';
import { CardHead } from '../behaviors/CardHead.js';
import { CopyCorner } from '../behaviors/CopyCorner.js';
import { CutText } from '../behaviors/CutText.js';
import { OpeningRow } from '../behaviors/OpeningRow.js';
import { StopButton } from '../behaviors/StopButton.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import { BETWEEN_WORDS, breakable } from '../breakable.js';
import type { ComposeContract } from '../compose-contract.js';
import { isFilled } from '../isFilled.js';
import { ONLY_SAID } from '../onlySaid.js';
import { CardLabel } from '../primitives/CardLabel.js';
import { SIGNS, SignChip } from '../primitives/SignChip.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { smallProse } from '../smallProse.js';
import { softInk } from '../softInk.js';
import { spokenTime } from '../spokenTime.js';
import { CYAN, ERROR, MUTED } from './toolStatus.js';
import { unseen, unseenSaid } from '../unseen.js';
import type { NockerlMessageAction } from './Message.js';
import { NockerlSubagentStep } from './SubagentStep.js';

/** How a subagent is doing, or how it ended. */
export type NockerlSubagentStatus =
  | 'queued'
  | 'running'
  | 'done'
  | 'failed'
  | 'rateLimited'
  | 'timedOut'
  | 'aborted'
  | 'stoppedByYou'
  | 'truncated'
  | 'depthGate'
  | 'invalidSpec'
  | 'unknown';

export interface NockerlSubagentCardProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'title' | 'onCopy'> {
  /** What it does: "Find all uses of the storage". */
  title: string;
  /** What kind of subagent it is: "code-explore". */
  type?: string | undefined;
  /** The model it runs on. */
  model?: string | undefined;
  /** Where the model runs: "local". */
  place?: string | undefined;
  /** The place is another one than usual. It is cyan then. */
  placeDiffers?: boolean | undefined;
  /** Its id, below the title. Only alone. */
  id?: string | undefined;
  /** How it is doing, as a sign, a word and a color. */
  status?: NockerlSubagentStatus | undefined;
  /** Another word for the status. */
  statusText?: string | undefined;
  /** How long it took, ready to read: "2m 5s". */
  time?: string | undefined;
  /** How much it used, ready to read: "8.4k tok". */
  tokens?: string | undefined;
  /** What it was asked to do, as text or as any other content. Only alone. */
  prompt?: ReactNode;
  /** What it found, as text or as any other content. */
  result?: ReactNode;
  /** Why it did not end well. */
  error?: ReactNode;
  /**
   * Shows a button that copies, at the end of the rows "Prompt", "Result" and "Error". It is called with the one that somebody has clicked, and writes to
   * the clipboard. In a group, the button stands in the corner of a long result or error, and only while that is open.
   */
  onCopy?: ((what: 'prompt' | 'result' | 'error') => void | Promise<void>) | undefined;
  /** Says that its output was shortened, and where all of it is. */
  trimmed?: string | undefined;
  /** Its last steps, each a `NockerlSubagentStep`. */
  latest?: ReactNode;
  /** All of its steps. They stand in a row that opens, and are only created then. */
  steps?: ReactNode;
  /** The word on that row: "3 earlier steps". */
  stepsLabel?: string | undefined;
  /** What stands beside that word: "2 tool calls · 30 words". */
  stepsFact?: ReactNode;
  /** What can be done about the steps, below them when they are open: `{ label, icon, onClick, disabled }`, for example "Refresh". */
  stepsActions?: NockerlMessageAction[] | undefined;
  /** Its model calls, in a second row that opens. */
  calls?: ReactNode;
  /** What can be done about the model calls, below them when they are open: "Load more". */
  callsActions?: NockerlMessageAction[] | undefined;
  /** Shows "Stop", which asks back first. Called after a "Yes". */
  onStop?: (() => void) | undefined;
  /** It is stopping already. Then there is nothing to press. */
  stopping?: boolean | undefined;
  /** Why it goes on although somebody has stopped it: "Could not be stopped. The gateway did not answer." It stands in one red line below the title, and "Stop" is there for another try. */
  stopError?: string | undefined;
}

const STATUS: Record<NockerlSubagentStatus, { tone: string; sign?: ReactNode; word: string }> = {
  queued: { tone: MUTED, sign: SIGNS.clock, word: 'Queued' },
  running: { tone: CYAN, sign: SIGNS.ring, word: 'Running' },
  done: { tone: MUTED, sign: SIGNS.check, word: 'Done' },
  failed: { tone: ERROR, sign: SIGNS.x, word: 'Failed' },
  rateLimited: { tone: ERROR, sign: SIGNS.x, word: 'Rate-limited' },
  timedOut: { tone: ERROR, sign: SIGNS.x, word: 'Timed out' },
  aborted: { tone: MUTED, sign: SIGNS.square, word: 'Aborted' },
  stoppedByYou: { tone: MUTED, sign: SIGNS.square, word: 'Stopped by you' },
  truncated: { tone: MUTED, sign: SIGNS.scissors, word: 'Truncated' },
  depthGate: { tone: ERROR, sign: SIGNS.x, word: 'Depth gate' },
  invalidSpec: { tone: ERROR, sign: SIGNS.x, word: 'Invalid spec' },
  unknown: { tone: MUTED, word: 'Unknown' },
};

/** Whether a card stands in a group. NockerlSubagentGroup says so. */
export const InGroup = createContext(false);

/** So many lines of a prompt or a result are shown at first. */
const LINES = 2;
/** Its texts, and the word above each of them. */
const TEXTS = { prompt: 'Prompt', result: 'Result', error: 'Error' };

export const NOCKERL_SUBAGENT_CARD_STYLES = `
.nk-sub { box-sizing: border-box; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); }
.nk-sub__gray { color: var(--color-on-card-muted); }
.nk-sub__red { color: ${softInk(ERROR)}; }
/* Why it could not be stopped. Its sign stands below the first letter of the title. */
.nk-sub__why { display: flex; gap: calc(var(--space-2) - var(--space-px)); overflow-wrap: anywhere; }
.nk-sub--small .nk-sub__why { margin-top: var(--space-0-5); }
.nk-sub__why > svg { flex: 0 0 auto; width: 13px; height: 13px; margin-top: calc(var(--space-0-5) + .5px); }
/* A text keeps its line breaks. Between two paragraphs of an app there is a break as well, and that is no empty line. */
.nk-sub__own:has(p, ul, ol, pre, blockquote, table, h1, h2, h3, h4, h5, h6) { white-space: normal; }
.nk-sub__own :is(p, ul, ol) { margin-block: 0; }${smallProse('nk-sub__own')}

/* Alone: one part below the other, each with a line above it. */
.nk-sub__part { box-sizing: border-box; padding: var(--space-2) var(--space-3) calc(var(--space-2) + var(--space-0-5)); border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-sub__name { display: flex; margin-bottom: var(--space-0-5); color: var(--color-on-card-muted); font-weight: var(--font-weight-label); }
.nk-sub__name, .nk-sub--small > .nk-cut { --nk-copies-line: calc(var(--font-line-height-16) + var(--space-0-5)); }
.nk-sub__part--steps { padding: var(--space-1) var(--space-3) 0; }
.nk-sub__part--steps > .nk-opens:first-child { border-top-color: transparent; }
.nk-sub__part--steps > .nk-sub__latest:last-child { box-sizing: border-box; padding-bottom: calc(var(--space-1) + var(--space-0-5)); }
.nk-sub__part--steps > .nk-sub__latest { margin-top: var(--space-0-5); }
.nk-sub__latest:has(+ .nk-opens) { margin-bottom: calc(var(--space-1) + var(--space-0-5)); }

/* In a group: smaller, on a ground of its own. */
.nk-surface.nk-sub--small { min-width: 0; padding: var(--space-2) var(--space-3) calc(var(--space-2) - var(--space-px)); background: var(--color-card-surface2); }
.nk-surface.nk-sub--small:has(> .nk-opens) { padding-bottom: var(--space-0-5); }
/* When there is no room for everything, what stands at the right goes below, and nothing is cut off. */
.nk-sub__first { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); min-height: calc(var(--space-5) + var(--space-0-5)); }
.nk-sub__who { flex: 1 1 auto; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-0-5) var(--space-2); min-width: 0; }
.nk-sub__what { overflow-wrap: anywhere; }
.nk-sub__end { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); }
.nk-sub__how { display: flex; }
.nk-sub__fact { color: var(--color-on-card-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-sub__title { margin-top: var(--space-0-5); font: var(--font-weight-label) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-sub--small > :is(.nk-cut, .nk-sub__latest) { margin-top: var(--space-0-5); }
.nk-sub--small > .nk-cut > .nk-cut__text { color: var(--color-on-card-muted); }
.nk-surface.nk-sub--small > :has(+ .nk-opens):not(.nk-opens) { margin-bottom: calc(var(--space-1) + var(--space-px)); }
.nk-sub__said { ${ONLY_SAID} }
`;

/**
 * One subagent.
 *
 * @example
 * <NockerlSubagentCard title="Find all uses of the storage" type="Explore" status="done" time="2m 5s" prompt={prompt} result={result} />
 */
export const NockerlSubagentCard = forwardRef<HTMLElement, NockerlSubagentCardProps>(function NockerlSubagentCard(
  {
    title,
    type,
    model,
    place,
    placeDiffers = false,
    id,
    status = 'unknown',
    statusText,
    time,
    tokens,
    prompt,
    result,
    error,
    onCopy,
    trimmed,
    latest,
    steps,
    stepsLabel = 'Steps',
    stepsFact,
    stepsActions,
    calls,
    callsActions,
    onStop,
    stopping = false,
    stopError,
    className,
    ...rest
  },
  ref,
) {
  const small = useContext(InGroup);
  const { tone, sign, word } = STATUS[status];
  const shownWord = statusText ?? word;

  /** Why it goes on. Somebody has pressed "Stop" again when it is stopping, so the last reason is gone. */
  const goesOn = stopping ? undefined : stopError;
  const [reason, setReason] = useState(goesOn);
  if (goesOn && goesOn !== reason) setReason(goesOn); // it keeps its words while it folds up

  // That something went wrong is read out once. The others can wait until somebody comes by.
  const announce = useAnnounce();
  const before = useRef({ status, goesOn });
  useEffect(() => {
    const was = before.current;
    before.current = { status, goesOn };
    if (status !== was.status && tone === ERROR) announce(`${title}: ${shownWord}`);
    if (goesOn && goesOn !== was.goesOn) announce(unseenSaid(`${title}: ${goesOn}`));
  }, [announce, goesOn, shownWord, status, title, tone]);

  const copies = (what: keyof typeof TEXTS): ReactNode => onCopy && <CopyCorner about={TEXTS[what]} inRow={!small} onCopy={() => onCopy(what)} />;
  const text = (what: keyof typeof TEXTS, content: ReactNode, ink: string): ReactNode =>
    isFilled(content) && (
      <CutText lines={LINES} more={`Show the whole ${what}`} quiet={small} corner={small && copies(what)}>
        <div className={`nk-sub__own ${ink}`}>{typeof content === 'string' ? unseen(content) : content}</div>
      </CutText>
    );
  // Nothing is broken when somebody has stopped it, so the words are gray, too.
  const why = text('error', error, tone === ERROR ? 'nk-sub__red' : 'nk-sub__gray');
  const short = trimmed && <NockerlSubagentStep kind="state" icon={SIGNS.scissors} text={trimmed} />;
  const last = isFilled(latest) && <div className="nk-sub__latest">{latest}</div>;
  const [hasSteps, hasCalls] = [isFilled(steps), isFilled(calls)];
  const rows = (
    <>
      {hasSteps && (
        <OpeningRow sign={SIGNS.robot} word={stepsLabel} fact={stepsFact} actions={stepsActions}>
          {steps}
        </OpeningRow>
      )}
      {hasCalls && (
        <OpeningRow sign={SIGNS.chip} word="Model calls" actions={callsActions}>
          {calls}
        </OpeningRow>
      )}
    </>
  );
  const chip = <SignChip tone={tone} sign={sign} word={shownWord} time={time} />;
  const whyItGoesOn = (
    <Unfolds open={Boolean(goesOn)}>
      {() => (
        <div className={small ? 'nk-sub__why nk-sub__red' : 'nk-sub__part nk-sub__why nk-sub__red'}>
          {SIGNS.x}
          <span>{unseen(reason!)}</span>
        </div>
      )}
    </Unfolds>
  );
  const ending = [shownWord, time && spokenTime(time)].filter(Boolean).join(', ');
  const stop = (onStop || stopping) && <StopButton about={title} onStop={() => onStop?.()} stopping={stopping} />;

  if (small) {
    const who = [type, model].filter(Boolean).join(' · ');
    return (
      <NockerlSurface {...rest} ref={ref} variant="panel" role="group" aria-label={title} className={['nk-sub', 'nk-sub--small', className].filter(Boolean).join(' ')}>
        <div className="nk-sub__first">
          <span className="nk-sub__who">
            {who && <span className="nk-sub__fact nk-sub__what">{breakable(who, BETWEEN_WORDS)}</span>}
            {place && <CardLabel text={place} accent={placeDiffers} />}
            {place && <span className="nk-sub__said">{place}</span>}
          </span>
          <span className="nk-sub__end">
            {tokens && <span className="nk-sub__fact">{tokens}</span>}
            <span className="nk-sub__how" aria-hidden="true">
              {chip}
            </span>
            <span className="nk-sub__said">{ending}</span>
            {stop}
          </span>
        </div>
        <div className="nk-sub__title">{unseen(title)}</div>
        {whyItGoesOn}
        {text('result', result, 'nk-sub__gray')}
        {why}
        {short}
        {last}
        {rows}
        <ComponentStyles name="subagent-card" css={NOCKERL_SUBAGENT_CARD_STYLES} />
      </NockerlSurface>
    );
  }

  const part = (what: keyof typeof TEXTS, its: ReactNode, besides?: ReactNode): ReactNode =>
    (its || besides) && (
      <div className="nk-sub__part">
        <div className="nk-sub__name">
          {TEXTS[what]}
          {its && copies(what)}
        </div>
        {its}
        {besides}
      </div>
    );
  return (
    <NockerlSurface {...rest} ref={ref} variant="panel" level={1} className={['nk-frame', 'nk-sub', className].filter(Boolean).join(' ')}>
      <CardHead
        icon={SIGNS.robot}
        letters="words"
        name={title}
        labels={[...(type ? [type] : []), ...(model ? [model] : []), ...(place ? [{ text: place, accent: placeDiffers }] : [])]}
        secondLine={id ? { text: 'Subagent · ', code: id } : undefined}
        end={
          <>
            {tokens && <span className="nk-head__fact">{tokens}</span>}
            {chip}
          </>
        }
        actions={stop}
        said={[title, type, model, place, id && `Subagent ${id}`, tokens, ending].filter(Boolean).join(', ')}
        open
      />
      {whyItGoesOn}
      {part('prompt', text('prompt', prompt, 'nk-sub__gray'))}
      {(last || hasSteps || hasCalls) && (
        <div className="nk-sub__part nk-sub__part--steps">
          {last}
          {rows}
        </div>
      )}
      {part('result', text('result', result, ''), short)}
      {part('error', why)}
      <ComponentStyles name="card-frame" css={CARD_FRAME_STYLES} />
      <ComponentStyles name="subagent-card" css={NOCKERL_SUBAGENT_CARD_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: its texts, its steps and its calls can be any parts. */
export const compose = {
  slots: { prompt: { accepts: '*' }, result: { accepts: '*' }, error: { accepts: '*' }, latest: { accepts: ['NockerlSubagentStep'] }, steps: { accepts: '*' }, calls: { accepts: '*' } },
} satisfies ComposeContract;

export default NockerlSubagentCard;
