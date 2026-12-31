/**
 * scenes-changes.tsx: the scenes with what has changed in the files of a project, as a list, and in the window for a file. scenes.tsx has all others, and says
 * what a scene is.
 */
import type { ReactNode } from 'react';
import type { Scene } from './scene';
import { NockerlChanges, NockerlFileViewer, NockerlIcon, NockerlMessage, NockerlPane, NockerlTree, type NockerlChangedFile, type NockerlFile, type NockerlTreeNode } from '../packages/react/src/index';

const nothing = (): void => undefined;

const FIRST: NockerlChangedFile = { path: 'packages/garden/src/pump/wheel.ts', added: 124, removed: 31 };
const REST: NockerlChangedFile[] = [
  { path: 'packages/garden/src/pump/the-seal-below-the-wheel-and-the-ring-below-that.ts', added: 96, state: 'new' },
  { path: 'packages/garden/src/main/kotlin/com/example/garden/pump/Lid.kt', removed: 58, state: 'gone' },
  { path: 'src/valve.ts', from: 'src/tap.ts', added: 2 },
  { path: 'pictures/pump.png' },
  { path: 'notes/pump.md', added: 48, removed: 9 },
];
const WRITING = [{ ...FIRST, isWriting: true }, ...REST];
const ENDS = ['ts', 'tsx', 'css', 'md', 'kt', 'json', 'swift'];
const SIXTY = Array.from({ length: 60 }, (_, i): NockerlChangedFile => ({ path: `packages/beds/src/bed-${60 - i}.${ENDS[i % 7]}`, added: 1 + ((i * i * 7) % 211), removed: (i * 13) % 40 }));

const FILES: NockerlTreeNode[] = [
  {
    id: 'packages',
    name: 'packages',
    kind: 'folder',
    children: [
      { id: 'garden', name: 'garden', kind: 'folder' },
      { id: 'packages/garden.ts', name: 'garden.ts', kind: 'file' },
    ],
  },
  { id: 'notes', name: 'notes', kind: 'folder' },
  { id: 'README.md', name: 'README.md', kind: 'file' },
  { id: 'package.json', name: 'package.json', kind: 'file' },
];

const Pane = ({ children }: { children: ReactNode }) => (
  <NockerlPane pages={[{ id: 'files', label: 'Files', icon: <NockerlIcon path="M4 4h16v16H4Z" /> }]} open="files" onOpen={nothing} onDismiss={nothing} style={{ width: 370, flex: 'none' }}>
    {() => children}
  </NockerlPane>
);

const BEFORE = `import { liters, type Pump } from './pump';

/** How fast the wheel has to turn. */
export function turns(pump: Pump, wanted: number): number {
  const perTurn = pump.liters;
  return Math.ceil(wanted / perTurn);
}

export const stop = (pump: Pump): void => pump.close();

/** Nobody hears it at night. */
export const night = { from: 22, to: 6 };

export function isNight(hour: number): boolean {
  return hour >= night.from || hour < night.to;
}
`;
const AFTER = `import { liters, type Pump } from './pump';

/** How fast the wheel has to turn, in turns for each minute. */
export function turns(pump: Pump, wanted: number): number {
  if (wanted <= 0) return 0; // nobody wants any water
  const perTurn = pump.liters * (1 - pump.loss);
  return Math.min(pump.fastest, Math.ceil(wanted / perTurn));
}

export const stop = (pump: Pump): void => pump.close();

/** Nobody hears it at night. */
export const night = { from: 22, to: 6 };

export function isNight(hour: number): boolean {
  return hour >= night.from || hour < night.to;
}
`;

/** The window is there at once, and as large as the picture. */
const opened = (name: string, file: NockerlFile): Scene => ({
  name: `file-viewer-${name}`,
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <div style={{ height: 'calc(100vh - 16px)' }}>
      <NockerlMessage from="agent">The page behind it.</NockerlMessage>
      <NockerlFileViewer file={file} onDismiss={nothing} />
    </div>
  ),
});

export const CHANGES: Scene[] = [
  { name: 'changes', widths: [443, 852], show: () => <NockerlChanges files={WRITING} open="pictures/pump.png" onOpen={nothing} /> },
  {
    // While one is being written, with sixty, and afterwards.
    name: 'changes-pane',
    widths: [1440],
    show: () => (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
        <Pane>
          <NockerlChanges files={WRITING} onOpen={nothing} />
        </Pane>
        <Pane>
          <NockerlChanges files={SIXTY} onOpen={nothing} />
        </Pane>
        <Pane>
          <NockerlChanges files={[FIRST, ...REST.slice(0, 2)]} open={FIRST.path} onOpen={nothing} />
          <p style={{ margin: '14px 6px 2px', color: 'var(--color-on-card-muted)', font: '300 14px/20px Outfit' }}>All files</p>
          <NockerlTree quiet ariaLabel="All files" nodes={FILES} expandedIds={new Set(['packages'])} onToggleExpand={nothing} selectedId="packages/garden.ts" />
        </Pane>
      </div>
    ),
  },
  opened('change', { path: 'packages/garden/src/pump/wheel.ts', change: { before: BEFORE, after: AFTER } }),
  opened('change-page', { path: 'notes/pump.md', content: { kind: 'text', text: '# The pump\n', page: <h1>The pump</h1> }, change: { before: '# The pump\n\nIt has run for five years.\n', after: '# The pump\n\nIt has run for six years, and nobody has cleaned it.\n' } }),
  opened('change-new', { path: 'src/pump/seal.ts', change: { after: AFTER } }),
  opened('change-nothing', { path: 'data/all.json', change: { why: 'This file is larger than 1 MB.' } }),
];
