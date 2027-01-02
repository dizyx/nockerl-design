/**
 * navRoom.ts: where the line of an app stands in its window, where each sign stands on it, and who has no room there. Only numbers, in pixels from the
 * edges of the room that the line has. Android has the same ones, and both have the same tests.
 */
import { DOTS, LOGO, PLUS, weightOf, type NavSign, type OnNavLine } from './navLine.js';

/** Where everything has to stand. */
export interface NavRoom {
  /** The line stands at the side, and not across the top. */
  isSide: boolean;
  width: number;
  height: number;
  /** Where the line is: so far from the side, or from the top. */
  base: number;
  /** Where the page begins. */
  strip: number;
  /** Where the line is with all names, and whether the page then stands beside it. */
  outBase: number;
  isBeside: boolean;
  /** Where the line is with the list of all projects. */
  allBase: number;
  /** The middle of each sign, along the line. */
  at: ReadonlyMap<string, number>;
  /** Whoever has no room. */
  hidden: readonly NavSign[];
}

/** From one sign to the next: as large as something that a finger hits. */
export const NAV_PITCH = 48;

/** The first sign from the top, and the last one from the lower end. The first project stands so far below the logo. */
const FIRST = 34;
const BELOW_LOGO = 50;
/** So much is at least between the last sign from the top and the first place. */
const BEFORE_PLACES = 46;
/** With less than so many signs beside the places, those are not worth their room. */
const LEAST = 4;
/** The first and the last sign of the line across the top. */
const FIRST_ACROSS = 30;

type Places = Pick<NavRoom, 'at' | 'hidden'>;

/** The open page, or both when there is one beside it. */
type OpenPages = readonly string[];

/** Whoever says least leaves first, and of those the last one. The open one stays, however little room there is, and so does the page beside it. */
function whoStays(all: readonly NavSign[], open: OpenPages, hasRoom: (signs: number) => boolean): NavSign[] {
  const stay = [...all];
  while (!hasRoom(stay.length)) {
    const others = stay.filter(({ id }) => !open.includes(id));
    const least = Math.min(...others.map(weightOf));
    const next = others.filter((one) => weightOf(one) === least).at(-1);
    if (!next) break;
    stay.splice(stay.indexOf(next), 1);
  }
  return stay;
}

/**
 * The line at the side of a wide window, `length` high. From the top: the logo, the projects and the plus. From the lower end: the places. With too little
 * room the logo leaves first, and then whoever says least. The dots stand for them. In a very low window the places stand behind them, too.
 */
export function downTheSide({ projects, places, hasPlus }: OnNavLine, length: number, ...open: string[]): Places {
  const firstPlace = length - FIRST - (places.length - 1) * NAV_PITCH;
  const hasPlaces = places.length > 0 && FIRST + LEAST * NAV_PITCH + BEFORE_PLACES <= firstPlace;
  const end = hasPlaces ? firstPlace - BEFORE_PLACES : length - FIRST;
  const inList = hasPlaces ? [] : places;
  const hasRoom = (signs: number, first: number): boolean => {
    const hasDots = signs < projects.length || inList.length > 0;
    return first + (signs + Number(hasDots) + Number(hasPlus) - 1) * NAV_PITCH <= end;
  };
  const hasLogo = hasRoom(projects.length, FIRST + BELOW_LOGO);
  const first = hasLogo ? FIRST + BELOW_LOGO : FIRST;
  const stay = whoStays(projects, open, (signs) => hasRoom(signs, first));
  const hidden = [...projects.filter((one) => !stay.includes(one)), ...inList];
  // The dots stand right behind the last sign, and the plus behind them.
  const all = [...stay, ...(hidden.length > 0 ? [DOTS] : []), ...(hasPlus ? [PLUS] : [])];
  const at = new Map(all.map(({ id }, i) => [id, first + i * NAV_PITCH]));
  if (hasLogo) at.set(LOGO.id, FIRST);
  if (hasPlaces) places.forEach(({ id }, i) => at.set(id, firstPlace + i * NAV_PITCH));
  return { at, hidden };
}

/**
 * The line across the top of a small window, `length` wide: the projects, and at the end the dots, which lead to all names. All of them are equally far
 * from each other. There is no logo, no plus and no place, because those stand with the names.
 */
export function acrossTheTop({ projects, places }: OnNavLine, length: number, ...open: string[]): Places {
  const steps = Math.max(1, Math.floor((length - 2 * FIRST_ACROSS) / NAV_PITCH));
  const step = (length - 2 * FIRST_ACROSS) / steps;
  const stay = whoStays(projects, open, (signs) => signs <= steps);
  const at = new Map(stay.map(({ id }, i) => [id, FIRST_ACROSS + i * step]));
  at.set(DOTS.id, length - FIRST_ACROSS);
  return { at, hidden: [...projects.filter((one) => !stay.includes(one)), ...places] };
}

