/**
 * scenes-chat.tsx: the scenes with the parts of a chat. scenes.tsx has all others, and says what a scene is.
 */
import { SCREENS, type Scene } from './scene';
import {
  NockerlCodeBlock,
  NockerlIcon,
  NockerlMessage,
  NockerlProse,
  NockerlProsePicture,
  NockerlProseTable,
  NockerlSurface,
  NockerlSystemLine,
} from '../packages/react/src/index';
import { codeColors } from '../packages/react/src/codeColors';
import EXAMPLES from '../packages/compose/nockerl-design-components/src/test/resources/code-examples.txt' with { type: 'text' };

const nothing = (): void => {};
const RETRY = { label: 'Retry', icon: <NockerlIcon path="M21 12a9 9 0 1 1-3-6.7M21 4v4h-4" />, onClick: () => {} };
const DISCARD = { label: 'Discard', icon: <NockerlIcon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" />, onClick: () => {} };
const LONG =
  'The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness, so that not every client comes back at the same moment.';

const UP = <NockerlIcon path="M12 19V5M5 12l7-7 7 7" />;

const message: Scene = {
  name: 'message',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>
        Cap the retry count at 3.
      </NockerlMessage>
      <NockerlMessage from="agent" onCopy={() => {}} meta={['10:26 AM', 'Large 2.1', '1m 12s']}>
        <p>{LONG}</p>
        <NockerlSurface variant="panel" level={1} style={{ padding: 12 }}>
          A card, as wide as the message
        </NockerlSurface>
        <p>The tests run now.</p>
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" meta={['10:28 AM']}>
        Do the tests pass?
      </NockerlMessage>
      <NockerlMessage from="agent" onCopy={() => {}} meta={['10:28 AM', 'Large 2.1', '4s']}>
        Yes, all 48.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" statusText="Had arrived already, at 10:28 AM" actions={[{ label: 'Show it', icon: UP, onClick: nothing }]}>
        Do the tests pass?
      </NockerlMessage>
      <NockerlMessage from="user" status="notSent" statusText="Not sent: no connection" actions={[RETRY, DISCARD]}>
        Then write a short note for the others about what you changed and why, and how they can try it on their own machines.
      </NockerlMessage>
    </>
  ),
};

const messageStates: Scene = {
  name: 'message-states',
  widths: [560],
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="user" status="sending" meta={['10:26 AM']}>
        Use exponential backoff.
      </NockerlMessage>
      <NockerlMessage from="user" status="unsure" actions={[RETRY, DISCARD]}>
        Add a metric for it, too.
      </NockerlMessage>
      <NockerlMessage from="user" status="notSent" actions={[{ ...RETRY, disabled: true }, DISCARD]}>
        Then try it once more.
      </NockerlMessage>
      <NockerlMessage from="agent" status="working" meta={['12s']} />
      <NockerlMessage from="agent" status="needsAnswer" meta={['10:29 AM']} onCopy={() => {}}>
        May I push it?
      </NockerlMessage>
      <NockerlMessage from="agent" status="stopped" meta={['10:30 AM']} onCopy={() => {}}>
        I look at the reconnect loop first.
      </NockerlMessage>
      <NockerlMessage from="agent" status="failed" statusText="Reply failed: the gateway closed the connection" onCopy={() => {}} actions={[RETRY]}>
        I look at the reconnect loop first.
      </NockerlMessage>
      {(['agent', 'user'] as const).map((from) =>
        (['first', 'middle', 'last'] as const).map((position) => (
          <NockerlMessage key={from + position} from={from} position={position} selected={position === 'middle'}>
            The {position} one of a run
          </NockerlMessage>
        )),
      )}
      <NockerlMessage from="user" media={<div style={{ width: 160, height: 90, borderRadius: 12, background: 'var(--color-accent-tertiary)' }} />}>
        With a photo
      </NockerlMessage>
    </>
  ),
};

/** Twice as large, as for somebody who has set their browser to 200 %. Nothing may be cut off. */
const messageLarge: Scene = {
  name: 'message-large',
  widths: [411],
  on: 'chat',
  show: () => (
    <div style={{ zoom: 2 }}>
      <NockerlMessage from="user" status="notSent" statusText="Not sent: no connection" actions={[RETRY, DISCARD]}>
        Cap the retry count at 3.
      </NockerlMessage>
      <NockerlMessage from="agent" onCopy={() => {}} meta={['10:26 AM', 'Large 2.1', '1m 12s']}>
        See com.dizyx.nockerl.design.components.NockerlMessage
      </NockerlMessage>
    </div>
  ),
};

