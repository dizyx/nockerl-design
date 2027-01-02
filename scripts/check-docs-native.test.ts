// The docs gate itself. Each case is a kind of mistake the component pages really had.
import { expect, test } from 'bun:test';
import { checkDenials, checkNames, checkNotes, checkPage, checkTable, checkText, componentsIn, tablesOf } from './check-docs-native.ts';
import { denials, webClaims } from './docs-pages.ts';
import { readKotlin, readSwift, type NativeApi } from './native-api.ts';

const kotlin: NativeApi = new Map();
readKotlin(
  `package com.dizyx.nockerl.design.components
@Composable
fun NockerlBanner(message: String, intent: NockerlAlertIntent = NockerlAlertIntent.INFO, onDismiss: (() -> Unit)? = null) {}
enum class NockerlAlertIntent { INFO, NOTICE }`,
  'NockerlBanner.kt',
  kotlin,
);
const swift: NativeApi = new Map();
readSwift(
  `public struct NockerlBanner: View { public init(message: String, intent: NockerlAlertIntent = .info) {} }
public enum NockerlAlertIntent { case info, notice }`,
  'NockerlBanner.swift',
  swift,
);

const IMPORTS = `import com.dizyx.nockerl.design.components.NockerlAlertIntent
import com.dizyx.nockerl.design.components.NockerlBanner
`;
const tab = (slot: string, body: string): string => `<Fragment slot="${slot}">\n\n${body}\n\n</Fragment>`;
const table = (rows: string, of = ' of="NockerlBanner"'): string => `<PropsTable${of} nameLabel="Parameter" rows={[${rows}]} />`;
const GOOD = `{ name: 'message', type: 'String', required: true, description: '' },
{ name: 'intent', type: 'NockerlAlertIntent', default: 'INFO', description: '' },
{ name: 'onDismiss', type: '(() -> Unit)?', default: 'null', description: '' },`;

test('names: a correct tab is fine, whatever its comments and strings say', () => {
  const code = `${IMPORTS}// NockerlFoo is only mentioned here
NockerlBanner("Uses NockerlBar", intent = NockerlAlertIntent.NOTICE, onDismiss = { x == 1 })`;
  expect(checkNames(code, 'kotlin', kotlin)).toEqual([]);
});

test('names: a component, a member or a parameter that does not exist', () => {
  expect(checkNames(`${IMPORTS}NockerlBannerIntent.WARNING`, 'kotlin', kotlin)).toEqual(['uses NockerlBannerIntent, which does not exist']);
  expect(checkNames(`${IMPORTS}NockerlAlertIntent.NEUTRAL`, 'kotlin', kotlin)).toEqual(['uses NockerlAlertIntent.NEUTRAL, and NockerlAlertIntent has no NEUTRAL']);
  expect(checkNames(`${IMPORTS}NockerlBanner(message = "x", action = {})`, 'kotlin', kotlin)).toEqual(['passes `action` to NockerlBanner, which has no such parameter']);
  expect(checkNames('import NockerlDesign\nNockerlBanner(message: "x", tone: .info)', 'swift', swift)).toEqual(['passes `tone` to NockerlBanner, which has no such parameter']);
});

test('names: something we ship, used without the import a reader needs', () => {
  const pkg = 'com.dizyx.nockerl.design.components';
  expect(checkNames('NockerlBanner("x")', 'kotlin', kotlin)).toEqual([`uses NockerlBanner without importing it from ${pkg}`]);
  expect(checkNames(`import ${pkg}.*\nNockerlBanner("x")`, 'kotlin', kotlin)).toEqual([]);
  expect(checkNames('import com.dizyx.nockerl.design.tokens.NockerlBanner\nNockerlBanner("x")', 'kotlin', kotlin)).toEqual([
    `imports NockerlBanner from com.dizyx.nockerl.design.tokens, but it lives in ${pkg}`,
  ]);
  expect(checkNames('NockerlBanner(message: "x")', 'swift', swift)).toEqual(['uses NockerlBanner without importing it from NockerlDesign']);
});

