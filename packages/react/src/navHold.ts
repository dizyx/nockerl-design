/**
 * navHold.ts: a sign on the line of an app that somebody holds, or its whole row with all names at the side: when it comes up, how far the line bends
 * after it, when it is off the line, and in which order the projects are when he lets go. Only numbers.
 */

/** So long somebody stays on a sign until it comes up, in milliseconds. Whoever goes farther than the other one before that wants something else. */
export const HOLDS_AFTER = 360;
export const STILL = 9;

/** So much larger it is then. */
export const HELD_GROWS = 0.2;

/** So far away from the line, letting go takes it off. */
const OFF = 84;

/** The line bends after it like a string, as far as the lower edge of the sign. Farther out than `SNAPS`, it snaps back. */
const BENDS_FROM = 30;
const HALF_A_SIGN = 26;
const BENDS_MOST = 150;
const SNAPS = 190;

export interface NavHeld {
  id: string;
  /** Where the finger is: along the line, and away from it, toward the page. */
  along: number;
  away: number;
  /** All projects as they are when somebody lets go here. */
  order: readonly string[];
  /** Letting go here takes it off the line. */
  isOff: boolean;
  /** The whole row is up, with its name. It only goes along the line. */
  isRow: boolean;
}

export const isOffAt = (away: number): boolean => away > OFF;
export const bendAt = (away: number): number => (away > BENDS_FROM && away < SNAPS ? Math.min(away - HALF_A_SIGN, BENDS_MOST) : 0);

/** The projects with this one at place `to` of those that are `seen`. Whoever is not seen keeps his place among the others. */
export function placedAt(ids: readonly string[], seen: readonly string[], id: string, to: number): readonly string[] {
  const others = seen.filter((one) => one !== id);
  const [from, last] = [seen.indexOf(id), others.at(-1)];
  if (from < 0 || last === undefined || from === to) return ids;
  const rest = ids.filter((one) => one !== id);
  const next = others[to];
  const at = next === undefined ? rest.indexOf(last) + 1 : rest.indexOf(next);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** Everything that has a place on the line, with those places. */
type Places = ReadonlyMap<string, number>;
export const seenOf = (ids: readonly string[], at: Places): string[] => ids.filter((id) => at.has(id));

/** The projects as they are when somebody lets go so far `along` the line. The one that is off comes last, so that the others close up. */
export function orderAt(ids: readonly string[], at: Places, id: string, along: number, isOff: boolean): readonly string[] {
  const seen = seenOf(ids, at);
  const far = seen.map((one) => Math.abs(at.get(one)! - along));
  return placedAt(ids, seen, id, isOff ? seen.length - 1 : far.indexOf(Math.min(...far)));
}

/** A row goes no farther than to the first place, or to the last one. */
export function rowAt(ids: readonly string[], at: Places, along: number): number {
  const spots = seenOf(ids, at).map((id) => at.get(id)!);
  return Math.max(Math.min(...spots), Math.min(Math.max(...spots), along));
}

/** Where everybody stands in another order. The places on the line stay the same. */
export function placesIn(order: readonly string[], at: Places): Places {
  const seen = seenOf(order, at);
  const spots = seen.map((id) => at.get(id)!).sort((one, other) => one - other);
  return new Map([...at, ...seen.map((id, i): [string, number] => [id, spots[i]!])]);
}
