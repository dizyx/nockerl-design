/**
 * SubagentsDemo: the five parts for subagents, while they run, when they are done, alone, and with everything opened.
 * Every card on the page is the published part.
 */
import { useState, type ReactNode } from 'react';
import {
  NockerlCodeBlock,
  NockerlDiff,
  NockerlKeyValue,
  NockerlProse,
  NockerlProseTable,
  NockerlSubagentCall,
  NockerlSubagentCard,
  NockerlSubagentGroup,
  NockerlSubagentStep,
  NockerlSubagentTool,
  type NockerlSubagentStatus,
} from '@dizyx/nockerl-react';
import { FileIcon, PencilIcon, RefreshIcon, ScissorsIcon, SearchIcon, SquareIcon } from './_toolIcons';

const STYLES = `
.nk-sbd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-sbd__sec { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-sbd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0; }
.nk-sbd__open { align-self: stretch; }
`;

const nothing = (): void => {};
const REFRESH = { label: 'Refresh', icon: RefreshIcon, onClick: nothing };
const LOAD_MORE = { label: 'Load more', onClick: nothing };

const copy = (text: string): Promise<void> => navigator.clipboard.writeText(text);

const TASK = 'Find every place that reads or writes localStorage.\nSay for each one which key it uses.';
const [BEFORE, AFTER] = ['export function save(theme: string) {\n  localStorage.setItem(KEY, theme);\n}\n', 'export function save(theme: string) {\n  write(KEY, theme);\n}\n'];
/** The task, a thought, what it says, and three tools with everything that went in and came out. */
const steps = (
  <>
    <NockerlSubagentStep kind="task" text={TASK} onCopy={() => copy(TASK)} />
    <NockerlSubagentStep kind="thought" text="First the direct calls, then the functions around them." />
    <NockerlSubagentStep kind="said" text="Two files use the storage directly. I look at both." />
    <NockerlSubagentTool name="grep" icon={SearchIcon} input={'{\n  "pattern": "localStorage"\n}'} result="src/lib/theme.ts:12:  localStorage.setItem(KEY, theme);" status="done" />
    <NockerlSubagentTool name="read" icon={FileIcon} input={'{\n  "path": "src/lib/unit.ts"\n}'} result="No such file: src/lib/unit.ts" status="failed" />
    <NockerlSubagentTool name="edit" icon={PencilIcon} input={<NockerlDiff size="slim" path="src/lib/theme.ts" before={BEFORE} after={AFTER} />} status="done" />
  </>
);
/** Steps that were cut off in the middle. */
const cutOff = (
  <>
    <NockerlSubagentStep kind="said" text="Two files use the storage directly. I look at" />
    <NockerlSubagentTool name="read" icon={FileIcon} input={'{\n  "path": "src/lib/theme.ts"\n}'} note="no result recorded" />
    <NockerlSubagentStep kind="state" icon={ScissorsIcon} text="Cut off here: the turn was interrupted, and the text above is its partial output." />
    <NockerlSubagentStep kind="state" icon={SquareIcon} text="Aborted. The parent turn was cancelled." />
  </>
);

/** What the model got, word for word. */
const RECORD = `{
  "model": "coder-small",
  "messages": [
    {
      "role": "user",
      "content": "Find every place that reads or writes localStorage."
    }
  ],
  "temperature": 0.6,
  "reasoning_effort": "low",
  "max_tokens": 8192
}`;
const calls = (
  <>
    <NockerlSubagentCall name="coder-small" line="local · iteration 4" when="2:04:55 PM" facts="first output 700ms · 5.2s so far" status="running" />
    <NockerlSubagentCall name="coder-small" line="local · iteration 3" when="2:03:41 PM" facts="first output 640ms · 8.4s · 12.1k in · 412 out · tool_calls · 2 tool calls: grep, read" status="done" statusText="OK" record={<NockerlCodeBlock size="slim" code={RECORD} language="json" wrap />} recordLabel="What was sent to the model" defaultExpanded>
      <NockerlKeyValue
        size="compact"
        items={[
          { label: 'call', value: 'call-3', mono: true },
          { label: 'caller', value: 'agent', mono: true },
          { label: 'turn', value: 'turn-7 · attempt 1', mono: true },
          { label: 'endpoint', value: '/v1/chat/completions', mono: true },
          { label: 'request', value: '9 messages · 6 tools · 48.2k bytes · ~11.8k prompt tokens', mono: true },
          { label: 'max_tokens', value: '8192 (from registry)', mono: true },
          { label: 'timing', value: 'headers 180ms · first output 640ms · total 8.4s', mono: true },
          { label: 'http', value: 200, mono: true },
          { label: 'response', value: 'tool_calls · 210 chars · 90 reasoning chars', mono: true },
          { label: 'tools emitted', value: 'grep, read', mono: true },
        ]}
      />
      <NockerlProseTable plain label="Settings of this call">
        <thead>
          <tr>
            <th>Setting</th>
            <th>Value</th>
            <th>Wire</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>temperature</td>
            <td>0.6</td>
            <td>sent</td>
            <td>registry-default</td>
          </tr>
          <tr>
            <td>reasoning_effort</td>
            <td>low</td>
            <td>sent</td>
            <td>client</td>
          </tr>
        </tbody>
      </NockerlProseTable>
    </NockerlSubagentCall>
    <NockerlSubagentCall name="coder-small" line="local · iteration 2" when="2:03:00 PM" facts="12.3s" error="The model server closed the connection." status="failed" statusText="Error" />
  </>
);

