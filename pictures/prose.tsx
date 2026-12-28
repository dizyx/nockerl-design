/**
 * prose.tsx: a page with a table in a reply. prose.browser.ts says how many columns it has.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlMessage, NockerlProse, NockerlProseTable } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

async function show(columns: number): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      <NockerlMessage from="agent">
        <NockerlProse density="compact">
          <NockerlProseTable label="Files">
            <tbody>
              <tr>
                {Array.from({ length: columns }, (_, i) => (
                  <td key={i}>reconnect.ts</td>
                ))}
              </tr>
            </tbody>
          </NockerlProseTable>
        </NockerlProse>
      </NockerlMessage>,
    ),
  );
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

Object.assign(globalThis, { show });
