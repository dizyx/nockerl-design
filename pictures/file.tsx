/**
 * file.tsx: a chat with names of files in it, and a list of files, for file.browser.ts. A click opens the window. What is in the files is made up.
 */
import { fonts } from './look';
import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlFileLink, NockerlFileViewer, NockerlListItem, NockerlMessage, NockerlProse, type NockerlFile, type NockerlFileContent, type NockerlFileName } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
// A test makes up its fingers, with the numbers from 90 on. The browser holds only real ones.
const { setPointerCapture } = Element.prototype;
Element.prototype.setPointerCapture = function (id) {
  if (id < 90) setPointerCapture.call(this, id);
};

/** So many lines of code, and each says which one it is. */
const code = (lines: number): string => `${Array.from({ length: lines }, (_, i) => `export const pump${i + 1} = { liters: ${i * 3}, name: 'The pump number ${i + 1}' };`).join('\n')}\n`;
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#34d399"/></svg>')}`;

/** Something in a page that has to know how much room it has, like a chart. */
function Measures() {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => void called.push(`${box.current!.clientWidth} wide`), []);
  return <div ref={box} />;
}

/** A page to read, as a parser makes it. */
const Page = ({ open }: { open: (name: NockerlFileName, from: HTMLElement) => void }) => (
  <>
    <h1>The pump in the garden</h1>
    <p>
      It has run for six years, and <strong>nobody has cleaned it</strong>. What it needs stands in <NockerlFileLink path="notes/parts.md" onOpen={(from) => open({ path: 'notes/parts.md' }, from)} />.
    </p>
    {Array.from({ length: 20 }, (_, i) => (
      <Fragment key={i}>
        <h2>Step {i + 1}</h2>
        <p>First comes the lid. It has four screws, and one of them is short, so it is best to put them down in the order in which they came out. Then the wheel can be lifted, and the old seal comes with it.</p>
      </Fragment>
    ))}
    <Measures />
    <details>
      <summary>Where it came from</summary>
      <a href="#there">The one who has built it</a>
    </details>
  </>
);

/** For these there is no room, in no window. */
const DEEP = 'packages/the-pump-in-the-garden/src/components/the-wheel-and-everything-that-turns-with-it';
const LONG = `${DEEP}/a-very-long-name-that-says-everything-about-the-wheel-and-also-about-the-seal-below-it-and-the-lid-above-it-and-the-screws.notes.md`;

const FILES = (open: (name: NockerlFileName, from: HTMLElement) => void): Record<string, NockerlFileContent> => ({
  'notes/pump.md': { kind: 'text', text: '# The pump in the garden\n\nIt has run for six years.\n', page: <Page open={open} /> },
  'notes/parts.md': { kind: 'text', text: '# The parts\n\nA seal, and four screws.\n', page: <h1>The parts</h1> },
  [LONG]: { kind: 'text', text: '# The wheel\n', page: <h1>The wheel</h1> },
  [`${DEEP}/wheel.md`]: { kind: 'text', text: '# The wheel\n', page: <h1>The wheel</h1> },
  'src/pump.ts': { kind: 'text', text: code(120) },
  'src/pumps.ts': { kind: 'text', text: code(30_000) },
  'pictures/pump.png': { kind: 'picture', src: PICTURE, bytes: 214_000 },
  'pictures/slow.png': { kind: 'picture', src: '/slow.png' },
  'pictures/gone.png': { kind: 'picture', src: 'data:image/png;base64,AAAA' },
  'notes/empty.txt': { kind: 'text', text: '\n' },
  'fonts/pump.woff2': { kind: 'other', what: 'a font' },
  'logs/pump.log': { kind: 'large', bytes: 48_000_000, most: 1_000_000 },
  'notes/lost.md': { kind: 'failed', why: 'The project does not answer.', onRetry: () => void called.push('again') },
});
const NAMES: NockerlFileName[] = [
  { path: 'notes/pump.md' },
  { path: 'src/pump.ts', line: 60 },
  { path: 'src/pumps.ts', line: 15_000, lastLine: 15_003 },
  { path: 'pictures/pump.png' },
  { path: 'pictures/gone.png' },
  { path: 'pictures/slow.png' },
  { path: 'notes/empty.txt' },
  { path: 'fonts/pump.woff2' },
  { path: 'logs/pump.log' },
  { path: 'notes/lost.md' },
  { path: LONG },
  { path: `${DEEP}/wheel.md` },
];

const called: string[] = [];
/** What is in one of the files from now on. Without anything, it still loads. */
let give = (_path: string, _content: NockerlFileContent | undefined): void => {};
/** Puts words above the chat, so that all names move down. */
let push = (_height: number): void => {};
let take = (): void => {};
/** What the app gives the focus to when somebody closes the window. By itself, that is the name. */
let next: string | undefined;

/** What is in the files of `late` still loads. */
function App({ late }: { late: string[] }) {
  const [open, setOpen] = useState<NockerlFile & { from: HTMLElement }>();
  const [above, setAbove] = useState(0);
  const [isThere, setThere] = useState(true);
  const row = useRef<HTMLButtonElement>(null);
  const show = (name: NockerlFileName, from: HTMLElement): void => setOpen({ ...name, from });
  const [files, setFiles] = useState<Record<string, NockerlFileContent | undefined>>(() => ({ ...FILES(show), ...Object.fromEntries(late.map((path) => [path, undefined])) }));
  give = (path, content) => flushSync(() => setFiles((all) => ({ ...all, [path]: content })));
  push = (height) => flushSync(() => setAbove(height));
  take = () => flushSync(() => setThere(false));
  return (
    <div style={{ minHeight: '200vh', paddingTop: 200 + above }}>
      {isThere && (
        <NockerlMessage from="agent">
          <NockerlProse density="compact">
            {NAMES.map((name) => (
              <p key={name.path}>
                It stands in <NockerlFileLink {...name} onOpen={(from) => show(name, from)} />, and nobody has looked at it for a while.
              </p>
            ))}
          </NockerlProse>
        </NockerlMessage>
      )}
      <div id="list">
        <NockerlListItem ref={row} primary="pump.md" secondary="notes" onSelect={() => show({ path: 'notes/pump.md' }, row.current!)} />
      </div>
      <NockerlFileViewer
        file={open && { ...open, content: files[open.path] }}
        from={open?.from}
        onDismiss={() => {
          setOpen(undefined);
          if (next) document.querySelector<HTMLElement>(next)!.focus();
        }}
      />
    </div>
  );
}

let shown = 0;
async function show(late: string[] = [], goesTo?: string): Promise<void> {
  await fonts;
  called.length = 0;
  next = goesTo;
  flushSync(() => root.render(<App key={++shown} late={late} />));
}
Object.assign(globalThis, { show, called, code, give: (path: string, content: NockerlFileContent | undefined) => give(path, content), push: (height: number) => push(height), take: () => take() });