/** From this width on, the line stands at the side, and from the other one on, the page has room beside the names. */
export const WIDE_ENOUGH = 600;
export const WIDE_FOR_NAMES = 1000;
/** From this width on, the names stand there from the beginning. */
export const WIDE_FOR_BOTH = 1440;

/** So far from the side the line stands. The peak needs 27 of what is beside it. */
const FROM_SIDE = 44;
const BESIDE = 32;
/** So far from the side the names begin, and so much room they have. */
export const NAMES = 84;
const WITH_NAMES = 284;
/** There the page begins: beside the line, and beside all names. */
export const PAGE_AT = FROM_SIDE + BESIDE;
export const PAGE_BESIDE_NAMES = PAGE_AT + NAMES + WITH_NAMES - FROM_SIDE;
/** The same for the list of all projects. It stands beside the signs, too. */
export const ALL_NAMES = 82;
const WITH_ALL = 442;

/** How high the head of a small window is. The line is its lower edge. */
export const NAV_HEAD = 54;
/** The list with all names there: its head, and the row with the places. */
export const LIST_HEAD = 60;
export const LIST_PLACES = 64;

/** A wide window has the line at its side, and a small one across its top. An `open` page never leaves it. */
export function roomOn(on: OnNavLine, width: number, height: number, ...open: string[]): NavRoom {
  if (width >= WIDE_ENOUGH) {
    const [outBase, allBase] = [NAMES + WITH_NAMES, WITH_ALL].map((far) => Math.min(far, width - NAV_PITCH)) as [number, number];
    return { isSide: true, width, height, base: FROM_SIDE, strip: PAGE_AT, outBase, isBeside: width >= WIDE_FOR_NAMES, allBase, ...downTheSide(on, height, ...open) };
  }
  // The list with all names goes down as far as it needs, but one always sees some of the page.
  const list = LIST_HEAD + (on.projects.length + Number(on.hasPlus)) * NAV_PITCH + LIST_PLACES;
  const outBase = Math.max(NAV_HEAD, Math.min(list, height - 2 * NAV_PITCH));
  return { isSide: false, width, height, base: NAV_HEAD, strip: NAV_HEAD, outBase, isBeside: false, allBase: height - NAV_PITCH, ...acrossTheTop(on, width, ...open) };
}

/** The card with a second page has so much free around it. The first page keeps at least so much, as long as the second one can give it. */
export const AROUND_SECOND = 16;
const LEAST_FIRST = 480;
const LEAST_SECOND = 360;
const WIDEST_SECOND = 560;

/** How wide the second page is, when the first one begins so far from the side. */
export const secondWidth = (width: number, from: number): number => Math.max(LEAST_SECOND, Math.min(WIDEST_SECOND, width - from - LEAST_FIRST - 2 * AROUND_SECOND));
/** So much of the window the second page takes, with what is free around it, for the styles: the same as above, where the first one begins at `from`. */
export const roomForSecond = (from: number): string => `calc(clamp(${LEAST_SECOND}px, 100% - ${from + LEAST_FIRST + 2 * AROUND_SECOND}px, ${WIDEST_SECOND}px) + ${2 * AROUND_SECOND}px)`;

/** Whether there is room for two pages beside each other, with the names or without them. The first one is not narrower than a second one can be. */
export function hasTwoPages({ isBeside, width, strip, outBase, base }: Omit<NavRoom, 'at' | 'hidden'>, isOut: boolean): boolean {
  const from = strip + (isOut ? outBase - base : 0);
  return isBeside && width - from - secondWidth(width, from) - 2 * AROUND_SECOND >= LEAST_SECOND;
}

/** So far from the side, or from the top, the signs stand: at the side on the line, and across the top above it. */
export const signsAt = ({ isSide, base }: Pick<NavRoom, 'isSide' | 'base'>): number => (isSide ? base : base / 2);

/** The sign that the list of all projects stands behind. */
export const leadsToAll = ({ at }: Pick<NavRoom, 'at'>): string => (at.has(PLUS.id) ? PLUS.id : DOTS.id);

/** The sign on the line that stands for `id`: its own, or the dots (or plus) when it has none. */
export const signOf = ({ at }: Pick<NavRoom, 'at'>, id: string): string =>
  at.has(id) ? id : at.has(DOTS.id) ? DOTS.id : at.has(PLUS.id) ? PLUS.id : id;

/** Whoever has no sign of his own is behind the dots, or behind the plus. */
export const placeOf = ({ at }: Pick<NavRoom, 'at'>, id: string): number => at.get(signOf({ at }, id)) ?? FIRST;