const failed = <NockerlSubagentStep kind="tool" status="failed" name="bash" line="command: bun test src/lib" />;
const thought = <NockerlSubagentStep kind="thought" text="The theme already has a safe way to write, so I can use the same one here." />;
const going = <NockerlSubagentStep kind="tool" status="running" name="bash" line="command: bun test src/search" />;

/** Three that run. Each can be stopped, and one of them only at the second try. */
function Running() {
  const [state, setState] = useState<Record<string, 'stopping' | 'stopped' | 'goesOn'>>({});
  const stop = (title: string, stubborn: boolean) => {
    const ends = stubborn && state[title] !== 'goesOn' ? 'goesOn' : 'stopped';
    setState((now) => ({ ...now, [title]: 'stopping' }));
    setTimeout(() => setState((now) => ({ ...now, [title]: ends })), 1500);
  };
  const card = (title: string, props: { type: string; model: string; place: string; placeDiffers?: boolean; latest: ReactNode; stepsLabel?: string }) => {
    const gone = state[title] === 'stopped';
    return (
      <NockerlSubagentCard key={title} title={title} {...props} status={gone ? 'stoppedByYou' : 'running'} {...(gone && { time: '42s' })} steps={gone ? cutOff : steps} stepsActions={[REFRESH]} calls={calls} callsActions={[LOAD_MORE, REFRESH]} {...(!gone && { onStop: () => stop(title, props.placeDiffers === true), stopping: state[title] === 'stopping' })} {...(state[title] === 'goesOn' && { stopError: WHY_NOT })} />
    );
  };
  return (
    <NockerlSubagentGroup title="Spawning 3 subagents" label="interactive" facts="42s">
      {card('Find all uses of the storage', { type: 'code-explore', model: 'coder-small', place: 'local', stepsLabel: '3 earlier steps', latest: <>{failed}{thought}{going}</> })}
      {card('Look how other apps keep the last query', { type: 'web-research', model: 'example/writer', place: 'openrouter (not local)', placeDiffers: true, latest: <NockerlSubagentStep kind="state" name="running web_fetch · 4 tools" text="Reading a page about search boxes" /> })}
      {card('Write the tests', { type: 'code-write', model: 'coder-small', place: 'local', latest: <NockerlSubagentStep kind="thought" name="thinking" /> })}
    </NockerlSubagentGroup>
  );
}

const WHY_NOT = 'Could not be stopped. The other side did not answer.';

/** What was asked, and what has come back. The card shows the result with its code, and copies it as text. */
const PROMPT = 'Find every place that reads or writes localStorage.\nSay for each one which key it uses, and whether a full storage is caught.\nDo not change anything.';
const RESULT = 'Two files write to the storage: theme.ts catches a full storage, units.ts does not. The first one has a function for it, which the second one could use as well.\n\nI would move that function to its own file, so that a third one finds it, too.';
const PAGES = 'Most apps keep the query for one visit only. Three of eight keep it for longer, and all of these have a button that clears it. A list of the pages is below, with a picture of each search box and a note about what is good in it and what is not.';

