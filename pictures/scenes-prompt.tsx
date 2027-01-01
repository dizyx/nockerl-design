/** A field for a prompt: with its microphone, and in every state of a recording. */
import { NockerlButton, NockerlTextArea, type NockerlFieldRecording, type NockerlTextAreaProps } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const SHORT = 'Build the third idea, as a page that I can touch';
const LONG =
  'Take the sun that goes down behind the peaks, and dig deeper into that one. I want to see how the light changes when it gets lower. It has to work on the Fold when it is closed, and from the other side of the room I should know how much time is left. Show me three ways, and one of them should be daring.';
const says = (phase: NockerlFieldRecording['phase']): NockerlFieldRecording => ({
  phase,
  elapsedLabel: '0:48',
  amplitudes: [0.02, 0.2, 0.06, 0.3, 0.1],
  errorMessage: 'Nothing was heard',
  onCancel: nothing,
  onDone: nothing,
  onRetry: nothing,
});
const Prompt = (more: Partial<NockerlTextAreaProps>) => (
  <NockerlTextArea label="What should it do?" showLabel={false} placeholder="What should it do?" value="" minRows={1} onChange={nothing} onMic={nothing} {...more} />
);
const account = <NockerlButton size="sm" variant="ghost" text="Personal 2" />;

const prompt: Scene = {
  name: 'prompt',
  widths: [411, 900],
  show: () => (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 370px), 1fr))', alignItems: 'start' }}>
      <Prompt />
      <Prompt value={SHORT} accessory={account} autoFocus />
      <Prompt recording={says('recording')} />
      <Prompt value={SHORT} accessory={account} recording={says('recording')} />
      <Prompt recording={says('transcribing')} />
      <Prompt recording={says('error')} />
      <Prompt value={SHORT} recording={{ ...says('error'), errorMessage: 'The microphone belongs to another app right now' }} />
      <Prompt micDisabled accessory={account} />
      <NockerlTextArea label="What it is for" value={LONG} onChange={nothing} onMic={nothing} helperText="Every session reads it" />
    </div>
  ),
};

export const PROMPT: Scene[] = [prompt];
