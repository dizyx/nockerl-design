/**
 * scenes-diff.tsx: the scenes with what has changed in a file. scenes.tsx has all others, and says what a scene is.
 */
import { SCREENS, type Scene } from './scene';
import { NockerlDiff, NockerlIcon, NockerlMessage, NockerlToolCard, type NockerlDiffLine } from '../packages/react/src/index';

const PATH = 'app/src/main/kotlin/com/nockerl/app/net/Backoff.kt';
const BEFORE = `package com.nockerl.app.net

/** Exponential backoff for SSE reconnects. */
fun nextDelay(attempt: Int): Long {
    val base = minOf(15_000L, 1_000L shl attempt)
    return base
}

fun shouldRetry(code: Int): Boolean = code in 500..599
`;
const AFTER = `package com.nockerl.app.net

import kotlin.random.Random

/** Exponential backoff for SSE reconnects, capped + jittered. */
fun nextDelay(attempt: Int): Long {
    val base = minOf(30_000L, 1_000L shl attempt)
    return base + Random.nextLong(250)
}

fun shouldRetry(code: Int): Boolean = code in 500..599
`;
const STREAM = `import { Hono } from 'hono';

const app = new Hono();

app.get('/stream', (c) => {
  const id = c.req.query('label');
  const since = Number(c.req.query('since') ?? 0);
  return streamSSE(c, async (sse) => {
    for await (const ev of bus.subscribe(id, since)) {
      await sse.writeSSE({ data: JSON.stringify(ev) });
    }
  });
});

export default app;
`;
const STREAM_AFTER = STREAM.replace('{ data:', '{ event: ev.type, data:');
const LOG = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`);

/** As it comes in a reply: a whole file, and what a tool has changed in another one. A tap on the name opens the file. */
const diff: Scene = {
  name: 'diff',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlDiff path={PATH} onOpen={() => {}} language="kotlin" before={BEFORE} after={AFTER} />
      <NockerlToolCard icon={<NockerlIcon path="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6L7 20.7a2 2 0 0 0 .8-.5zM15 5l4 4" />} name="Edit" line="stream.ts" status="done" time="0.1s" defaultExpanded>
        <NockerlDiff path="src/gateway/stream.ts" onOpen={() => {}} showLineNumbers={false} wrap before="      await sse.writeSSE({ data: JSON.stringify(ev) });" after="      await sse.writeSSE({ event: ev.type, data: JSON.stringify(ev) });" />
      </NockerlToolCard>
    </NockerlMessage>
  ),
};

/** Two halves side by side, where there is room for them. */
const diffSplit: Scene = {
  name: 'diff-split',
  widths: [411, 850, 1280],
  show: () => (
    <div className="column">
      <NockerlDiff view="split" path={PATH} before={BEFORE} after={AFTER} />
      <NockerlDiff view="split" path="src/gateway/stream.ts" language="TypeScript" before={STREAM} after={STREAM_AFTER} />
    </div>
  ),
};

const PATCH: NockerlDiffLine[] = [
  { kind: 'same', text: 'const wait = 1000;', before: 118, after: 118 },
  { kind: 'removed', text: 'await sleep(wait);' },
  { kind: 'added', text: 'await sleep(Math.min(wait, 30_000));' },
  { kind: 'same', text: 'return next();', before: 1204, after: 1204 },
  { kind: 'added', text: '// The server needs its rest.' },
];

/** A new file and one that is gone, a patch with two places, a long one, and where only the ends of the lines are different. */
const diffKinds: Scene = {
  name: 'diff-kinds',
  widths: [850],
  show: () => (
    <div className="grid">
      <div className="column">
        <NockerlDiff path="notes.md" isNew after={'# Notes\n\nCap the wait.\n'} />
        <NockerlDiff path="old.md" before={'# Old\n'} />
        <NockerlDiff path="src/net/reconnect.ts" lines={PATCH} />
        <NockerlDiff size="slim" path="src/net/reconnect.ts" onOpen={() => {}} language="TypeScript" lines={PATCH} />
      </div>
      <div className="column">
        <NockerlDiff path="run.log" before={LOG.join('\n')} after={LOG.map((line, i) => (i === 10 || i === 25 ? `${line}, late` : line)).join('\n')} />
        <NockerlDiff path="install.sh" showLineNumbers={false} before={LOG.join('\n')} after={LOG.map((line) => `${line}.`).join('\n')} maxLines={4} />
        <NockerlDiff size="slim" path="data.csv" before={'a,b\r\n1,2\r\n'} after={'a,b\n1,2\n'} />
        <NockerlDiff size="slim" path="big.json" before="" after={'0,\n'.repeat(5001)} maxLines={2} />
      </div>
    </div>
  ),
};

export const DIFFS: Scene[] = [diff, diffSplit, diffKinds];
