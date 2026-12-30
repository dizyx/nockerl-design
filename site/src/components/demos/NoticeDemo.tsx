/**
 * NoticeDemo: a NockerlChatInput that says that a message may not have arrived. A click on the tag opens the box, and there it stands in full. Every message
 * needs two tries here: at the first one it comes back into the field with the notice, and at the second one it stands in the chat.
 */
import { useState } from 'react';
import { NockerlChatInput, NockerlFacetedBackground, NockerlMessage } from '@dizyx/nockerl-react';

const STYLES = `
.nk-notd { position: relative; overflow: hidden; display: flex; flex-direction: column; min-height: calc(var(--space-16) * 5); padding: 0 var(--space-4) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-notd > :not(.nk-fb-surface) { position: relative; }
.nk-notd > :last-child { margin-top: auto; padding-top: var(--space-16); }
`;

const UNSURE = {
  line: 'May not have sent',
  fullText: 'The gateway did not answer. Look in the chat whether the message is there, before you send it again.',
  isError: true,
};

export default function NoticeDemo() {
  const [value, setValue] = useState('And close the roof when it rains.');
  const [isUnsure, setUnsure] = useState(true);
  const [sent, setSent] = useState<string[]>([]);
  const send = (): void => {
    if (!value.trim()) return;
    if (isUnsure) {
      // A few are enough, so that the example does not grow without an end.
      setSent((all) => [...all.slice(-2), value.trim()]);
      setValue('');
    }
    setUnsure(!isUnsure);
  };
  return (
    <div className="nk-notd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="agent">The lamps go on at half past four now, and the pump runs at night.</NockerlMessage>
      {sent.map((text, i) => (
        <NockerlMessage key={`${i} ${text}`} from="user" status="sent">
          {text}
        </NockerlMessage>
      ))}
      <div>
        <NockerlChatInput value={value} onValueChange={setValue} onSend={send} onMic={() => {}} notice={isUnsure ? { ...UNSURE, onDismiss: () => setUnsure(false) } : undefined} />
      </div>
    </div>
  );
}
