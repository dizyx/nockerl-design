/**
 * PageHeadDemo: the head of a page on the triangles, with rows in a card below it. A click on a pump opens it, and the word at the top leads back. The
 * magnifier looks for something among the rows of the open page.
 */
import { useState } from 'react';
import { NockerlFacetedBackground, NockerlIcon, NockerlListItem, NockerlPageHead, NockerlSurface, type NockerlPageWord } from '@dizyx/nockerl-react';

const PAGES: NockerlPageWord[] = [
  { id: 'heating', label: 'Heating' },
  { id: 'pumps', label: 'Pumps', count: 3 },
  { id: 'doors', label: 'Doors' },
];
const SIGNS: Record<string, string> = {
  heating: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5Z',
  pumps: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5 12 2.5c-.5 2.5-2 5.4-4 7S5 13 5 15a7 7 0 0 0 7 7Z',
  doors: 'M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01M13 4.5v16l-8-2V6Z',
};
const ROWS: Record<string, [name: string, facts: string, is: string][]> = {
  heating: [['Greenhouse', '18 degrees, 21 at night', 'Runs']],
  pumps: [['North', '40 l a minute', 'Runs'], ['South', '25 l a minute', 'Runs'], ['Pond', '120 l a minute', 'Off']],
  doors: [['Front', 'Opened 12 times today', 'Closed'], ['Garden', 'Opened twice today', 'Closed']],
};
/** From this width on, the head is the large one, and the card stands further in. */
const WIDE = 600;
const STYLES = `
.nk-phd { container: nk-phd / inline-size; position: relative; isolation: isolate; border-radius: var(--radius-card); overflow: hidden; }
.nk-phd > .nk-pgh, .nk-phd__page { position: relative; }
.nk-phd__page { padding: var(--space-3); }
.nk-phd__page .nk-surface { overflow: hidden; }
.nk-phd__one { padding: var(--space-4); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
@container nk-phd (width >= ${WIDE}px) { .nk-phd__page { padding: var(--space-5) var(--space-6); } }
`;

export default function PageHeadDemo() {
  const [open, setOpen] = useState('pumps');
  const [one, setOne] = useState<string>();
  const [search, setSearch] = useState<string>();
  const page = PAGES.find(({ id }) => id === open)!;
  const row = ROWS[open]!.find(([name]) => name === one);
  const found = ROWS[open]!.filter((words) => words.join(' ').toLowerCase().includes((search ?? '').trim().toLowerCase()));
  const goes = (id: string): void => {
    setOpen(id);
    setOne(undefined);
  };
  const looksAt = (name: string): void => {
    setOne(name);
    setSearch(undefined);
  };
  return (
    <div className="nk-phd not-content" style={{ minHeight: 380 }}>
      <NockerlFacetedBackground bare />
      <NockerlPageHead pages={PAGES} open={open} onOpen={goes} back={row && page.label} onBack={() => setOne(undefined)} bodyId="nk-phd-page" search={search} onSearch={row ? undefined : setSearch} searchLabel={`Search in ${page.label}`} />
      <div className="nk-phd__page" id="nk-phd-page" {...(!row && { role: 'tabpanel', 'aria-labelledby': `nk-phd-page-${open}` })}>
        <NockerlSurface level={2}>
          {row || found.length === 0 ? (
            <div className="nk-phd__one">{row ? `${row[0]}: ${row[1]}` : `Nothing with "${search}"`}</div>
          ) : (
            found.map(([name, facts, is]) => <NockerlListItem key={name} leadingIcon={<NockerlIcon path={SIGNS[open]!} strokeWidth={1.5} />} primary={name} secondary={facts} value={is} chevron onSelect={() => looksAt(name)} />)
          )}
        </NockerlSurface>
      </div>
      <style>{STYLES}</style>
    </div>
  );
}