test('names: overloads across two Kotlin packages can be imported from either one', () => {
  const dual: NativeApi = new Map();
  readKotlin('package com.dizyx.nockerl.design.tokens\n@Composable\nfun NockerlCard(onClick: (() -> Unit)? = null) {}', 'A.kt', dual);
  readKotlin('package com.dizyx.nockerl.design.components\n@Composable\nfun NockerlCard(title: String) {}', 'B.kt', dual);
  expect(checkNames('import com.dizyx.nockerl.design.tokens.NockerlCard\nNockerlCard()', 'kotlin', dual)).toEqual([]);
  expect(checkNames('import com.dizyx.nockerl.design.components.NockerlCard\nNockerlCard(title = "x")', 'kotlin', dual)).toEqual([]);
});

test('names: a ternary is not an argument label', () => {
  expect(checkNames('import NockerlDesign\nNockerlBanner(message: on ? a : b, intent: on ? .info : .notice)', 'swift', swift)).toEqual([]);
});

test('tables: a correct table passes, with the default in its long or its short form', () => {
  const [good] = tablesOf(tab('kotlin', table(GOOD)), 'kotlin');
  expect(checkTable(good!, kotlin)).toEqual([]);
  const [long] = tablesOf(tab('kotlin', table(GOOD.replace("'INFO'", "'NockerlAlertIntent.INFO'"))), 'kotlin');
  expect(checkTable(long!, kotlin)).toEqual([]);
});

test('tables: a parameter that is missing, made up, mistyped or has another default', () => {
  const rows = `{ name: 'message', type: 'Text', required: true, description: '' },
{ name: 'intent', type: 'NockerlAlertIntent', default: 'NOTICE', description: '' },
{ name: 'action', type: 'Slot', required: true, description: '' },`;
  expect(checkTable(tablesOf(tab('kotlin', table(rows)), 'kotlin')[0]!, kotlin)).toEqual([
    'NockerlBanner.message is `String`, not `Text`',
    'NockerlBanner.intent defaults to `NockerlAlertIntent.INFO`, not `NOTICE`',
    'NockerlBanner has no parameter `action`',
    'NockerlBanner also takes `onDismiss`, which the table leaves out',
  ]);
});

test('pages: right code with a table about something else is still wrong', () => {
  const page = `${tab('kotlin', `\`\`\`kotlin\n${IMPORTS}NockerlBanner("x")\n\`\`\``)}\n## Parameters\n${tab('kotlin', table("{ name: 'visible', type: 'Boolean', required: true, description: '' }", ''))}`;
  expect(checkPage('banner', page, 'kotlin', kotlin)).toEqual([
    'no parameter table for NockerlBanner',
    'a parameter table does not say what it describes. Add of="Nockerl…"',
  ]);
});

test('pages: we ship it, and the tab hand-builds it or is not there at all', () => {
  expect(checkPage('banner', tab('kotlin', '```kotlin\nRow { Text("x") }\n```'), 'kotlin', kotlin)).toEqual(['we ship NockerlBanner, and the kotlin tab does not show it from the package']);
  expect(checkPage('banner', 'Web only.', 'kotlin', kotlin)).toEqual(['we ship NockerlBanner, and the page has no kotlin tab']);
});

test('pages: a component we do not ship may describe the platform instead', () => {
  const page = tab('swift', "```swift\n// There is no chart of ours on Swift.\nChart(data) { }\n```\n" + table("{ name: '.chartXAxis', type: 'modifier', description: '' }", ''));
  expect(checkPage('chart', page, 'swift', swift)).toEqual([]);
  const ghost = page.replace("type: 'modifier'", "type: '(NockerlPoint) -> Void'");
  expect(checkPage('chart', ghost, 'swift', swift)).toEqual(['a parameter table names NockerlPoint, which does not exist']);
});

