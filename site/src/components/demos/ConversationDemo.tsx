/**
 * ConversationDemo: one whole conversation with an agent, made of every part that can stand in it. Everything on the
 * stage is the published part.
 */
import {
  NockerlCodeBlock,
  NockerlDiff,
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlKeyValue,
  NockerlMessage,
  NockerlProse,
  NockerlSubagentCard,
  NockerlSubagentGroup,
  NockerlSubagentStep,
  NockerlSubagentTool,
  NockerlSystemLine,
  NockerlThinking,
  NockerlTodoWidget,
  NockerlToolCard,
} from '@dizyx/nockerl-react';
import { FileIcon, PencilIcon, SearchIcon, TerminalIcon } from './_toolIcons';

const STYLES = `
.nk-convd { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4); font-family: var(--font-family-sans); font-size: var(--font-size-14);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-convd > .nk-msg, .nk-convd > .nk-sys { position: relative; }
`;

const COMPACT = <NockerlIcon path="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />;
const THOUGHTS = 'The wait doubles with every attempt, and nothing stops it. After ten attempts that is seventeen minutes, and nobody waits that long.\n\nI could cap it at 30 seconds. Then the first attempts stay as quick as they are, and the server still gets its rest.';
const BEFORE = 'fun nextDelay(attempt: Int): Long {\n    return 1_000L shl attempt\n}';
const AFTER = 'fun nextDelay(attempt: Int): Long {\n    return minOf(30_000L, 1_000L shl attempt)\n}';
const TEST = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.net.*" --no-daemon --stacktrace';
const OUTPUT = '> Task :app:compileDebugKotlin\n> Task :app:testDebugUnitTest\n48 tests completed\nBUILD SUCCESSFUL in 18s';

export default function ConversationDemo() {
  return (
    <div className="nk-convd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />

      <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>
        The app hammers the gateway when the network is down. Can you stop that?
      </NockerlMessage>

      <NockerlMessage from="agent" meta={['10:27 AM', 'Large 2.1', '1m 12s']}>
        <NockerlProse density="compact">
          <NockerlThinking detail="47 words" text={THOUGHTS} />
          <p>
            The wait grows without a limit. Before I change <code>nextDelay</code>, I look who else uses it.
          </p>
          <NockerlSubagentGroup title="Spawned 1 subagent" facts="42s · 8.4k tok">
            <NockerlSubagentCard
              title="Find all uses of nextDelay"
              type="code-explore"
              model="coder-small"
              place="local"
              status="done"
              time="42s"
              tokens="8.4k tok"
              result="Only the reconnect loop in SseClient.kt uses it."
              stepsFact="1 tool call"
              steps={
                <>
                  <NockerlSubagentStep kind="thought" text="First the direct calls, then the tests." />
                  <NockerlSubagentTool name="grep" icon={SearchIcon} input='{ "pattern": "nextDelay" }' result="app/net/SseClient.kt:41: delay(nextDelay(attempt))" status="done" />
                </>
              }
            />
          </NockerlSubagentGroup>
          <NockerlToolCard family="shellFs" icon={FileIcon} name="Read" line="Backoff.kt" labels={['lines 1 to 40']} status="done" time="0.4s">
            <NockerlKeyValue size="compact" items={[{ label: 'file_path', value: 'app/src/main/kotlin/net/Backoff.kt', mono: true }, { label: 'limit', value: 40 }]} />
          </NockerlToolCard>
          <NockerlToolCard family="shellFs" icon={PencilIcon} name="Edit" line="Backoff.kt" status="done" time="0.1s" defaultExpanded>
            <NockerlDiff path="Backoff.kt" before={BEFORE} after={AFTER} showLineNumbers={false} wrap />
          </NockerlToolCard>
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line={TEST} fullText={TEST} status="done" time="18s">
            <NockerlCodeBlock filename="Output" code={OUTPUT} wrap />
          </NockerlToolCard>
          <p>
            It waits <strong>30 seconds</strong> at most now, and all 48 tests pass.
          </p>
        </NockerlProse>
      </NockerlMessage>

      <NockerlSystemLine text="Context compacted" icon={COMPACT} />

      <NockerlMessage from="user" status="sent" meta={['10:31 AM']}>
        Then put it on main.
      </NockerlMessage>

      <NockerlMessage from="agent" status="working" meta={['4s']}>
        <NockerlProse density="compact">
          <NockerlTodoWidget
            items={[
              { id: 'commit', label: 'Commit the change', state: 'done' },
              { id: 'push', label: 'Push it to main', state: 'running' },
              { id: 'watch', label: 'Watch the checks', state: 'pending' },
            ]}
          />
          <NockerlToolCard family="shellFs" icon={TerminalIcon} name="Bash" line="git push origin main" status="needsAnswer" />
        </NockerlProse>
      </NockerlMessage>
    </div>
  );
}
