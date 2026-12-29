/**
 * scenes-tools.tsx: the scenes with the cards for tools. scenes.tsx has all others, and says what a scene is.
 */
import type { ReactNode } from 'react';
import { SCREENS, type Scene } from './scene';
import { NockerlAvatar, NockerlBadge, NockerlCodeBlock, NockerlIcon, NockerlKeyValue, NockerlLink, NockerlMessage, NockerlProse, NockerlSurface, NockerlThinking, NockerlToolCard, type NockerlToolStatus } from '../packages/react/src/index';

const drawing = (path: string, more?: ReactNode) => (
  <NockerlIcon>
    {more}
    <path d={path} />
  </NockerlIcon>
);
const terminal = drawing('M12 19h8M4 17l6-6-6-6');
const file = drawing('M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6M10 9H8M16 13H8M16 17H8');
const globe = drawing('M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20', <circle cx="12" cy="12" r="10" />);
const clock = drawing('M12 6v6l4 2', <circle cx="12" cy="12" r="10" />);
const star = drawing('M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z');

const nothing = (): void => {};
const COMMAND = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.chat.*" --no-daemon --stacktrace';
const SCRIPT = 'cd packages/react\nbun run build\nbun test --only-failures';
const OUTPUT = '> Task :app:compileDebugKotlin\n> Task :app:testDebugUnitTest';
const output = <NockerlCodeBlock filename="Output" code={OUTPUT} wrap />;
const LINK = { text: 'nockerl.ai/docs/getting-started/installation#what-you-need-before-you-start', href: 'https://nockerl.ai/docs' };

/** Cards between the paragraphs of a text, as they come from an agent. */
const tools: Scene = {
  name: 'tools',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent" status="working" meta={['1m 12s']}>
      <NockerlProse density="compact">
        <p>I look at the reconnect loop first, and then I run the tests.</p>
        <NockerlToolCard icon={file} name="Read" line="src/net/reconnect.ts" labels={['lines 1 to 40']} status="done" time="0.4s">
          {output}
        </NockerlToolCard>
        <NockerlToolCard icon={globe} name="Fetch" secondLine={LINK} status="done" time="1.2s" />
        <NockerlToolCard icon={clock} name="Wake-up" labels={['in 10 min', 'once', 'on this server']} secondLine="to look at the build again" status="done" />
        <p>The tests need some time.</p>
        <NockerlToolCard icon={terminal} name="Bash" line={COMMAND} fullText={COMMAND} status="running" time="48s" />
        <NockerlToolCard icon={terminal} name="Bash" line="rm -r build site/dist packages/react/dist" status="needsAnswer" defaultExpanded />
      </NockerlProse>
    </NockerlMessage>
  ),
};

const STATUSES: NockerlToolStatus[] = ['waiting', 'running', 'done', 'failed', 'stopped', 'needsAnswer', 'denied', 'unknown'];

/** Every status without and with something inside, and what a card can have inside. */
const toolKinds: Scene = {
  name: 'tool-kinds',
  widths: [850],
  show: () => (
    <div className="grid">
      <div className="column">
        {STATUSES.map((status, i) => (
          <NockerlToolCard key={status} icon={terminal} name="Bash" line="bun test" status={status} {...(i > 0 && i < 5 && { time: `${i}.0s` })}>
            {i % 2 === 1 && output}
          </NockerlToolCard>
        ))}
      </div>
      <div className="column">
        <NockerlToolCard icon={terminal} name="Bash" line="cd packages/react && bun run build && bun test" fullText={SCRIPT} status="failed" time="3.0s" defaultExpanded>
          {output}
        </NockerlToolCard>
        <NockerlToolCard icon={globe} name="Fetch" secondLine={LINK} status="done" defaultExpanded />
        <NockerlToolCard icon={star} name="mcp__nockerl__nockerl_list_all_models_of_a_provider" labels={['every provider that this server knows']} status="done" time="0.8s" defaultExpanded />
        <NockerlToolCard icon={globe} name="Web research" labels={['3 rounds']} secondLine="Which Node does Astro 7 need?" status="done" time="41s" defaultExpanded>
          <NockerlProse density="compact">
            <p>
              Astro 7 needs Node 22.23.4 or newer. <strong>Older ones</strong> stop the build with a clear message.
            </p>
            <h2>Where it says so</h2>
            <ul>
              <li>
                <a href="#astro">docs.astro.build</a>
              </li>
              <li>
                In <code>package.json</code>
              </li>
              <li>
                In <code>site/package.json</code>, too
              </li>
            </ul>
          </NockerlProse>
        </NockerlToolCard>
        <NockerlToolCard icon={terminal} name="Bash" line="bun run deploy" status="stopped" statusText="Stopped by the server, because it needed too long" />
      </div>
    </div>
  ),
};

const toolLarge: Scene = {
  name: 'tool-large',
  widths: [411],
  on: 'chat',
  show: () => (
    <div style={{ zoom: 2 }}>
      <NockerlMessage from="agent">
        <NockerlToolCard icon={terminal} name="Bash" line="rm -r build" status="needsAnswer" defaultExpanded>
          {output}
        </NockerlToolCard>
        <NockerlToolCard icon={file} name="Read" line="a.ts" status="done" />
      </NockerlMessage>
    </div>
  ),
};

