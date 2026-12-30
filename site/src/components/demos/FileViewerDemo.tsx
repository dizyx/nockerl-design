/**
 * FileViewerDemo: names of files in a reply, and the window that grows out of them. One of the files still loads for a moment, and one can't be opened at the
 * first try. What is in them is made up.
 */
import { useRef, useState } from 'react';
import {
  NockerlCodeBlock,
  NockerlFacetedBackground,
  NockerlFileLink,
  NockerlFileViewer,
  NockerlIcon,
  NockerlListItem,
  NockerlMessage,
  NockerlProse,
  NockerlProseTable,
  type NockerlFile,
  type NockerlFileContent,
  type NockerlFileName,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-fvd { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-fvd > :not(.nk-fb-surface) { position: relative; }
.nk-fvd__list { margin-top: var(--space-4); }
`;

const CODE = `import type { Pump } from './pump';

/** How fast the wheel has to turn, in turns for each minute. */
export function turns(pump: Pump, wanted: number): number {
  if (wanted <= 0) return 0; // nobody wants any water
  const perTurn = pump.liters * (1 - pump.loss);
  return Math.min(pump.fastest, Math.ceil(wanted / perTurn));
}
`;
/** The same as a longer file, with a function for each of the wheels. */
const WHEELS = [CODE, ...Array.from({ length: 24 }, (_, i) => `/** The wheel number ${i + 1}, counted from below. */\nexport const wheel${i + 1} = (pump: Pump): number => turns(pump, ${(i + 1) * 5});\n`)].join('\n');

const MARKDOWN = `# The pump in the garden

It has run for six years, and **nobody has cleaned it**. Here is how that is done, and what it needs.

## What it needs

| Part | How many | From |
| --- | ---: | --- |
| Seal | 1 | the shop in the village |
| Screw | 4 | the box below the bench |

## How it is done

1. Close the tap, and wait until nothing comes any more.
2. Take the lid off. One of its screws is short, so it is best to put them down _in the order in which they came out_.
3. Lift the wheel, and the old seal comes with it.

### If it does not turn after that

Then the wheel sits too low. There is a ring below it, and it comes in two thicknesses. How fast it has to turn stands in \`src/wheel.ts\`:

\`\`\`ts
turns(pump, 12)
\`\`\`
`;

/** What a parser makes out of the text above. */
const Page = ({ onOpen }: { onOpen: (name: NockerlFileName, from: HTMLElement) => void }) => (
  <>
    <h1>The pump in the garden</h1>
    <p>
      It has run for six years, and <strong>nobody has cleaned it</strong>. Here is how that is done, and what it needs.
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
      <li>Lift the wheel, and the old seal comes with it.</li>
    </ol>
    <h3>If it does not turn after that</h3>
    <p>
      Then the wheel sits too low. There is a ring below it, and it comes in two thicknesses. How fast it has to turn stands in{' '}
      <NockerlFileLink path="src/wheel.ts" onOpen={(from) => onOpen({ path: 'src/wheel.ts' }, from)} />:
    </p>
    <NockerlCodeBlock language="ts" code="turns(pump, 12)" />
  </>
);

/** Lucide: file-text */
const SHEET = 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8';

/** So long a file is on its way. */
const ON_ITS_WAY = 900;

export default function FileViewerDemo() {
  const [open, setOpen] = useState<NockerlFile & { from: HTMLElement }>();
  const [late, setLate] = useState<'failed' | 'on its way' | 'there'>('failed');
  const row = useRef<HTMLButtonElement>(null);
  const show = (name: NockerlFileName, from: HTMLElement): void => setOpen({ ...name, from });
  const again = (): void => {
    setLate('on its way');
    window.setTimeout(() => setLate('there'), ON_ITS_WAY);
  };
  const contents: Record<string, NockerlFileContent | undefined> = {
    'notes/pump.md': { kind: 'text', text: MARKDOWN, page: <Page onOpen={show} /> },
    'src/wheel.ts': { kind: 'text', text: WHEELS },
    'logos/nockerl.svg': { kind: 'picture', src: '/favicon.svg' },
    'notes/parts.md': late === 'failed' ? { kind: 'failed', why: 'The project does not answer.', onRetry: again } : late === 'there' ? { kind: 'text', text: '# The parts\n\nA seal, and four screws.\n', page: <PartsPage /> } : undefined,
    'logs/pump.log': { kind: 'large', bytes: 48_000_000, most: 1_000_000 },
  };
  const file = (name: NockerlFileName) => <NockerlFileLink {...name} onOpen={(from) => show(name, from)} />;
  return (
    <div className="nk-fvd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="user" status="sent">
        How is the pump cleaned? Please write it down.
      </NockerlMessage>
      <NockerlMessage from="agent">
        <NockerlProse density="compact">
          <p>
            It is all in {file({ path: 'notes/pump.md' })} now. How fast the wheel turns after that is decided in {file({ path: 'src/wheel.ts', line: 4, lastLine: 8 })}, and the sign for the lid is{' '}
            {file({ path: 'logos/nockerl.svg' })}.
          </p>
          <p>
            Two files can't be shown: {file({ path: 'notes/parts.md' })} at the first try, and {file({ path: 'logs/pump.log' })} never.
          </p>
        </NockerlProse>
      </NockerlMessage>
      <div className="nk-fvd__list">
        <NockerlListItem
          ref={row}
          primary="pump.md"
          secondary="notes, 2 minutes ago"
          leadingIcon={<NockerlIcon path={SHEET} strokeWidth={1.5} />}
          onSelect={() => row.current && show({ path: 'notes/pump.md' }, row.current)}
        />
      </div>
      <NockerlFileViewer file={open && { ...open, content: contents[open.path] }} from={open?.from} onDismiss={() => setOpen(undefined)} />
    </div>
  );
}

const PartsPage = () => (
  <>
    <h1>The parts</h1>
    <p>A seal, and four screws.</p>
  </>
);