const book = <NockerlIcon path="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />;
const terminal = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
/** What comes from somewhere else. A text is cut after three lines: with dots, or with an end that fades where no browser can put dots. */
const messageOthers: Scene = {
  name: 'message-others',
  widths: [411, 850],
  on: 'chat',
  show: () => {
    const releases = { name: 'Releases', of: 'Bookshop', icon: book, onOpen: () => {} };
    return (
      <>
        <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>
          Tell me when the new version is out. {LONG}
        </NockerlMessage>
        <NockerlMessage from="agent" onCopy={() => {}} meta={['10:26 AM', 'Large 2.1', '4s']}>
          I look at it every ten minutes.
        </NockerlMessage>
        <NockerlMessage from="other" sender={releases} onCopy={() => {}} meta={['10:31 AM']}>
          <p>Version 2.4 is out.</p>
          <p>{LONG}</p>
        </NockerlMessage>
        <NockerlMessage from="other" sender={releases} position="first">
          Version 2.5 comes on Friday.
        </NockerlMessage>
        <NockerlMessage from="other" sender={releases} position="middle">
          {LONG}
        </NockerlMessage>
        <NockerlMessage from="other" sender={releases} position="last" meta={['10:33 AM']}>
          And 2.6 a week later.
        </NockerlMessage>
        <NockerlMessage from="other" sender={{ name: 'A script', icon: terminal }} waits="whenDone" onWaitsChange={() => {}}>
          <NockerlProse>
            <p>Three things are left:</p>
            <ul>
              <li>the prices of the used books</li>
              <li>
                the pictures for the <strong>first</strong> page, which are still the ones of last winter, and nobody has said which ones come next
              </li>
              <li>the opening hours</li>
              <li>the page about the shop</li>
            </ul>
          </NockerlProse>
        </NockerlMessage>
        <NockerlMessage from="other" sender={{ name: 'Orders', of: 'Bookshop', onOpen: () => {} }}>
          <NockerlProse>
            <NockerlProseTable>
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Sold</th>
                </tr>
              </thead>
              <tbody>
                {['The Long Winter', 'A Walk in the Hills', 'Bread at Home', 'Small Gardens'].map((title, i) => (
                  <tr key={title}>
                    <td>{title}</td>
                    <td>{40 - 7 * i}</td>
                  </tr>
                ))}
              </tbody>
            </NockerlProseTable>
          </NockerlProse>
        </NockerlMessage>
        <NockerlMessage from="other" sender={{ name: 'Tests', href: '#tests' }} selected>
          <NockerlCodeBlock filename="Output" code={OUTPUT} maxLines={12} />
        </NockerlMessage>
        <NockerlMessage from="other" sender={{ name: 'Everything about the shelves and the boxes', of: 'Bookshop in the old town', icon: book, onOpen: () => {} }} media={<div style={{ width: 160, height: 90, borderRadius: 12, background: 'var(--color-accent-tertiary)' }} />}>
          With a photo
        </NockerlMessage>
        <NockerlSystemLine text="Timer" icon={clock} line="Look whether the version is out" time="10:41 AM" />
      </>
    );
  },
};

const compact = <NockerlIcon path="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />;
const systemLine: Scene = {
  name: 'system-line',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="agent">All 48 tests pass again.</NockerlMessage>
      <NockerlSystemLine text="Context compacted" icon={compact} />
      <NockerlSystemLine text="Without a sign" />
      <NockerlSystemLine
        text="Words that need more room than a folded phone has. They break, and the lines at both sides stay"
        icon={compact}
      />
      <NockerlMessage from="user">Then commit it.</NockerlMessage>
    </>
  ),
};