const ENDS: { status: NockerlSubagentStatus; time?: string; error?: string }[] = [
  { status: 'failed', time: '1m 1s', error: 'The model did not answer within 60 s' },
  { status: 'rateLimited', time: '0.9s', error: 'Too many requests, try again in 30 s' },
  { status: 'timedOut', time: '20m 0s', error: 'Stopped after 20 minutes' },
  { status: 'aborted', time: '8.0s', error: 'The parent turn was cancelled' },
  { status: 'stoppedByYou', time: '12s' },
  { status: 'truncated', time: '1m 34s' },
  { status: 'depthGate', error: 'Subagents may not start subagents of their own' },
  { status: 'queued' },
];

/** Opens every row in it, once, so that the page shows what is inside. */
const openRows = (box: HTMLDivElement | null): void => box?.querySelectorAll<HTMLButtonElement>('.nk-opens__all').forEach((row) => row.click());

export default function SubagentsDemo() {
  return (
    <div className="nk-sbd">
      <style>{STYLES}</style>

      <section className="nk-sbd__sec">
        <p className="nk-sbd__lbl">While they run</p>
        <Running />
      </section>

      <section className="nk-sbd__sec">
        <p className="nk-sbd__lbl">When they are done</p>
        <NockerlSubagentGroup title="Spawned 2 subagents" label="research" facts="2m 5s · 12.9k tok">
          <NockerlSubagentCard title="Find all uses of the storage" type="code-explore" model="coder-small" place="local" status="done" time="2m 5s" tokens="8.4k tok" result="Two files write to the storage: theme.ts catches a full storage, units.ts does not. I would follow the first one." steps={steps} stepsActions={[REFRESH]} stepsFact="3 tool calls · 30 words" calls={calls} callsActions={[LOAD_MORE, REFRESH]} />
          <NockerlSubagentCard
            title="Look how other apps keep the last query"
            type="web-research"
            model="example/writer"
            place="openrouter (not local)"
            placeDiffers
            status="done"
            time="48s"
            tokens="4.5k tok"
            result={PAGES}
            onCopy={() => copy(PAGES)}
            trimmed="Output trimmed (24k chars). The steps have the full text."
            steps={steps}
            stepsActions={[REFRESH]}
            stepsFact="4 tool calls · 610 words"
            calls={calls}
            callsActions={[LOAD_MORE, REFRESH]}
          />
        </NockerlSubagentGroup>
      </section>

      <section className="nk-sbd__sec">
        <p className="nk-sbd__lbl">Alone, with its prompt and its result</p>
        <NockerlSubagentCard
          title="Find all uses of the storage"
          type="Explore"
          model="haiku"
          id="b41c7d20"
          status="done"
          time="2m 5s"
          prompt={PROMPT}
          onCopy={(what) => copy(what === 'prompt' ? PROMPT : RESULT)}
          steps={steps}
          stepsActions={[REFRESH]}
          stepsFact="3 tool calls"
          result={
            <NockerlProse density="compact">
              <p>
                Two files write to the storage: <code>theme.ts</code> catches a full storage, <code>units.ts</code> does not. The first one has a function for it, which the second one could use as well.
              </p>
              <p>I would move that function to its own file, so that a third one finds it, too.</p>
            </NockerlProse>
          }
        />
      </section>

      <section className="nk-sbd__sec">
        <p className="nk-sbd__lbl">What the two rows open</p>
        <div ref={openRows} className="nk-sbd__open">
          <NockerlSubagentGroup title="Spawned 1 subagent" facts="2m 5s · 8.4k tok">
            <NockerlSubagentCard title="Find all uses of the storage" type="code-explore" model="coder-small" place="local" status="done" time="2m 5s" tokens="8.4k tok" result="Two files write to the storage: theme.ts catches a full storage, units.ts does not." steps={steps} stepsActions={[REFRESH]} stepsFact={<>3 tool calls · 30 words · <code>agent:a-steps</code></>} calls={calls} callsActions={[LOAD_MORE, REFRESH]} />
          </NockerlSubagentGroup>
        </div>
      </section>

      <section className="nk-sbd__sec">
        <p className="nk-sbd__lbl">Every way it can end</p>
        <NockerlSubagentGroup title="Spawned 8 subagents">
          {ENDS.map((end) => (
            <NockerlSubagentCard key={end.status} title="Write the tests" model="coder-small" place="local" {...end} />
          ))}
        </NockerlSubagentGroup>
      </section>
    </div>
  );
}
