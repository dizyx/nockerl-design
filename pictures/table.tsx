/** table.tsx: the page for table.browser.ts. A table with every kind of heading: with an arrow behind it, with one in front of it, and without. */
import './page';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlTable, type NockerlTableColumn, type NockerlTableProps } from '../packages/react/src/index';
import { fonts } from './look';

interface Model {
  name: string;
  state: string;
  calls: number;
  cost: string;
  made: string;
}
const MODELS: Model[] = [
  { name: 'Large', state: 'Running', calls: 1204, cost: '$2.41', made: 'May' },
  { name: 'Small', state: 'Waiting', calls: 87, cost: '$0.74', made: 'June' },
];
const COLUMNS: NockerlTableColumn<Model>[] = [
  { key: 'name', header: 'Model', sortable: true, render: (one) => one.name },
  { key: 'state', header: 'State', align: 'center', sortable: true, render: (one) => one.state },
  { key: 'calls', header: 'Calls', mono: true, sortable: true, render: (one) => one.calls },
  { key: 'cost', header: 'Cost', mono: true, sortable: true, render: (one) => one.cost },
  { key: 'made', header: 'Made', render: (one) => one.made },
];
const root = createRoot(document.getElementById('picture')!);

async function show(props: Partial<NockerlTableProps<Model>>): Promise<void> {
  await fonts;
  flushSync(() => root.render(<NockerlTable ariaLabel="Models" columns={COLUMNS} rows={MODELS} getRowId={(one) => one.name} {...props} />));
  await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}
Object.assign(globalThis, { show });
