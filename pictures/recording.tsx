/** recording.tsx: the page for recording.browser.ts, the pill of a recording alone, and above the message box. */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlChatInput, NockerlRecordingHud, type NockerlRecordingHudProps } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
let key = 0;
/** What a test can say from outside. A function does not get into the page, so it says only whether there is a button. */
export interface Given extends Omit<NockerlRecordingHudProps, 'mark' | 'onCancel'> {
  cancels?: boolean;
}
function show({ cancels, ...props }: Given, isNew = false, inBox = false): void {
  if (isNew) key++;
  const pill = <NockerlRecordingHud {...props} onCancel={cancels ? () => {} : undefined} />;
  flushSync(() => root.render(<div key={key}>{inBox ? <NockerlChatInput value="" onValueChange={() => {}} onSend={() => {}} onMic={() => {}} contextAccessory={pill} /> : pill}</div>));
}
/** Until the browser has drawn it, and has told every part how large it is. */
const drawn = (): Promise<void> => new Promise((done) => new ResizeObserver(() => done()).observe(document.querySelector('.nk-hud')!));
Object.assign(globalThis, { ready: fonts, show, drawn });
