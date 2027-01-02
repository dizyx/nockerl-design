/** FacetedBackgroundDemo: a live chat on the ground with a ground picker below it. Sending a message starts a wave. */
import { useState } from 'react';
import {
  NOCKERL_GROUND_LIST,
  NockerlChatInput,
  NockerlFacetedBackground,
  NockerlGroundChoice,
  NockerlMessage,
  nockerlWave,
  type NockerlGround,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-fbd { display: flex; flex-direction: column; gap: var(--space-4); font-family: var(--font-family-sans); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-fbd__lbl { margin: 0; font-size: var(--font-size-10); font-weight: var(--font-weight-label); letter-spacing: var(--font-tracking-eyebrow);
  text-transform: uppercase; color: var(--color-on-canvas-muted); }
.nk-fbd__chat { align-self: stretch; display: flex; flex-direction: column; gap: var(--space-3); }
.nk-fbd__note { margin: 0; font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
.nk-fbd__still { display: none; }
@media (prefers-reduced-motion: reduce) { .nk-fbd__moves { display: none; } .nk-fbd__still { display: inline; } }
`;

export default function FacetedBackgroundDemo() {
  const [ground, setGround] = useState<NockerlGround>('plates');
  const [draft, setDraft] = useState('');
  const [lastSent, setLastSent] = useState('Does it look the same on the phone?');
  const activeName = NOCKERL_GROUND_LIST.find((one) => one.id === ground)?.name ?? 'Plates';

  const send = (): void => {
    const text = draft.trim();
    if (!text) return;
    setLastSent(text);
    setDraft('');
    setTimeout(() => nockerlWave('answer'), 650);
  };

  return (
    <div className="nk-fbd not-content">
      <style>{STYLES}</style>
      <p className="nk-fbd__lbl">{activeName} · send a message to start a wave</p>
      <NockerlFacetedBackground ground={ground}>
        <div className="nk-fbd__chat not-content">
          <NockerlMessage from="user">{lastSent}</NockerlMessage>
          <NockerlMessage from="agent">
            Every ground has only straight edges, in nearly the same gray. What lies on it is solid, so every word stays easy to read.
          </NockerlMessage>
          <NockerlChatInput
            value={draft}
            onValueChange={setDraft}
            onSend={send}
            onMic={() => undefined}
            placeholder="Write a message to send a wave"
          />
        </div>
      </NockerlFacetedBackground>
      <NockerlGroundChoice value={ground} onChange={setGround} />
      <p className="nk-fbd__note">
        <span className="nk-fbd__moves">Moves evenly at 30 pictures a second, reacts to messages with a wave, and rests after two minutes without input.</span>
        <span className="nk-fbd__still">The system asks for less motion, so the ground stands still.</span>
      </p>
    </div>
  );
}
