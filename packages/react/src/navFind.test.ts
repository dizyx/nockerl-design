// What stands in the list with all projects, and what somebody finds there. The Android package has the same tests.
import { expect, test } from 'bun:test';
import { findAll } from './navFind.js';
import { signsOf, type NavSign, type NockerlNavStop } from './navLine.js';

const stops = (...names: string[]): NockerlNavStop[] => names.map((name) => ({ id: name.toLowerCase(), name }));
const on = signsOf(stops('Greenhouse', 'Watering', 'Nightstand'), stops('Inbox'), [
  { name: 'Garden', projects: stops('Greenhouse', 'Watering', 'Pond', 'Seeds and herbs') },
  { name: 'House', projects: stops('Kitchen', 'Nightstand', 'Lamp for the night', 'Nightlight') },
], { add: true });

const find = (words: string, chosen: string | undefined = 'Garden', hidden: readonly NavSign[] = []): [string, string | undefined][] =>
  findAll(words, chosen, on, hidden).map(({ sign, where }) => [sign.stop.name, where]);
const alone = (...names: string[]): [string, undefined][] => names.map((name) => [name, undefined]);

test('without words, these are the projects of one organization, and last whoever is on the line', () => {
  expect(find('')).toEqual(alone('Pond', 'Seeds and herbs', 'Greenhouse', 'Watering'));
  expect(find(' ', 'House')).toEqual(alone('Kitchen', 'Lamp for the night', 'Nightlight', 'Nightstand'));
  expect(findAll('', undefined, on, [])).toEqual([]);
});

test('it says of each one whether a click puts it on the line', () => {
  expect(findAll('', 'House', on, on.places).map(({ kind }) => kind)).toEqual(['hidden', 'new', 'new', 'new', 'on']);
  // A place is always there.
  expect(findAll('inbox', 'Garden', on, []).map(({ kind }) => kind)).toEqual(['on']);
});

test('what has no room on the line stands above them, and a project only once', () => {
  const hidden = [...on.projects.slice(1), ...on.places];
  expect(find('', 'House', hidden)).toEqual([['Watering', 'Garden'], ['Nightstand', 'House'], ['Inbox', undefined], ...alone('Kitchen', 'Lamp for the night', 'Nightlight')]);
});

test('words look in all organizations, and in the places, too', () => {
  expect(find('itch')).toEqual([['Kitchen', 'House']]);
  expect(find('herb see')).toEqual([['Seeds and herbs', 'Garden']]);
  // A name that begins like that comes first, but not before the new ones.
  expect(find('night')).toEqual([['Nightlight', 'House'], ['Lamp for the night', 'House'], ['Nightstand', 'House']]);
  expect([find('inb'), find('xyz')]).toEqual([[['Inbox', undefined]], []]);
});

test('the letters of a sign find it, and it comes first', () => {
  expect(on.groups[0]!.projects.at(-1)!.letters).toBe('SA');
  expect([find('sa')[0], find('po')[0]]).toEqual([['Seeds and herbs', 'Garden'], ['Pond', 'Garden']]);
});

test('two organizations with the same name stay distinct by id', () => {
  const same = signsOf(
    stops('Greenhouse'),
    [],
    [
      { id: 'org-1', name: 'Shared', projects: stops('Greenhouse', 'Pond') },
      { id: 'org-2', name: 'Shared', projects: stops('Kitchen') },
    ],
    { add: true },
  );
  expect(findAll('', 'org-1', same, []).map(({ sign }) => sign.stop.name)).toEqual(['Pond', 'Greenhouse']);
  expect(findAll('', 'org-2', same, []).map(({ sign }) => sign.stop.name)).toEqual(['Kitchen']);
});
