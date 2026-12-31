/**
 * FilterPillDemo: a page with a few cards of an app, and its filter. What somebody rests on is on the page already. Everything on it is a published part.
 */
import { useState } from 'react';
import {
  NockerlFacetedBackground,
  NockerlFilterPill,
  NockerlIcon,
  NockerlSurface,
  type NockerlFilterGroup,
  type NockerlFilterKind,
  type NockerlFilterProject,
  type NockerlFilterValue,
} from '@dizyx/nockerl-react';

/** So high that the card has room in it on a phone. */
const STAGE_HIGH = 620;

const STYLES = `
.nk-fpd { position: relative; height: ${STAGE_HIGH}px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); overflow: hidden; isolation: isolate; }
.nk-fpd__page { position: absolute; inset: 0; overflow: auto; }
.nk-fpd__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--size-panel-min), 1fr)); gap: var(--space-3); padding: var(--space-4) var(--space-3); }
.nk-fpd__card.nk-surface { box-sizing: border-box; height: calc(2 * var(--space-16)); padding: var(--space-3); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
.nk-fpd__card small { display: block; color: var(--color-on-card-muted); font-size: var(--font-size-12); }
`;

const thin = (path: string) => <NockerlIcon size={22} strokeWidth={1.5} path={path} />;
const KINDS: NockerlFilterKind[] = [
  { id: 'machines', label: 'Machines', icon: thin('M4 2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM6 6h.01M6 18h.01') },
  { id: 'web', label: 'Web', icon: thin('M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20M2 12h20') },
  { id: 'logs', label: 'Logs', icon: thin('M15 12h-5M15 8h-5M19 17V5a2 2 0 0 0-2-2H4M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3') },
];
const GROUPS: NockerlFilterGroup[] = [
  { id: 'garden', label: 'Garden' },
  { id: 'house', label: 'House' },
  { id: 'boat', label: 'Boat' },
];
const of = (group: string, ...names: string[]): NockerlFilterProject[] => names.map((name) => ({ id: name.toLowerCase(), name, group, works: name === 'Greenhouse' || name === 'Kitchen' }));
const PROJECTS = [...of('garden', 'Greenhouse', 'Watering', 'Weather', 'Pond', 'Seeds', 'Compost', 'Bees', 'Shop'), ...of('house', 'Kitchen', 'Roof', 'Heating', 'Windows'), ...of('boat', 'Sails', 'Engine', 'Logbook')];

const CARDS: { name: string; kind: string; project: string }[] = [
  ['Heating', 'machines', 'greenhouse'], ['Pump', 'machines', 'pond'], ['Visitors', 'web', 'shop'], ['Rain', 'logs', 'weather'], ['Oven', 'machines', 'kitchen'], ['Orders', 'web', 'shop'],
  ['Solar panels', 'machines', 'roof'], ['Errors', 'logs', 'watering'], ['Trips', 'logs', 'logbook'], ['Valves', 'machines', 'watering'], ['Map', 'web', 'sails'], ['Frost', 'logs', 'greenhouse'],
].map(([name = '', kind = '', project = '']) => ({ name, kind, project }));

/** What is on the page for a choice. */
function cardsFor({ kind, group, projects }: NockerlFilterValue) {
  const its = group ? PROJECTS.filter((one) => one.group === group).map(({ id }) => id) : projects;
  return CARDS.filter((card) => (!kind || card.kind === kind) && (!its?.length || its.includes(card.project)));
}

export default function FilterPillDemo() {
  const [value, setValue] = useState<NockerlFilterValue>({});
  const [tried, setTried] = useState<NockerlFilterValue>();
  const cards = cardsFor(tried ?? value);
  const kinds = KINDS.map((kind) => ({ ...kind, isEmpty: cardsFor({ ...value, kind: kind.id }).length === 0 }));
  return (
    <div className="nk-fpd not-content">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare />
      <div className="nk-fpd__page">
        <div className="nk-fpd__cards">
          {cards.map(({ name, project }) => (
            <NockerlSurface key={name} className="nk-fpd__card">
              {name}
              <small>{PROJECTS.find(({ id }) => id === project)?.name}</small>
            </NockerlSurface>
          ))}
        </div>
        <NockerlFilterPill count={cards.length} says="widgets" kinds={kinds} groups={GROUPS} projects={PROJECTS} last={['greenhouse', 'shop', 'kitchen']} value={value} onChange={setValue} onTry={setTried} />
      </div>
    </div>
  );
}
