/**
 * scenes-lists.tsx: tables, trees, the entries of a menu, and steps.
 */
import type { ReactNode } from 'react';
import {
  NockerlFileExplorer,
  NockerlIcon,
  NockerlIconButton,
  NockerlListboxOption,
  NockerlNavItem,
  NockerlStepper,
  NockerlSurface,
  NockerlTable,
  NockerlTodoWidget,
  NockerlTree,
  type NockerlTableColumn,
  type NockerlTreeNode,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const Two = ({ children }: { children: ReactNode }) => <div className="grid">{children}</div>;

interface Model {
  name: string;
  state: string;
  calls: number;
}
const MODELS: Model[] = [
  { name: 'Large', state: 'Running', calls: 1204 },
  { name: 'Small', state: 'Waiting', calls: 87 },
  { name: 'Coder', state: 'Off', calls: 0 },
];
const COLUMNS: NockerlTableColumn<Model>[] = [
  { key: 'name', header: 'Model', sortable: true, render: (model) => model.name },
  { key: 'state', header: 'State', align: 'center', render: (model) => model.state },
  { key: 'calls', header: 'Calls', mono: true, sortable: true, render: (model) => model.calls },
];
const idOf = (model: Model): string => model.name;
const table: Scene = {
  name: 'table',
  widths: [850],
  show: () => (
    <Two>
      <NockerlTable
        ariaLabel="Models"
        columns={COLUMNS}
        rows={MODELS}
        getRowId={idOf}
        selectable
        selectedIds={new Set(['Small'])}
        sort={{ key: 'calls', dir: 'desc' }}
        footer={() => (
          <tr>
            <td />
            <th scope="row">All of them</th>
            <td />
            <td className="nk-tbl-end nk-tbl-mono">1291</td>
          </tr>
        )}
      />
      <NockerlTable ariaLabel="Close together" columns={COLUMNS} rows={MODELS} density="compact" sort={{ key: 'name', dir: 'asc' }} />
      <NockerlTable ariaLabel="Still loading" columns={COLUMNS} rows={[]} loading loadingRows={2} selectable />
      <NockerlTable ariaLabel="Nothing in it" columns={COLUMNS} rows={[]} empty="No models yet" />
    </Two>
  ),
};

const FILES: NockerlTreeNode[] = [
  {
    id: 'src', name: 'src', kind: 'folder', count: 3,
    children: [
      { id: 'parts', name: 'parts', kind: 'folder', children: [{ id: 'button', name: 'Button.tsx', kind: 'file', fileType: 'typescript' }, { id: 'app', name: 'App.kt', kind: 'file', fileType: 'kotlin' }] },
      { id: 'tokens', name: 'tokens.json', kind: 'file', fileType: 'json' },
      { id: 'page', name: 'page.css', kind: 'file', fileType: 'css' },
      { id: 'mark', name: 'mark.svg', kind: 'file', fileType: 'image', disabled: true },
    ],
  },
  { id: 'empty', name: 'empty', kind: 'folder', children: [] },
  { id: 'later', name: 'later', kind: 'folder', loading: true },
  { id: 'closed', name: 'closed', kind: 'folder', children: [] },
  { id: 'readme', name: 'README', kind: 'file' },
];
const OPEN = new Set(['src', 'parts', 'empty', 'later']);
const plus = <NockerlIcon name="plus" />;
const tree: Scene = {
  name: 'tree',
  widths: [850],
  show: () => (
    <Two>
      <NockerlTree ariaLabel="Files" nodes={FILES} expandedIds={OPEN} selectedId="button" />
      <NockerlTree ariaLabel="Files to send" nodes={FILES} expandedIds={OPEN} selectable="multi" checkedIds={new Set(['button', 'app', 'readme'])} />
      <NockerlFileExplorer title="nockerl-design" nodes={FILES} expandedIds={new Set(['src'])} selectedId="page" actions={<NockerlIconButton icon={plus} label="New file" size={28} />} maxBodyHeight="180px" />
      <NockerlFileExplorer nodes={[]} expandedIds={new Set()} emptyMessage="Make the first one with the sign above." />
    </Two>
  ),
};

const house = <NockerlIcon path="M4 11l8-7 8 7v9h-5v-6H9v6H4Z" />;
const RUN = ['top', 'middle', 'bottom'] as const;
const navigation: Scene = {
  name: 'navigation',
  widths: [850],
  show: () => (
    <Two>
      <div>
        <NockerlNavItem label="Home" icon={house} active />
        <NockerlNavItem label="Tasks" icon={house} count={{ value: 12 }} />
        <NockerlNavItem label="Inbox" icon={house} count={{ value: 3, tone: 'attention' }} status="attention" />
        <NockerlNavItem label="Projects" icon={house} expandable expanded status="streaming" />
        <NockerlNavItem label="nockerl-design" sub active />
        <NockerlNavItem label="nockerl-cli" sub />
        <NockerlNavItem label="Settings" icon={house} expandable status="idle" />
        <NockerlNavItem label="Turned off" icon={house} disabled />
      </div>
      <div className="column">
        <div className="row">
          <span style={{ width: 48 }}>
            <NockerlNavItem label="Home" icon={house} layout="rail" active />
            <NockerlNavItem label="Inbox" icon={house} layout="rail" count={{ value: 3 }} />
          </span>
          <NockerlNavItem label="Home" icon={house} layout="stack" active flat style={{ width: 80 }} />
          <NockerlNavItem label="Inbox" icon={house} layout="stack" count={{ value: 3 }} style={{ width: 80 }} />
          <NockerlNavItem label="Only the icon" icon={house} layout="stack" showLabel={false} style={{ width: 80 }} />
        </div>
        <NockerlSurface variant="panel" level={3} style={{ padding: 8 }}>
          <NockerlListboxOption id="a" primary="Chosen" selected />
          <NockerlListboxOption id="b" primary="Where the keyboard is" secondary="With a second line" active />
          <NockerlListboxOption id="c" primary="With a state" status="warning" />
          <NockerlListboxOption id="d" primary="Turned off" disabled />
          {RUN.map((run) => (
            <NockerlListboxOption key={run} id={run} primary="Several of them" multi selected run={run} />
          ))}
          <NockerlListboxOption id="e" primary="Not this one" multi />
        </NockerlSurface>
      </div>
    </Two>
  ),
};

const STEPS = [{ label: 'Pictures', description: 'Look at them' }, { label: 'Checks' }, { label: 'Release', description: 'Make the tag' }];
const steps: Scene = {
  name: 'steps',
  widths: [850],
  show: () => (
    <Two>
      <NockerlTodoWidget
        title="Release"
        items={[
          { label: 'Write the notes', state: 'done' },
          { label: 'Look at the pictures', state: 'running', detail: '12 of 40' },
          { label: 'Make the tag', state: 'blocked', detail: 'Waits for an answer' },
          { label: 'Look at the website', state: 'pending' },
        ]}
      />
      <NockerlStepper steps={STEPS} current={1} orientation="vertical" />
      <NockerlStepper steps={STEPS} current={1} onStepClick={nothing} />
      <NockerlStepper steps={STEPS} current={1} errorAt={1} orientation="vertical" />
    </Two>
  ),
};

export const LISTS: Scene[] = [table, tree, navigation, steps];
