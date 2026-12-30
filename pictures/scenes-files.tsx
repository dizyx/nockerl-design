/**
 * scenes-files.tsx: the scenes with the name of a file in a text, and with the window that opens out of it. scenes.tsx has all others, and says what a scene is.
 */
import type { ReactNode } from 'react';
import type { Scene } from './scene';
import { NockerlFileLink, NockerlFileViewer, NockerlMessage, NockerlProse, NockerlProseTable, type NockerlFile } from '../packages/react/src/index';

const nothing = (): void => undefined;
const Name = ({ path, lines }: { path: string; lines?: [number, number?] }) => <NockerlFileLink path={path} line={lines?.[0]} lastLine={lines?.[1]} onOpen={nothing} />;

const link: Scene = {
  name: 'file-link',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div>
      <NockerlMessage from="user" status="sent">
        <NockerlProse density="compact">
          <p>
            Is <Name path="notes/pump.md" /> still true?
          </p>
        </NockerlProse>
      </NockerlMessage>
      <NockerlMessage from="agent">
        <NockerlProse density="compact">
          <p>
            Yes. The wheel is in <Name path="src/pump/wheel.ts" lines={[31, 40]} />, and <code>turns</code> is what it gives back. One of its tests is in <Name path="packages/garden/src/test/kotlin/com/example/garden/pump/WheelTest.kt" />.
          </p>
          <ul>
            <li>
              <Name path="Dockerfile" />, <Name path="styles/pump.css" /> and <Name path="data/pump.json" />
            </li>
            <li>
              without a sign of its own: <Name path="notes/parts.txt" /> and <Name path="plans/wheel.stl" />
            </li>
          </ul>
          <blockquote>
            <p>
              In gray words: <Name path="notes/lid.md" />
            </p>
          </blockquote>
        </NockerlProse>
      </NockerlMessage>
      <NockerlProse density="page">
        <p>
          In a page to read: <Name path="notes/pump.md" />, and a line below it with <code>code</code>.
        </p>
      </NockerlProse>
    </div>
  ),
};

const PAGE = (
  <>
    <h1>The pump in the garden</h1>
    <p>
      It has run for six years, and <strong>nobody has cleaned it</strong>. Here is how that is done, and what it needs. The parts stand in <Name path="notes/parts.md" />.
    </p>
    <h2>What it needs</h2>
    <NockerlProseTable>
      <thead>
        <tr>
          <th>Part</th>
          <th align="right">How many</th>
          <th>From</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Seal</td>
          <td align="right">1</td>
          <td>the shop in the village</td>
        </tr>
        <tr>
          <td>Screw</td>
          <td align="right">4</td>
          <td>the box below the bench</td>
        </tr>
      </tbody>
    </NockerlProseTable>
    <h2>How it is done</h2>
    <ol>
      <li>Close the tap, and wait until nothing comes any more.</li>
      <li>
        Take the lid off. One of its screws is short, so it is best to put them down <em>in the order in which they came out</em>.
      </li>
    </ol>
    <h3>If it does not turn after that</h3>
    <p>Then the wheel sits too low. There is a ring below it, and it comes in two thicknesses.</p>
  </>
);
const CODE = `import { liters, type Pump } from './pump';

/** How fast the wheel has to turn, in turns for each minute. */
export function turns(pump: Pump, wanted: number): number {
  if (wanted <= 0) return 0; // nobody wants any water
  const perTurn = pump.liters * (1 - pump.loss);
  return Math.min(pump.fastest, Math.ceil(wanted / perTurn));
}
`;
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="1600" height="1000" fill="#f4f5f7"/><rect x="160" y="100" width="640" height="60" rx="12" fill="#34d399"/><rect x="160" y="240" width="1280" height="660" rx="32" fill="#34d399" opacity=".3"/></svg>')}`;

/** The window is there at once, and as large as the picture. */
const opened = (name: string, file: NockerlFile, more: Partial<Scene> = {}): Scene => ({
  name: `file-viewer-${name}`,
  widths: [411, 850],
  on: 'chat',
  show: (): ReactNode => (
    <div style={{ height: 'calc(100vh - 16px)' }}>
      <NockerlMessage from="agent">The page behind it.</NockerlMessage>
      <NockerlFileViewer file={file} onDismiss={nothing} />
    </div>
  ),
  ...more,
});

export const FILES: Scene[] = [
  link,
  opened('page', { path: 'notes/pump.md', content: { kind: 'text', text: '# The pump in the garden\n', page: PAGE } }),
  opened('code', { path: 'src/pump/wheel.ts', line: 40, lastLine: 42, content: { kind: 'text', text: Array(9).fill(CODE).join('\n') } }),
  opened('picture', { path: 'pictures/plan.png', content: { kind: 'picture', src: PICTURE, bytes: 214_000 } }, { waitFor: '.nk-fv__picture img[data-loaded]' }),
  opened('nothing', { path: 'packages/garden/src/main/resources/fonts/pump.md', content: { kind: 'failed', why: 'The project does not answer.', onRetry: nothing } }),
  opened('waits', { path: 'notes/pump.md' }),
  // In an own width: what it looks like where the page behind it is seen at every side.
  opened('waits-code', { path: 'src/pump/wheel.ts' }, { widths: [850] }),
];