test('denials: saying something does not exist has to be true', () => {
  expect(checkDenials('There is no `NockerlBanner` on Kotlin yet.', kotlin)).toEqual(['says there is no NockerlBanner, and there is']);
  expect(checkDenials('// Android has no\n// NockerlBanner, so compose it by hand', kotlin)).toEqual(['says there is no NockerlBanner, and there is']);
  expect(checkDenials('There is no `NockerlFab` on Kotlin.', kotlin)).toEqual([]);
});

test('notes: a line about one platform has to be true there', () => {
  const note = (...lines: string[]): string => `<DocCallout tone="note" title="Where the platforms differ">\n${lines.join('\n')}\n</DocCallout>`;
  const honest = note('- **Web:** ships `NockerlMenu`.', '- **Kotlin and Swift:** ship `NockerlBanner`,', '  with `NockerlAlertIntent`.');
  expect(checkNotes('banner', honest, 'kotlin', kotlin)).toEqual([]);
  expect(checkNotes('menu', note('- **Swift:** ships', '  `NockerlMenu`.', '- **Kotlin:** has none.'), 'swift', swift)).toEqual(['the note about Swift names NockerlMenu, which does not exist there']);
  expect(checkNotes('menu', note('- **Swift:** ships `NockerlMenu`.', '- **Kotlin:** has none.'), 'kotlin', kotlin)).toEqual([]);
  expect(checkNotes('banner', note('- **Kotlin:** has none yet.'), 'kotlin', kotlin)).toEqual(['the note says Kotlin has none, and we ship NockerlBanner']);
});

test('reference: a tab that is not our package says so, and shows nothing private', () => {
  const page = (code: string): string => tab('swift', `\`\`\`swift\n${code}\n\`\`\``);
  const silent = ['the tab does not use our package, and its first line does not say so. Start it with "// There is no …" or "// A proposal"'];
  expect(checkPage('menu', page('// There is no menu of ours on Swift. This is the system\'s.\nMenu { }'), 'swift', swift)).toEqual([]);
  expect(checkPage('menu', page('// A proposal. There is no menu on Swift yet.\nMenu { }'), 'swift', swift)).toEqual([]);
  expect(checkPage('menu', page('// macOS: SwiftUI.\nMenu { }'), 'swift', swift)).toEqual(silent);
  expect(checkPage('menu', page('Menu { }\n// There is no menu of ours on Swift.'), 'swift', swift)).toEqual(silent);
  expect(checkNames('// com.nockerl.app is only mentioned here\nimport com.nockerl.app.ui.MenuRow\nMenuRow()', 'kotlin', kotlin)).toEqual(['imports com.nockerl.app.ui.MenuRow, which is private code of ours']);
});

test('denials: the text around the tabs says which platform it means', () => {
  const on = (text: string): string[] => denials(text).map((d) => `${d.name}: ${d.on.join(' ')}`);
  const all = 'web kotlin swift';
  // the sentences the pages really had, with and without the prefix
  expect(on('there is **no `NockerlAvatarStack`** on any\n  platform yet.')).toEqual([`NockerlAvatarStack: ${all}`]);
  expect(on('No Stepper ships yet.')).toEqual([`NockerlStepper: ${all}`]);
  expect(on('No packaged `NockerlStepper` ships yet.')).toContain(`NockerlStepper: ${all}`);
  expect(on('`NockerlStepper` is not yet exported.')).toEqual([`NockerlStepper: ${all}`]);
  expect(on('// No Banner ships yet on ANY platform; this is a proposed\n// Android API.')).toEqual([`NockerlBanner: ${all}`]);
  // the platform is in the sentence, or in the label of the list item
  expect(on('Android has no `NockerlFab`. Web is fine.')).toEqual(['NockerlFab: kotlin']);
  expect(on('- **Web:** has no `NockerlFab` yet.')).toEqual(['NockerlFab: web']);
  expect(on('- **Kotlin and Swift:** a phone has no `NockerlKbd`.')).toEqual(['NockerlKbd: kotlin swift']);
  expect(on('- **Swift:** use the system\'s own. There is no `NockerlFab`.')).toEqual(['NockerlFab: swift']);
  expect(on('There is no `NockerlFab` on\nSwift.')).toEqual(['NockerlFab: swift']);
  // a tab says it itself, and an ordinary "no" is not a denial
  expect(on(tab('swift', 'There is no `NockerlFab` on Swift.'))).toEqual([]);
  expect(on('There is no separate time picker, and no label is needed.')).toEqual([]);
  expect(checkText('- **Kotlin:** has no `NockerlBanner` yet.', 'kotlin', kotlin)).toEqual(['says "- Kotlin: has no `NockerlBanner` yet.", and we ship NockerlBanner']);
  expect(checkText('- **Swift:** has no `NockerlBanner` yet.', 'kotlin', kotlin)).toEqual([]);
});

