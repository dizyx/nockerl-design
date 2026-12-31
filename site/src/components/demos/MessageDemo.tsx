/**
 * MessageDemo: NockerlMessage on the ground of a chat. A short conversation, every state, a reply that is
 * written while you watch, and several messages in a row. Everything on the stage is the published part.
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NockerlButton, NockerlCodeBlock, NockerlFacetedBackground, NockerlIcon, NockerlMessage, NockerlSwitch, NockerlTodoWidget, type NockerlMessageAction } from '@dizyx/nockerl-react';

const STYLES = `
.nk-msgd { font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-msgd__sec + .nk-msgd__sec { margin-top: var(--space-6); }
.nk-msgd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-2); }
.nk-msgd__row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; margin-bottom: var(--space-3); }
/* A message brings the space above it along, so the stage has none at the top. */
.nk-msgd__stage { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-msgd__stage > .nk-msg { position: relative; }
/* It has room for the whole reply from the beginning, so nothing below it moves. */
.nk-msgd__stage--writing { min-height: calc(4.25 * var(--space-16)); }
.nk-msgd__stage p { margin: 0; }
`;

const act = (label: string, icon: ReactNode, onClick: () => void = () => {}): NockerlMessageAction => ({ label, icon, onClick });
const RETRY = <NockerlIcon path="M21 12a9 9 0 1 1-3-6.7M21 4v4h-4" />;
/** Lucide: trash-2 */
const DISCARD = <NockerlIcon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" />;
const UP = <NockerlIcon path="M12 19V5M5 12l7-7 7 7" />;

const Stage = ({ isWriting = false, children }: { isWriting?: boolean; children: ReactNode }) => (
  <div className={`nk-msgd__stage${isWriting ? ' nk-msgd__stage--writing' : ''}`}>
    <NockerlFacetedBackground bare aria-hidden="true" />
    {children}
  </div>
);

const copy = (text: string) => () => navigator.clipboard.writeText(text);

const REPLY =
  'The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness, so that not every client comes back at the same moment.';
const WORDS = REPLY.split(' ');
const CODE = 'fun nextDelay(attempt: Int): Long = minOf(30_000, 1_000 shl attempt) + Random.nextLong(250)';
/** How long the first word takes, and every other one, in milliseconds. */
const [FIRST, PACE] = [3000, 80];

/** A reply that is written now. Its first word takes a while. */
function Writing() {
  const [written, setWritten] = useState(WORDS.length);
  const [state, setState] = useState<'working' | 'stopped' | 'failed' | 'done'>('done');
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (state !== 'working') return;
    const timer = setTimeout(() => (written < WORDS.length ? setWritten(written + 1) : setState('done')), written === 0 ? FIRST : PACE);
    return () => clearTimeout(timer);
  }, [state, written]);

  const write = (): void => {
    setRound(round + 1);
    setWritten(0);
    setState('working');
  };
  const working = state === 'working';
  const text = WORDS.slice(0, written).join(' ');
  const seconds = `${Math.ceil((FIRST + written * PACE) / 1000)}s`;
  return (
    <>
      <div className="nk-msgd__row">
        <NockerlButton size="sm" text="Write a reply" onClick={write} />
        <NockerlButton size="sm" variant="secondary" text="Stop it" disabled={!working} onClick={() => setState('stopped')} />
        <NockerlButton size="sm" variant="secondary" text="Let it fail" disabled={!working} onClick={() => setState('failed')} />
      </div>
      <Stage isWriting>
        <NockerlMessage from="user" status="sent" meta={['10:26 AM']}>
          Why does it reconnect all the time?
        </NockerlMessage>
        <NockerlMessage
          key={round}
          from="agent"
          {...(state !== 'done' && { status: state })}
          {...(state === 'failed' && { statusText: 'Reply failed: the gateway closed the connection', actions: [act('Retry', RETRY, write)] })}
          {...(!working && text !== '' && { onCopy: copy(text) })}
          meta={state === 'done' ? ['10:26 AM', 'Large 2.1', seconds] : written > 0 ? [seconds] : []}
        >
          {text}
        </NockerlMessage>
      </Stage>
    </>
  );
}

export default function MessageDemo() {
  const [selected, setSelected] = useState(false);
  return (
    <div className="nk-msgd">
      <style>{STYLES}</style>

      <section className="nk-msgd__sec">
        <p className="nk-msgd__lbl">A conversation</p>
        <Stage>
          <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>
            Cap the retry count at 3.
          </NockerlMessage>
          <NockerlMessage from="agent" onCopy={copy(REPLY)} meta={['10:26 AM', 'Large 2.1', '1m 12s']}>
            <p>{REPLY}</p>
            <NockerlCodeBlock filename="Backoff.kt" language="Kotlin" code={CODE} />
            <NockerlTodoWidget
              items={[
                { id: 'cap', label: 'Cap the wait at 30 seconds', state: 'done' },
                { id: 'random', label: 'Add a little randomness', state: 'done' },
                { id: 'tests', label: 'Run the tests', state: 'running' },
              ]}
            />
            <p>The tests run now.</p>
          </NockerlMessage>
          <NockerlMessage from="user" status="sent" meta={['10:28 AM']}>
            Do the tests pass?
          </NockerlMessage>
          <NockerlMessage from="agent" onCopy={copy('Yes, all 48.')} meta={['10:28 AM', 'Large 2.1', '4s']}>
            Yes, all 48.
          </NockerlMessage>
        </Stage>
      </section>

      <section className="nk-msgd__sec">
        <p className="nk-msgd__lbl">Until the first word comes, and while a reply is written</p>
        <Writing />
      </section>

      <section className="nk-msgd__sec">
        <p className="nk-msgd__lbl">How a message is doing</p>
        <Stage>
          <NockerlMessage from="user" status="sending" meta={['10:26 AM']}>
            Use exponential backoff.
          </NockerlMessage>
          <NockerlMessage from="user" status="sent" meta={['10:26 AM']}>
            Use exponential backoff.
          </NockerlMessage>
          <NockerlMessage from="user" status="sent" statusText="Had arrived already, at 10:24 AM" actions={[act('Show it', UP)]}>
            Use exponential backoff.
          </NockerlMessage>
          <NockerlMessage from="user" status="unsure" actions={[act('Retry', RETRY), act('Discard', DISCARD)]}>
            Add a metric for it, too.
          </NockerlMessage>
          <NockerlMessage from="user" status="notSent" statusText="Not sent: no connection" actions={[act('Retry', RETRY), act('Discard', DISCARD)]}>
            Then try it once more.
          </NockerlMessage>
          <NockerlMessage from="agent" status="working" meta={['12s']}>
            I look at the reconnect loop first.
          </NockerlMessage>
          <NockerlMessage from="agent" status="needsAnswer" meta={['10:29 AM']}>
            May I push it?
          </NockerlMessage>
          <NockerlMessage from="agent" status="stopped" meta={['10:30 AM']}>
            I look at the reconnect loop first.
          </NockerlMessage>
          <NockerlMessage from="agent" status="failed" statusText="Reply failed: the gateway closed the connection" actions={[act('Retry', RETRY)]}>
            I look at the reconnect loop first.
          </NockerlMessage>
        </Stage>
      </section>

      <section className="nk-msgd__sec">
        <p className="nk-msgd__lbl">Several in a row, and one that is chosen</p>
        <div className="nk-msgd__row">
          <NockerlSwitch ariaLabel="Choose the second one" checked={selected} onChange={setSelected} />
          <span aria-hidden="true">Choose the second one</span>
        </div>
        <Stage>
          <NockerlMessage from="agent" position="first">
            Reading the reconnect loop.
          </NockerlMessage>
          <NockerlMessage from="agent" position="middle" selected={selected}>
            The wait is capped at 30 seconds.
          </NockerlMessage>
          <NockerlMessage from="agent" position="last">
            Running the tests again.
          </NockerlMessage>
          <NockerlMessage from="user" position="first">
            Nice.
          </NockerlMessage>
          <NockerlMessage from="user" position="last">
            Add a metric for the reconnects, too.
          </NockerlMessage>
        </Stage>
      </section>
    </div>
  );
}
