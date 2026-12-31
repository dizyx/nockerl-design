/** OneSignDemo: the same thing has the same sign in every part. One card for each: it runs, it waits for somebody, it has failed, it is fine, careful, stop, and throw it away. */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlJobRow, NockerlListItem, NockerlMessage, NockerlSubagentCard, NockerlSurface, NockerlTextField, NockerlToolCard } from '@dizyx/nockerl-react';
import { TerminalIcon } from './_toolIcons';

const STYLES = `
.nk-onesign { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 35rem)); gap: var(--space-8) var(--space-6); align-items: start; font-family: var(--font-family-sans); }
.nk-onesign__one { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
.nk-onesign__one > p { margin: 0; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
.nk-onesign__row { overflow: hidden; }
.nk-onesign .nk-msg { padding-top: 0; }
`;

const nothing = (): void => {};
/** Lucide: rotate-cw, trash-2 */
const [AGAIN, BIN] = ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5', 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6'];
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
      <One name="It is fine">
        <NockerlSurface variant="card" className="nk-onesign__row">
          <NockerlListItem status="success" primary="Backup" secondary="All files are there" />
        </NockerlSurface>
        <NockerlTextField label="Name" value="Console" onChange={nothing} status="success" statusText="Nobody has it yet" />
      </One>
      <One name="Careful">
        <NockerlTextField label="Port" value="80" onChange={nothing} status="warning" statusText="Another service may have it" />
      </One>
      <One name="Stop, and stopped">
        <NockerlSubagentCard title="Draw the pictures" status="running" onStop={nothing} />
        <NockerlToolCard name="Bash" line="bun test" icon={TerminalIcon} status="stopped" time="4.0s" />
      </One>
      <One name="Throw it away">
        <NockerlMessage
          from="user"
          status="notSent"
          actions={[
            { label: 'Retry', icon: <NockerlIcon path={AGAIN} />, onClick: nothing },
            { label: 'Discard', icon: <NockerlIcon path={BIN} />, onClick: nothing },
          ]}
        >
          Try it again.
        </NockerlMessage>
      </One>
    </div>
  );
}
