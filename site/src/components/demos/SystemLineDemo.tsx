/**
 * SystemLineDemo: NockerlSystemLine between the messages of a chat. The stage is the one of the message
 * page, and everything on it is a published part.
 */
import { NockerlFacetedBackground, NockerlIcon, NockerlMessage, NockerlSystemLine } from '@dizyx/nockerl-react';

const STYLES = `
.nk-sysd { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-sysd > :not(.nk-fb-surface) { position: relative; }
`;

export default function SystemLineDemo() {
  return (
    <div className="nk-sysd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="agent">All 48 tests pass again.</NockerlMessage>
      <NockerlSystemLine text="Context compacted" icon={<NockerlIcon path="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />} />
      <NockerlMessage from="user" status="sent" meta={['10:28 AM']}>
        Then commit it.
      </NockerlMessage>
      <NockerlSystemLine text="Context cleared" icon={<NockerlIcon path="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9" />} />
      <NockerlSystemLine text="Session resumed" />
    </div>
  );
}