const PROMPT =
  'Find every place in the web app that reads or writes localStorage. Say for each one which key it uses, whether a full storage is caught, and what happens in a private window. Do not change anything. When you are done, give me a list with the file, the line and one sentence each, and say which of them you would repair first and why.';

/** What two tools were given: a path, texts with many lines, a long one, a number, a switch, and nothing at all. */
const values: Scene = {
  name: 'values',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlToolCard icon={file} name="Edit" line="src/net/reconnect.ts" status="done" time="0.1s" defaultExpanded>
        <NockerlKeyValue
          size="compact"
          items={[
            { label: 'file_path', value: '/home/patrick/projects/dashboard/packages/web/src/net/reconnect.ts', mono: true },
            { label: 'old_string', value: 'const wait = 1000;\nawait sleep(wait);' },
            { label: 'new_string', value: 'const wait = Math.min(\n  30_000,\n  1000 * 2 ** attempt,\n);\nawait sleep(wait);\nattempt += 1;' },
            { label: 'replace_all', value: false },
          ]}
        />
      </NockerlToolCard>
      <NockerlToolCard icon={star} name="Agent" status="running" time="12s" defaultExpanded>
        <NockerlKeyValue
          size="compact"
          items={[
            { label: 'description', value: 'Find all uses of the storage' },
            { label: 'prompt', value: PROMPT },
            { label: 'timeout_ms', value: 600000, mono: true },
            { label: 'dangerouslyDisableSandbox', value: true },
            { label: 'model' },
          ]}
        />
      </NockerlToolCard>
    </NockerlMessage>
  ),
};

/** The facts of a session on a surface of their own, and the same ones where there is little room. The mouse is on the third one, which can be copied. */
const valueKinds: Scene = {
  name: 'value-kinds',
  widths: [850],
  mouse: '.nk-kv__fact:nth-child(3)',
  show: () => {
    const items = [
      { label: 'Status', value: <NockerlBadge label="Running" tone="success" /> },
      { label: 'Model', value: 'Large 2.1' },
      { label: 'Session', value: 'sess_3kPq9veL2mZ', mono: true },
      { label: 'Tokens', value: '128,420 in · 9,310 out', mono: true, copyText: '137730' },
      { label: 'Owner', value: <><NockerlAvatar name="Ada Lovelace" size="xs" /> Ada Lovelace</> },
      { label: 'Repository', value: <NockerlLink href="#repository">dizyx/nockerl-design</NockerlLink> },
      { label: 'Last question', value: PROMPT },
      { label: 'Domains', value: ['docs.astro.build', 'nodejs.org'] },
      { label: 'Note', value: '' },
      { label: 'Ended' },
    ];
    return (
      <div className="grid">
        <NockerlSurface level={2}>
          <NockerlKeyValue items={items} />
        </NockerlSurface>
        <div className="column">
          <NockerlSurface level={2}>
            <NockerlKeyValue layout="stacked" maxLines={2} items={items.slice(2, 7)} />
          </NockerlSurface>
        </div>
      </div>
    );
  },
};

const THOUGHTS =
  'The wait doubles with every attempt, and nothing stops it. After ten attempts that is seventeen minutes, and nobody waits that long.\n\nI could cap it at 30 seconds. Then the first attempts stay as quick as they are, and the server still gets its rest. Is there a test for it? I look at backoff.test.ts before I change anything.';

const PARSED = (
  <NockerlProse density="compact">
    <p>
      The loop hammers the server because nobody looks at the clock. <strong>Two things</strong> can go wrong:
    </p>
    <ul>
      <li>the wait doubles without an end</li>
      <li>
        every client comes back at once, as in <code>backoff.ts</code>
      </li>
    </ul>
    <p>
      The test only notices the first one. <strong>So I look at both.</strong> This is what is left:
    </p>
    <ul>
      <li>
        <input type="checkbox" checked disabled readOnly /> read the test
      </li>
      <li>
        <input type="checkbox" disabled readOnly /> cap the wait
      </li>
    </ul>
  </NockerlProse>
);

/** What an agent thinks, closed and open, beside a text and a card. One comes from a parser and can be copied, and the last one has nothing to open. */
const thinking: Scene = {
  name: 'thinking',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent" status="working" meta={['14s']}>
      <NockerlThinking detail="12 words" text="The file is short, so I read all of it." />
      <NockerlProse density="compact">
        <p>The reconnect loop never gives up. I look at its test first.</p>
      </NockerlProse>
      <NockerlToolCard icon={file} name="Read" line="src/net/backoff.test.ts" status="done" time="0.4s">
        {output}
      </NockerlToolCard>
      <NockerlThinking label="Reasoning" detail="61 words" text={THOUGHTS} defaultExpanded />
      <NockerlThinking detail="58 words" text={PARSED} onCopy={nothing} defaultExpanded />
      <NockerlThinking />
    </NockerlMessage>
  ),
};

const thinkingLarge: Scene = {
  name: 'thinking-large',
  widths: [411],
  on: 'chat',
  show: () => (
    <div style={{ zoom: 2 }}>
      <NockerlMessage from="agent">
        <NockerlThinking detail="1,204 words" text="Is there a test for it?" defaultExpanded />
      </NockerlMessage>
    </div>
  ),
};

export const TOOLS: Scene[] = [tools, toolKinds, toolLarge, values, valueKinds, thinking, thinkingLarge];