const clock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);
const ASK = 'Look whether the tests on main are done, and go on with the list.';
const POINTS = Array.from({ length: 40 }, (_, i) => `${i + 1}. What is still missing on the page about lists`).join('\n');
/** The line with more to say: closed, with nothing to open, with a state, and open. On a phone its words are cut off, and in the tablet they have room. */
const systemLineOpens: Scene = {
  name: 'system-line-opens',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <>
      <NockerlSystemLine text="Context compacted" icon={compact} line="Earlier conversation summarized" time="3:12 PM" fullText={POINTS} />
      <NockerlSystemLine text="Check-in" icon={clock} line={ASK} time="3:30 PM" />
      <NockerlSystemLine text="Check-in" icon={clock} line="Look at the tests" time="3:30 PM" />
      <NockerlSystemLine text="Session resumed" time="3:31 PM" />
      <NockerlSystemLine text="Check-in" icon={clock} line="Look at the tests" />
      <NockerlSystemLine text="Job done" status="done" line="Run all tests: 48 passed" time="3:35 PM" fullText="48 passed" />
      <NockerlSystemLine text="Job failed" status="failed" line="Write down the times for the lamps" time="3:36 PM" fullText="The file is open in another session." />
      <NockerlSystemLine text="Job runs" status="running" line="Look at the weather of the week" time="4m 12s" />
      <NockerlSystemLine text="Check-in" icon={clock} line={ASK} time="3:40 PM" fullText={`${ASK}\n\nWhen something is red, say which test it is.\n    Change nothing\u200b before you have answered.`} onCopy={nothing} defaultExpanded />
      <NockerlSystemLine text="From another session, with a name that is too long for a folded phone" line={ASK} time="3:41 PM" defaultExpanded>
        <NockerlSurface variant="panel" level={1} style={{ padding: 12 }}>
          Any other part
        </NockerlSurface>
      </NockerlSystemLine>
      <NockerlSystemLine text="Context compacted" icon={compact} line="Forty points" time="3:45 PM" fullText={POINTS} onCopy={nothing} defaultExpanded />
      <NockerlMessage from="user">Then commit it.</NockerlMessage>
    </>
  ),
};

const KOTLIN = `suspend fun reconnect(attempt: Int) {
  delay(nextDelay(attempt)) // at most 30 s
}`;
const TYPESCRIPT = `import { nextDelay } from './backoff';

export async function reconnect(attempt: number) {
  await sleep(nextDelay(attempt)); // at most 30 s, and a little randomness, so that not every client comes back at once
  if (attempt > 12) throw new Error('The gateway does not answer');
}`;
const OUTPUT = Array.from({ length: 214 }, (_, i) => (i === 0 ? '> Task :app:testDebugUnitTest' : `${i} tests completed`)).join('\n');
const COMMAND = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.chat.*" --no-daemon --stacktrace';
const PATH = 'packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/NockerlMessage.kt';

const code: Scene = {
  name: 'code',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent" onCopy={() => {}} meta={['10:26 AM']}>
      <p>{LONG}</p>
      <NockerlCodeBlock filename="SseClient.kt" language="Kotlin" code={KOTLIN} />
      <NockerlCodeBlock filename="Output" code={OUTPUT} maxLines={2} />
      <NockerlCodeBlock filename="Command" code={COMMAND} wrap />
    </NockerlMessage>
  ),
};

const codeKinds: Scene = {
  name: 'code-kinds',
  widths: [560],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlCodeBlock filename={PATH} language="TypeScript" code={TYPESCRIPT} showLineNumbers highlightLines={[4]} />
      <NockerlCodeBlock language="TypeScript" code={TYPESCRIPT} showLineNumbers firstLine={97} highlightLines={[100]} wrap />
      <NockerlCodeBlock code="bun add @dizyx/nockerl-react" />
      <NockerlCodeBlock code={codeColors(TYPESCRIPT, 'typescript')(Infinity)} highlightLines={[4]} />
      <NockerlCodeBlock filename="Output" code={OUTPUT.split('\n').slice(0, 4).join('\n')} maxLines={2} expanded />
      <NockerlCodeBlock filename="Result" tone="error" code={'e: Backoff.kt:14:18 unresolved reference: Random\nBUILD FAILED in 3s'} />
      <NockerlCodeBlock size="slim" filename="Input" code={'{\n  "pattern": "localStorage"\n}'} />
      <NockerlCodeBlock size="slim" filename="Result" language="TypeScript" code={TYPESCRIPT} showLineNumbers highlightLines={[4]} maxLines={5} />
      <NockerlCodeBlock size="slim" code={COMMAND} wrap />
      <NockerlCodeBlock size="slim" filename="Result" tone="error" code="No such file: src/lib/unit.ts" />
    </NockerlMessage>
  ),
};

