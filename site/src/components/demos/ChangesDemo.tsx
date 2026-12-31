/**
 * ChangesDemo: what has changed in the files of a small project, and all of its files below that. A button writes the next one, and for three seconds that is the
 * cyan peak. A click on a row opens the file with its change. What is in the files is made up.
 */
import { useEffect, useState } from 'react';
import { NockerlButton, NockerlChanges, NockerlFileViewer, NockerlSurface, NockerlTree, type NockerlChangedFile, type NockerlFile, type NockerlFileChange, type NockerlTreeNode } from '@dizyx/nockerl-react';

const STYLES = `
.nk-chgd { display: grid; gap: var(--space-4); justify-items: start; }
.nk-chgd__card { box-sizing: border-box; width: min(400px, 100%); padding: var(--space-4) var(--space-3); }
.nk-chgd__all { margin: calc(var(--space-3) + var(--space-0-5)) calc(var(--space-1) + var(--space-0-5)) var(--space-0-5); color: var(--color-on-card-muted);
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
`;

/** A file with so many lines that are new, and so many that are gone. Nothing else in it is different. */
function written(name: string, added: number, removed: number): Required<Pick<NockerlFileChange, 'before' | 'after'>> {
  const line = (i: number, each: number): string => `export const ${name}${i} = { liters: ${i * each}, days: ${(i % 7) + 1} };`;
  const lines = (count: number, from: number, each: number): string[] => Array.from({ length: count }, (_, i) => line(from + i, each));
  const text = (rest: string[]): string => `${[...lines(12, 1, 2), ...rest].join('\n')}\n`;
  return { before: text(lines(removed, 13, 3)), after: text(lines(added, 13, 5)) };
}

const NOTES = { before: '# The pump\n\nIt has run for five years.\n', after: '# The pump\n\nIt has run for six years.\n\nNobody has cleaned it.\n' };
const FIRST: NockerlChangedFile[] = [
  { path: 'src/pump/wheel.ts', added: 31, removed: 12 },
  { path: 'src/pump/seal.ts', added: 60, state: 'new' },
  { path: 'notes/pump.md', added: 3, removed: 1 },
  { path: 'src/pump/valve.ts', from: 'src/tap.ts', added: 6 },
  { path: 'src/lid.ts', removed: 22, state: 'gone' },
];
const ALL: NockerlTreeNode[] = [
  {
    id: 'notes',
    name: 'notes',
    kind: 'folder',
    children: [
      { id: 'notes/parts.md', name: 'parts.md', kind: 'file', fileType: 'markdown' },
      { id: 'notes/pump.md', name: 'pump.md', kind: 'file', fileType: 'markdown' },
    ],
  },
  { id: 'src', name: 'src', kind: 'folder', children: [{ id: 'src/garden.ts', name: 'garden.ts', kind: 'file', fileType: 'typescript' }] },
  { id: 'package.json', name: 'package.json', kind: 'file', fileType: 'json' },
];

/** What the window shows of a file. An app gets that from its server. */
function openedOf(path: string, files: NockerlChangedFile[]): Pick<NockerlFile, 'content' | 'change'> {
  const its = files.find((file) => file.path === path);
  if (path === 'notes/pump.md') {
    const page = (
      <>
        <h1>The pump</h1>
        <p>It has run for six years.</p>
        <p>Nobody has cleaned it.</p>
      </>
    );
    return { change: NOTES, content: { kind: 'text', text: NOTES.after, page } };
  }
  const name = path.slice(path.lastIndexOf('/') + 1).replace(/\W.*/, '');
  const { before, after } = written(name, its?.added ?? 0, its?.removed ?? 0);
  if (!its) return { content: { kind: 'text', text: after } };
  if (its.state === 'new') return { change: { after: after.split('\n').slice(12).join('\n') } };
  if (its.state === 'gone') return { change: { before: before.split('\n').slice(12).join('\n') } };
  return { change: { before, after } };
}

/** How many lines there are after each of its steps. */
const STEPS = [4, 11, 19, 26, 38, 44];

export function ChangesDemo() {
  const [files, setFiles] = useState(FIRST);
  const [folders, setFolders] = useState(new Set<string>());
  const [open, setOpen] = useState<{ path: string; from: HTMLElement }>();
  const [step, setStep] = useState<number>();
  const [beds, setBeds] = useState(0);
  const isWriting = step !== undefined;

  // The file that is being written gets longer, and then it is done.
  useEffect(() => {
    if (step === undefined) return;
    const next = window.setTimeout(() => {
      const isDone = step >= STEPS.length;
      setFiles(([first, ...rest]) => (isDone ? [{ ...first!, isWriting: false }, ...rest] : [{ ...first!, added: STEPS[step]! }, ...rest]));
      setStep(isDone ? undefined : step + 1);
    }, 500);
    return () => window.clearTimeout(next);
  }, [step]);
  const write = (): void => {
    setBeds(beds + 1);
    setFiles([{ path: `src/beds/bed-${beds + 1}.ts`, added: 0, state: 'new', isWriting: true }, ...files]);
    setStep(0);
  };

  const show = (path: string, from: HTMLElement): void => setOpen({ path, from });
  return (
    <div className="nk-chgd">
      <style>{STYLES}</style>
      <NockerlSurface className="nk-chgd__card">
        <NockerlChanges files={files} open={open?.path} onOpen={show} />
        <p className="nk-chgd__all">All files</p>
        <NockerlTree quiet ariaLabel="All files" nodes={ALL} expandedIds={folders} onToggleExpand={setFolders} selectedId={open?.path} onSelect={show} />
      </NockerlSurface>
      <NockerlButton variant="secondary" size="sm" text="Write a file" disabled={isWriting} onClick={write} />
      <NockerlFileViewer file={open && { path: open.path, ...openedOf(open.path, files) }} from={open?.from} onDismiss={() => setOpen(undefined)} />
    </div>
  );
}

export default ChangesDemo;
