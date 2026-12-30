/**
 * _greenhouse.tsx: the tasks and the files of a greenhouse, for the demos of its page and of its pane.
 */
import { useState, type ReactNode } from 'react';
import { NockerlIcon, NockerlTaskList, NockerlTree, type NockerlTask, type NockerlTool, type NockerlTreeNode } from '@dizyx/nockerl-react';

export const TASKS: NockerlTask[] = [
  { id: 'heating', name: 'The heating believes a broken sensor', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#12' },
  { id: 'water', name: 'Water the tomatoes by the weather', state: 'inProgress', steps: { done: 6, of: 9 }, number: '#14' },
  { id: 'door', name: 'A new sensor for the door', state: 'todo', number: '#9' },
  { id: 'beans', name: 'Which beans have room beside the wall in spring', state: 'todo', number: '#21' },
  { id: 'glass', name: 'A second pane of glass', state: 'backlog', number: '#30' },
];
export const FILES: NockerlTreeNode[] = [
  { id: 'sensors', name: 'sensors', kind: 'folder', children: [{ id: 'door.ts', name: 'door.ts', kind: 'file' }, { id: 'roof.ts', name: 'roof.ts', kind: 'file' }] },
  { id: 'heating', name: 'heating', kind: 'folder', children: [{ id: 'wait.ts', name: 'wait.ts', kind: 'file' }] },
  { id: 'README.md', name: 'README.md', kind: 'file' },
];
export const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', count: 5, icon: <NockerlIcon strokeWidth={1.5} path="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" /> },
  { id: 'files', label: 'Files', icon: <NockerlIcon strokeWidth={1.5} path="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /> },
];

function Files({ nodes }: { nodes: NockerlTreeNode[] }) {
  const [unfolded, setUnfolded] = useState(new Set(['sensors']));
  const [chosen, setChosen] = useState<string>();
  return <NockerlTree nodes={nodes} ariaLabel="Files of the greenhouse" expandedIds={unfolded} onToggleExpand={setUnfolded} selectedId={chosen} onSelect={setChosen} />;
}

/** What stands in the pane for one of the two tools. */
export const toolPage = (id: string, { tasks, files, onTask }: { tasks: NockerlTask[]; files: NockerlTreeNode[]; onTask?: (id: string) => void }): ReactNode =>
  id === 'tasks' ? <NockerlTaskList label="Tasks of the greenhouse" tasks={tasks} onOpen={onTask} /> : <Files nodes={files} />;
