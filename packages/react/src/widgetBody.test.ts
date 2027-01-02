import { expect, test } from 'bun:test';
import type { NockerlWidgetBody } from './widget.js';
import { isNothing, readBodies, readBody, sentId } from './widgetBody.js';

/** What a server has sent, as text, because it can be anything. And what a card draws of it. */
const CASES: readonly [what: string, sent: string, read: NockerlWidgetBody | undefined][] = [
  ['nothing', 'null', undefined],
  ['a text', '"rows"', undefined],
  ['a list', '[{ "kind": "rows" }]', undefined],
  ['no kind', '{ "rows": [] }', undefined],
  ['a kind from a newer server', '{ "kind": "map", "places": [1, 2] }', undefined],

  // Rows
  [
    'rows with everything in them',
    '{ "kind": "rows", "lines": 2, "more": 194, "rows": [{ "id": "a", "sign": "rocket", "name": "Shop", "says": "Live", "end": "4 min", "state": "failed", "values": [1, 2.5] }] }',
    { kind: 'rows', lines: 2, more: 194, rows: [{ id: 'a', sign: 'rocket', name: 'Shop', says: 'Live', end: '4 min', state: 'failed', values: [1, 2.5] }] },
  ],
  ['no rows at all', '{ "kind": "rows" }', { kind: 'rows', lines: 1, more: 0, rows: [] }],
  ['rows that are no list', '{ "kind": "rows", "rows": { "id": "a" } }', { kind: 'rows', lines: 1, more: 0, rows: [] }],
  ['rows that are none', '{ "kind": "rows", "rows": [null, 4, "a", ["b"], { "id": "c", "name": "Shop" }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'c', name: 'Shop' }] }],
  ['numbers where a text belongs', '{ "kind": "rows", "rows": [{ "id": 7, "name": 41, "end": 0 }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: '7', name: '41', end: '0' }] }],
  ['texts where a number belongs', '{ "kind": "rows", "lines": "2", "more": "4", "rows": [{ "id": "a", "name": "A", "values": ["3", " ", null, "many", 5] }] }', { kind: 'rows', lines: 2, more: 4, rows: [{ id: 'a', name: 'A', values: [3, 0, 0, 0, 5] }] }],
  ['words that nobody knows', '{ "kind": "rows", "lines": 7, "more": -3, "rows": [{ "id": "a", "name": "A", "state": "tired", "values": "all" }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'a', name: 'A' }] }],
  ['something else where a text belongs', '{ "kind": "rows", "rows": [{ "id": "a", "name": { "en": "A" }, "says": ["b"], "end": true }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'a', name: '' }] }],
  ['an address, which only the app may say', '{ "kind": "rows", "rows": [{ "id": "a", "name": "A", "href": "javascript:alert(1)", "onOpen": "x" }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'a', name: 'A' }] }],
  ['and the sign that it leads out, which only the app may say too', '{ "kind": "rows", "rows": [{ "id": "a", "name": "A", "external": true }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'a', name: 'A' }] }],
  ['row details and actions, which a widget from data cannot have yet', '{ "kind": "rows", "rows": [{ "id": "a", "name": "A", "details": [{ "value": "12", "label": "requests" }], "action": { "label": "Empty" } }] }', { kind: 'rows', lines: 1, more: 0, rows: [{ id: 'a', name: 'A' }] }],

  // Every thing has an id of its own
  ['one id twice', '{ "kind": "log", "lines": [{ "id": "shop", "of": "a" }, { "id": "shop", "of": "b" }, { "id": "shop", "of": "c" }] }', { kind: 'log', more: 0, lines: [{ id: 'shop', of: 'a', at: '', text: '' }, { id: 'shop\n1', of: 'b', at: '', text: '' }, { id: 'shop\n2', of: 'c', at: '', text: '' }] }],
  ['no id', '{ "kind": "log", "lines": [{ "of": "a" }, { "id": "", "of": "b" }] }', { kind: 'log', more: 0, lines: [{ id: '\n0', of: 'a', at: '', text: '' }, { id: '\n1', of: 'b', at: '', text: '' }] }],

  // The others
  [
    'peaks',
    '{ "kind": "peaks", "max": "100", "peaks": [{ "id": "mon", "label": "Mon", "value": "14", "said": 14 }, { "id": "tue", "value": "x", "tone": "waits" }, { "id": "wed", "label": "Wed", "value": 23, "said": "23 GB", "tone": "runs" }] }',
    { kind: 'peaks', max: 100, peaks: [{ id: 'mon', label: 'Mon', value: 14, said: '14' }, { id: 'tue', label: '', value: 0 }, { id: 'wed', label: 'Wed', value: 23, said: '23 GB', tone: 'runs' }] },
  ],
  ['a largest value that is none', '{ "kind": "peaks", "max": 0 }', { kind: 'peaks', peaks: [] }],
  [
    'marks: one stands outside of the line, and one nowhere',
    '{ "kind": "marks", "from": "12 AM", "marks": [{ "id": "a", "at": 1.4, "label": "7 PM" }, { "id": "b", "at": -2 }, { "id": "c", "label": "never" }, { "id": "d", "at": "0.5" }] }',
    { kind: 'marks', from: '12 AM', to: '', marks: [{ id: 'a', at: 1, label: '7 PM' }, { id: 'b', at: 0, label: '' }, { id: 'd', at: 0.5, label: '' }] },
  ],
  ['bars', '{ "kind": "bars", "more": 2.6, "bars": [{ "id": "a", "label": "Mail", "value": 7, "said": "7 %", "tone": "waits" }, { "id": "b", "label": "Shop", "tone": "green" }] }', { kind: 'bars', more: 3, bars: [{ id: 'a', label: 'Mail', value: 7, said: '7 %', tone: 'waits' }, { id: 'b', label: 'Shop', value: 0 }] }],
  [
    'a table',
    '{ "kind": "table", "columns": [{ "sign": "cpu", "label": "Load" }, 4, { "label": "Mail" }], "rows": [{ "id": "a", "name": "web", "values": ["41 %", 18, { "text": 9, "state": "waits" }, { "state": "done" }, { "text": "x", "state": "blue" }, null] }, { "id": "b", "name": "shop" }] }',
    { kind: 'table', more: 0, columns: [{ sign: 'cpu', label: 'Load' }, { sign: '', label: 'Mail' }], rows: [{ id: 'a', name: 'web', values: ['41 %', '18', { text: '9', state: 'waits' }, { state: 'done' }, 'x', ''] }, { id: 'b', name: 'shop', values: [] }] },
  ],
  ['a table without a head', '{ "kind": "table", "columns": "none", "rows": [] }', { kind: 'table', more: 0, columns: [], rows: [] }],
  ['words', '{ "kind": "words", "text": "No answer", "by": "Shop, 7:02 PM", "state": "failed" }', { kind: 'words', text: 'No answer', by: 'Shop, 7:02 PM', state: 'failed' }],
  ['words without any', '{ "kind": "words", "by": null }', { kind: 'words', text: '' }],
  ['pictures, and one without an address', '{ "kind": "pictures", "pictures": [{ "id": "a", "src": "/a.png", "of": "Shop", "at": "8 PM" }, { "id": "b", "of": "Shop" }, { "id": "c", "src": 4 }] }', { kind: 'pictures', more: 0, pictures: [{ id: 'a', src: '/a.png', of: 'Shop', at: '8 PM' }] }],
];
for (const [what, sent, read] of CASES) test(what, () => expect(readBody(JSON.parse(sent))).toEqual(read));

const of = <T>(many: number, one: (i: number) => T): T[] => Array.from({ length: many }, (_, i) => one(i));
/** The names of its things, or how many there are and which the first and the last one are. */
const sizeOf = (body: unknown): unknown => {
  const its = readBody(body) as unknown as Record<string, unknown>;
  const list = its[its['kind'] as string] ?? its['lines'];
  const ids = (list as { id: string }[]).map(({ id }) => id);
  return { many: ids.length, first: ids[0], last: ids.at(-1), more: its['more'] };
};

test('of a very long list, a card takes the first ones and counts the others. Of a graph it takes the newest', () => {
  const many = of(500, (i) => ({ id: `${i}`, name: 'A', at: 0.5, src: 'a' }));
  expect(sizeOf({ kind: 'rows', rows: many, more: 30 })).toEqual({ many: 400, first: '0', last: '399', more: 130 });
  expect(sizeOf({ kind: 'log', lines: many })).toEqual({ many: 400, first: '0', last: '399', more: 100 });
  expect(sizeOf({ kind: 'bars', bars: many })).toEqual({ many: 400, first: '0', last: '399', more: 100 });
  expect(sizeOf({ kind: 'pictures', pictures: many, more: 1 })).toEqual({ many: 400, first: '0', last: '399', more: 101 });
  expect(sizeOf({ kind: 'peaks', peaks: many })).toEqual({ many: 400, first: '100', last: '499', more: undefined });
  expect(sizeOf({ kind: 'marks', marks: many })).toEqual({ many: 400, first: '100', last: '499', more: undefined });
});

test('of a large card, all bodies are read, four at most, each with its title', () => {
  const words = (text: string, title?: unknown) => ({ kind: 'words', text, title });
  expect(readBodies([words('a'), words('b', 'Below'), words('c', 7), words('d', ['e']), words('f')])).toEqual([words('a'), words('b', 'Below'), words('c', '7'), words('d')] as ReturnType<typeof readBodies>);
  expect([undefined, null, 'words', 4, [], {}, [null, { kind: 'map' }]].map(readBodies)).toEqual([[], [], [], [], [], [], []]);
  expect(readBodies(words('alone'))).toEqual([words('alone')] as ReturnType<typeof readBodies>);
});

test('a very long text ends, and the address of a picture never does', () => {
  const long = 'a'.repeat(9000);
  expect(readBody({ kind: 'words', text: long })).toEqual({ kind: 'words', text: 'a'.repeat(2000) });
  expect(readBody({ kind: 'pictures', pictures: [{ id: 'a', src: long }] })).toEqual({ kind: 'pictures', more: 0, pictures: [{ id: 'a', src: long, of: '', at: '' }] });
});

test('the app hears the id that the server has sent, and none when there was none', () => {
  expect(['shop', 'shop\n1', '\n0', ''].map(sentId)).toEqual(['shop', 'shop', undefined, undefined]);
});

test('nothing at all is no reason for a sign', () => {
  expect(['0', '0 %', '€ 0.00', '10', '0.4 GB', 'None', ''].map(isNothing)).toEqual([true, true, true, false, false, false, false]);
});
