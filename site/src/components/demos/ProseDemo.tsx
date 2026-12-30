/**
 * ProseDemo: NockerlProse with the same text in a message, on a page among other things, and as a page to read.
 */
import { useState } from 'react';
import { NockerlFacetedBackground, NockerlMessage, NockerlProse, NockerlSegmentedControl, NockerlSurface } from '@dizyx/nockerl-react';
import ReplyText from './_ReplyText';

const STYLES = `
.nk-prd { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-4); font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-prd__stage { position: relative; align-self: stretch; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-prd__stage > .nk-msg { position: relative; }
.nk-prd__page { align-self: stretch; padding: var(--space-6); color: var(--color-on-card); }
.nk-prd__page > .nk-prose--page { max-width: 45rem; margin: 0 auto; }
`;

export default function ProseDemo() {
  const [place, setPlace] = useState<'chat' | 'page' | 'read'>('chat');
  return (
    <div className="nk-prd">
      <style>{STYLES}</style>
      <NockerlSegmentedControl
        label="Where the text stands"
        segments={[
          { value: 'chat', label: 'In a chat' },
          { value: 'page', label: 'On a page' },
          { value: 'read', label: 'To read' },
        ]}
        value={place}
        onChange={(next) => setPlace(next as typeof place)}
      />
      {place === 'chat' ? (
        <div className="nk-prd__stage">
          <NockerlFacetedBackground bare aria-hidden="true" />
          <NockerlMessage from="agent" meta={['10:26 AM', 'Large 2.1', '1m 12s']}>
            <NockerlProse density="compact">
              <ReplyText />
            </NockerlProse>
          </NockerlMessage>
        </div>
      ) : (
        <NockerlSurface as="article" level={2} className="nk-prd__page">
          <NockerlProse density={place === 'read' ? 'page' : 'comfortable'}>
            <ReplyText />
          </NockerlProse>
        </NockerlSurface>
      )}
    </div>
  );
}
