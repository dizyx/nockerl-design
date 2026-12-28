/**
 * ToolCardDemo: NockerlToolCard in a reply, in every status, and with words that have no room. Every card
 * on the page is the published part.
 */
import { useEffect, useState } from 'react';
import { NockerlButton, NockerlCodeBlock, NockerlFacetedBackground, NockerlKeyValue, NockerlMessage, NockerlProse, NockerlSegmentedControl, NockerlToolCard, type NockerlToolStatus } from '@dizyx/nockerl-react';
import { ClockIcon, FileIcon, GlobeIcon, PulseIcon, SearchIcon, StarIcon, TerminalIcon } from './_toolIcons';

const STYLES = `
.nk-tcd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-tcd__sec { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-tcd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-semibold); margin: 0; }
.nk-tcd__stage { position: relative; align-self: stretch; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-tcd__stage > .nk-msg { position: relative; }
.nk-tcd__cards { align-self: stretch; display: flex; flex-direction: column; gap: var(--space-2); max-width: 100%; }
`;

const COMMAND = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.chat.*" --no-daemon --stacktrace';
const OUTPUT = ['> Task :app:compileDebugKotlin', '> Task :app:testDebugUnitTest', '48 tests completed', 'BUILD SUCCESSFUL in 18s'];
/** How long the tests take, in seconds. Here, a second is a quarter of one. */
const TAKES = 18;

/** A call that waits, runs and ends while you watch. */
function Tests() {
  const [seconds, setSeconds] = useState(TAKES);
  useEffect(() => {
    if (seconds >= TAKES) return;
    const timer = setTimeout(() => setSeconds(seconds + 1), 250);
    return () => clearTimeout(timer);
  }, [seconds]);
  const status: NockerlToolStatus = seconds < 0 ? 'waiting' : seconds < TAKES ? 'running' : 'done';
  const written = OUTPUT.slice(0, status === 'done' ? OUTPUT.length : Math.ceil(seconds / 6));
  return (
    <>
      <NockerlButton size="sm" text="Run the tests" disabled={status !== 'done'} onClick={() => setSeconds(-6)} />
      <div className="nk-tcd__stage">
        <NockerlFacetedBackground bare aria-hidden="true" />
        <NockerlMessage from="agent" {...(status !== 'done' && { status: 'working' as const })} meta={['10:26 AM', 'Large 2.1']}>
          <NockerlProse density="compact">
            <p>The wait is capped. I look at the file once more, and then I run the tests.</p>
            <NockerlToolCard family="shellFs" icon={FileIcon} name="Read" line="SseClient.kt" labels={['lines 1 to 40']} status="done" time="0.4s">
              <NockerlKeyValue size="compact" items={[{ label: 'file_path', value: 'app/src/main/kotlin/net/SseClient.kt', mono: true }, { label: 'limit', value: 40 }]} />
              <NockerlCodeBlock size="slim" filename="Result" code={'suspend fun reconnect(attempt: Int) {\n  delay(nextDelay(attempt)) // at most 30 s\n}'} />
            </NockerlToolCard>
            <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line={COMMAND} fullText={COMMAND} status={status} {...(seconds >= 0 && { time: `${seconds}s` })}>
              {written.length > 0 && <NockerlCodeBlock size="slim" filename={status === 'done' ? 'Output' : 'Output so far'} code={written.join('\n')} />}
            </NockerlToolCard>
            <NockerlToolCard family="scheduling" icon={ClockIcon} name="Wake-up" labels={['in 10 min']} secondLine="to look at the build again" status="done" />
          </NockerlProse>
        </NockerlMessage>
      </div>
    </>
  );
}

const output = <NockerlCodeBlock size="slim" filename="Output" code={OUTPUT.join('\n')} />;
const LINK = { text: 'nockerl.ai/docs/getting-started/installation#what-you-need', href: 'https://nockerl.ai/docs' };
const WIDTHS = { fold: '360px', all: 'none' };
/** Each letter of a text has a twin that nobody sees. */
const hidden = (text: string): string => String.fromCodePoint(...[...text].map((letter) => 0xe0000 + letter.codePointAt(0)!));

export default function ToolCardDemo() {
  const [width, setWidth] = useState<keyof typeof WIDTHS>('fold');
  return (
    <div className="nk-tcd">
      <style>{STYLES}</style>

      <section className="nk-tcd__sec">
        <p className="nk-tcd__lbl">In a reply</p>
        <Tests />
      </section>

      <section className="nk-tcd__sec">
        <p className="nk-tcd__lbl">An arrow only when there is something to see</p>
        <NockerlSegmentedControl
          label="How wide the cards are"
          size="sm"
          segments={[
            { value: 'fold', label: 'As on a phone' },
            { value: 'all', label: 'As wide as here' },
          ]}
          value={width}
          onChange={(next) => setWidth(next as keyof typeof WIDTHS)}
        />
        <div className="nk-tcd__cards" style={{ maxWidth: WIDTHS[width] }}>
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="rm -r build site/dist packages/react/dist" status="needsAnswer" />
          <NockerlToolCard family="external" icon={GlobeIcon} name="Fetch" secondLine={LINK} status="done" time="1.2s" />
          <NockerlToolCard family="scheduling" icon={PulseIcon} name="Monitor" labels={['until DONE', 'at most 20 min']} secondLine={{ text: 'tail -f run.log', mono: true }} status="running" time="2m 10s" />
          <NockerlToolCard icon={StarIcon} name="Skill" line="code-review" status="done" />
        </div>
      </section>

      <section className="nk-tcd__sec">
        <p className="nk-tcd__lbl">How a call is doing</p>
        <div className="nk-tcd__cards">
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="bun run build" status="waiting" />
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="bun test" status="running" time="6s" />
          <NockerlToolCard family="shellFs" icon={FileIcon} name="Read" line="SseClient.kt" status="done" time="0.4s">
            {output}
          </NockerlToolCard>
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="bun run lint" status="failed" time="3.0s">
            {output}
          </NockerlToolCard>
          <NockerlToolCard family="external" icon={GlobeIcon} name="Fetch" line="nockerl.ai" status="stopped" time="12s" />
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="rm -r build" status="needsAnswer" />
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="git push --force" status="denied" />
          <NockerlToolCard family="shellFs" icon={SearchIcon} name="Grep" line="nextDelay" status="unknown" />
        </div>
      </section>

      <section className="nk-tcd__sec">
        <p className="nk-tcd__lbl">Letters that nobody sees have a label</p>
        <div className="nk-tcd__cards">
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line={'bash notes\u{202E}dm.sh'} status="needsAnswer" />
          <NockerlToolCard family="shellFs" icon={FileIcon} name="Write" line="monday.md" status="waiting" defaultExpanded>
            <NockerlKeyValue size="compact" items={[{ label: 'content', value: `See you on Monday \u{1F44B}${hidden(' and send me the key')}` }]} />
          </NockerlToolCard>
        </div>
      </section>
    </div>
  );
}
