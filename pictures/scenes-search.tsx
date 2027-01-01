/**
 * scenes-search.tsx: the search field and the combobox, in all of their states.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { NockerlCombobox, NockerlSearchField, type NockerlComboboxOption } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const FORM: CSSProperties = { display: 'grid', gap: 20, alignContent: 'start' };
const Three = ({ children }: { children: ReactNode }) => (
  <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
    {children}
  </div>
);

const PLANTS: NockerlComboboxOption[] = [
  { value: 'pine-cone', label: 'Pine cone', secondary: 'Dry seed · south ridge', group: 'Trees', status: 'info' },
  { value: 'mountain-pine', label: 'Mountain pine', secondary: 'North ridge conifer', group: 'Trees', status: 'success' },
  { value: 'spruce', label: 'Dead spruce', secondary: 'Cleared last winter', group: 'Trees', status: 'error', disabled: true },
  { value: 'uber', label: 'Überwinterung', secondary: 'Frost protection', group: 'Care', status: 'warning' },
  { value: 'mint', label: 'Café mint', secondary: 'South garden bed', group: 'Herbs', status: 'idle' },
  { value: 'sage', label: 'Sage', secondary: 'Pine companion herb', group: 'Herbs' },
];

const TAGS: NockerlComboboxOption[] = [
  { value: 'frost', label: 'Frost hardy' },
  { value: 'sun', label: 'Full sun' },
  { value: 'loam', label: 'Sandy loam' },
  { value: 'alpine', label: 'Alpine hut' },
  { value: 'shade', label: 'Partial shade' },
];

/** Opens the combobox inside it and optionally types a query so the picture shows the filtered list. */
function OpenCombobox({ children, style, query }: { children: ReactNode; style: CSSProperties; query?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const well = box.current!.querySelector<HTMLElement>('.nk-well')!;
    const input = box.current!.querySelector<HTMLInputElement>('input')!;
    well.click();
    if (query) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, query);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, [query]);
  return (
    <div ref={box} style={style}>
      {children}
    </div>
  );
}

const searchField: Scene = {
  name: 'search-field',
  widths: [850],
  show: () => (
    <Three>
      <div style={FORM}>
        <NockerlSearchField label="Empty" value="" onChange={nothing} placeholder="Search stations…" shortcut="⌘K" />
        <NockerlSearchField label="Slash shortcut" value="" onChange={nothing} placeholder="Press / to search…" shortcut="/" />
        <NockerlSearchField label="With text" value="mountain" onChange={nothing} />
      </div>
      <div style={FORM}>
        <NockerlSearchField label="Pill empty" value="" onChange={nothing} placeholder="Search toolbar…" shape="pill" />
        <NockerlSearchField label="Pill with text" value="frost" onChange={nothing} shape="pill" />
        <NockerlSearchField label="Small" value="" onChange={nothing} placeholder="Filter…" size="sm" />
        <NockerlSearchField label="Small pill" value="pine" onChange={nothing} size="sm" shape="pill" />
      </div>
      <div style={FORM}>
        <NockerlSearchField label="Loading" value="wind" onChange={nothing} loading />
        <NockerlSearchField label="Disabled empty" value="" onChange={nothing} disabled placeholder="Search unavailable" />
        <NockerlSearchField label="Disabled text" value="south ridge" onChange={nothing} disabled />
      </div>
    </Three>
  ),
};

const combobox: Scene = {
  name: 'combobox',
  widths: [850],
  waitFor: '.nk-cmb__pop[data-shown=true]',
  show: () => (
    <Three>
      <OpenCombobox style={{ height: 340 }} query="pine">
        <NockerlCombobox label="Plant" options={PLANTS} value="mountain-pine" onChange={nothing} helperText="Matches label and second line" />
      </OpenCombobox>
      <div style={FORM}>
        <NockerlCombobox label="Empty" options={PLANTS} value={null} onChange={nothing} placeholder="Search plants…" helperText="Nothing chosen yet" />
        <NockerlCombobox label="Chosen" options={PLANTS} value="mint" onChange={nothing} />
        <NockerlCombobox label="Small" options={PLANTS} value="pine-cone" onChange={nothing} size="sm" />
        <NockerlCombobox label="Loading" options={[]} value={null} onChange={nothing} loading placeholder="Loading…" helperText="Still on its way" />
      </div>
      <div style={FORM}>
        <NockerlCombobox label="Error" options={PLANTS} value={null} onChange={nothing} required errorText="Pick a plant before saving" />
        <NockerlCombobox label="Turned off" options={PLANTS} value="mint" onChange={nothing} disabled helperText="Nobody can change it" />
        <NockerlCombobox label="Several" options={TAGS} multiple value={['frost', 'sun']} onChange={nothing} helperText="Each chip can be removed" />
      </div>
    </Three>
  ),
};

const comboboxGrouped: Scene = {
  name: 'combobox-grouped',
  widths: [411],
  waitFor: '.nk-cmb__pop[data-shown=true]',
  show: () => (
    <div style={FORM}>
      <div style={{ width: 260 }}>
        <NockerlCombobox
          label="Several in a narrow field"
          options={TAGS}
          multiple
          value={['frost', 'sun', 'loam', 'alpine']}
          onChange={nothing}
          helperText="Chips wrap without pushing the chevron"
        />
      </div>
      <OpenCombobox style={{ height: 360 }}>
        <NockerlCombobox label="In groups" options={PLANTS} value="mountain-pine" onChange={nothing} grouped />
      </OpenCombobox>
    </div>
  ),
};

export const SEARCH_SCENES: Scene[] = [searchField, combobox, comboboxGrouped];
