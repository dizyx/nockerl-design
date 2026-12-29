/**
 * ChatInputDemo: the live island for the shipped NockerlChatInput composite.
 *
 * The reusable floating-pill chat input lives in the published package
 * (@dizyx/nockerl-react → NockerlChatInput; canonical truth = the native Compose
 * NockerlChatInput, itself brought up from the Android app's ChatInputBar). This file is
 * only the showcase harness that CONSUMES it: a contained chat-feed stage (real
 * messages scrolling UNDER the pill, which is what proves the §2 float) with the
 * pill pinned at the bottom. Type to watch the send↔mic morph; long-press the circle to
 * flip the mode manually; Enter sends (Shift+Enter breaks the line); sending appends a
 * real bubble to the feed, and a reply that asks something and that somebody can stop. The + adds pending attachments, and the shipped
 * NockerlAttachmentPopover floats them directly ABOVE the pill on the same
 * layer (warm dismissable edge vs the pill's persistent cyan); X removes; send consumes.
 *
 * The pill's design laws (chrome plane + the §2 signature --border-width-floating accent
 * edge + the L3 lift, the transparent-in-pill field, the accent send/mic circle, the
 * cross-fade morph on the motion tokens) are ENCODED IN THE PACKAGE. See
 * packages/react/src/composites/ChatInput.tsx. This harness supplies only the stage.
 *
 * TOKEN-REACTIVE: every color / font / radius / spacing is a var(--token).
 */
import { Fragment, useEffect, useRef, useState } from 'react';
import { RecordingHud, STYLES as hudStyles } from './RecordingHudDemo';

import {
  NockerlApprovalActions,
  NockerlChatInput,
  NockerlCodeBlock,
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlMessage,
  NockerlPhotos,
  type NockerlAttachment,
  type NockerlRunningJob,
} from '@dizyx/nockerl-react';

// Deterministic demo thumbnails: a tiny inline SVG tile per attach, tinted from the
// sanctioned categorical ramp READ AT RUNTIME (tokens stay the single source; no
// hardcoded hues here). Built lazily in the click handler, so SSR never touches it.
const TILE_HUES = ['indigo400', 'emerald400', 'purple400', 'orange400'];
function makeTile(index: number): NockerlAttachment {
  const styles = getComputedStyle(document.documentElement);
  const hue =
    styles.getPropertyValue('--color-core-categorical-' + String(TILE_HUES[index % TILE_HUES.length])).trim() || 'gray';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="104" height="104">' +
    '<rect width="104" height="104" fill="' + hue + '"/>' +
    '<circle cx="34" cy="36" r="15" fill="white" opacity=".45"/>' +
    '<path d="M0 86 38 50l26 22 18-13 22 21v24H0z" fill="black" opacity=".28"/>' +
    '</svg>';
  return { src: 'data:image/svg+xml,' + encodeURIComponent(svg), alt: 'Screenshot ' + String(index + 1) };
}

// What still runs. "Stop" takes a moment here, as it does in a real app, and every reply begins a new job when it is done.
const terminal = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const bot = <NockerlIcon path="M12 8V4H8M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM2 14h2M20 14h2M15 13v2M9 13v2" />;
const clock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);
const JOBS: NockerlRunningJob[] = [
  { id: 'tests', line: 'Run all tests of the app', icon: terminal, family: 'shellFs', time: '4m 12s' },
  { id: 'storage', line: 'Find all uses of the storage', icon: bot, family: 'agent', time: '1m 5s' },
  { id: 'timer', line: 'Goes on at 3:30 PM', icon: clock, time: 'in 10 min' },
];
const isTimer = (job: NockerlRunningJob): boolean => job.id === 'timer';

/** What somebody has sent, and how far the reply to it is. In the middle of each, the agent asks for a command. */
interface Sent {
  text: string;
  pictures: NockerlAttachment[];
  reply: 'working' | 'asks' | 'goes on' | 'stopping' | 'done' | 'denied' | 'stopped';
}
/** So long it takes here until the agent asks, until it is done after that, and until something has stopped. */
const [ASKS, WRITES, STOPS] = [1500, 4000, 700];
const isWritten = ({ reply }: Sent): boolean => ['working', 'asks', 'goes on', 'stopping'].includes(reply);
/** What a message is about, in words. It can be only a picture. */
const about = ({ text, pictures }: Sent): string => text || (pictures.length === 1 ? 'the picture' : `${pictures.length} pictures`);
/** There is no real microphone here, so everybody says the same. */
const SPOKEN = 'Can you look into this?';
const WORDS: Partial<Record<Sent['reply'], string>> = { done: 'It runs in the background now. The line below shows it.', denied: 'All right, it stays as it is.' };