/** A whole file, in a place that is lower than the file. It begins at the line that it is about. */
const codePage: Scene = {
  name: 'code-page',
  widths: [411, 850],
  show: () => (
    <div style={{ height: 330 }}>
      <NockerlCodeBlock size="page" filename="reconnect.ts" code={Array(8).fill(TYPESCRIPT).join('\n')} showLineNumbers highlightLines={[40]} />
    </div>
  ),
};

/** The first example of each language. The colors stand in the file below each line. */
const LANGUAGES = new Map<string, string>();
for (const example of EXAMPLES.split(/^== /m).slice(1)) {
  const [title, ...lines] = example.trimEnd().split('\n');
  const language = title!.split(':')[0]!;
  if (!LANGUAGES.has(language)) LANGUAGES.set(language, lines.filter((_, i) => i % 2 === 0).join('\n'));
}
const codeLanguages: Scene = {
  name: 'code-languages',
  widths: [1100],
  show: () => (
    <div style={{ columns: 2, columnGap: 20 }}>
      {[...LANGUAGES].map(([language, text]) => (
        <NockerlCodeBlock key={language} language={language} code={text} style={{ breakInside: 'avoid', marginBottom: 20 }} />
      ))}
    </div>
  ),
};

/** What a command prints. Its lines and signs come from other fonts, and still everything stands in its column. */
const PRINTED = `┌──────────────┬───────┬────────┐
│ test         │ time  │ result │
├──────────────┼───────┼────────┤
│ waits 30 s   │ 12 ms │ ✓      │
│ Größe        │ 3 ms  │ ✅     │
│ ⚡ fast      │ 1 ms  │ ⚠️ new │
└──────────────┴───────┴────────┘

src                      3 files
├── net                  2 files
│   ├── wait.ts           1.2 kB
│   └── send.ts           0.8 kB
└── index.ts              0.3 kB

build  ████████████░░░░░░   66 %`;
const codePrinted: Scene = {
  name: 'code-printed',
  widths: [411],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlCodeBlock filename="Output" code={PRINTED} />
      <NockerlCodeBlock size="slim" code={PRINTED} wrap maxLines={7} />
    </NockerlMessage>
  ),
};

const codeLarge: Scene = {
  name: 'code-large',
  widths: [411],
  on: 'chat',
  show: () => (
    <div style={{ zoom: 2 }}>
      <NockerlMessage from="agent">
        <NockerlCodeBlock filename="Backoff.kt" language="Kotlin" code={KOTLIN} maxLines={2} />
        <NockerlCodeBlock size="slim" filename="Command" code={COMMAND} wrap />
      </NockerlMessage>
    </div>
  ),
};

/** Everything that a parser makes. */
const Text = () => (
  <>
    <h1>The title</h1>
    <p>
      A paragraph with <strong>strong</strong>, <em>slanted</em> and <del>deleted</del> words, <a href="#link">a link</a> and <code>code in a line</code>. A long
      one breaks: <code>{PATH}</code>
    </p>
    <h2>A second heading</h2>
    <h3>and a third one right below it</h3>
    <ul>
      <li>One point</li>
      <li>
        A list in a list
        <ul>
          <li>with a point that needs more than one row, because it has a lot to say about very little</li>
        </ul>
      </li>
      <li>
        <p>A point with two paragraphs.</p>
        <p>This is the second one.</p>
      </li>
    </ul>
    <ol start={9}>
      <li>The ninth</li>
      <li>The tenth, which needs more than one row, too, so that you see where the second one begins</li>
    </ol>
    <h4>What is left</h4>
    <ul>
      <li>
        <input type="checkbox" checked disabled readOnly /> Done, with <code>code</code> in it
      </li>
      <li>
        <input type="checkbox" disabled readOnly /> Still to do
      </li>
    </ul>
    <blockquote>
      <p>A quote with <a href="#link">a link</a>.</p>
      <p>And its second paragraph.</p>
    </blockquote>
    <NockerlCodeBlock language="Kotlin" code={KOTLIN} />
    <NockerlProseTable>
      <thead>
        <tr>
          <th>File</th>
          <th align="right">Lines</th>
          <th>What</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <code>backoff.ts</code>
          </td>
          <td align="right">12</td>
          <td>
            The <strong>cap</strong>, and <a href="#link">why</a>
          </td>
        </tr>
        <tr>
          <td>
            <code>reconnect.ts</code>
          </td>
          <td align="right">214</td>
          <td>Uses it</td>
        </tr>
      </tbody>
    </NockerlProseTable>
    <h5>A small heading</h5>
    <p>Text below it.</p>
    <hr />
    <p>The end.</p>
  </>
);

