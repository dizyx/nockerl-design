/**
 * scenes.tsx: what is in the pictures. One scene is one picture in each theme, and in each of its widths.
 *
 * Put many states of a part into one scene, side by side. That keeps the number of pictures small, and
 * whoever approves a new one sees at once how the states go together.
 */
import type { CSSProperties, ReactNode } from 'react';
import {
  NockerlBadge,
  NockerlButton,
  NockerlChip,
  NockerlCodeBlock,
  NockerlIcon,
  NockerlIconButton,
  NockerlLanguageBadge,
  NockerlLockup,
  NockerlLogo,
  NockerlMessage,
  NockerlProductMark,
  NockerlSegmentedControl,
  NockerlSurface,
  NockerlSystemLine,
  NockerlTabs,
  type NockerlCodePiece,
} from '../packages/react/src/index';

export interface Scene {
  name: string;
  /** The widths of the window, in pixels. A part that looks the same in every width needs one. */
  widths: number[];
  /** What it stands on. By default the page. */
  on?: 'chat';
  show: () => ReactNode;
}

/** A folded and an open Fold, a tablet, and a big window. For parts that change with the width. */
const SCREENS = [411, 850, 1280, 1680];

const Column = ({ children }: { children: ReactNode }) => <div className="column">{children}</div>;
const Row = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="row" {...(style && { style })}>
    {children}
  </div>
);

const search = <NockerlIcon path="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.3-4.3" size="sm" />;
const next = <NockerlIcon name="chevronRight" size="sm" />;

const button: Scene = {
  name: 'button',
  widths: [560],
  show: () => (
    <Column>
      {(['primary', 'secondary', 'tertiary', 'ghost', 'destructive'] as const).map((variant) => (
        <Row key={variant}>
          <NockerlButton variant={variant} text="Save" />
          <NockerlButton variant={variant} text="Search" leadingIcon={search} />
          <NockerlButton variant={variant} text="Next" trailingIcon={next} disabled />
          <NockerlButton variant={variant} text="Save" loading loadingText="Saving" />
          <NockerlButton variant={variant} text="Keep" pressed />
        </Row>
      ))}
      <Row>
        <NockerlButton text="Small" size="sm" />
        <NockerlButton text="Medium" size="md" />
        <NockerlButton text="Large" size="lg" />
        <NockerlIconButton icon={search} label="Search" />
        <NockerlIconButton icon={search} label="Search" pressed />
        <NockerlIconButton icon={search} label="Search" disabled />
        <NockerlIconButton icon={search} label="Search" variant="filled-circle" />
      </Row>
      <NockerlButton text="As wide as its place" fullWidth />
    </Column>
  ),
};

const TONES = ['accent', 'info', 'success', 'warning', 'danger', 'neutral'] as const;
const label: Scene = {
  name: 'label',
  widths: [560],
  show: () => (
    <Column>
      {(['soft', 'solid'] as const).map((variant) => (
        <Column key={variant}>
          <Row>
            {TONES.map((tone) => (
              <NockerlBadge key={tone} tone={tone} variant={variant} label={tone} />
            ))}
          </Row>
          <Row>
            {TONES.map((tone) => (
              <NockerlBadge key={tone} tone={tone} variant={variant} count={7} ariaLabel="7" />
            ))}
            <NockerlBadge variant={variant} count={120} ariaLabel="120" />
            <NockerlBadge variant={variant} label="v2.4" mono size="sm" />
          </Row>
        </Column>
      ))}
      <Row>
        {TONES.map((tone) => (
          <NockerlBadge key={tone} tone={tone} dot ariaLabel={tone} />
        ))}
        <NockerlLanguageBadge language="kotlin" />
        <NockerlLanguageBadge language="typescript" />
      </Row>
    </Column>
  ),
};

const chip: Scene = {
  name: 'chip',
  widths: [560],
  show: () => (
    <Column>
      {[false, true].map((selected) => (
        <Row key={String(selected)}>
          <NockerlChip text="All" selected={selected} />
          <NockerlChip text="Running" selected={selected} leadingIcon="dot" />
          <NockerlChip text="Requests" selected={selected} swatch="var(--color-family-agent)" />
          <NockerlChip text="Ada" selected={selected} onRemove={() => {}} />
          <NockerlChip text="Not now" selected={selected} disabled />
        </Row>
      ))}
      <Row>
        <NockerlChip text="A chip in a field" token onRemove={() => {}} />
        <NockerlChip text="Not now" token disabled onRemove={() => {}} />
      </Row>
    </Column>
  ),
};

const card: Scene = {
  name: 'card',
  widths: [560],
  show: () => (
    <div className="grid">
      {([1, 2, 3, 4] as const).map((level) => (
        <NockerlSurface key={level} level={level} style={{ padding: 16 }}>
          A card, level {level}
        </NockerlSurface>
      ))}
      <NockerlSurface variant="panel" level={1} style={{ padding: 16 }}>
        A panel
      </NockerlSurface>
      <NockerlSurface level={2} flat style={{ padding: 16 }}>
        Without a line around it
      </NockerlSurface>
    </div>
  ),
};

