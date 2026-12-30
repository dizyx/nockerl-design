/**
 * MessageOthersDemo: everybody who can speak in a chat. A user, the agent, a timer, another chat, and a script of which nobody knows whose
 * it is. Everything on the stage is the published part.
 */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { NockerlFacetedBackground, NockerlIcon, NockerlMessage, NockerlProse, NockerlSystemLine } from '@dizyx/nockerl-react';

const STYLES = `
.nk-othd { font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
/* A message brings the space above it along, so the stage has none at the top. */
.nk-othd__stage { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-othd__stage > :not(.nk-fb-surface) { position: relative; }
.nk-othd__said { min-height: var(--space-5); margin: var(--space-2) 0 0; color: var(--color-on-canvas-muted); }
`;

const CLOCK = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);
const BOOK = <NockerlIcon path="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />;
const TERMINAL = <NockerlIcon path="m4 17 6-6-6-6M12 19h8" />;

const Stage = ({ children }: { children: ReactNode }) => (
  <div className="nk-othd__stage">
    <NockerlFacetedBackground bare aria-hidden="true" />
    {children}
  </div>
);

export default function MessageOthersDemo() {
  const [said, setSaid] = useState('');
  return (
    <div className="nk-othd">
      <style>{STYLES}</style>
      <Stage>
        <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>
          Tell me when the new version is out.
        </NockerlMessage>
        <NockerlMessage from="agent" meta={['10:26 AM', 'Large 2.1', '4s']}>
          I look at it every ten minutes.
        </NockerlMessage>
        <NockerlSystemLine text="Timer" icon={CLOCK} line="Look whether the new version is out" time="10:36 AM" />
        <NockerlMessage
          from="other"
          sender={{ name: 'Releases', of: 'Bookshop', icon: BOOK, onOpen: () => setSaid('This opens the chat of "Releases".') }}
          meta={['10:41 AM']}
        >
          <NockerlProse density="compact">
            <p>
              <strong>Version 2.4 is out.</strong> What it changes for the shop:
            </p>
            <ul>
              <li>The search finds a book by the name of whoever wrote it, also when a letter is wrong.</li>
              <li>An order can be sent in two parts.</li>
              <li>The page about the shop loads twice as fast.</li>
            </ul>
          </NockerlProse>
        </NockerlMessage>
        <NockerlMessage from="agent" meta={['10:42 AM', 'Large 2.1', '9s']}>
          Version 2.4 is out. I tell the customers.
        </NockerlMessage>
        <NockerlMessage from="other" sender={{ name: 'A script', icon: TERMINAL }} waits="nextStep">
          All 48 tests pass.
        </NockerlMessage>
      </Stage>
      <p className="nk-othd__said" role="status">
        {said}
      </p>
    </div>
  );
}
