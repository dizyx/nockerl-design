/**
 * tools.tsx: a page with the cards of some tools in a reply, or with what the agent thinks. tools.browser.ts says which.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlCodeBlock, NockerlIcon, NockerlKeyValue, NockerlMessage, NockerlThinking, NockerlToolCard, type NockerlThinkingProps, type NockerlToolCardProps } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const ADDRESS = 'docs.example.com/en/getting-started/installation#what-you-need-before-you-start-and-a-little-more';
let shown = 0;

async function draw(content: ReactNode): Promise<void> {
  await fonts;
  shown++;
  flushSync(() =>
    root.render(
      <NockerlMessage key={shown} from="agent">
        {content}
      </NockerlMessage>,
    ),
  );
  await drawn();
}

/** Shows new cards, closed. */
const show = (cards: Omit<NockerlToolCardProps, 'icon'>[]): Promise<void> => draw(cards.map((card, i) => <NockerlToolCard key={i} icon={icon} {...card} />));
/** Shows a thought, and the card of a tool below it. */
const think = (props: NockerlThinkingProps): Promise<void> =>
  draw(
    <>
      <NockerlThinking {...props} />
      <NockerlToolCard icon={icon} name="Read" line="a.ts" status="done">
        Output
      </NockerlToolCard>
    </>,
  );

/** An open card with something to copy in each of its parts: a prompt, an address that has no room in the row, a field, and the output. */
const copies = (): Promise<void> =>
  draw(
    <NockerlToolCard icon={icon} name="Fetch" secondLine={{ text: ADDRESS, href: `https://${ADDRESS}` }} fullText="Which Node does it need?" fullTextLabel="Prompt" status="done" defaultExpanded>
      <NockerlKeyValue size="compact" items={[{ label: 'Reason', value: 'The build has stopped', copyText: 'The build has stopped' }]} />
      <NockerlCodeBlock filename="Output" code="Node 22.23.4 or newer" wrap />
    </NockerlToolCard>,
  );

/** Two frames, for a card that measures its words again. */
async function drawn(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

Object.assign(globalThis, { show, think, copies, drawn });
