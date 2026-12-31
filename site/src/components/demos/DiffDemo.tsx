/**
 * DiffDemo: NockerlDiff with a whole file, with lines that fold up, and in the card of a tool. A tap on the name of a file opens it. Every diff on the
 * page is the published part.
 */
import { useState } from 'react';
import { NockerlDiff, NockerlFileViewer, NockerlSegmentedControl, NockerlToolCard, type NockerlDiffProps, type NockerlFile } from '@dizyx/nockerl-react';
import { PencilIcon } from './_toolIcons';

const STYLES = `
.nk-dfd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-dfd__sec { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-dfd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0; }
`;

const BACKOFF = `package com.nockerl.app.net

/** Exponential backoff for SSE reconnects. */
fun nextDelay(attempt: Int): Long {
    val base = minOf(15_000L, 1_000L shl attempt)
    return base
}

fun shouldRetry(code: Int): Boolean = code in 500..599
`;
const BACKOFF_NOW = `package com.nockerl.app.net

import kotlin.random.Random

/** Exponential backoff for SSE reconnects, capped + jittered. */
fun nextDelay(attempt: Int): Long {
    val base = minOf(30_000L, 1_000L shl attempt)
    return base + Random.nextLong(250)
}

fun shouldRetry(code: Int): Boolean = code in 500..599
`;
const WRITE = '      await sse.writeSSE({ data: JSON.stringify(ev) });';
const WRITE_NOW = '      await sse.writeSSE({ event: ev.type, data: JSON.stringify(ev) });';
const STREAM = `import { Hono } from 'hono';

const app = new Hono();

app.get('/stream', (c) => {
  const id = c.req.query('label');
  const since = Number(c.req.query('since') ?? 0);
  return streamSSE(c, async (sse) => {
    for await (const ev of bus.subscribe(id, since)) {
${WRITE}
    }
  });
});

app.get('/health', (c) => c.json({ ok: true }));

export default app;
`;
const STREAM_NOW = STREAM.replace(WRITE, WRITE_NOW);

export default function DiffDemo() {
  const [view, setView] = useState<NonNullable<NockerlDiffProps['view']>>('unified');
  const [open, setOpen] = useState<{ file: NockerlFile; from: HTMLElement }>();
  /** The new text of a file, in a window that grows out of its name. */
  const opens = (path: string, text: string) => (from: HTMLElement): void => setOpen({ file: { path, content: { kind: 'text', text } }, from });
  return (
    <div className="nk-dfd">
      <style>{STYLES}</style>

      <section className="nk-dfd__sec">
        <p className="nk-dfd__lbl">A whole file</p>
        <NockerlSegmentedControl
          label="How the old and the new text stand"
          size="sm"
          segments={[
            { value: 'unified', label: 'Unified' },
            { value: 'split', label: 'Split' },
          ]}
          value={view}
          onChange={(next) => setView(next as typeof view)}
        />
        <NockerlDiff path="app/net/Backoff.kt" onOpen={opens('app/net/Backoff.kt', BACKOFF_NOW)} language="kotlin" before={BACKOFF} after={BACKOFF_NOW} view={view} />
      </section>

      <section className="nk-dfd__sec">
        <p className="nk-dfd__lbl">What is far from a change folds up</p>
        <NockerlDiff path="src/gateway/stream.ts" onOpen={opens('src/gateway/stream.ts', STREAM_NOW)} language="TypeScript" before={STREAM} after={STREAM_NOW} view={view} />
      </section>

      <section className="nk-dfd__sec">
        <p className="nk-dfd__lbl">In the card of a tool</p>
        <NockerlToolCard icon={PencilIcon} name="Edit" line="stream.ts" status="done" time="0.1s" defaultExpanded>
          <NockerlDiff path="stream.ts" onOpen={opens('src/gateway/stream.ts', STREAM_NOW)} before={WRITE} after={WRITE_NOW} showLineNumbers={false} wrap />
        </NockerlToolCard>
      </section>
      <NockerlFileViewer file={open?.file} from={open?.from} onDismiss={() => setOpen(undefined)} />
    </div>
  );
}
