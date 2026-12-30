/**
 * CodeBlockDemo: NockerlCodeBlock in a reply, with numbers, in a card, with a very long file, and as a whole file. Every box
 * on the page is the published part.
 */
import { useState } from 'react';
import { NockerlCodeBlock, NockerlFacetedBackground, NockerlMessage, NockerlSurface, NockerlSwitch } from '@dizyx/nockerl-react';

const STYLES = `
.nk-cbd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-cbd__sec { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
.nk-cbd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0; }
.nk-cbd__row { display: flex; align-items: center; gap: var(--space-3); }
.nk-cbd__stage { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-cbd__stage > .nk-msg { position: relative; }
.nk-cbd__file { height: 330px; overflow: hidden; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-cbd__card { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3); }
.nk-cbd__card p { margin: 0; font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
`;

const KOTLIN = `suspend fun reconnect(attempt: Int) {
  delay(nextDelay(attempt)) // at most 30 s
}`;

const TYPESCRIPT = `import { nextDelay } from './backoff';

export async function reconnect(attempt: number) {
  await sleep(nextDelay(attempt)); // at most 30 s, and a little randomness, so that not every client comes back at once
  if (attempt > 12) throw new Error('The gateway does not answer');
}`;

const TABLE = `┌─────────────────┬─────────┬────────┐
│ test            │ time    │ result │
├─────────────────┼─────────┼────────┤
│ waits 30 s      │ 12 ms   │ ✓      │
│ Größe, 漢字     │ 3 ms    │ ✅     │
└─────────────────┴─────────┴────────┘
src/net
├── wait.ts
└── send.ts`;
const COMMAND = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.chat.*" --no-daemon --stacktrace';
const OUTPUT = ['> Task :app:compileDebugKotlin', '> Task :app:testDebugUnitTest', ...Array.from({ length: 211 }, (_, i) => `ChatListTest > case ${i + 1} PASSED`), 'BUILD SUCCESSFUL in 18s'].join('\n');

const LONG_FILE = Array.from({ length: 5000 }, (_, i) => `export const delay${i + 1} = (attempt: number) => nextDelay(attempt) + ${i + 1};`).join('\n');

export default function CodeBlockDemo() {
  const [breaks, setBreaks] = useState(false);
  return (
    <div className="nk-cbd">
      <style>{STYLES}</style>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">In a reply: code, output and a command</p>
        <div className="nk-cbd__stage">
          <NockerlFacetedBackground bare aria-hidden="true" />
          <NockerlMessage from="agent" meta={['10:26 AM', 'Large 2.1', '1m 12s']}>
            The wait is capped now, and the tests pass.
            <NockerlCodeBlock filename="SseClient.kt" language="Kotlin" code={KOTLIN} />
            <NockerlCodeBlock filename="Output" code={OUTPUT} maxLines={2} />
            <NockerlCodeBlock filename="Command" code={COMMAND} wrap />
          </NockerlMessage>
        </div>
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">Numbers, and a line that is pointed out</p>
        <div className="nk-cbd__row">
          <NockerlSwitch ariaLabel="Break long lines" checked={breaks} onChange={setBreaks} size="sm" />
          <span aria-hidden="true">Break long lines</span>
        </div>
        <NockerlCodeBlock filename="src/net/reconnect.ts" language="TypeScript" code={TYPESCRIPT} showLineNumbers highlightLines={[4]} wrap={breaks} />
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">Without a head</p>
        <NockerlCodeBlock code="bun add @dizyx/nockerl-react" />
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">What a command prints, straight as in a terminal</p>
        <NockerlCodeBlock filename="Output" code={TABLE} />
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">Slim, inside a card</p>
        <NockerlSurface variant="panel" level={1} className="nk-cbd__card">
          <p>read</p>
          <NockerlCodeBlock size="slim" filename="Input" code={'{\n  "path": "src/lib/unit.ts"\n}'} />
          <NockerlCodeBlock size="slim" filename="Result" tone="error" code="No such file: src/lib/unit.ts" />
        </NockerlSurface>
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">5,000 lines</p>
        <NockerlCodeBlock filename="src/net/delays.ts" language="TypeScript" code={LONG_FILE} maxLines={8} showLineNumbers />
      </section>

      <section className="nk-cbd__sec">
        <p className="nk-cbd__lbl">A whole file, at line 2500</p>
        <div className="nk-cbd__file">
          <NockerlCodeBlock size="page" filename="src/net/delays.ts" code={LONG_FILE} showLineNumbers highlightLines={[2500]} />
        </div>
      </section>
    </div>
  );
}
