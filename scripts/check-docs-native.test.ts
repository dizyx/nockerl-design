// The docs gate itself. Each case is a kind of mistake the component pages really had.
import { expect, test } from 'bun:test';
import { checkDenials, checkNames, checkPage, checkTable, componentsIn, tablesOf } from './check-docs-native.ts';
import { webClaims } from './docs-pages.ts';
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
  const page = tab('swift', "```swift\nChart(data) { }\n```\n" + table("{ name: '.chartXAxis', type: 'modifier', description: '' }", ''));
  expect(checkPage('chart', page, 'swift', swift)).toEqual([]);
  const ghost = page.replace("type: 'modifier'", "type: '(NockerlPoint) -> Void'");
  expect(checkPage('chart', ghost, 'swift', swift)).toEqual(['a parameter table names NockerlPoint, which does not exist']);
});

test('denials: saying something does not exist has to be true', () => {
  expect(checkDenials('There is no `NockerlBanner` on Kotlin yet.', kotlin)).toEqual(['says there is no NockerlBanner, and there is']);
  expect(checkDenials('// Android has no\n// NockerlBanner, so compose it by hand', kotlin)).toEqual(['says there is no NockerlBanner, and there is']);
  expect(checkDenials('There is no `NockerlFab` on Kotlin.', kotlin)).toEqual([]);
});

test('components: composables and views count, helpers and data do not', () => {
  expect(componentsIn('@Composable\nfun <T> NockerlSelect(x: Int) {}\nfun nockerlNext() {}\ndata class NockerlRow(val x: Int)', 'kotlin')).toEqual(['NockerlSelect']);
  expect(componentsIn('public struct NockerlCard<Content: View>: View {}\npublic struct NockerlStep: Identifiable {}', 'swift')).toEqual(['NockerlCard']);
});

test('web: a denial without a name counts on the component\'s own page', () => {
  const page = (comment: string): string => tab('typescript', `\`\`\`tsx\n${comment}\nimport { NockerlMenu, type MenuItem } from '@dizyx/nockerl-react';\n\`\`\``);
  expect(webClaims(page('// The entries are data.'), 'NockerlMenu')).toEqual([]);
  expect(webClaims(page('// (Spec + live demo,\n// not yet exported from @dizyx/nockerl-react.)'), 'NockerlMenu')).toEqual(['the package exports NockerlMenu, and the page says "not yet exported"']);
  expect(webClaims(tab('typescript', '```tsx\n<Menu />\n```'), 'NockerlMenu')).toEqual(['the package exports NockerlMenu, and the TypeScript tab does not use it']);
  expect(webClaims(`${page('')}\n- **Kotlin:** has none, and it is not shipped yet.\n${tab('swift', 'It is not shipped.')}`, 'NockerlMenu')).toEqual([]);
});
