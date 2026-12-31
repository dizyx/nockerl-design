/** filter-data.tsx: what the filter of a page has in the pictures and in the tests: a garden, a house and a boat, with 38 projects and some widgets. */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlProductMark, NockerlSurface, type NockerlFilterGroup, type NockerlFilterKind, type NockerlFilterProject, type NockerlFilterValue } from '../packages/react/src/index';

const sign = (path: string): ReactNode => <NockerlIcon size={22} strokeWidth={1.5} path={path} />;

export const KINDS: NockerlFilterKind[] = [
  { id: 'machines', label: 'Infrastructure', short: 'Infra', icon: sign('M4 2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM6 6h.01M6 18h.01') },
  { id: 'code', label: 'Code', icon: sign('M21 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM9 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM13 6h3a2 2 0 0 1 2 2v7M6 9v12') },
  { id: 'web', label: 'Web', icon: sign('M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20M2 12h20') },
  { id: 'security', label: 'Security', icon: sign('M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4') },
  { id: 'logs', label: 'Logs', icon: sign('M15 12h-5M15 8h-5M19 17V5a2 2 0 0 0-2-2H4M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3') },
];
export const GROUPS: NockerlFilterGroup[] = [
  { id: 'garden', label: 'Garden' },
  { id: 'house', label: 'House' },
  { id: 'boat', label: 'Boat' },
];

const mark = (product: 'voice' | 'design' | 'security'): ReactNode => <NockerlProductMark product={product} ariaLabel={null} />;
const project = (group: string, name: string, more: Partial<NockerlFilterProject> = {}): NockerlFilterProject => ({ id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, group, ...more });
/** The names of the garden begin with its own one, like many real ones. "Garden AI" has nothing but its letters without that. */
const garden = (short: string, more: Partial<NockerlFilterProject> = {}): NockerlFilterProject => project('garden', `Garden ${short}`, { short, ...more });
export const PROJECTS: NockerlFilterProject[] = [
  ...[garden('AI', { works: true }), garden('Bees'), garden('Compost'), garden('Design', { picture: mark('design'), works: true }), project('garden', 'Frost Warning & Automatic Window Agent')],
  ...[project('garden', 'Greenhouse', { works: true }), garden('Harvest'), garden('Kitchen Herbs'), garden('Pond'), garden('Security', { picture: mark('security') }), garden('Seeds'), garden('Shop')],
  ...[garden('Tools'), garden('Voice', { picture: mark('voice') }), project('garden', 'Watering', { works: true }), garden('Weather')],
  ...['Attic', 'Bathroom', 'Cellar', 'Doorbell', 'Energy Planning', 'Garage', 'Heating', 'Kitchen', 'Laundry', 'Lights for the Stairs', 'Music', 'Roof', 'Workshop', 'Windows'].map((name) => project('house', name)),
  ...['Anchor', 'Beekeepingassociation', 'Crew', 'Engine', 'Harbor Fees', 'Logbook', 'Sails', 'Tide Tables'].map((name) => project('boat', name)),
];
/** The ones that somebody has used last, the newest one first. */
export const LAST = ['garden-design', 'greenhouse', 'garden-ai', 'garden-voice', 'kitchen', 'sails'];

interface Widget {
  name: string;
  kind: string;
  project?: string;
}
const widgets = (kind: string, ...all: [name: string, project?: string][]): Widget[] => all.map(([name, its]) => ({ name, kind, ...(its && { project: its }) }));
export const WIDGETS: Widget[] = [
  ...widgets('machines', ['Pumps'], ['Boiler', 'heating'], ['Solar roof', 'roof'], ['Batteries'], ['Fans', 'greenhouse']),
  ...widgets('code', ['Changes', 'garden-design'], ['Tests', 'garden-design'], ['Releases', 'garden-design'], ['Reviews', 'garden-voice'], ['Branches', 'garden-shop'], ['Builds', 'logbook']),
  ...widgets('web', ['Visitors', 'garden-shop'], ['Orders', 'garden-shop'], ['Domains'], ['Pages', 'garden-design'], ['Tides', 'tide-tables']),
  ...widgets('security', ['Doors', 'garden-security'], ['Keys', 'doorbell'], ['Windows', 'windows'], ['Fences']),
  ...widgets('logs', ['Errors', 'watering'], ['Rain', 'garden-weather'], ['Frost', 'greenhouse'], ['Trips', 'logbook']),
];

/** What is on the page for a choice, as an app does it. */
export function shownFor({ kind, group, projects }: NockerlFilterValue): Widget[] {
  const its = group ? PROJECTS.filter((one) => one.group === group).map(({ id }) => id) : projects;
  return WIDGETS.filter((one) => (!kind || one.kind === kind) && (!its?.length || its.includes(one.project ?? '')));
}
/** Which kinds have nothing for whoever is chosen. */
export const kindsFor = ({ group, projects }: NockerlFilterValue): NockerlFilterKind[] => KINDS.map((one) => ({ ...one, isEmpty: shownFor({ kind: one.id, ...(group ? { group } : { projects }) }).length === 0 }));

/** The widgets, which are only there to be filtered. */
export const Cards = ({ of }: { of: readonly Widget[] }) =>
  of.map(({ name, kind }) => (
    <NockerlSurface key={name} data-widget={name} style={{ boxSizing: 'border-box', height: 180, padding: 16 }}>
      {name}
      <div style={{ color: 'var(--color-on-card-muted)' }}>{KINDS.find(({ id }) => id === kind)?.label}</div>
    </NockerlSurface>
  ));
/** Beside each other. */
export const GRID = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 } as const;
export const Widgets = ({ of }: { of: readonly Widget[] }) => (
  <div style={GRID}>
    <Cards of={of} />
  </div>
);
