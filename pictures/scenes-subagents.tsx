/**
 * scenes-subagents.tsx: the scenes with subagents. scenes.tsx has all others, and says what a scene is.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { SCREENS, type Scene } from './scene';
import {
  NockerlIcon,
  NockerlKeyValue,
  NockerlMessage,
  NockerlProse,
  NockerlProseTable,
  NockerlSubagentCall,
  NockerlSubagentCard,
  NockerlSubagentGroup,
  NockerlSubagentStep,
  NockerlSubagentTool,
  type NockerlSubagentStatus,
} from '../packages/react/src/index';

const nothing = (): void => {};
const search = (
  <NockerlIcon>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </NockerlIcon>
);
const file = <NockerlIcon path="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6M10 9H8M16 13H8M16 17H8" />;

const failed = <NockerlSubagentStep kind="tool" status="failed" name="bash" line="command: bun test src/lib" />;
const thought = <NockerlSubagentStep kind="thought" text="The theme already has a safe way to write, so I can use the same one here." />;
const going = <NockerlSubagentStep kind="tool" status="running" name="bash" line="command: bun test src/search" />;
const lastSteps = (
  <>
    {failed}
    {thought}
    {going}
  </>
);
/** For a row that nobody opens here. */
const closed: ReactNode = 'closed';

/** Clicks on some things in it, because a picture shows only what is there at first. */
function After({ clicks, children }: { clicks: string[]; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const click = (): void => {
      for (const text of clicks) [...box.current!.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent)!.startsWith(text))?.click();
    };
    // After the first drawing, like a finger.
    queueMicrotask(click);
  }, [clicks]);
  return (
    <div ref={box} className="column">
      {children}
    </div>
  );
}

/** Three that were started together, while they run. */
const subagents: Scene = {
  name: 'subagents',
  widths: SCREENS,
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlSubagentGroup title="Spawning 3 subagents" label="interactive" facts="42s">
        <NockerlSubagentCard title="Find all uses of the storage" type="code-explore" model="coder-small" place="local" status="running" latest={lastSteps} steps={closed} stepsLabel="3 earlier steps" calls={closed} onStop={nothing} />
        <NockerlSubagentCard
          title="Look how other apps keep the last query"
          type="web-research"
          model="example/writer"
          place="openrouter (not local)"
          placeDiffers
          status="done"
          time="48s"
          tokens="4.5k tok"
          result="Most apps keep the query for one visit only. Three of eight keep it for longer, and all of these have a button that clears it. A list of the pages is below, with a picture of each search box and a note about what is good in it."
          trimmed="Output trimmed (24k chars). The steps have the full text."
          steps={closed}
          stepsFact="4 tool calls · 610 words"
          calls={closed}
        />
        <NockerlSubagentCard title="Write the tests" type="code-write" model="coder-small" place="local" status="running" latest={<NockerlSubagentStep kind="state" name="running web_fetch · 4 tools" text="Reading a page about search boxes" />} steps={closed} onStop={nothing} stopping />
      </NockerlSubagentGroup>
    </NockerlMessage>
  ),
};

const PROMPT = 'Find every place that reads or writes localStorage.\nSay for each one which key it uses, and whether a full storage is caught. Do not change anything.';
const RESULT = (
  <NockerlProse density="compact">
    <p>
      Two files write to the storage: <code>theme.ts</code> catches a full storage, <code>units.ts</code> does not. The first one has a function for it, which the second one could use as well.
    </p>
    <p>I would move that function to its own file, so that a third one finds it, too.</p>
  </NockerlProse>
);

/** One that stands alone: while it runs, when it is done, and when it failed. */
const subagentAlone: Scene = {
  name: 'subagent-alone',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlSubagentCard title="Find all uses of the storage" type="Explore" model="haiku" id="b41c7d20" status="running" time="1m 12s" prompt="Find every place that reads or writes localStorage." latest={lastSteps} steps={closed} stepsLabel="3 earlier steps" onStop={nothing} />
      <NockerlSubagentCard title="Find all uses of the storage" type="Explore" model="haiku" id="b41c7d20" status="done" time="2m 5s" prompt={PROMPT} steps={closed} stepsFact="2 tool calls" result={RESULT} />
      <NockerlSubagentCard title="Find all uses of the storage" type="Explore" id="b41c7d20" status="failed" time="31s" prompt="Find every place that reads or writes localStorage." error="The subagent ended without an answer: the model is overloaded." />
    </NockerlMessage>
  ),
};

const WHY = 'Could not be stopped. The gateway did not answer.';
/** Somebody has stopped it, and it goes on: in a group, and alone. */
const subagentGoesOn: Scene = {
  name: 'subagent-goes-on',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlSubagentGroup title="Spawned 1 subagent" facts="2m 5s">
        <NockerlSubagentCard title="Look at the flow of all pumps" type="code-explore" model="coder-small" place="local" status="running" time="2m 5s" tokens="8.4k tok" latest={going} steps={closed} stepsFact="12 tool calls" onStop={nothing} stopError={WHY} />
      </NockerlSubagentGroup>
      <NockerlSubagentCard title="Look at the flow of all pumps" type="Explore" id="b41c7d20" status="running" time="1m 12s" prompt="Find out which pump gives too little water." latest={going} onStop={nothing} stopError={WHY} />
    </NockerlMessage>
  ),
};

