// Two things that a part in Swift gets wrong easily, and that nobody sees: a line over it takes its clicks, and VoiceOver can't press what only takes a tap.
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PARTS = join(import.meta.dir, '../Sources/NockerlDesign/Components');

/** The parts that call this by themselves, and not through the file that is made for it. */
const callers = (what: RegExp, through: string): string[] =>
  [...new Glob('*.swift').scanSync(PARTS)].filter((file) => file !== `${through}.swift` && readFileSync(join(PARTS, file), 'utf8').split('\n').some((line) => what.test(line.replace(/\/\/.*/, '')))).map((file) => file.replace(/^Nockerl|\.swift$/g, '')).sort();

test('what is only drawn over a part lets a click through, with nockerlDrawnOver', () => {
  // In a real button a line does no harm, and the chart listens to the mouse there.
  expect(callers(/\.overlay\b/, 'NockerlDrawnOver')).toEqual(['Button', 'Checkbox', 'Chip', 'IconButton', 'NavRow', 'OnTriangles', 'PeakChart', 'Toggle', 'Tree']);
});

test('what takes a tap can also be pressed by VoiceOver, with nockerlOnPress', () => {
  // All of a search field gives the cursor to its field, and VoiceOver goes there directly. The X of a tab is an action of the tab.
  expect(callers(/\.onTapGesture\b/, 'NockerlOnPress')).toEqual(['SearchField', 'Tabs']);
});
