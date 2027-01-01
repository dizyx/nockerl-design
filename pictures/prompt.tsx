/** prompt.tsx: the page for prompt.browser.ts. One field for a prompt, in any width and in any state. */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlIcon, NockerlIconButton, NockerlTextArea, type NockerlFieldRecording, type NockerlTextAreaProps } from '../packages/react/src/index';
import { fonts } from './look';

const nothing = (): void => undefined;
const root = createRoot(document.getElementById('picture')!);

export interface Given {
  text?: string;
  phase?: NockerlFieldRecording['phase'];
  error?: string;
  hasAccount?: boolean;
  hasCorner?: boolean;
  restRows?: number;
  more?: Partial<NockerlTextAreaProps>;
}
let place = 0;
/** How often somebody pressed the cross of the corner. The test reads it. */
let cornerClicks = 0;
/** What the app says. A new one stands there from the beginning. */
function show({ text = '', phase, error = 'Nothing was heard', hasAccount = true, hasCorner = false, restRows, more }: Given, width = 380, isNew = false): void {
  if (isNew) {
    place++;
    cornerClicks = 0;
  }
  const recording: NockerlFieldRecording | undefined = phase && {
    phase,
    elapsedLabel: '0:48',
    amplitudes: [0.02, 0.2, 0.06, 0.3, 0.1],
    errorMessage: error,
    onCancel: nothing,
    onDone: nothing,
    onRetry: nothing,
  };
  flushSync(() =>
    root.render(
      <div key={place} style={{ width }}>
        <NockerlTextArea
          label="What should it do?"
          showLabel={false}
          placeholder="What should it do?"
          value={text}
          minRows={1}
          restRows={restRows}
          onChange={nothing}
          onMic={nothing}
          recording={recording}
          accessory={hasAccount && <NockerlButton size="sm" variant="ghost" text="Personal 2" />}
          corner={hasCorner && <NockerlIconButton variant="plain" icon={<NockerlIcon name="x" />} label="Take it away" onClick={() => void cornerClicks++} />}
          {...more}
        />
      </div>,
    ),
  );
}
Object.assign(globalThis, { show, ready: fonts, cornerClicks: () => cornerClicks });