const ENDS: [status: NockerlSubagentStatus, time?: string | undefined, error?: string][] = [
  ['failed', '1m 1s', 'The model did not answer within 60 s'],
  ['rateLimited', '0.9s', 'Too many requests, try again in 30 s'],
  ['timedOut', '20m 0s', 'Stopped after 20 minutes'],
  ['aborted', '8.0s', 'The parent turn was cancelled'],
  ['stoppedByYou', '12s'],
  ['truncated', '1m 34s'],
  ['depthGate', undefined, 'Subagents may not start subagents of their own'],
  ['invalidSpec', undefined, 'There is no type "code-explorer"'],
  ['unknown'],
  ['queued'],
];

/** Every way to end, and a group in which nobody has said anything yet. */
const subagentEnds: Scene = {
  name: 'subagent-ends',
  widths: [850],
  on: 'chat',
  show: () => (
    <div className="grid" style={{ paddingTop: 16 }}>
      {[ENDS.slice(0, 5), ENDS.slice(5)].map((some, i) => (
        <div key={i} className="column">
          <NockerlSubagentGroup title={i ? 'And the others' : 'Every way to end'}>
            {some.map(([status, time, error]) => (
              <NockerlSubagentCard key={status} title="Write the tests" model="coder-small" place="local" status={status} {...(time && { time })} error={error} steps={status === 'queued' ? undefined : closed} />
            ))}
          </NockerlSubagentGroup>
          {i === 1 && <NockerlSubagentGroup title="Spawning 1 subagent" label="research" />}
        </div>
      ))}
    </div>
  ),
};

const refresh = { label: 'Refresh', icon: <NockerlIcon path="M3 12a9 9 0 0 1 9-9 9.8 9.8 0 0 1 6.7 2.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.8 9.8 0 0 1-6.7-2.7L3 16M8 16H3v5" />, onClick: nothing };

/** What a row opens: every step with its tools, and the end of steps that were cut off. */
const steps = (
  <>
    <NockerlSubagentStep
      kind="task"
      text={
        <NockerlProse density="compact">
          <p>
            Find every place that reads or writes <code>localStorage</code>.
          </p>
          <p>Say for each one which key it uses.</p>
        </NockerlProse>
      }
    />
    <NockerlSubagentStep kind="thought" text="First the direct calls, then the functions around them." />
    <p>Two files use the storage directly. I look at both.</p>
    <NockerlSubagentTool name="grep" icon={search} input={'{\n  "pattern": "localStorage"\n}'} result="src/lib/theme.ts:12:  localStorage.setItem(KEY, theme);" status="done" />
    <NockerlSubagentTool name="read" icon={file} input={'{\n  "path": "src/lib/unit.ts"\n}'} result="No such file: src/lib/unit.ts" status="failed" />
    <NockerlSubagentTool name="read" icon={file} input={'{\n  "path": "src/lib/theme.ts"\n}'} note="no result recorded" />
    <NockerlSubagentStep kind="state" icon={<NockerlIcon path="M4 4h16v16H4z" />} text="Aborted. The parent turn was cancelled, and the text above is only a part of what it wanted to say." />
  </>
);
const calls = (
  <>
    <NockerlSubagentCall name="coder-small" line="local · iteration 4" when="2:04:55 PM" facts="first output 700ms · 5.2s so far" status="running">
      {closed}
    </NockerlSubagentCall>
    <NockerlSubagentCall name="coder-small" line="local · iteration 3" when="2:03:41 PM" facts="first output 640ms · 8.4s · 12.1k in · 412 out · tool_calls · 2 tool calls: grep, read" status="done" statusText="OK" record={closed} recordLabel="What was sent to the model" defaultExpanded>
      <NockerlKeyValue
        size="compact"
        items={[
          { label: 'call', value: 'call-3', mono: true },
          { label: 'endpoint', value: '/v1/chat/completions', mono: true },
          { label: 'request', value: '9 messages · 6 tools · 48.2k bytes', mono: true },
        ]}
      />
      <NockerlProseTable plain label="Settings">
        <thead>
          <tr>
            <th>Setting</th>
            <th>Value</th>
            <th>Wire</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['temperature', '0.6', 'sent', 'registry-default'],
            ['reasoning_effort', 'low', 'sent', 'client'],
          ].map((cells) => (
            <tr key={cells[0]}>
              {cells.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </NockerlProseTable>
    </NockerlSubagentCall>
    <NockerlSubagentCall name="coder-small" line="local · iteration 2" when="2:03:00 PM" facts="12.3s" error="The model server closed the connection." status="failed" statusText="Error" />
  </>
);
const subagentOpened: Scene = {
  name: 'subagent-opened',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <After clicks={['Stop', 'Steps', 'Model calls', 'The theme']}>
      <NockerlMessage from="agent">
        <NockerlSubagentGroup title="Spawned 1 subagent" facts="2m 5s · 8.4k tok">
          <NockerlSubagentCard title="Find all uses of the storage" type="code-explore" model="coder-small" place="local" status="running" time="2m 5s" tokens="8.4k tok" latest={thought} steps={steps} stepsFact={<>2 tool calls · 30 words · <code>agent:a-steps</code></>} stepsActions={[refresh]} calls={calls} callsActions={[{ label: 'Load more', onClick: nothing }, refresh]} onStop={nothing} />
        </NockerlSubagentGroup>
      </NockerlMessage>
    </After>
  ),
};

export const SUBAGENTS: Scene[] = [subagents, subagentAlone, subagentGoesOn, subagentEnds, subagentOpened];
