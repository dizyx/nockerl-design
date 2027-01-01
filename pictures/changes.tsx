/**
 * changes.tsx: the files that have changed in a project, in a pane that scrolls, with all other files below them and the window in which one opens, for
 * changes.browser.ts.
 */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlChanges, NockerlFileViewer, NockerlTree, type NockerlChangedFile, type NockerlFile } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
const opened: string[] = [];
let give = (_files: NockerlChangedFile[]): void => {};

function App({ first }: { first: NockerlChangedFile[] }) {
  const [files, setFiles] = useState(first);
  const [open, setOpen] = useState<NockerlFile & { from: HTMLElement }>();
  give = (next) => flushSync(() => setFiles(next));
  return (
    <div id="pane" style={{ width: 370, height: 560, overflow: 'auto' }}>
      <NockerlChanges
        files={files}
        open={open?.path}
        onOpen={(path, from) => {
          opened.push(path);
          setOpen({ path, from, change: { before: 'one\n', after: 'two\n' } });
        }}
      />
      <NockerlTree quiet ariaLabel="All files" nodes={[{ id: 'src', name: 'src', kind: 'folder' }]} expandedIds={new Set()} />
      <div style={{ height: 400 }} />
      <NockerlFileViewer file={open} from={open?.from} onDismiss={() => setOpen(undefined)} />
    </div>
  );
}

let shown = 0;
async function show(first: NockerlChangedFile[]): Promise<void> {
  await fonts;
  opened.length = 0;
  flushSync(() => root.render(<App key={++shown} first={first} />));
}
Object.assign(globalThis, { show, opened, give: (files: NockerlChangedFile[]) => give(files) });
