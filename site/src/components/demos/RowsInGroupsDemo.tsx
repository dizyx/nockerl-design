/**
 * RowsInGroupsDemo: rows with a heading for each group, and what has happened in an hour as rows with a sign and a time. Everything
 * in it is a published part.
 */
import { useState } from 'react';
import { NockerlDivider, NockerlIcon, NockerlListItem, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-rig { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: var(--space-6); font-family: var(--font-family-sans); }
.nk-rig section + section { margin-top: var(--space-4); }
.nk-rig .nk-dv-labeled { margin-bottom: var(--space-2); }
.nk-rig__card { overflow: hidden; }
`;

const GROUPS = [
  { label: 'Running', sessions: [{ id: 'design', name: 'nockerl-design', time: 'now' }, { id: 'cli', name: 'nockerl-cli', time: '2m' }] },
  { label: 'Today', sessions: [{ id: 'web', name: 'nockerl-web', time: '3h' }, { id: 'voice', name: 'nockerl-voice', time: '5h' }] },
];
const HAPPENED = [
  { what: 'The tests passed', more: '1,204 of them, in two minutes', time: '10:42', sign: <NockerlIcon name="check" /> },
  { what: 'Two files changed', more: 'Backoff.kt, BackoffTest.kt', time: '10:38', sign: <NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /> },
  { what: 'A subagent was started', more: 'It looks for all uses of nextDelay', time: '10:31', sign: <NockerlIcon path="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9" /> },
];

/** LEAF: its rows are data, and it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function RowsInGroupsDemo() {
  const [open, setOpen] = useState('cli');
  return (
    <div className="nk-rig">
      <style>{STYLES}</style>
      <div>
        {GROUPS.map(({ label, sessions }) => (
          <section key={label}>
            <NockerlDivider label={label} sectionLabel />
            <NockerlSurface level={2} className="nk-rig__card">
              {sessions.map(({ id, name, time }) => (
                <NockerlListItem key={id} primary={name} value={time} selected={id === open} onSelect={() => setOpen(id)} />
              ))}
            </NockerlSurface>
          </section>
        ))}
      </div>
      <section>
        <NockerlDivider label="What has happened" sectionLabel />
        <NockerlSurface level={2} className="nk-rig__card">
          {HAPPENED.map(({ what, more, time, sign }) => (
            <NockerlListItem key={time} primary={what} secondary={more} value={time} leadingIcon={sign} />
          ))}
        </NockerlSurface>
      </section>
    </div>
  );
}
