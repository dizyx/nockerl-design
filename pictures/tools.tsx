/**
 * tools.tsx: a page with the cards of some tools in a reply. tools.browser.ts says which.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlIcon, NockerlMessage, NockerlToolCard, type NockerlToolCardProps } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
let shown = 0;

/** Shows new cards, closed. */
async function show(cards: Omit<NockerlToolCardProps, 'icon'>[]): Promise<void> {
  await fonts;
  shown++;
  flushSync(() =>
    root.render(
      <NockerlMessage key={shown} from="agent">
        {cards.map((card, i) => (
          <NockerlToolCard key={i} icon={icon} {...card} />
        ))}
      </NockerlMessage>,
    ),
  );
  await drawn();
}

/** Two frames, for a card that measures its words again. */
async function drawn(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

Object.assign(globalThis, { show, drawn });
