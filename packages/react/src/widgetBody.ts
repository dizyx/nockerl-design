/**
 * widgetBody.ts: reads what a server has sent for a widget. Nothing in it is certain: a list can be missing, a number can be a text, a word can be unknown. Whatever is
 * wrong is left out, the rest stays, and no page falls over it. Android reads the same way, and both have the same tests.
 */
import type { NockerlWidgetBody, NockerlWidgetLargeBody, NockerlWidgetState } from './widget.js';

/** So many things of a list are read. No card has room for more, and a server can send any number. */
const MOST = 400;
/** So many columns has a table at most. */
const WIDE = 8;
/** So many bodies stand below each other at most. */
const BELOW = 4;
/** So long is a text at most. */
const LONG = 2000;
/** Stands between the `id` of a thing and what makes it different from another one with the same `id`. */
const AGAIN = '\n';

type Letter = Readonly<Record<string, unknown>>;
type List = readonly unknown[];
const isLetter = (one: unknown): one is Letter => typeof one === 'object' && one !== null && !Array.isArray(one);
const listOf = (many: unknown): List => (Array.isArray(many) ? many : []);

/** A text, also when a number was sent in its place. An empty one is none. */
export const textOf = (one: unknown): string | undefined => (typeof one === 'string' && one !== '' ? one.slice(0, LONG) : typeof one === 'number' && Number.isFinite(one) ? `${one}` : undefined);
/** A number, also when it was sent as a text. */
export function numberOf(one: unknown): number | undefined {
  const number = typeof one === 'string' && one.trim() !== '' ? Number(one) : one;
  return typeof number === 'number' && Number.isFinite(number) ? number : undefined;
}
/** Such as "0", "0 %" or "€ 0.00". Nothing is wrong with none, so it needs no sign. */
export const isNothing = (value: string): boolean => /0/.test(value) && !/[1-9]/.test(value);
const oneOf =
  <T extends string>(...words: readonly T[]) =>
  (one: unknown): T | undefined =>
    words.find((word) => word === one);
export const stateOf = oneOf<NockerlWidgetState>('done', 'runs', 'waits', 'failed');
const [peakTone, barTone] = [oneOf('runs'), oneOf('runs', 'waits', 'urgent')];
/** The largest value of a graph. Nothing can be measured with one that is not above 0. */
const maxOf = (one: unknown): number | undefined => ((numberOf(one) ?? 0) > 0 ? numberOf(one) : undefined);

/** Reads every thing of a list. Each gets an `id` of its own, whatever the server says: two things about the same project can have the same one. */
function read<T>(many: List, what: (one: Letter) => T | undefined): (T & { id: string })[] {
  const seen = new Map<string, number>();
  return many.flatMap((one) => {
    const its = isLetter(one) ? what(one) : undefined;
    if (!its) return [];
    const id = textOf((one as Letter)['id']) ?? '';
    const before = seen.get(id) ?? 0;
    seen.set(id, before + 1);
    return [{ ...its, id: id === '' || before > 0 ? `${id}${AGAIN}${before}` : id }];
  });
}
/** The `id` that the server has sent for one of them. Without one, nobody knows where it leads. */
export const sentId = (id: string): string | undefined => id.split(AGAIN)[0] || undefined;

/** The first things of a list, and how many there are besides them. */
function firstOf<T>({ more }: Letter, many: List, what: (one: Letter) => T | undefined): { first: (T & { id: string })[]; more: number } {
  const left = Math.max(0, many.length - MOST);
  return { first: read(many.slice(0, MOST), what), more: Math.max(0, Math.round(numberOf(more) ?? 0)) + left };
}
const word = (one: Letter, name: string): string => textOf(one[name]) ?? '';

/** Without a `kind` that is known, there is nothing to draw, and a card has only its title and its number. */
export function readBody(body: unknown): NockerlWidgetBody | undefined {
  if (!isLetter(body)) return undefined;
  switch (body['kind']) {
    case 'peaks':
      return {
        kind: 'peaks',
        // The last ones are the newest.
        peaks: read(listOf(body['peaks']).slice(-MOST), (one) => ({ label: word(one, 'label'), value: numberOf(one['value']) ?? 0, said: textOf(one['said']), tone: peakTone(one['tone']) })),
        max: maxOf(body['max']),
      };
    case 'marks': {
      const marks = read(listOf(body['marks']).slice(-MOST), (one) => {
        const at = numberOf(one['at']);
        return at === undefined ? undefined : { label: word(one, 'label'), at: Math.max(0, Math.min(1, at)) };
      });
      return { kind: 'marks', marks, from: word(body, 'from'), to: word(body, 'to') };
    }
    case 'bars': {
      const { first, more } = firstOf(body, listOf(body['bars']), (one) => ({ label: word(one, 'label'), value: numberOf(one['value']) ?? 0, said: textOf(one['said']), tone: barTone(one['tone']) }));
      return { kind: 'bars', bars: first, more, max: maxOf(body['max']) };
    }
    case 'rows': {
      const { first, more } = firstOf(body, listOf(body['rows']), (one) => ({
        sign: textOf(one['sign']),
        name: word(one, 'name'),
        says: textOf(one['says']),
        end: textOf(one['end']),
        state: stateOf(one['state']),
        values: Array.isArray(one['values']) ? one['values'].slice(-MOST).map((value) => numberOf(value) ?? 0) : undefined,
      }));
      return { kind: 'rows', rows: first, more, lines: numberOf(body['lines']) === 2 ? 2 : 1 };
    }
    case 'table': {
      const columns = listOf(body['columns']).slice(0, WIDE).flatMap((one) => (isLetter(one) ? [{ sign: word(one, 'sign'), label: word(one, 'label') }] : []));
      const { first, more } = firstOf(body, listOf(body['rows']), (one) => ({
        name: word(one, 'name'),
        says: textOf(one['says']),
        values: listOf(one['values']).slice(0, WIDE).map((value) => {
          const [its, state] = isLetter(value) ? [value, stateOf(value['state'])] : [];
          return state ? { text: textOf(its!['text']), state } : (textOf(its ? its['text'] : value) ?? '');
        }),
      }));
      return { kind: 'table', columns, rows: first, more };
    }
    case 'log': {
      const { first, more } = firstOf(body, listOf(body['lines']), (one) => ({ of: word(one, 'of'), at: word(one, 'at'), text: word(one, 'text'), state: stateOf(one['state']) }));
      return { kind: 'log', lines: first, more };
    }
    case 'words':
      return { kind: 'words', text: word(body, 'text'), by: textOf(body['by']), state: stateOf(body['state']) };
    case 'pictures': {
      // Half an address is none, so it is the only text that is never cut.
      const { first, more } = firstOf(body, listOf(body['pictures']), ({ src, ...one }) => (typeof src === 'string' && src !== '' ? { src, of: word(one, 'of'), at: word(one, 'at') } : undefined));
      return { kind: 'pictures', pictures: first, more };
    }
    default:
      return undefined;
  }
}

/** Reads what stands below each other in a large card. A server can send one of them without a list, and one that is not known is left out. */
export const readBodies = (bodies: unknown): NockerlWidgetLargeBody[] =>
  (Array.isArray(bodies) ? bodies.slice(0, BELOW) : [bodies]).flatMap((one) => {
    const body = readBody(one);
    return body ? [{ ...body, title: textOf((one as Letter)['title']) }] : [];
  });
