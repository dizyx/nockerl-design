/**
 * MessageLaterDemo: a message that waits for an account that is empty, and not for a reply. The message says until when, and the message box says why, once.
 * "Now" tries it, and here that never works. "Take back" puts its words into the message box again.
 */
import { useEffect, useRef, useState } from 'react';
import { NockerlChatInput, NockerlFacetedBackground, NockerlIcon, NockerlMessage } from '@dizyx/nockerl-react';

const STYLES = `
.nk-laterd { position: relative; overflow: hidden; display: flex; flex-direction: column; min-height: calc(var(--space-16) * 5); padding: 0 var(--space-4) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-laterd > :not(.nk-fb-surface) { position: relative; }
.nk-laterd > :last-child { margin-top: auto; padding-top: var(--space-16); }
`;
const WHEN = 'Sunday, 11 PM';
/** Lucide: battery-low */
const BATTERY_LOW = 'M22 14v-4M6 14v-4M4 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z';
const EMPTY = { line: 'The account is empty', icon: <NockerlIcon path={BATTERY_LOW} />, fullText: `Nothing is left until ${WHEN}. What somebody writes waits here, and is read then.` };
/** So long it tries it. */
const TRIES = 900;

export default function MessageLaterDemo() {
  const [value, setValue] = useState('');
  const [waiting, setWaiting] = useState(['And water the roses tomorrow.']);
  const [tried, setTried] = useState<number | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (tried === null) return;
    const timer = setTimeout(() => setTried(null), TRIES);
    return () => clearTimeout(timer);
  }, [tried]);

  const send = (): void => {
    if (!value.trim()) return;
    // A few are enough, so that the example does not grow without an end.
    setWaiting((all) => [...all.slice(-2), value.trim()]);
    setValue('');
  };
  const takeBack = (at: number): void => {
    setWaiting((all) => all.filter((_, i) => i !== at));
    // Below what somebody has begun to write meanwhile.
    setValue((now) => [now, waiting[at]].filter(Boolean).join('\n'));
    field.current?.focus();
  };
  return (
    <div className="nk-laterd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="agent">The lamps go on at half past four now.</NockerlMessage>
      {waiting.map((text, i) => (
        <NockerlMessage
          key={`${i} ${text}`}
          from="user"
          waits={tried === i ? 'now' : 'nextStep'}
          waitsUntil={WHEN}
          onWaitsChange={() => setTried(i)}
          onTakeBack={() => takeBack(i)}
        >
          {text}
        </NockerlMessage>
      ))}
      <div>
        <NockerlChatInput ref={field} value={value} onValueChange={setValue} onSend={send} onMic={() => {}} notice={EMPTY} />
      </div>
    </div>
  );
}
