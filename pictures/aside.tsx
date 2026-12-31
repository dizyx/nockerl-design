/**
 * aside.tsx: a page with one message box, as wide as a test wants it, and a few quiet words at the end of its empty field. aside.browser.ts says which.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlChatInput, NockerlIcon } from '../packages/react/src/index';
import { fonts } from './look';

const picture = document.getElementById('picture')!;
const root = createRoot(picture);
let shown = 0;

/** What a test can change. `has` is for the words at the end. */
export interface Shown {
  width: number;
  placeholder?: string;
  has?: boolean;
  value?: string;
}

function Box({ placeholder = 'Message Main', has = true, value: first = '' }: Omit<Shown, 'width'>) {
  const [value, setValue] = useState(first);
  // As the signs of Lucide come, with a line of 2.
  const aside = has ? { icon: <NockerlIcon path="m2 2 20 20" strokeWidth={2} />, words: 'No ZDR' } : undefined;
  return <NockerlChatInput value={value} onValueChange={setValue} onSend={() => {}} onMic={() => {}} onAttach={() => {}} placeholder={placeholder} aside={aside} />;
}

async function show({ width, ...props }: Shown): Promise<void> {
  await fonts;
  picture.style.width = `${width}px`;
  shown++;
  flushSync(() => root.render(<Box key={shown} {...props} />));
  // The field looks how high it has to be, and once more when its width has changed.
  for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}
Object.assign(globalThis, { show });
