/**
 * ThinkingDemo: NockerlThinking in a reply, while it is being written and afterwards. Every card on the page is
 * the published part.
 */
import { useEffect, useState } from 'react';
import { NockerlButton, NockerlFacetedBackground, NockerlMessage, NockerlProse, NockerlThinking } from '@dizyx/nockerl-react';

const STYLES = `
.nk-thd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-thd__sec { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-thd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0; }
.nk-thd__stage { position: relative; align-self: stretch; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-thd__stage > .nk-msg { position: relative; }
.nk-thd__cards { align-self: stretch; display: flex; flex-direction: column; gap: var(--space-2); }
`;

const THOUGHTS =
  'The wait doubles with every attempt, and nothing stops it. After ten attempts that is seventeen minutes, and nobody waits that long.\n\nI could cap it at 30 seconds. Then the first attempts stay as quick as they are, and the server still gets its rest.';
const WORDS = THOUGHTS.split(/(?<=\s)/);
/** What a model writes, and what the parser of an app makes of it. */
const MARKDOWN = `**Two things** can go wrong here:

- the wait doubles without an end
- every client comes back at the same moment

The test only notices the first one. **So I look at both.**`;
const PARSED = (
  <NockerlProse density="compact">
    <p>
      <strong>Two things</strong> can go wrong here:
    </p>
    <ul>
      <li>the wait doubles without an end</li>
      <li>every client comes back at the same moment</li>
    </ul>
    <p>
      The test only notices the first one. <strong>So I look at both.</strong>
    </p>
  </NockerlProse>
);

/** A reply that thinks while you watch, and then answers. */
function Reply() {
  const [words, setWords] = useState(WORDS.length);
  const thinks = words < WORDS.length;
  useEffect(() => {
    if (!thinks) return;
    const timer = setTimeout(() => setWords(words + 1), 90);
    return () => clearTimeout(timer);
  }, [thinks, words]);
  return (
    <>
      <NockerlButton size="sm" text="Ask again" disabled={thinks} onClick={() => setWords(1)} />
      <div className="nk-thd__stage">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <NockerlMessage from="agent" {...(thinks && { status: 'working' as const })} meta={['10:26 AM', 'Large 2.1']}>
          <NockerlThinking detail={`${words} words`} text={WORDS.slice(0, words).join('')} />
          {!thinks && (
            <NockerlProse density="compact">
              <p>
                It waits too long because nothing stops the doubling. I would cap the wait at <strong>30 seconds</strong>.
              </p>
            </NockerlProse>
          )}
        </NockerlMessage>
      </div>
    </>
  );
}

export default function ThinkingDemo() {
  return (
    <div className="nk-thd">
      <style>{STYLES}</style>

      <section className="nk-thd__sec">
        <p className="nk-thd__lbl">In a reply: open it while it thinks</p>
        <Reply />
      </section>

      <section className="nk-thd__sec">
        <p className="nk-thd__lbl">Open, with a text from a parser, and without anything to open</p>
        <div className="nk-thd__cards">
          <NockerlThinking label="Reasoning" detail="32 words" text={PARSED} onCopy={() => navigator.clipboard.writeText(MARKDOWN)} defaultExpanded />
          <NockerlThinking detail="8s" />
        </div>
      </section>
    </div>
  );
}
