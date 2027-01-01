/**
 * TextAreaDemo: fields for a text of several lines. One counts its letters, one has a microphone, and two can't be written in.
 *
 * The recording is none: its seconds go on, and the words that come out of it are always the same.
 */
import { useEffect, useState } from 'react';
import { NockerlTextArea } from '@dizyx/nockerl-react';

import { useRecording } from './_recording';

/** What somebody says into the microphone here, and how long it takes until the words are there. */
const SPOKEN = 'Look through the log of last night, and say in two sentences what was slow. When something has failed, write down when it began and what came before it.';
const WRITES = 1400;

// Only what is around the fields: how wide the demo is, and the words above its groups.
const STYLES = `
.nk-area-demo { font-family: var(--font-family-sans); max-width: 460px; }
.nk-area-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-area-demo__group + .nk-area-demo__group { margin-top: var(--space-8); }
`;

export default function TextAreaDemo() {
  const [prompt, setPrompt] = useState(
    'Summarize the open PRs in dizyx/nockerl and flag any that have failing CI.',
  );
  const [note, setNote] = useState('');

  // The microphone begins a recording, and the check ends it. The words come a moment later. "Cancel" brings none.
  const [task, setTask] = useState('');
  const [phase, setPhase] = useState<'recording' | 'transcribing'>();
  const { sound, again } = useRecording(phase === 'recording');
  useEffect(() => {
    if (phase !== 'transcribing') return;
    const there = window.setTimeout(() => {
      setPhase(undefined);
      setTask((words) => [words.trim(), SPOKEN].filter(Boolean).join(' '));
    }, WRITES);
    return () => window.clearTimeout(there);
  }, [phase]);

  return (
    <div className="nk-area-demo">
      <style>{STYLES}</style>

      <div className="nk-area-demo__group">
        <p className="nk-area-demo__lbl">Try them</p>
        <NockerlTextArea
          label="Task instructions"
          value={prompt}
          onChange={setPrompt}
          placeholder="Describe what the agent should do…"
          helperText="The agent runs with these instructions."
          maxLength={140}
        />
        <NockerlTextArea
          label="Notes"
          value={note}
          onChange={setNote}
          placeholder="Anything else to remember?"
          helperText="It grows while you type, up to 8 lines."
          minRows={2}
        />
      </div>

      <div className="nk-area-demo__group">
        <p className="nk-area-demo__lbl">With a microphone, for a prompt</p>
        <NockerlTextArea
          label="What should it do?"
          value={task}
          onChange={setTask}
          placeholder="Say it, or type it"
          minRows={1}
          onMic={() => {
            again();
            setPhase('recording');
          }}
          recording={phase && { ...sound, phase, onDone: () => setPhase('transcribing'), onCancel: () => setPhase(undefined) }}
        />
      </div>

      <div className="nk-area-demo__group">
        <p className="nk-area-demo__lbl">Turned off, and one that is only to read</p>
        <NockerlTextArea
          label="Turned off"
          value="Locked while the run is in progress."
          disabled
          minRows={2}
          helperText="Nobody can write here."
        />
        <NockerlTextArea
          label="Only to read"
          value={'What is new\n- The pages about the fields\n- Plain words everywhere'}
          readOnly
          minRows={3}
          helperText="One can copy it, but not change it."
        />
      </div>
    </div>
  );
}
