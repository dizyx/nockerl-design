import { expect, test } from 'bun:test';
import { parseChange, readChanges, withChanges } from './changes';
import { parseChangelog, problemWith } from './changelog';

const HEAD = '# Changelog\n\nWhat changed.\n\n';
const OLD = '## 2.17.0\n\nReleased 2026-12-31. The files.\n\n### React\n\n- **A.** Old.\n';
const files = (of: Record<string, string>) => new Map(Object.entries(of));
const TWO = files({ 'a-list.md': '### Android\n\n- **List.** On a phone.\n\n### React\n\n- **List.** On the web.\n  - Its arrow.\n', 'b-window.md': '### React\n\n- **Window.** New.\n' });

test('every file with notes that is there has the right form', () => {
  for (const [name, source] of readChanges()) expect([...parseChange(name, source).keys()].length).toBeGreaterThan(0);
});

test('the notes of all files stand above the older versions, and React comes before Android', () => {
  const all = withChanges(HEAD + OLD, '2.18.0', '2027-01-01', TWO);
  expect(all).toBe(`${HEAD}## 2.18.0\n\nReleased 2027-01-01.\n\n### React\n\n- **List.** On the web.\n  - Its arrow.\n- **Window.** New.\n\n### Android\n\n- **List.** On a phone.\n\n${OLD}`);
  expect(problemWith('2.18.0', parseChangelog(all))).toBeUndefined();
});

test('a version that has begun in the file already keeps its words and its points', () => {
  const begun = `${HEAD}## 2.18.0\n\nA list. A window.\n\n### React\n\n- **First.** One.\n- **Second.** Two.\n\n### Swift\n\n- **Third.** Three.\n\n${OLD}`;
  expect(withChanges(begun, '2.18.0', '2027-01-01', TWO)).toBe(
    `${HEAD}## 2.18.0\n\nReleased 2027-01-01. A list. A window.\n\n### React\n\n- **First.** One.\n- **Second.** Two.\n- **List.** On the web.\n  - Its arrow.\n- **Window.** New.\n\n### Android\n\n- **List.** On a phone.\n\n### Swift\n\n- **Third.** Three.\n\n${OLD}`,
  );
});

test('a version that is ready stays as it is, and takes nothing more', () => {
  expect(withChanges(HEAD + OLD, '2.17.0', '2027-01-01', files({}))).toBe(HEAD + OLD);
  expect(() => withChanges(HEAD + OLD, '2.17.0', '2027-01-01', TWO)).toThrow('has a release date already');
});

test('without any notes there is no new version in the file, and one that has begun only gets its date', () => {
  expect(withChanges(HEAD + OLD, '2.18.0', '2027-01-01', files({}))).toBe(HEAD + OLD);
  expect(withChanges(`${HEAD}## 2.18.0\n\n### React\n\n- **First.** One.\n\n${OLD}`, '2.18.0', '2027-01-01', files({}))).toBe(`${HEAD}## 2.18.0\n\nReleased 2027-01-01.\n\n### React\n\n- **First.** One.\n\n${OLD}`);
});

test.each([
  ['### Web\n\n- A.', 'mine.md:1: "Web" is none of'],
  ['### React\n\n- A.\n\n### React\n\n- B.', 'mine.md:5: "React" is there twice'],
  ['- A.', 'mine.md:1: a point stands below a heading'],
  ['### React\n\n- A point\n  on two lines.', 'mine.md:4: only headings and points'],
  ['A few words.\n\n### React\n\n- A.', 'mine.md:1: only headings and points'],
  ['### React\n', 'mine.md: there is no point in it'],
])('%j is no file with notes', (source, why) => {
  expect(() => parseChange('mine.md', source)).toThrow(why);
});
