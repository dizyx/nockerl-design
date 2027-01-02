// Filtering, accent folding, ranking, grouping, and highlight slice math for NockerlCombobox.
import { expect, test } from 'bun:test';
import { filterOptions, foldText, indexOptions, type FilterableOption } from './comboboxFilter.js';

interface Item extends FilterableOption {
  value: string;
}

const PLANTS: Item[] = [
  { value: '1', label: 'Mountain pine', secondary: 'Conifer by the north hut', group: 'Trees' },
  { value: '2', label: 'Pine cone', secondary: 'Dry timber', group: 'Trees' },
  { value: '3', label: 'Überwinterung', secondary: 'Frost protection', group: 'Care' },
  { value: '4', label: 'Café mint', secondary: 'Warm south bed', group: 'Herbs' },
  { value: '5', label: 'Sage', secondary: 'Alpine pine companion', group: 'Herbs' },
  { value: '6', label: 'Pineberry', secondary: 'Pale strawberry', group: 'Fruit' },
];

test('accent folding strips diacritics and preserves exact original indices for precomposed and decomposed text', () => {
  const pre = foldText('Über');
  expect([pre.text, pre.starts, pre.ends]).toEqual(['uber', [0, 1, 2, 3], [1, 2, 3, 4]]);

  const decomposed = foldText('U\u0308ber');
  expect([decomposed.text, decomposed.starts, decomposed.ends]).toEqual(['uber', [0, 2, 3, 4], [2, 3, 4, 5]]);
});

test('empty or whitespace queries return all options in their original order without match ranges', () => {
  const indexed = indexOptions(PLANTS);
  const all = filterOptions(indexed, '   ', false);
  expect(all.map((r) => r.option.value)).toEqual(['1', '2', '3', '4', '5', '6']);
  expect(all.every((r) => r.labelHit === null && r.secondaryHit === null)).toBe(true);
});

test('matches label and secondary case-insensitively and without accents, with exact highlight slices', () => {
  const indexed = indexOptions(PLANTS);

  const uber = filterOptions(indexed, 'uber', false);
  expect(uber.map((r) => r.option.label)).toEqual(['Überwinterung']);
  expect(uber[0]!.option.label.slice(...uber[0]!.labelHit!)).toBe('Über');

  const cafe = filterOptions(indexed, 'CAFE', false);
  expect(cafe.map((r) => r.option.label)).toEqual(['Café mint']);
  expect(cafe[0]!.option.label.slice(...cafe[0]!.labelHit!)).toBe('Café');

  const frost = filterOptions(indexed, 'frost', false);
  expect(frost.map((r) => r.option.label)).toEqual(['Überwinterung']);
  expect(frost[0]!.labelHit).toBeNull();
  expect(frost[0]!.option.secondary!.slice(...frost[0]!.secondaryHit!)).toBe('Frost');
});

test('what begins with the letters comes before what has them in the middle, and label matches precede secondary-only', () => {
  const indexed = indexOptions([
    { value: 'sec-mid', label: 'Oak', secondary: 'Grows by alpine ridge' },
    { value: 'sec-start', label: 'Birch', secondary: 'Pine forest edge' },
    { value: 'lbl-mid', label: 'Spinel', secondary: 'Stone' },
    { value: 'lbl-word', label: 'Mountain pine', secondary: 'High slope' },
    { value: 'lbl-start', label: 'Pine cone', secondary: 'Dry' },
  ]);
  const results = filterOptions(indexed, 'pine', false);
  expect(results.map((r) => r.option.value)).toEqual(['lbl-start', 'lbl-word', 'lbl-mid', 'sec-start', 'sec-mid']);
});

test('in groups, groups stay in their original order while ranking applies inside each group', () => {
  const indexed = indexOptions([
    { value: 'a1', label: 'Mountain pine', group: 'North ridge' },
    { value: 'a2', label: 'Pine crest', group: 'North ridge' },
    { value: 'b1', label: 'Oak', group: 'Valley' },
    { value: 'c1', label: 'Pine meadow', group: 'South slope' },
    { value: 'c2', label: 'Red pine', group: 'South slope' },
  ]);
  const grouped = filterOptions(indexed, 'pine', true);
  // North ridge stays ahead of South slope; empty group Valley is dropped; prefixes lead inside each group.
  expect(grouped.map((r) => `${r.option.group}:${r.option.value}`)).toEqual([
    'North ridge:a2',
    'North ridge:a1',
    'South slope:c1',
    'South slope:c2',
  ]);
});

test('filters 264 entries quickly and accurately', () => {
  const many: Item[] = Array.from({ length: 264 }, (_, i) => ({
    value: `item-${i}`,
    label: i === 200 ? 'Station Übersee' : `Weather station ${i}`,
    secondary: i === 150 ? 'High mountain hut' : `Elevation ${400 + i}m`,
    group: i < 132 ? 'North' : 'South',
  }));
  const indexed = indexOptions(many);
  expect(filterOptions(indexed, 'ubersee', true).map((r) => r.option.value)).toEqual(['item-200']);
  expect(filterOptions(indexed, 'hut', false).map((r) => r.option.value)).toEqual(['item-150']);
  expect(filterOptions(indexed, 'weather', true)).toHaveLength(263);
});
