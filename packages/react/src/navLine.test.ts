import { expect, test } from 'bun:test';
import { countText, dotsFor, DOTS, isQuiet, LOGO, nockerlLetters, PLUS, saidOfSign, signsOf, weightOf, type NavSign, type NockerlNavStop } from './navLine.js';

const stops = (...names: string[]): NockerlNavStop[] => names.map((name) => ({ id: name.toLowerCase(), name }));
const sign = (stop: Partial<NockerlNavStop> = {}, more: Partial<NavSign> = {}): NavSign => ({ kind: 'project', id: 'pond', stop: { id: 'pond', name: 'Pond', ...stop }, ...more });

test('a sign keeps its letters, whoever stands beside it', () => {
  const groups = [{ name: 'Garden', projects: stops('Wall', 'Greenhouse', 'Garden Shop', 'Water') }];
  const alone = signsOf(stops('Water'), stops('Inbox', 'Files'), groups);
  expect(alone.projects.map(({ letters }) => letters)).toEqual(['Wt']); // the wall is older
  expect(alone.places.map(({ letters }) => letters)).toEqual(['In', 'Fi']);
  const all = signsOf(stops('Water', 'Garden Shop', 'Greenhouse', 'Wall', 'Roof'), [], groups);
  expect(all.projects.map(({ letters }) => letters)).toEqual(['Wt', 'Sh', 'Gr', 'Wa', 'Ro']);
});

test('the oldest project gets the letters that say most, whatever organization it belongs to', () => {
  const letters = (...all: [name: string, since?: Date | number][]): (string | undefined)[] => {
    const [first, ...others] = all.map(([name, since]) => ({ id: name.toLowerCase(), name, ...(since !== undefined && { since }) }));
    return signsOf([first!, ...others], [], [{ name: 'Garden', projects: [first!] }, { name: 'House', projects: others }]).projects.map((one) => one.letters);
  };
  expect(letters(['Wall'], ['Walk'], ['Water'])).toEqual(['Wa', 'Wl', 'Wt']);
  // The wall is new, so it gets what the others have left.
  expect(letters(['Wall', new Date('2026-12-31')], ['Walk', new Date('2024-05-01')], ['Water', new Date('2025-05-01')])).toEqual(['Wl', 'Wa', 'Wt']);
  expect(letters(['Wall', 2], ['Walk', 3], ['Water', 1])).toEqual(['Wl', 'Wk', 'Wa']);
  // Nobody knows how old these are. They come last, in the order of the app.
  expect(letters(['Wall'], ['Walk', new Date('not a day')], ['Water', 0])).toEqual(['Wl', 'Wk', 'Wa']);
});

test('an app gets the same letters as the line, also for a project that is not on it', () => {
  const groups = [{ name: 'Garden', projects: [...stops('Wall', 'Garden Shop'), { id: 'cli', name: 'CLI', letters: '>_' }] }];
  const line = [{ id: 'water', name: 'Water', since: 1 }, ...stops('Wall')];
  const letters = nockerlLetters({ projects: line, groups });
  expect([...letters].sort()).toEqual([['cli', '>_'], ['garden shop', 'Sh'], ['wall', 'Wl'], ['water', 'Wa']]);
  for (const { id, letters: its } of signsOf(line, [], groups).projects) expect(letters.get(id)).toBe(its!);
  expect([...nockerlLetters({ projects: stops('Pond') })]).toEqual([['pond', 'Po']]);
  expect(nockerlLetters({}).size).toBe(0);
});

test('each project knows its organization, and on the line it says what goes on there', () => {
  const groups = [{ name: 'Garden', projects: stops('Pond', 'Greenhouse') }, { name: 'House', projects: stops('Roof') }];
  const works = { id: 'roof', name: 'Roof', works: true };
  const signs = signsOf([works, ...stops('Pond', 'Path')], stops('Inbox'), groups);
  expect(signs.projects.map(({ group }) => group)).toEqual(['House', 'Garden', undefined]);
  expect(signs.projects[0]!.stop).toEqual(works);
  expect(signs.places[0]!.group).toBeUndefined(); // a place belongs to nobody
});

test('there is a plus only when there is something to choose from, and nobody takes the last one off the line', () => {
  const groups = [{ name: 'Garden', projects: stops('Pond', 'Greenhouse') }];
  const says = (many: number, all: typeof groups, can?: Parameters<typeof signsOf>[3]): boolean[] => {
    const { hasPlus, hasCrosses } = signsOf(stops('Pond', 'Greenhouse').slice(0, many), [], all, can);
    return [hasPlus, hasCrosses];
  };
  expect([says(2, groups), says(2, [], { add: true }), says(2, groups, { add: true })]).toEqual([[false, false], [false, false], [true, false]]);
  expect([says(1, groups, { close: true }), says(2, groups, { close: true })]).toEqual([[false, false], [false, true]]);
});

test('whoever waits says most, and whoever sleeps says nothing', () => {
  const states: Partial<NockerlNavStop>[] = [{}, { count: 2 }, { works: true, count: 2 }, { works: true, mark: 'failed' }, { works: true, mark: 'asks', count: 2 }];
  expect(states.map((state) => weightOf(sign(state)))).toEqual([0, 1, 2, 3, 4]);
});

test('only a project that sleeps is gray, and the plus', () => {
  expect([sign(), sign({}, { kind: 'place' }), LOGO, DOTS, PLUS, sign({ count: 1 })].map(isQuiet)).toEqual([true, false, false, false, true, false]);
});

test('the dots have the strongest mark of all that are behind them, and say how much is new there', () => {
  const its = (...all: Partial<NockerlNavStop>[]) => dotsFor(all.map((stop) => sign(stop)), false).stop;
  expect([its({ mark: 'failed' }, { mark: 'asks' }, {}).mark, its({ mark: 'failed' }, {}).mark, its({}).mark]).toEqual(['asks', 'failed', undefined]);
  expect(its({ count: 2 }, {}, { count: 3 }).count).toBe(5);
  expect([dotsFor([], false), dotsFor([], true)].map(saidOfSign)).toEqual(['More projects', 'All names']);
});

test('what a screen reader says', () => {
  const busy = { works: true, count: 2, subagents: 1, mark: 'asks' } as const;
  expect(saidOfSign(sign(busy, { group: 'Garden' }))).toBe('Pond, Garden, works, 2 to read, 1 subagent, waits for an answer');
  expect(saidOfSign(sign())).toBe('Pond');
  expect(saidOfSign(sign({ count: 3 }, { kind: 'place' }))).toBe('Pond, 3 new');
  expect(saidOfSign(sign({ works: true, subagents: 4 }))).toBe('Pond, works, 4 subagents');
  expect(saidOfSign(sign({ mark: 'failed' }))).toBe('Pond, failed');
});

test('a large number has room, too', () => {
  expect([1, 99, 100, 4000].map(countText)).toEqual(['1', '99', '99+', '99+']);
});