// The wide-proof stage widths: real device extremes (Pixel Fold
// folded / unfolded) + the tokenized chat-column cap (1040 = --size-chat-column-max).
const WIDE_STAGES = [
  { label: 'Folded · 360', width: 360 },
  { label: 'Unfolded · 840', width: 840 },
  { label: 'Wide · 1040 (columnMax)', width: 1040 },
];

// Demo chrome only: the contained stage + the floating positioner (the pill itself is
// the shipped composite). Mirrors the FloatingPills stage idiom: feed scrolls under.
const STYLES = `
.nk-cid { font-family: var(--font-family-sans); }
/* the contained STAGE: a chat feed that scrolls UNDER the floating pill. */
.nk-cid__stage {
  position: relative; overflow: hidden; height: 420px;
  border-radius: var(--radius-card); background: var(--color-chat-bg);
  border: var(--space-px) solid var(--color-card-hairline);
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
/* the scrolling feed; padded at the bottom so resting messages clear the pill. Each one brings the space
   above it along. */
.nk-cid__feed {
  position: absolute; inset: 0; overflow-y: auto; scrollbar-width: thin;
  padding: 0 var(--space-4) calc(var(--space-16) + var(--space-8));
}
/* the floating INPUT positioner, a centered COLUMN on the float layer: the pending
   attachments ride directly ABOVE the pill (the native integration = one small gap),
   both on the same L3 plane. */
.nk-cid__dock {
  position: absolute; left: 0; right: 0; bottom: var(--space-4); z-index: 2;
  display: flex; flex-direction: column; align-items: stretch; gap: var(--space-2);
  padding: 0 var(--space-4); pointer-events: none;
}
.nk-cid__dock > * { pointer-events: auto; }
/* the attachments row + Recording HUD render INSIDE the component's own host stack
   (the published API owns the alignment); the demo dock just positions it. */
/* ── the WIDE-STAGE PROOF: three fixed-width chat columns (folded 360 ·
   unfolded 840 · wide 1040 = --size-chat-column-max) in a scrollable strip, proving the
   caps on a foldable and a tablet: a reply takes the whole width up to bubbleMax, and so
   does the input pill, CENTERED, so content never stretches edge-to-edge. ── */
.nk-cid__widestrip { display: flex; gap: var(--space-4); align-items: flex-start;
  overflow-x: auto; padding-bottom: var(--space-2); scrollbar-width: thin; }
.nk-cid__wstage { flex: 0 0 auto; position: relative; overflow: hidden;
  border-radius: var(--radius-card); background: var(--color-chat-bg);
  border: var(--space-px) solid var(--color-card-hairline);
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight);
  display: flex; flex-direction: column;
  padding: var(--space-4); }
.nk-cid__wstage > :last-child { margin-top: var(--space-4); }
.nk-cid__wstage > :not(.nk-fb-surface) { position: relative; }
.nk-cid__wcap { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); }
/* demo chrome (labels + live counter) */
.nk-cid__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-2); }
.nk-cid__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-4); }
.nk-cid__count b { color: var(--color-accent-primary); }
`;

// (No compose contract here: the demo purely CONSUMES the shipped NockerlChatInput, so
// the contract lives with the composite in packages/react, like Dialog/BottomSheet.)

/**
 * The interactive showcase mounted on the Chat input page: the floating pill over a
 * live feed. Type → the circle morphs to SEND; clear → MIC; long-press → manual flip;
 * Enter (or the circle) sends and the message lands in the feed.
 */
