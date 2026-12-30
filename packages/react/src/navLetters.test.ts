import { expect, test } from 'bun:test';
import { lettersOf } from './navLetters.js';

const check = (expected: Record<string, string>): void => expect(lettersOf(Object.keys(expected))).toEqual(Object.values(expected));

test('one word is a capital and a small letter, and two words are two capitals', () => {
  check({ Greenhouse: 'Gr', weather: 'We', Übung: 'Üb', 'Release notes': 'RN', 'lower-beds': 'LB', 'Bed 12': 'B1', X: 'X' });
});

test('a short name in capitals stays as it is', () => {
  check({ CLI: 'CLI', PM: 'PM', GARDEN: 'Ga' });
  expect(lettersOf(['42'])).toEqual(['42']);
});

test('no two are the same, and whoever was there first keeps his', () => {
  check({ Dashboard: 'Da', 'Daily notes': 'DN', Data: 'Dt', Darkroom: 'Dr', Day: 'Dy', Da: 'Db' });
  // The next word says more than the next letter.
  check({ Garden: 'Ga', 'Garage door': 'GD', 'Garlic and dill': 'GA', 'Green arrow': 'Gr' });
});

test('a first word that several projects have does not count', () => {
  check({ 'Garden Dashboard': 'Da', 'Garden Voice': 'Vo', Garden: 'Ga', House: 'Ho', 'Garden Local Models': 'LM', 'Garden AI': 'AI' });
  // Alone it does.
  check({ 'Garden Voice': 'GV' });
});

test('the name of its organization does not count either', () => {
  const names = ['Garden Shop', 'Garden', 'Garden Local Models', 'Gardeners'];
  expect(lettersOf(names, names.map(() => 'Garden'))).toEqual(['Sh', 'Ga', 'LM', 'Gr']);
  expect(lettersOf(['garden shop'], ['Garden'])).toEqual(['Sh']); // small letters are the same word
});

test('a new one at the end changes nothing', () => {
  const words = 'Some words that are not all the same at all'.split(' ');
  const names = Array.from({ length: 60 }, (_, i) => `${words[i % 10]} ${String.fromCharCode(97 + (i % 7))}${Math.floor(i / 7)}`);
  const all = lettersOf(names);
  expect(new Set(all).size).toBe(all.length);
  // From here on, each first word has come at least twice.
  for (let i = 20; i <= names.length; i++) expect(lettersOf(names.slice(0, i))).toEqual(all.slice(0, i));
});

test('letters that the app has chosen belong to that one alone', () => {
  const names = ['Map', 'Main', 'Mail'];
  expect(lettersOf(names, [], [undefined, 'Ma'])).toEqual(['Mp', 'Ma', 'Mi']);
  expect(lettersOf(names, [], [undefined, '✓'])).toEqual(['Ma', '✓', 'Mi']);
});

test('a name without a letter is its first sign, and none at all is a question mark', () => {
  check({ '🌱🌱': '🌱', ' ': '?', '…': '…' });
});

test('more projects with the same first letter than there are others', () => {
  const all = lettersOf(Array.from({ length: 40 }, (_, i) => `B${'abcdefghij'[i % 10]}${'x'.repeat(i)}`));
  expect(all.every((one) => /^B.$/.test(one))).toBe(true);
  expect(new Set(all).size).toBe(26);
});
