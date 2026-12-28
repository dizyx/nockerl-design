/**
 * prose.tsx: a page with a reply that has a table or a list in it. prose.browser.ts looks at them.
 */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlCodeBlock, NockerlMessage, NockerlProse, NockerlProseTable, type NockerlProseDensity } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

async function show(text: ReactNode, density: NockerlProseDensity = 'compact'): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      <NockerlMessage from="agent">
        <NockerlProse density={density}>{text}</NockerlProse>
      </NockerlMessage>,
    ),
  );
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

const showTable = (columns: number) =>
  show(
    <NockerlProseTable label="Files">
      <tbody>
        <tr>
          {Array.from({ length: columns }, (_, i) => (
            <td key={i}>reconnect.ts</td>
          ))}
        </tr>
      </tbody>
    </NockerlProseTable>,
  );

/** The first point has its words right inside of it, the second one in a paragraph. That depends on the empty lines in the text. */
const showList = (density: NockerlProseDensity) =>
  show(
    <ol>
      <li>
        Install the packages:
        <NockerlCodeBlock code="bun install" />
      </li>
      <li>
        <p>Start it:</p>
        <NockerlCodeBlock code="bun run dev" />
      </li>
      <li>Open the page</li>
    </ol>,
    density,
  );

Object.assign(globalThis, { showTable, showList });
