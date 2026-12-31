/** widget-card.tsx: the page for widget-card.browser.ts. One card, or several beside each other, each as wide and as high as the test says, or as high as it wants. */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlWidget, type NockerlWidgetBody, type NockerlWidgetProps } from '../packages/react/src/index';

export interface CardGiven extends Omit<NockerlWidgetProps, 'title' | 'body'> {
  title?: string;
  wide: number;
  high?: number;
  /** As from a server. */
  body?: unknown;
  /** A click on it opens something. With `href`, it is a link. */
  opens?: boolean;
}
const [opened, loaded]: [string[], string[]] = [[], []];
let put: (next: CardGiven) => void;

function Page() {
  const [{ title = 'Errors', wide, high, body, opens = true, ...rest }, setGiven] = useState<CardGiven>({ wide: 203 });
  put = setGiven;
  return (
    <div style={{ width: wide, height: high, margin: 40, display: 'grid' }}>
      <NockerlWidget
        title={title}
        body={body as NockerlWidgetBody}
        onOpen={opens ? (id = 'the card') => void opened.push(id) : undefined}
        picture={(src) => {
          if (!loaded.includes(src)) loaded.push(src);
          return <i data-src={src} />;
        }}
        {...rest}
      />
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { fonts, opened: () => opened.splice(0), loaded: () => loaded.splice(0), put: (next: CardGiven) => flushSync(() => put(next)) });