const prose: Scene = {
  name: 'prose',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <Text />
      </NockerlProse>
    </NockerlMessage>
  ),
};

/** Every heading that a reply can have, right below another one, and with something in it. */
const proseHeadings: Scene = {
  name: 'prose-headings',
  widths: [411],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <p>The login works again.</p>
        <h1>The whole report</h1>
        <h2>What was wrong</h2>
        <p>The app asked for a new token too early.</p>
        <h3>In the app</h3>
        <p>The wait between two tries grew without a limit.</p>
        <h4>Only on the phone</h4>
        <p>It never woke up.</p>
        <h2>
          <a href="#link">The notes</a>, <strong>twice</strong> and in <code>login.md</code>
        </h2>
        <h3>
          1. <a href="#link">A pull request</a>, <strong>stressed</strong> and <code>reconnect.ts</code>
        </h3>
        <p>A long heading breaks, and its lines stand close together:</p>
        <h2>What is still left to do before the next release goes out</h2>
        <h5>Small</h5>
        <p>Words.</p>
        <h6>Smaller</h6>
        <p>The end.</p>
      </NockerlProse>
    </NockerlMessage>
  ),
};

const prosePage: Scene = {
  name: 'prose-page',
  widths: [720],
  show: () => (
    <NockerlProse>
      <Text />
    </NockerlProse>
  ),
};

/** A whole page to read. On the narrow one, the letters in a table are smaller. */
const proseRead: Scene = {
  name: 'prose-read',
  widths: [411, 760],
  show: () => (
    <NockerlProse density="page">
      <Text />
      <h5>Small</h5>
      <p>The end.</p>
    </NockerlProse>
  ),
};

const install = <NockerlCodeBlock language="bash" code="bun install --frozen-lockfile" />;
const files = (
  <NockerlProseTable>
    <tbody>
      <tr>
        <td>
          <code>backoff.ts</code>
        </td>
        <td>12 lines</td>
      </tr>
    </tbody>
  </NockerlProseTable>
);

/** Boxes in a list and in a quote. Without empty lines between its points, a list has its words right inside of the point. */
const BoxesInText = () => (
  <>
    <ol>
      <li>Install the packages:{install}</li>
      <li>
        <p>Start it:</p>
        {install}
        <p>Then open the page.</p>
      </li>
      <li>These are the files:{files}</li>
      <li>
        And a quote:
        <blockquote>
          <p>It is enough.</p>
        </blockquote>
      </li>
      <li>
        Two points in a point:
        <ul>
          <li>one, with a box below it{install}</li>
          <li>two</li>
        </ul>
      </li>
    </ol>
    <blockquote>
      <p>Somebody wrote:</p>
      {install}
      {files}
    </blockquote>
    <blockquote>{install}</blockquote>
  </>
);

/** Text of the user, boxes inside of a list and a quote, and a parser that gives only HTML, so that nothing of ours is in the table and in the code. */
const proseKinds: Scene = {
  name: 'prose-kinds',
  widths: [560],
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="user">
        <NockerlProse density="compact">
          <p>
            Do <strong>this</strong> with <code>bun test</code>, see <a href="#link">the guide</a>:
          </p>
          <ul>
            <li>one</li>
            <li>
              <input type="checkbox" checked disabled readOnly /> two
            </li>
          </ul>
          <blockquote>As it is written there.</blockquote>
        </NockerlProse>
      </NockerlMessage>
      <NockerlMessage from="agent">
        <NockerlProse density="compact">
          <BoxesInText />
        </NockerlProse>
      </NockerlMessage>
      <NockerlMessage from="agent">
        <NockerlProse density="compact">
          <pre>
            <code>{'bun run harness\nbun run check:examples tsx && bun run check:links && bun run pictures && bun run pictures:browser'}</code>
          </pre>
          <table>
            <tbody>
              <tr>
                <th>Try</th>
                <th>Wait</th>
              </tr>
              <tr>
                <td>1</td>
                <td>1 second</td>
              </tr>
            </tbody>
          </table>
          <NockerlSurface variant="panel" level={1} style={{ padding: 12 }}>
            <h3 className="own">A card of ours keeps its own heading</h3>
          </NockerlSurface>
        </NockerlProse>
      </NockerlMessage>
    </>
  ),
};