const PRODUCTS = ['Voice', 'CtxMS', 'Security', 'Design'];
const logo: Scene = {
  name: 'logo',
  widths: [560],
  show: () => (
    <Column>
      <Row>
        <NockerlLockup />
        {PRODUCTS.map((product) => (
          <NockerlLockup key={product} product={product} />
        ))}
      </Row>
      <Row>
        <NockerlLogo size={16} />
        <NockerlLogo size={40} />
        <NockerlLogo size={40} mono />
        {(['nockerl', 'voice', 'ctxms', 'security', 'design'] as const).map((product) => (
          <NockerlProductMark key={product} product={product} size={40} />
        ))}
        <NockerlLockup product="Voice" size={32} stacked />
      </Row>
      <Row style={{ gap: 0 }}>
        <span style={{ background: '#000', padding: 16 }}>
          <NockerlLockup product="Security" tone="on-dark" />
        </span>
        <span style={{ background: '#fff', padding: 16 }}>
          <NockerlLockup product="Security" tone="on-light" />
        </span>
      </Row>
    </Column>
  ),
};

const FILES = [
  { value: 'chat', label: 'Chat', icon: search },
  { value: 'tasks', label: 'Tasks', count: 3 },
  { value: 'files', label: 'Files', dirty: true },
  { value: 'cluster', label: 'Cluster', disabled: true },
];
const VIEWS = [
  { value: 'changes', label: 'Changes' },
  { value: 'file', label: 'File' },
  { value: 'blame', label: 'Blame', disabled: true },
];
const tabs: Scene = {
  name: 'tabs',
  widths: [560],
  show: () => (
    <Column>
      <NockerlTabs tabs={FILES} value="chat" label="Underlined" />
      <NockerlTabs tabs={FILES} value="tasks" label="Underlined, small" size="sm" />
      <NockerlTabs tabs={FILES} value="tasks" label="In a box" variant="enclosed" />
      <Row>
        <NockerlSegmentedControl segments={VIEWS} value="changes" label="View" />
        <NockerlSegmentedControl segments={VIEWS} value="file" label="View, small" size="sm" />
      </Row>
    </Column>
  ),
};

const RETRY = { label: 'Retry', icon: <NockerlIcon path="M21 12a9 9 0 1 1-3-6.7M21 4v4h-4" />, onClick: () => {} };
const DISCARD = { label: 'Discard', icon: <NockerlIcon name="x" />, onClick: () => {} };
const LONG =
  'The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness, so that not every client comes back at the same moment.';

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

/** Colored code in one line for each line: words between two bars have the color of the letter in front of them. */
const KINDS = { k: 'keyword', f: 'function', s: 'string', n: 'number', t: 'type', c: 'comment' } as const;
const colored = (code: string): NockerlCodePiece[][] =>
  code.split('\n').map((line) =>
    line
      .split(/([kfsntc]\|[^|]*\|)/)
      .filter(Boolean)
      .map((text) => (/^[kfsntc]\|.*\|$/.test(text) ? { text: text.slice(2, -1), kind: KINDS[text[0] as keyof typeof KINDS] } : { text })),
  );
const KOTLIN = colored(`k|suspend| k|fun| f|reconnect|(attempt: t|Int|) {
  delay(nextDelay(attempt)) c|// at most 30 s|
}`);
const TYPESCRIPT = colored(`k|import| { nextDelay } k|from| s|'./backoff'|;

k|export async function| f|reconnect|(attempt: t|number|) {
  k|await| f|sleep|(f|nextDelay|(attempt)); c|// at most 30 s, and a little randomness, so that not every client comes back at once|
  k|if| (attempt > n|12|) k|throw new| t|Error|(s|'The gateway does not answer'|);
}`);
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
      <NockerlCodeBlock code={TYPESCRIPT} highlightLines={[4]} />
      <NockerlCodeBlock filename="Output" code={OUTPUT.split('\n').slice(0, 4).join('\n')} maxLines={2} expanded />
      <NockerlCodeBlock filename="Result" tone="error" code={'e: Backoff.kt:14:18 unresolved reference: Random\nBUILD FAILED in 3s'} />
      <NockerlCodeBlock size="slim" filename="Input" code={'{\n  "pattern": "localStorage"\n}'} />
      <NockerlCodeBlock size="slim" filename="Result" language="TypeScript" code={TYPESCRIPT} showLineNumbers highlightLines={[4]} maxLines={5} />
      <NockerlCodeBlock size="slim" code={COMMAND} wrap />
      <NockerlCodeBlock size="slim" filename="Result" tone="error" code="No such file: src/lib/unit.ts" />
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

export const SCENES: Scene[] = [button, label, chip, card, logo, tabs, message, messageStates, messageLarge, systemLine, code, codeKinds, codeLarge];
