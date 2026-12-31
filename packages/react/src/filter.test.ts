import { expect, test } from 'bun:test';
import { chosenBy, findProjects, isAll, lastOf, meantBy, picksOf, saidOfFilter, seenProjects, textOf, type NockerlFilterValue } from './filter.js';
import { signsOf } from './navLine.js';

const GROUPS = [
  { id: 'garden', label: 'Garden' },
  { id: 'boat', label: 'Boat' },
];
const PROJECTS = [
  { id: 'ai', name: 'Garden AI', short: 'AI', group: 'garden', works: true },
  { id: 'shop', name: 'Garden Shop', short: 'Shop', group: 'garden' },
  { id: 'design', name: 'Garden Design', short: 'Design', group: 'garden', picture: '*' },
  { id: 'sails', name: 'Sails', group: 'boat' },
  { id: 'seeds', name: 'Seed Store', group: 'garden' },
];
const seen = seenProjects(PROJECTS, signsOf(PROJECTS, [], [{ name: 'Garden', projects: PROJECTS.slice(0, 3) }]).projects, undefined);
const names = (all: { calls: string }[]): string[] => all.map(({ calls }) => calls);

test('a tap chooses, and a tap on what is chosen takes it away again', () => {
  const cases: [value: NockerlFilterValue, pick: string, adds: boolean, next: NockerlFilterValue][] = [
    [{}, 'kind:code', false, { kind: 'code' }],
    [{ kind: 'code' }, 'kind:web', false, { kind: 'web' }],
    // Another kind takes the place of this one, and "All" is the way back.
    [{ kind: 'code' }, 'kind:code', false, { kind: 'code' }],
    [{ kind: 'code', group: 'boat' }, 'kind:', false, { group: 'boat' }],
    [{ kind: 'code' }, 'group:garden', false, { kind: 'code', group: 'garden' }],
    [{ group: 'garden' }, 'group:garden', false, {}],
    [{ group: 'garden' }, 'group:', false, {}],
    [{ kind: 'code', group: 'garden' }, 'project:shop', false, { kind: 'code', projects: ['shop'] }],
    [{ projects: ['shop'] }, 'project:shop', false, {}],
    [{ projects: ['shop'] }, 'project:sails', false, { projects: ['sails'] }],
    [{ projects: ['shop'] }, 'group:boat', false, { group: 'boat' }],
    // Holding it adds it. From two on, every tap does, or takes one away.
    [{ projects: ['shop'] }, 'project:sails', true, { projects: ['shop', 'sails'] }],
    [{ group: 'garden' }, 'project:sails', true, { projects: ['sails'] }],
    [{ projects: ['shop', 'sails'] }, 'project:ai', false, { projects: ['shop', 'sails', 'ai'] }],
    [{ projects: ['shop', 'sails'] }, 'project:shop', false, { projects: ['sails'] }],
    [{ projects: ['sails'] }, 'project:sails', true, {}],
  ];
  for (const [value, pick, adds, next] of cases) expect([pick, chosenBy(pick, value, adds)]).toEqual([pick, next]);
});

test('what somebody rests on takes the place of what is chosen', () => {
  expect(meantBy('kind:web', { kind: 'code', group: 'boat' })).toEqual({ kind: 'web', group: 'boat' });
  expect(meantBy('project:shop', { kind: 'code', group: 'boat' })).toEqual({ kind: 'code', projects: ['shop'] });
  expect(meantBy('group:', { kind: 'code', group: 'boat' })).toEqual({ kind: 'code' });
});

test('the same choice is the same in whichever order the projects came', () => {
  expect(textOf({ projects: ['a', 'b'] })).toBe(textOf({ projects: ['b', 'a'] }));
  expect([isAll({}), isAll({ projects: [] }), isAll({ kind: 'code' }), isAll({ group: 'boat' })]).toEqual([true, true, false, false]);
});

test('one outline is for the kind and one for whose it is, and several projects have their own', () => {
  expect(picksOf({})).toEqual({ kind: 'kind:', of: 'group:' });
  expect(picksOf({ kind: 'code', group: 'boat' })).toEqual({ kind: 'kind:code', of: 'group:boat' });
  expect(picksOf({ projects: ['shop'] }).of).toBe('project:shop');
  expect(picksOf({ projects: ['shop', 'ai'] }).of).toBeUndefined();
});

test('a project has its short name, unless only its letters would be left of it', () => {
  expect(seen.map(({ letters, calls }) => [letters, calls])).toEqual([['AI', 'Garden AI'], ['Sh', 'Shop'], ['De', 'Design'], ['Sa', 'Sails'], ['SS', 'Seed Store']]);
  // On a line around it, it has the letters from there, and its own ones come first.
  const others = new Map([['ai', 'Ga'], ['shop', 'Sp']]);
  expect(seenProjects([{ ...PROJECTS[0]! }, { ...PROJECTS[1]!, letters: 'Hi' }], [], others).map(({ letters, calls }) => [letters, calls])).toEqual([['Ga', 'AI'], ['Hi', 'Shop']]);
});

test('the one that was used last is at the end, and others from the beginning fill up what is missing', () => {
  expect(names(lastOf(seen, ['sails', 'shop', 'gone', 'sails']))).toEqual(['Garden AI', 'Design', 'Seed Store', 'Shop', 'Sails']);
  const many = Array.from({ length: 9 }, (_, i) => ({ ...seen[0]!, id: `${i}`, calls: `${i}` }));
  expect(names(lastOf(many, ['8', '7', '6', '5', '4', '3', '2']))).toEqual(['3', '4', '5', '6', '7', '8']);
  expect(names(lastOf(many))).toEqual(['0', '1', '2', '3', '4', '5']);
});

test('names that begin with the words come first, then the ones with a word that does', () => {
  expect(names(findProjects(seen, 's'))).toEqual(['Shop', 'Sails', 'Seed Store', 'Design']);
  expect(names(findProjects(seen, ' ST '))).toEqual(['Seed Store']);
  expect(names(findProjects(seen, 'garden d'))).toEqual(['Design']);
  expect(names(findProjects(seen, 'ai'))).toEqual(['Garden AI', 'Sails']);
  expect([findProjects(seen, ''), findProjects(seen, 'xyz')]).toEqual([[], []]);
});

test('a screen reader hears the number and what is chosen', () => {
  const kinds = [{ id: 'code', label: 'Code', icon: null }];
  const said = (value: NockerlFilterValue): string => saidOfFilter('Filter', '3 widgets', value, kinds, GROUPS, seen);
  expect(said({})).toBe('Filter, 3 widgets');
  expect(said({ kind: 'code', projects: ['design', 'shop'] })).toBe('Filter, 3 widgets, Code, Design, Shop');
  expect(said({ group: 'garden' })).toBe('Filter, 3 widgets, Garden');
});
