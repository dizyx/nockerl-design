/**
 * RecordingHudDemo: the pill of a recording, with the sign of Nockerl Voice and without one. Both show the same recording. The buttons below really pause it, end it
 * and begin anew, and the picker shows every phase by itself.
 *
 * How a pill goes away is the business of its app. Here it does it as in Nockerl Voice: one reads for a moment what became of the words, and then it falls down and fades.
 */
import { useEffect, useRef, useState } from 'react';
import { NockerlIcon, NockerlIconButton, NockerlProductMark, NockerlRecordingHud, NockerlSegmentedControl, type NockerlRecordingHudPhase } from '@dizyx/nockerl-react';
import { useRecording } from './_recording';

const STYLES = `
.nk-hud-demo { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-hud-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-hud-demo__row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--space-6); }
.nk-hud-demo__stack { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.nk-hud-demo__variant { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-hud-demo__cap { margin: 0; font-size: var(--font-size-12); color: var(--color-on-canvas); }
.nk-hud-demo__cap b { font-weight: var(--font-weight-semibold); }
.nk-hud-demo__cap span { color: var(--color-on-canvas-muted); }
/* Scrolls when the row is wider than a phone. The padding keeps the focus ring from being cut off. */
.nk-hud-demo__phases { display: flex; max-width: calc(100% + var(--space-2)); overflow-x: auto; padding: var(--space-1); margin: calc(-1 * var(--space-1)); }
.nk-hud-demo__controls { margin-top: var(--space-4); display: inline-flex; align-items: center; gap: var(--space-2);
  padding: var(--space-2); border-radius: var(--radius-control);
  background: var(--color-canvas-alt); border: var(--space-px) solid var(--color-card-hairline);
  box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent); }
.nk-hud-demo__pill--goes { animation: nk-hud-demo-goes .36s ease-in forwards; }
@keyframes nk-hud-demo-goes { to { opacity: 0; transform: translateY(160%); } }
@media (prefers-reduced-motion: reduce) { @keyframes nk-hud-demo-goes { to { opacity: 0; } } }
`;

const Pause = (
  <NockerlIcon>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </NockerlIcon>
);
const GoOn = <NockerlIcon path="M8 5v14l11-7z" />;
const Stop = (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
);

const PHASES: { value: NockerlRecordingHudPhase; label: string }[] = [
  { value: 'recording', label: 'Recording' },
  { value: 'paused', label: 'Paused' },
  { value: 'transcribing', label: 'Transcribing' },
  { value: 'result', label: 'Result' },
  { value: 'error', label: 'Error' },
];
/** So long the words are on their way here, so long one reads what became of them, and so long the pill falls. */
const [ON_ITS_WAY, READ, FALLS] = [1300, 1800, 360];

export default function RecordingHudDemo() {
  const [phase, setPhase] = useState<NockerlRecordingHudPhase>('recording');
  const [pasted, setPasted] = useState(true);
  const [goes, setGoes] = useState(false);
  const { sound, again } = useRecording(phase === 'recording', 8);
  const timers = useRef<number[]>([]);
  const stopTimers = (): void => timers.current.splice(0).forEach((one) => window.clearTimeout(one));
  useEffect(() => stopTimers, []);

  const turn = (next: NockerlRecordingHudPhase): void => {
    stopTimers();
    setGoes(false);
    setPhase(next);
  };
  const begin = (): void => {
    turn('recording');
    again();
  };
  const finish = (): void => {
    turn('transcribing');
    const steps: [number, () => void][] = [[ON_ITS_WAY, () => setPhase('result')], [ON_ITS_WAY + READ, () => setGoes(true)], [ON_ITS_WAY + READ + FALLS, begin]];
    timers.current = steps.map(([after, step]) => window.setTimeout(step, after));
  };

  const hud = { phase, pasted, ...sound, errorMessage: 'The microphone is gone. Is another app using it?', className: goes ? 'nk-hud-demo__pill--goes' : undefined };
  const isLive = phase === 'recording' || phase === 'paused';
  return (
    <div className="nk-hud-demo">
      <style>{STYLES}</style>

      <p className="nk-hud-demo__lbl">The same recording twice, with a sign and without one</p>
      <div className="nk-hud-demo__row">
        <div className="nk-hud-demo__stack">
          <div className="nk-hud-demo__row">
            <div className="nk-hud-demo__variant">
              <NockerlRecordingHud {...hud} mark={<NockerlProductMark product="voice" size={16} ariaLabel={null} />} />
              <p className="nk-hud-demo__cap">
                <b>With the sign of the app</b>: <span>here it is Nockerl Voice</span>
              </p>
            </div>
            <div className="nk-hud-demo__variant">
              <NockerlRecordingHud {...hud} showBrand={false} />
              <p className="nk-hud-demo__cap">
                <b>Without it</b>: <span>for a place that already shows whose it is</span>
              </p>
            </div>
          </div>

          <div className="nk-hud-demo__controls" role="group" aria-label="The recording">
            {phase === 'paused' ? (
              <NockerlIconButton icon={GoOn} label="Go on with the recording" onClick={() => turn('recording')} />
            ) : (
              <NockerlIconButton icon={Pause} label="Pause the recording" disabled={phase !== 'recording'} onClick={() => turn('paused')} />
            )}
            <NockerlIconButton icon={Stop} label="Finish the recording" variant="filled-circle" accent="var(--color-status-error)" disabled={!isLive} onClick={finish} />
            <NockerlIconButton icon={<NockerlIcon name="x" />} label="Cancel the recording" onClick={begin} />
          </div>
        </div>

        <div className="nk-hud-demo__stack">
          <span className="nk-hud-demo__lbl" style={{ margin: 0 }}>
            Phase
          </span>
          <div className="nk-hud-demo__phases">
            <NockerlSegmentedControl label="Phase" size="sm" segments={PHASES} value={phase} onChange={(next) => (next === 'recording' ? begin() : turn(next as NockerlRecordingHudPhase))} />
          </div>
          {phase === 'result' && (
            <NockerlSegmentedControl
              label="What became of the words"
              size="sm"
              segments={[
                { value: 'pasted', label: 'Pasted' },
                { value: 'copied', label: 'Copied' },
              ]}
              value={pasted ? 'pasted' : 'copied'}
              onChange={(next) => setPasted(next === 'pasted')}
              style={{ marginTop: 'var(--space-3)' }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
