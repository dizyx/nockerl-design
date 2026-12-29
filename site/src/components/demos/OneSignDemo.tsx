/** OneSignDemo: the same thing has the same sign in every part. Four cards: it runs, it waits for somebody, it has failed, and stop. */
import type { ReactNode } from 'react';
import { NockerlJobRow, NockerlMessage, NockerlSubagentCard, NockerlSurface, NockerlTextField, NockerlToolCard } from '@dizyx/nockerl-react';
import { TerminalIcon } from './_toolIcons';

const STYLES = `
.nk-onesign { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 35rem)); gap: var(--space-8) var(--space-6); align-items: start; font-family: var(--font-family-sans); }
.nk-onesign__one { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
.nk-onesign__one > p { margin: 0; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
.nk-onesign__row { overflow: hidden; }
.nk-onesign .nk-msg { padding-top: 0; }
`;

const nothing = (): void => {};
const One = ({ name, children }: { name: string; children: ReactNode }) => (
  <section className="nk-onesign__one">
    <p>{name}</p>
    {children}
  </section>
);
const Job = ({ detail, state }: { detail: string; state: 'running' | 'needsAnswer' | 'error' }) => (
  <NockerlSurface variant="card" className="nk-onesign__row">
    <NockerlJobRow title="Night check" detail={detail} state={state} time="2m ago" unread />
  </NockerlSurface>
);

export default function OneSignDemo() {
  return (
    <div className="nk-onesign">
      <style>{STYLES}</style>
      <One name="It runs">
        <NockerlToolCard name="Bash" line="bun test" icon={TerminalIcon} status="running" time="48s" />
        <Job detail="Looks at all servers" state="running" />
        <NockerlMessage from="agent" status="working">
          I look at it.
        </NockerlMessage>
      </One>
      <One name="It waits for somebody">
        <NockerlToolCard name="Bash" line="git push" icon={TerminalIcon} status="needsAnswer" />
        <Job detail="Waits for an answer" state="needsAnswer" />
        <NockerlMessage from="agent" status="needsAnswer">
          May I push it?
        </NockerlMessage>
      </One>
      <One name="It has failed">
        <NockerlToolCard name="Bash" line="bun test" icon={TerminalIcon} status="failed" time="3.0s" />
        <Job detail="No connection" state="error" />
        <NockerlTextField label="Name" value="PM" onChange={nothing} errorText="There is one already" />
      </One>
      <One name="Stop, and stopped">
        <NockerlSubagentCard title="Draw the pictures" status="running" onStop={nothing} />
        <NockerlToolCard name="Bash" line="bun test" icon={TerminalIcon} status="stopped" time="4.0s" />
      </One>
    </div>
  );
}
