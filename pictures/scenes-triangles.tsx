/**
 * scenes-triangles.tsx: what stands on the triangles, and the same parts on a card and on a page without triangles.
 *
 * On the triangles a field is sunken, and they don't shine through a button or a small label. On a card and on a flat page the same parts look as ever, so only
 * the first of these pictures is another one.
 */
import {
  NockerlBadge,
  NockerlButton,
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlSelect,
  NockerlSurface,
  NockerlTable,
  NockerlTextArea,
  NockerlTextField,
  type NockerlBadgeTone,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => {};
const plus = <NockerlIcon path="M5 12h14M12 5v14" size="sm" />;
const box = <NockerlIcon path="M21 8v13H3V8M1 3h22v5H1zM10 12h4" size="sm" />;

const LABELS: [string, NockerlBadgeTone][] = [['24', 'neutral'], ['2 new', 'accent'], ['Runs', 'info'], ['Done', 'success'], ['1 waits', 'warning'], ['1 failed', 'danger']];

const Parts = () => (
  <div className="column">
    <div className="row">
      {LABELS.map(([label, tone]) => (
        <NockerlBadge key={label} label={label} tone={tone} size="md" variant="soft" />
      ))}
    </div>
    <NockerlTextField label="Search" value="" placeholder="Search docs" onChange={nothing} />
    <NockerlSelect label="Project" options={[{ value: 'all', label: 'All projects' }]} value="all" onChange={nothing} />
    <NockerlTextField label="Name" value="A name that somebody else has" errorText="Another document has this name" onChange={nothing} />
    <NockerlTextArea label="Only to read" value="Nobody can write here" readOnly minRows={1} />
    <div className="row">
      <NockerlButton text="New document" variant="secondary" leadingIcon={plus} />
      <NockerlButton text="Import" variant="tertiary" />
      <NockerlButton text="Close" variant="ghost" />
    </div>
    <div className="row">
      <NockerlButton text="Archived" variant="ghost" pressed leadingIcon={box} />
      <NockerlButton text="Delete all" variant="destructive" />
      <NockerlButton text="Save" />
    </div>
    <div className="row">
      <NockerlButton text="Sends" variant="secondary" loading />
      <NockerlButton text="Not now" variant="tertiary" disabled />
      <NockerlButton text="Nor this" variant="destructive" disabled />
    </div>
  </div>
);

/** The edge around a picture is the page of an app. The triangles go over all of it. */
const triangles: Scene = {
  name: 'on-triangles',
  widths: [443],
  show: () => (
    <div style={{ position: 'relative', margin: -16, padding: 16 }}>
      <NockerlFacetedBackground bare reduced />
      <div className="column" style={{ position: 'relative' }}>
        <Parts />
        <NockerlSurface level={1} style={{ padding: 16 }}>
          <div className="row">
            <NockerlButton text="Clear filters" variant="secondary" />
            <NockerlButton text="Delete" variant="destructive" />
            <NockerlBadge label="1 failed" tone="danger" size="md" variant="soft" />
          </div>
        </NockerlSurface>
      </div>
    </div>
  ),
};

const card: Scene = { name: 'on-a-card', widths: [443], show: () => <NockerlSurface level={1} style={{ padding: 16 }}><Parts /></NockerlSurface> };
const flat: Scene = { name: 'on-a-flat-page', widths: [443], show: Parts };

const COLUMNS = [{ key: 'name', header: 'Name', render: ([name]: [string, string]) => name }, { key: 'state', header: 'State', render: ([, state]: [string, string]) => state }];
const ROWS: [string, string][] = [['First', 'Runs'], ['Second, under the mouse', 'Runs'], ['Third', 'Done']];
const row: Scene = {
  name: 'row-under-the-mouse',
  widths: [443],
  mouse: '.nk-tbl-row:nth-child(2)',
  show: () => <NockerlTable ariaLabel="Tasks" columns={COLUMNS} rows={ROWS} getRowId={([name]) => name} />,
};

export const TRIANGLES: Scene[] = [triangles, card, flat, row];