export default function ChatInputDemo() {
  const [value, setValue] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [always, setAlways] = useState(false);
  /** What stands in the chat when a timer is over. */
  const latest = useRef(sent);
  useEffect(() => void (latest.current = sent));
  const [pending, setPending] = useState<NockerlAttachment[]>([]);
  const [jobs, setJobs] = useState(JOBS);
  // The RECORDING flow: mic starts it; the HUD pops above the pill with a live
  // timer + synthetic levels. The check ends it and brings the words; its ghost Cancel brings none.
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([0.32, 0.74, 0.5, 0.86, 0.4]);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    // synthetic sum-of-sines levels (no real microphone); bar HEIGHT is the only
    // animated prop; RecordingHud freezes itself under prefers-reduced-motion.
    const meter = window.setInterval(() => {
      const t = Date.now();
      setLevels(
        Array.from({ length: 5 }, (_, i) => {
          const a = Math.sin(t * 0.0021 + i * 1.7);
          const b = Math.sin(t * 0.0053 + i * 0.9);
          return Math.max(0, Math.min(1, 0.55 + 0.3 * a + 0.18 * b));
        }),
      );
    }, 120);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(meter);
    };
  }, [recording]);

  const startRecording = () => {
    setElapsed(0);
    setRecording(true);
  };
  const finishRecording = () => {
    setRecording(false);
    setValue((words) => [words.trim(), SPOKEN].filter(Boolean).join(' '));
  };

  const send = () => {
    const msg = value.trim();
    if (!msg && pending.length === 0) return;
    const place = sent.length;
    // A message is an answer, too: the agent leaves what it asked for, and reads this one.
    setSent((all) => [...all.map((one) => (one.reply === 'asks' ? { ...one, reply: 'denied' as const } : one)), { text: msg, pictures: pending, reply: 'working' }]);
    setValue('');
    setPending([]); // a send consumes the pending attachments (real-composer behavior)
    after(ASKS, place, 'working', () => (always ? allow(place) : turn(place, 'asks')));
    // keep the newest message in view (the feed scrolls under the pill)
    requestAnimationFrame(() => {
      const el = feedRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  };

  // Attach: each press adds a deterministic thumbnail (cap 6); the popover renders
  // the moment the first one lands, floating directly ABOVE the pill.
  const attach = () => setPending((p) => (p.length >= 6 ? p : [...p, makeTile(p.length)]));

  const turn = (place: number, reply: Sent['reply']) => setSent((all) => all.map((one, i) => (i === place ? { ...one, reply } : one)));
  /** Goes on with a reply after a while, when nobody has stopped it meanwhile. */
  const after = (ms: number, place: number, from: Sent['reply'], go: () => void) => window.setTimeout(() => latest.current[place]?.reply === from && go(), ms);
  const allow = (place: number) => {
    turn(place, 'goes on');
    after(WRITES, place, 'goes on', () => {
      turn(place, 'done');
      setJobs((all) => [{ id: `message-${place}`, line: `Look into it: ${about(latest.current[place]!)}`, icon: terminal, family: 'shellFs', time: '1s' }, ...all]);
    });
  };
  const asked = sent.findIndex(({ reply }) => reply === 'asks');

  const stopReply = () => {
    setSent((all) => all.map((one) => (isWritten(one) ? { ...one, reply: 'stopping' } : one)));
    window.setTimeout(() => setSent((all) => all.map((one) => (one.reply === 'stopping' ? { ...one, reply: 'stopped' } : one))), STOPS);
  };

  const stop = (id: string) => {
    setJobs((all) => all.map((job) => (job.id === id ? { ...job, stopping: true } : job)));
    window.setTimeout(() => setJobs((all) => all.filter((job) => job.id !== id)), STOPS);
  };
  const running = jobs.filter((job) => !isTimer(job)).length;

  return (
    <div className="nk-cid">
      <style>{STYLES}</style>

      {/* the Recording HUD styles (shared from the HUD's canonical demo module) */}
      <style>{hudStyles}</style>

      <p className="nk-cid__lbl">Attach, write, record, and see what still runs: all of it floats over the conversation</p>
      <div className="nk-cid__stage">
        {/* the REAL faceted chat ground, the one unified primitive */}
        <NockerlFacetedBackground bare aria-hidden="true" />
        <div className="nk-cid__feed" ref={feedRef}>
          <NockerlMessage from="agent">The chat input floats over the conversation, and the messages scroll below it.</NockerlMessage>
          <NockerlMessage from="user">And the thick cyan edge says that it floats?</NockerlMessage>
          <NockerlMessage from="agent">Exactly. Write something, and the microphone becomes an arrow.</NockerlMessage>
          {sent.map((one, i) => (
            <Fragment key={i}>
              <NockerlMessage
                from="user"
                status="sent"
                media={one.pictures.length > 0 && <NockerlPhotos photos={one.pictures.map(({ src, alt = '' }, at) => ({ id: `${at}`, alt, width: 104, height: 104, content: <img src={src} alt="" /> }))} />}
              >
                {one.text}
              </NockerlMessage>
              <NockerlMessage from="agent" status={isWritten(one) ? 'working' : one.reply === 'stopped' ? 'stopped' : undefined} statusText={one.reply === 'asks' ? 'Waits for you' : undefined}>
                {/* Nothing yet, until the first word comes. */}
                {one.reply === 'working' ? undefined : (WORDS[one.reply] ?? 'Looking into it.')}
              </NockerlMessage>
            </Fragment>
          ))}
        </div>

        <div className="nk-cid__dock">
          {/* the WHOLE integration rides the published API: the attachments
              MODEL renders the popover inside the component (warm dismissable edge vs the
              pill's persistent cyan), and the Recording HUD mounts
              through the generic contextAccessory slot. One component, adoption-ready. */}
          <NockerlChatInput
            value={value}
            onValueChange={setValue}
            onSend={send}
            onMic={startRecording}
            action={recording ? { icon: <NockerlIcon name="check" />, label: 'Finish the recording', onClick: finishRecording } : undefined}
            onAttach={attach}
            attachments={pending}
            onRemoveAttachment={(i) => setPending((p) => p.filter((_, j) => j !== i))}
            contextAccessory={
              recording ? (
                <RecordingHud phase="recording" levels={levels} elapsed={elapsed} onCancel={() => setRecording(false)} />
              ) : undefined
            }
            question={
              asked < 0
                ? undefined
                : {
                    id: `${asked}`,
                    line: '1 question',
                    title: 'Run this command?',
                    content: <NockerlCodeBlock size="slim" code={`bun run look-into "${about(sent[asked]!)}"`} wrap />,
                    actions: (
                      <NockerlApprovalActions
                        confirmLabel="Allow"
                        others={[
                          {
                            label: 'Always allow',
                            onClick: () => {
                              setAlways(true);
                              allow(asked);
                            },
                          },
                        ]}
                        onConfirm={() => allow(asked)}
                        onCancel={() => turn(asked, 'denied')}
                      />
                    ),
                  }
            }
            onStop={sent.some(isWritten) ? stopReply : undefined}
            stopping={sent.some(({ reply }) => reply === 'stopping')}
            running={{
              line: running > 0 ? `${running} running` : undefined,
              time: jobs.some(isTimer) ? '3:30 PM' : undefined,
              jobs: jobs.map((job) => (isTimer(job) ? job : { ...job, onStop: () => stop(job.id) })),
            }}
          />
        </div>
      </div>

      <p className="nk-cid__lbl" style={{ marginTop: 'var(--space-5)' }}>
        On a folded Fold (360), an open one (840) and a wide window (1040): a reply and the pill are equally wide. Scroll to
        the right
      </p>
      <div className="nk-cid__widestrip">
        {WIDE_STAGES.map((st) => (
          <div className="nk-cid__wstage" style={{ width: st.width }} key={st.label}>
            <NockerlFacetedBackground bare aria-hidden="true" />
            <span className="nk-cid__wcap">{st.label}</span>
            <NockerlMessage from="agent">A conversation never gets wider than this, so its lines stay easy to read.</NockerlMessage>
            <NockerlMessage from="user">And the pill is as wide as your reply.</NockerlMessage>
            <NockerlChatInput value="" onValueChange={() => {}} onSend={() => {}} onMic={() => {}} ariaLabel={'Message (' + st.label + ')'} />
          </div>
        ))}
      </div>

      <p className="nk-cid__count">
        <b>{sent.length}</b> {sent.length === 1 ? 'message' : 'messages'} sent, <b>{pending.length}</b>{' '}
        {pending.length === 1 ? 'picture waits' : 'pictures wait'}, and it <b>{recording ? 'records' : 'does not record'}</b>.
        The plus attaches a picture, which is a message by itself. The microphone records until a click on the check, which puts a few words into
        the field, or on Cancel. Enter sends, and a long press on the round button changes over between sending and recording. The tag on the
        line shows what still runs, and while a reply is written, "Stop" stands beside it. In the middle of it, the agent asks whether it may
        run a command.
      </p>
    </div>
  );
}
