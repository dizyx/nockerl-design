/**
 * SystemLineDemo: NockerlSystemLine between the messages of a chat, with more to say and without. The stage is the one of
 * the message page, and everything on it is a published part.
 */
import { NockerlFacetedBackground, NockerlIcon, NockerlMessage, NockerlSystemLine } from '@dizyx/nockerl-react';

const STYLES = `
.nk-sysd { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-sysd > :not(.nk-fb-surface) { position: relative; }
`;

const SUMMARY = `The reconnect loop had no limit. Now it waits 30 seconds at most, with a little randomness, so that not every client comes back at the same moment.

All 48 tests pass. What is left is the commit, and a short note for the others.`;
const ASK = 'Look whether the tests on main are done, and go on with the list.';
const PROMPT = `${ASK}

When something is red, say which test it is and what it says. Change nothing before you have an answer.`;
const REASON = 'Another job has the file open: garden/lamps.md. It tries again in 10 minutes.';

const copy = (text: string) => () => navigator.clipboard.writeText(text);

const clock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);

export default function SystemLineDemo() {
  return (
    <div className="nk-sysd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="agent">All 48 tests pass again.</NockerlMessage>
      <NockerlSystemLine
        text="Context compacted"
        icon={<NockerlIcon path="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />}
        line="Earlier conversation summarized"
        time="3:12 PM"
        fullText={SUMMARY}
        onCopy={copy(SUMMARY)}
      />
      <NockerlMessage from="user" status="sent" meta={['3:14 PM']}>
        Then commit it.
      </NockerlMessage>
      <NockerlSystemLine text="Job done" status="done" line="Run all tests: 48 passed" time="3:15 PM" />
      <NockerlSystemLine text="Job failed" status="failed" line="Write down the times for the lamps" time="3:16 PM" fullText={REASON} onCopy={copy(REASON)} />
      <NockerlSystemLine text="Job runs" status="running" line="Look at the weather of the week" time="4m 12s" />
      <NockerlSystemLine text="Check-in" icon={clock} line={ASK} time="3:30 PM" fullText={PROMPT} onCopy={copy(PROMPT)} defaultExpanded />
      <NockerlSystemLine text="Context cleared" icon={<NockerlIcon path="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9" />} />
    </div>
  );
}
