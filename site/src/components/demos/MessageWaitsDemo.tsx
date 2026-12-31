/**
 * MessageWaitsDemo: a reply that goes on step by step, and a message that somebody has sent meanwhile. It stands still until somebody
 * chooses when the message is read, or takes it back. Everything on the stage is the published part.
 */
import { useEffect, useState } from 'react';
import { NockerlButton, NockerlFacetedBackground, NockerlMessage, type NockerlMessageWaits } from '@dizyx/nockerl-react';

const STYLES = `
.nk-waitd__row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; margin-bottom: var(--space-3); }
/* It has room for the whole reply from the beginning, so nothing below it moves. A message brings the space above it along, so there is none at the top. */
.nk-waitd__stage { position: relative; overflow: hidden; min-height: calc(5.75 * var(--space-16)); padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-waitd__stage > .nk-msg { position: relative; }
.nk-waitd__stage p { margin: 0; }
`;

const STEPS = ['Looking at the three places where the storage is used.', 'Two of them read the same file twice. That goes first.', 'Now all tests run once.', 'All 48 tests pass.'];
const MESSAGE = 'Leave the login alone.';
const ANSWER = 'The login stays as it is.';
/** So long a step takes here, and so long "Now" takes. */
const [STEP, NOW] = [2200, 900];
/** While all tests run, it says why somebody who has chosen "When done" still waits. */
const TESTS = 3;

interface Talk {
  /** What the reply says above the message, and what stands below it. */
  above: string[];
  below: string[];
  waits: NockerlMessageWaits | undefined;
  runs: boolean;
  /** Somebody has taken the message back, so the reply goes on as if it had never been there. */
  isBack: boolean;
}
const BEGINNING: Talk = { above: STEPS.slice(0, 1), below: [], waits: 'nextStep', runs: false, isBack: false };

/** One step further. A message is read where the reply is in that moment, and the reply goes on below it, after a moment without a word. */
function goOn({ above, below, waits, isBack }: Talk): Talk {
  const left = STEPS.filter((step) => !above.includes(step) && !below.includes(step));
  if (isBack) return { above: [...above, ...left.slice(0, 1)], below, waits, runs: left.length > 1, isBack };
  if (waits === 'whenDone' && left[0]) return { above: [...above, left[0]], below, waits, runs: true, isBack };
  if (waits) return { above, below, waits: undefined, runs: true, isBack };
  if (below.length === 0) return { above, below: [ANSWER], waits, runs: left.length > 0, isBack };
  return { above, below: [...below, ...left.slice(0, 1)], waits, runs: left.length > 1, isBack };
}

const lines = (words: string[]) => words.map((line) => <p key={line}>{line}</p>);
const copy = (words: string[]) => () => navigator.clipboard.writeText(words.join('\n\n'));

export default function MessageWaitsDemo() {
  const [talk, setTalk] = useState(BEGINNING);
  const { above, below, waits, runs, isBack } = talk;
  useEffect(() => {
    if (!runs) return;
    const timer = setTimeout(() => setTalk(goOn), waits === 'now' ? NOW : STEP);
    return () => clearTimeout(timer);
  }, [runs, talk, waits]);

  // Its end is above the message, or below it. Only there it has a line, and its copy button takes both parts.
  const isDone = above.length === STEPS.length;
  return (
    <div>
      <style>{STYLES}</style>
      <div className="nk-waitd__row">
        <NockerlButton size="sm" text="Let the reply go on" disabled={talk !== BEGINNING} onClick={() => setTalk({ ...talk, runs: true })} />
        <NockerlButton size="sm" variant="secondary" text="Once more" disabled={talk === BEGINNING} onClick={() => setTalk(BEGINNING)} />
      </div>
      <div className="nk-waitd__stage">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <NockerlMessage from="agent" {...(isDone ? { onCopy: copy(above), meta: ['3:20 PM', 'Large 2.1', '9s'] } : (waits || isBack) && { status: 'working' as const })}>
          {lines(above)}
        </NockerlMessage>
        {!isBack && (
          <NockerlMessage
            from="user"
            status="sent"
            meta={['3:20 PM']}
            waits={waits}
            waitsReason={above.length === TESTS ? 'the tests still run' : undefined}
            onWaitsChange={(when) => setTalk({ ...talk, waits: when, runs: true })}
            onTakeBack={() => setTalk({ ...talk, waits: undefined, runs: !isDone, isBack: true })}
          >
            {MESSAGE}
          </NockerlMessage>
        )}
        {!waits && !isBack && (
          <NockerlMessage from="agent" {...(runs ? { status: 'working' } : { onCopy: copy(isDone ? below : [...above, ...below]), meta: ['3:21 PM', 'Large 2.1', isDone ? '2s' : '11s'] })}>
            {lines(below)}
          </NockerlMessage>
        )}
      </div>
    </div>
  );
}
