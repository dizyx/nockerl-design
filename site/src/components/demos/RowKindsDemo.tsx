/** RowKindsDemo: what a click on a row does. Three cards: rows with a button of their own, rows that only show something, and rows that lead to a page. */
import { useState, type ReactNode } from 'react';
import { NockerlButton, NockerlDivider, NockerlIcon, NockerlIconButton, NockerlListItem, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-rk { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); align-items: start; gap: var(--space-6); font-family: var(--font-family-sans); }
.nk-rk section + section { margin-top: var(--space-6); }
.nk-rk .nk-dv-labeled { margin-bottom: var(--space-2); }
.nk-rk__card { overflow: hidden; }
.nk-rk__none { margin: 0; padding: var(--space-4); color: var(--color-on-card-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-rk__said { display: flex; align-items: center; gap: var(--space-3); min-height: var(--space-10); margin: var(--space-2) 0 0; color: var(--color-on-canvas-muted); font-size: var(--font-size-12); }
`;

const KEYS = [
  { name: 'Weather station', used: 'Reads the rain, two minutes ago' },
  { name: 'Watering clock', used: 'Opens the valves, this morning' },
  { name: 'Camera at the pond', used: 'Sends its pictures, yesterday' },
  { name: 'Old tablet', used: 'Not since October' },
];
const NIGHT = [
  { what: 'Backup', more: 'All of it is there, 1.2 GB', time: '3:00', sign: <NockerlIcon path="M22 12H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1ZM6 16h.01M10 16h.01" /> },
  { what: 'Rain', more: 'Four millimeters in two hours', time: '4:20', sign: <NockerlIcon path="M12 2.7 6.3 8.4a8 8 0 1 0 11.3 0Z" /> },
];
const PAGES = [
  { name: 'Table', what: 'Things in several columns', href: '/components/table/' },
  { name: 'Facts', what: 'What is known about one thing', href: '/components/key-value/' },
];
const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <section>
    <NockerlDivider label={label} sectionLabel />
    {children}
  </section>
);

/** LEAF: its rows are data, and it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function RowKindsDemo() {
  const [keys, setKeys] = useState(KEYS);
  const [said, setSaid] = useState('Nothing is pressed yet');
  const take = (name: string): void => {
    setKeys((all) => all.filter((key) => key.name !== name));
    setSaid(`${name} is gone`);
  };
  return (
    <div className="nk-rk">
      <style>{STYLES}</style>
      <Group label="With a button of its own">
        <NockerlSurface level={2} className="nk-rk__card">
          {keys.map(({ name, used }) => (
            <NockerlListItem
              key={name}
              primary={name}
              secondary={used}
              onSelect={() => setSaid(`${name} is open`)}
              trailing={<NockerlIconButton icon={<NockerlIcon name="x" />} label={`Take away ${name}`} onClick={() => take(name)} />}
            />
          ))}
          {keys.length === 0 && <p className="nk-rk__none">All of them are gone</p>}
        </NockerlSurface>
        <p className="nk-rk__said" role="status">
          {said}
          {keys.length < KEYS.length && <NockerlButton size="sm" variant="ghost" text="Bring them back" onClick={() => setKeys(KEYS)} />}
        </p>
      </Group>
      <div>
        <Group label="Only shows something">
          <NockerlSurface level={2} className="nk-rk__card">
            {NIGHT.map(({ what, more, time, sign }) => (
              <NockerlListItem key={what} primary={what} secondary={more} value={time} leadingIcon={sign} />
            ))}
          </NockerlSurface>
        </Group>
        <Group label="Leads to a page">
          <NockerlSurface level={2} className="nk-rk__card">
            {PAGES.map(({ name, what, href }) => (
              <NockerlListItem key={name} primary={name} secondary={what} chevron href={href} />
            ))}
          </NockerlSurface>
        </Group>
      </div>
    </div>
  );
}