test('components: composables and views count, helpers and data do not', () => {
  expect(componentsIn('@Composable\nfun <T> NockerlSelect(x: Int) {}\nfun nockerlNext() {}\ndata class NockerlRow(val x: Int)', 'kotlin')).toEqual(['NockerlSelect']);
  expect(componentsIn('public struct NockerlCard<Content: View>: View {}\npublic struct NockerlStep: Identifiable {}', 'swift')).toEqual(['NockerlCard']);
});

test('what is deprecated needs no page any more', () => {
  const kotlin = '@Deprecated("Use (the) new one.", ReplaceWith("NockerlNew(a)"))\n@Composable\nfun NockerlOld(a: Int) {}\n@Composable\n@Deprecated("Too old.")\nfun NockerlOlder() {}\n@Composable\nfun NockerlNew(a: Int) {}\nfun NockerlPlain() {}';
  expect(componentsIn(kotlin, 'kotlin')).toEqual(['NockerlNew']);
  const swift = '@available(*, deprecated, message: "It goes with 3.0. (Soon)")\npublic struct NockerlOld<A: View>: View {}\n@available(macOS 13, *)\npublic struct NockerlNew: View {}';
  expect(componentsIn(swift, 'swift')).toEqual(['NockerlNew']);
});

test('web: a denial without a name counts on the component\'s own page', () => {
  const page = (comment: string): string => tab('typescript', `\`\`\`tsx\n${comment}\nimport { NockerlMenu, type MenuItem } from '@dizyx/nockerl-react';\n\`\`\``);
  expect(webClaims(page('// The entries are data.'), 'NockerlMenu')).toEqual([]);
  expect(webClaims(page('// (Spec + live demo,\n// not yet exported from @dizyx/nockerl-react.)'), 'NockerlMenu')).toEqual(['the package exports NockerlMenu, and the page says "not yet exported"']);
  expect(webClaims(tab('typescript', '```tsx\n<Menu />\n```'), 'NockerlMenu')).toEqual(['the package exports NockerlMenu, and the TypeScript tab does not use it']);
  expect(webClaims(`${page('')}\n- **Kotlin:** has none, and it is not shipped yet.\n${tab('swift', 'It is not shipped.')}`, 'NockerlMenu')).toEqual([]);
});

test('web: what a page says about a part that is only drawn goes when the part is there', () => {
  const says = (text: string): string[] => webClaims(`${text}\n${tab('typescript', "```tsx\nimport { NockerlMenu } from '@dizyx/nockerl-react';\n```")}`, 'NockerlMenu').map((w) => /says "(.*)"/.exec(w)?.[1] ?? w);
  expect(says('description: Opens a list. Not on the web yet.')).toEqual(['Not on the web yet']);
  expect(says('description: Opens a list. Not in our packages yet.')).toEqual(['Not in our packages yet']);
  expect(says('The web package does not have this part yet. The example shows how it is drawn. Today, take a\n[select](/x/).')).toEqual(['does not have this part']);
  expect(says('- **Web:** has none yet.')).toEqual(['- **Web:** has none']);
  expect(says('- **Web and Swift:** have none.')).toEqual(['- **Web and Swift:** have none']);
  expect(says('- **Kotlin and Swift:** have none.\n- **Swift:** has none.\n- **Web:** has only one.')).toEqual([]);
});