/** A reply without a single word: before its first one, in a run of messages, and when it has ended without any. */
const messageFirstWord: Scene = {
  name: 'message-first-word',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="user" status="sent" meta={['3:18 PM']}>
        Do all tests pass?
      </NockerlMessage>
      <NockerlMessage from="agent" status="working" meta={['4s']} />
      <NockerlMessage from="agent" position="first">
        I look into it.
      </NockerlMessage>
      <NockerlMessage from="agent" position="last" status="working" />
      <NockerlMessage from="user" status="sent">
        And now?
      </NockerlMessage>
      <NockerlMessage from="agent" status="stopped" meta={['2s']} />
      <NockerlMessage from="user" status="sent">
        Once more
      </NockerlMessage>
      <NockerlMessage from="agent" status="failed" statusText="Reply failed: the gateway closed the connection" actions={[RETRY]} />
    </>
  ),
};

/** Sent while a reply is written: at the next step, when that is done, and right now. And what an app can say and add, and one that waits for something else. */
const messageWaits: Scene = {
  name: 'message-waits',
  widths: [411],
  on: 'chat',
  show: () => (
    <>
      <NockerlMessage from="agent" status="working">
        I look at the three places where the storage is used, and then
      </NockerlMessage>
      {(['nextStep', 'whenDone', 'now'] as const).map((when) => (
        <NockerlMessage key={when} from="user" waits={when} onWaitsChange={() => {}}>
          Leave the login alone
        </NockerlMessage>
      ))}
      <NockerlMessage from="user" waits="whenDone" meta={['3:20 PM']}>
        An app that lets nobody choose
      </NockerlMessage>
      <NockerlMessage from="user" waits="nextStep" onWaitsChange={() => {}} meta={['3:20 PM']} actions={[DISCARD]}>
        With a time and an action of the app
      </NockerlMessage>
      <NockerlMessage from="user" waits="nextStep" waitsReason="subagents still work" onWaitsChange={() => {}} meta={['3:20 PM']}>
        It could not be read right now
      </NockerlMessage>
      <NockerlMessage from="user" waits="nextStep" onWaitsChange={() => {}} onTakeBack={() => {}} meta={['3:20 PM']}>
        One that can be taken back
      </NockerlMessage>
      <NockerlMessage from="user" waits="nextStep" waitsUntil="Sunday, 11 PM" onWaitsChange={() => {}} onTakeBack={() => {}} meta={['3:20 PM']}>
        One that waits for a moment
      </NockerlMessage>
      <div style={{ width: 210, marginLeft: 'auto' }}>
        <NockerlMessage from="user" waits="nextStep" onWaitsChange={() => {}} meta={['3:20 PM']}>
          With little room, the line breaks
        </NockerlMessage>
      </div>
    </>
  ),
};

const PHONE_SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1163" height="2546"><rect width="1163" height="2546" fill="#181b20"/><rect x="72" y="120" width="520" height="72" rx="18" fill="#0cc0df" opacity=".4"/><rect x="72" y="256" width="1019" height="960" rx="48" fill="#272c35"/><rect x="72" y="1280" width="1019" height="1140" rx="48" fill="#272c35"/><polygon points="180,2300 420,1760 660,2300" fill="#0cc0df" opacity=".35"/><polygon points="480,2300 760,1620 1000,2300" fill="#9ca3af" opacity=".4"/></svg>')}`;

/** A picture of a phone in a reply: at most 70 % of the window high, in the middle on a line of its own. */
const prosePicture: Scene = {
  name: 'prose-picture',
  widths: [411, 850],
  high: 800,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent" onCopy={nothing} meta={['4:12 PM', 'Large 2.1', '8s']}>
      <NockerlProse density="compact">
        <p>
          Here it is. The beds stand at the top, and the weather below them.
          <br />
          <NockerlProsePicture src={PHONE_SVG} alt="The garden screen" />
          <br />
          The water for tomorrow is planned already. Shall I send the list to everybody?
        </p>
      </NockerlProse>
    </NockerlMessage>
  ),
};

export const CHAT: Scene[] = [message, messageStates, messageOthers, messageFirstWord, messageWaits, messageLarge, systemLine, systemLineOpens, code, codeKinds, codePage, codeLanguages, codePrinted, codeLarge, prose, proseHeadings, prosePage, proseRead, proseKinds, prosePicture];
