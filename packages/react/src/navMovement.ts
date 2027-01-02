/**
 * navMovement.ts: moves the line at the side of an app: its peak, its signs, the names beside them, and the page that makes room for those. **One clock
 * moves all of it,** and each picture is written by hand onto what React has made once. So nothing is drawn anew and nothing is measured meanwhile, and
 * the clock only runs while something has to move.
 *
 * What moves is found by its name: `data-part` for what belongs to the line itself, `data-sign` for each sign, and `data-row` for the name beside it.
 */
import type { Kept } from './kept.js';
import { bendAt, HELD_GROWS, placesIn, type NavHeld } from './navHold.js';
import { LOGO, type NavSign, type NavSignKind } from './navLine.js';
import { LARGE_FROM, nameInPeak, nameSize, PEAK_LINE, pulledPeak, type NavFinger } from './navPull.js';
import { navPulled, RUNS_ALONG, STAYS_OUT, still, type Move } from './navPulled.js';
import { AROUND_SECOND, leadsToAll, NAV_PITCH, placeOf, secondWidth, signsAt, type NavRoom } from './navRoom.js';
import { largeAt, lineWithPeaks, PEAK_DEEP, peakAt, peakBeside, seenAt, type NavPeak, type NavPoint } from './navShape.js';
import { isStill, play, pull, rises, wantsLessMotion, type Moving, type Spring } from './spring.js';

/** What the app and the user want right now. */
export interface NavWanted {
  room: NavRoom;
  /** Everything with a sign, also what is on its way out. */
  signs: readonly Kept<NavSign>[];
  open: string;
  /** The page on the card beside that one. It has a peak of its own. */
  second: string | undefined;
  /** All names are there. */
  isOut: boolean;
  /** The list with all projects is there. */
  isAll: boolean;
  /** From right to left, all of it is mirrored. */
  isMirrored: boolean;
}

export interface NavMovement {
  /** Goes to what is wanted now. In another window everything is there at once. */
  show: (wanted: NavWanted) => void;
  /** Somebody has clicked on this sign. The peak goes there at once, and not only when the app has opened that page. */
  choose: (id: string) => void;
  /** A mouse is there, along the line, or it has gone. */
  mouseAt: (along: number | undefined) => void;
  /** Somebody holds a sign, and his finger is there. */
  hold: (held: NavHeld) => void;
  /** He has let go. Everybody goes to his place in this `order`, and stays there when the app takes it. */
  letGo: (order: readonly string[] | undefined) => void;
  /** Somebody pulls the line, and his finger is there, at this `sign`. */
  pullTo: (finger: NavFinger, sign: string | undefined) => void;
  /** He has let go of it. The line swings back, or with `isOut` all names stay. */
  letsGo: (isOut: boolean) => void;
  /** Somebody pushes back what is out, and is `by` so many pixels. Without them, he has let go. */
  push: (by: number | undefined) => void;
  stop: () => void;
}

/** A sign that comes or goes, and its ring. */
const COMES: Spring = { stiffness: 300, damping: 0.92 };
const GOES: Spring = { stiffness: 420, damping: 1 };

/** So much of the line is free on both sides of the middle of a sign. A picture and a ring need more than letters. */
const FREE: Record<NavSignKind, number> = { logo: 20, project: 16, place: 16, dots: 12, plus: 13 };
const AROUND_PICTURE = 19;
const AROUND_RING = 20;

/** So much larger a sign is at a mouse or at a finger, and so small it is when it comes. At a finger it gets larger with the first pixels of the pull. */
const GROWS = 0.3;
const GROWS_FROM = 0.6;
const GROWS_WITH = 44;
/** After a pull of so many pixels, what lies behind the names is solid, and one sees which of them is at the finger. */
const PULLED_OUT = 130;
const IS_LIT = 0.2;

/** So far from the middle of a sign that somebody holds, the hint stands that letting go closes it. */
const BESIDE_HELD = 48;
const BELOW_HELD = 44;

/** Around an open one there is only a ring when the line is not at its sign. Otherwise, its peak says enough. */
export const hasRing = ({ id, stop }: NavSign, { room, open, second, isOut, isAll }: Pick<NavWanted, 'room' | 'open' | 'second' | 'isOut' | 'isAll'>): boolean =>
  !!stop.works && ((id !== open && id !== second) || ((isOut || isAll) && room.isSide));

/** Where a sign is, how much of it is there, and how much of its ring. In somebody's hand it is `away` from the other signs, and has come `up`, alone or with its whole row. */
interface Stands {
  along: Moving;
  away: Moving;
  up: Moving;
  isRow: boolean;
  part: Moving;
  ring: Moving;
}

/** The elements of one sign: all of it, what gets larger, its ring, and the row with its name. */
interface Drawn {
  id: string;
  sign: HTMLElement;
  grows: HTMLElement;
  ring: HTMLElement | null;
  row: HTMLElement | undefined;
  name: HTMLElement | null | undefined;
  group: HTMLElement | null | undefined;
}

/** The name of a sign for the peak across the top, with what stands below it, and how wide both are. */
interface InPeak {
  id: string;
  name: HTMLElement;
  group: HTMLElement | null;
  widths: [name: number, group: number];
}

/** Who stands on the line, in which order. */
const idsOf = ({ signs }: NavWanted): string => signs.flatMap(({ item, gone }) => (gone ? [] : [item.id])).join(' ');

export function navMovement(line: HTMLElement, page: HTMLElement, onRest: () => void): NavMovement {
  const [peak, out, all, end, near] = [still(0), still(0), still(0), still(0), still(0)];
  /** How deep the peak is, and the same for the line behind a sign that somebody holds. That one has its place, too. */
  const [deep, bend, bendsAt] = [still(PEAK_DEEP), still(0), still(0)];
  /** How much of the second page is there, and where its peak stands. While it goes, that is still at its sign. */
  const [two, secondAt] = [still(0), still(0)];
  let secondId: string | undefined;
  /** The line at somebody's finger, and the sign there. And how far he has pushed back what was out. */
  const tip = navPulled();
  let atFinger: string | undefined;
  let pushed: number | undefined;
  /** From where a sign was to the finger, in the first moment. */
  const caught = { part: still(0), along: 0, away: 0 };
  const stands = new Map<string, Stands>();
  let wanted: NavWanted;
  let moves: Move[] = [];
  let chosen: string | undefined;
  let mouse: number | undefined;
  let lastMouse = 0;
  let held: NavHeld | undefined;
  /** The order that somebody wants, until the app has it. */
  let order: readonly string[] | undefined;
  let stopClock: (() => void) | undefined;
  /** How thick the line is, and how many pixels of the screen are one of the page. */
  let [thick, dense] = [1.5, 1];
  let parts = new Map<string, HTMLElement | SVGElement>();
  let drawn: Drawn[] = [];
  let inPeak: InPeak[] = [];
  /** The card with the second page, and the page itself. */
  let cards: HTMLElement[] = [];
  let hintSize = { width: 0, height: 0 };
  let lastGone = '';

  /** Finds the elements again after React has drawn something. */
  function look(): void {
    parts = new Map([...line.querySelectorAll<HTMLElement | SVGElement>('[data-part]')].map((one) => [one.dataset['part']!, one]));
    const rows = new Map([...line.querySelectorAll<HTMLElement>('[data-row]')].map((one) => [one.dataset['row']!, one]));
    drawn = [...line.querySelectorAll<HTMLElement>('[data-sign]')].map((sign) => {
      const id = sign.dataset['sign']!;
      const row = rows.get(id);
      return { id, sign, grows: sign.querySelector<HTMLElement>('.nk-ns')!, ring: sign.querySelector<HTMLElement>('.nk-ns__around'), row, name: row?.querySelector('b'), group: row?.querySelector('small') };
    });
    inPeak = [...line.querySelectorAll<HTMLElement>('[data-in-peak]')].map((one) => {
      const [name, group] = [one.querySelector('b')!, one.querySelector('small')];
      return { id: one.dataset['inPeak']!, name, group, widths: [name.offsetWidth, group?.offsetWidth ?? 0] };
    });
    const before = cards;
    cards = [...page.children].filter((one): one is HTMLElement => one instanceof HTMLElement && one.hasAttribute('data-second'));
    // A page that has gone from the card to the first place is as wide as that.
    for (const one of before) if (!cards.includes(one)) one.style.width = '';
  }

  /** Where everything belongs. */
  function aim(): void {
    const { room, signs, open, second, isOut, isAll } = wanted;
    const places = order ? placesIn(order, room.at) : room.at;
    // A second page comes at its sign. When it takes the place of another one, its peak goes there.
    if (second !== undefined && secondId === undefined) Object.assign(secondAt, still(placeOf({ at: places }, second)));
    secondId = second ?? secondId;
    const isOpenHeld = held?.id === open;
    const far = held ? bendAt(held.away) : 0;
    // The peak goes with its sign. When that one is off, there is nothing to point from, and the others have its place already.
    moves = [
      ...tip.moves(),
      ...(tip.isHeld() || (isOpenHeld && held?.isOff) ? [] : [[peak, placeOf({ at: places }, isAll ? leadsToAll(room) : (chosen ?? open)), RUNS_ALONG, 1] satisfies Move]),
      [deep, isOpenHeld ? (held!.isOff ? far : Math.max(PEAK_DEEP, far)) : PEAK_DEEP, RUNS_ALONG, 1],
      [bend, isOpenHeld ? 0 : far, RUNS_ALONG, 1],
      ...(held && !held.isOff ? [[bendsAt, places.get(held.id) ?? bendsAt.at, RUNS_ALONG, 1] satisfies Move] : []),
      [caught.part, 0, RUNS_ALONG, NAV_PITCH],
      ...(secondId !== undefined && !(held?.id === secondId && held.isOff) ? [[secondAt, placeOf({ at: places }, secondId), RUNS_ALONG, 1] satisfies Move] : []),
      [two, Number(second !== undefined), STAYS_OUT, room.width / 2],
      ...(pushed !== undefined ? [] : [[out, Number(isOut), STAYS_OUT, room.outBase - room.base], [all, Number(isAll), STAYS_OUT, room.allBase - room.base]] satisfies Move[]),
      [end, room.outBase, RUNS_ALONG, 1],
      [near, Number(mouse !== undefined && !held && !tip.isHeld()), RUNS_ALONG, NAV_PITCH],
    ];
    for (const { item, gone } of signs) {
      const { along, away, up, part, ring } = stands.get(item.id)!;
      const [at, isHeld] = [places.get(item.id), held?.id === item.id];
      // Whoever leaves goes where he is, also when somebody has pulled him off.
      if (!gone && !isHeld && at !== undefined) moves.push([along, at, RUNS_ALONG, 1], [away, 0, RUNS_ALONG, 1]);
      moves.push([up, Number(isHeld), COMES, NAV_PITCH]);
      moves.push([part, gone ? 0 : 1, gone ? GOES : COMES, NAV_PITCH], [ring, Number(hasRing(item, wanted)), COMES, NAV_PITCH]);
    }
  }

  /** Whole pixels of the screen, or letters and lines are not sharp. */
  const sharp = (at: number): number => Math.round(at * dense) / dense;

  /** One picture. */
  function draw(): void {
    const { room, signs, isOut, isAll, isMirrored } = wanted;
    const { isSide, isBeside, width, height } = room;
    const [part, allPart] = [Math.max(0, out.at), Math.max(0, all.at)];
    const { along: tipAt, pulled, feet } = tip.now(peak.at, isSide);
    const far = Math.min(1, Math.max(0, pulled / PULLED_OUT));
    const seen = seenAt(part, allPart, room, far);
    /** The middle of a line that is sharp, as close to `at` as it gets. */
    const lineAt = (at: number): number => sharp(at - thick / 2) + thick / 2;
    /** Where the line would be with the names alone. The page makes room for those, and the list with all projects lies above it. */
    const nameBase = room.base + (end.at - room.base) * part;
    const base = lineAt(nameBase + (room.allBase - nameBase) * allPart);
    const sizeAt = (along: number): number => 1 + GROWS * Math.max(largeAt(along - tipAt) * rises(pulled, 0, GROWS_WITH), largeAt(along - (mouse ?? lastMouse)) * Math.max(0, near.at));
    const way = isMirrored ? -1 : 1;
    const toScreen = ([along, away]: NavPoint): [number, number] => {
      const [x, y] = isSide ? [base + away, along] : [along, base + away];
      return [isMirrored ? width - x : x, y];
    };
    const pathOf = (points: readonly NavPoint[]): string => `M${points.map((point) => toScreen(point).map((one) => one.toFixed(2)).join(' ')).join('L')}`;
    const set = (name: string, attribute: string, value: string): void => parts.get(name)?.setAttribute(attribute, value);
    const styles = (name: string): CSSStyleDeclaration | undefined => parts.get(name)?.style;

    // The line, with a gap at each sign, and its peak.
    const long = isSide ? height : width;
    const first: NavPeak = { ...pulledPeak(tipAt, pulled, feet, room), deep: deep.at + pulled };
    const bent: NavPeak = { ...peakAt(bendsAt.at), deep: bend.at };
    const second = peakBeside(peakBeside(peakAt(secondAt.at), first, Math.max(0, two.at)), bent, 1);
    // A flat one is a piece of the line. Where somebody has taken the open one off, it would go through the letters of whoever has its place now.
    const peaks = [...(first.deep > 0.3 ? [first] : []), ...(second.deep > 0.3 ? [second] : []), ...(bend.at > 0.5 ? [bent] : [])];
    const gaps =
      seen.gaps === 0
        ? []
        : signs.map(({ item: { id, kind, stop } }) => {
            const { along, up, part: its, ring } = stands.get(id)!;
            const own = stop.picture ? AROUND_PICTURE : FREE[kind];
            // Behind the one that somebody holds, the line is whole again.
            const free = its.at * (1 - Math.min(1, up.at)) * (own + ring.at * (AROUND_RING - own)) * sizeAt(along.at) * seen.gaps;
            return { from: along.at - free, to: along.at + free };
          });
    set('edge', 'd', lineWithPeaks(long, gaps, peaks).map(pathOf).join(''));
    // What lies behind it reaches as far as the line. Outside of the window, nobody sees its other edges.
    const whole = lineWithPeaks(long + 40, [], peaks.map((one) => ({ ...one, at: one.at + 20 })))[0]!.map(([along, away]): NavPoint => [along - 20, away]);
    const ground: NavPoint[] = [...whole, [long + 20, -base - 20], [-20, -base - 20]];
    for (const name of ['sheet', 'falls']) {
      if (seen.solid > 0) set(name, 'd', `${pathOf(ground)}Z`);
      styles(name)?.setProperty('opacity', `${seen.solid}`);
    }
    Object.assign(styles('ground') ?? {}, { width: `${lineAt(nameBase)}px`, opacity: `${seen.ground}` });
    // Nothing of the names is seen beyond the line, and nothing of the list with all projects.
    const clipPath = `polygon(${ground.map((point) => toScreen(point).map((one) => `${one.toFixed(2)}px`).join(' ')).join(',')})`;
    const isThereAt = (is: boolean): string => (is ? 'visible' : '');
    Object.assign(styles('names') ?? {}, { visibility: isThereAt((isOut || part > 0.001 || (isSide && pulled > 0.5)) && seen.beside > 0), opacity: `${isSide ? seen.beside : seen.names}`, clipPath });
    Object.assign(styles('all') ?? {}, { visibility: isThereAt(isAll || allPart > 0.001), opacity: `${seen.all}`, clipPath });
    line.style.setProperty('--nk-nl-names', `${seen.names}`);
    line.style.setProperty('--nk-nl-ends', `${seen.ends}`);
    line.style.setProperty('--nk-nl-crosses', `${seen.crosses}`);
    const hint = styles('lets-go');
    if (hint && held) {
      // Beside the sign, or below it. There it stays inside of the window.
      const [along, away] = [stands.get(held.id)!.along.at, signsAt(room) + stands.get(held.id)!.away.at];
      const [x, y] = isSide ? [away + BESIDE_HELD, along - hintSize.height / 2] : [Math.max(8, Math.min(width - hintSize.width - 8, along - hintSize.width / 2)), away + BELOW_HELD];
      hint.transform = `translate(${way * sharp(x)}px, ${sharp(y)}px)`;
    }
    if (hint) hint.opacity = held?.isOff ? '1' : '';
    const [x, y] = isSide ? [way * base, tipAt] : [way * tipAt, base];
    styles('peak')?.setProperty('transform', `translate(${x}px, ${y}px)`);
    const from = room.strip + (isBeside ? lineAt(nameBase) - lineAt(room.base) : 0);
    const nextStart = isSide ? `${from}px` : '';
    if (page.style.insetInlineStart !== nextStart) page.style.insetInlineStart = nextStart;
    // The card comes from the other side, and the first page makes room for it. It stands beside that one, so it only has to know how wide it is.
    const wide = sharp(secondWidth(width, from));
    const nextEnd = two.at === 0 ? '' : `${sharp((wide + 2 * AROUND_SECOND) * Math.max(0, two.at))}px`;
    if (page.style.insetInlineEnd !== nextEnd) page.style.insetInlineEnd = nextEnd;
    for (const one of cards) if (one.style.width !== `${wide}px`) one.style.width = `${wide}px`;

    // Across the top one name stands in the peak. What belongs to the open project above its page is gone then.
    // Skip writing '--nk-nl-gone: 0' on the page wrapper when it already defaults to 0, because mutating a custom
    // property on the ancestor of a long chat invalidates styles across every message inside it.
    const gone = isSide ? 0 : rises(pulled, 1, 20);
    const nextGone = gone > 0 ? `${gone}` : '';
    if (nextGone !== lastGone) {
      lastGone = nextGone;
      if (nextGone) page.style.setProperty('--nk-nl-gone', nextGone);
      else page.style.removeProperty('--nk-nl-gone');
    }
    for (const { id, name, group, widths } of inPeak) {
      const is = id === atFinger && pulled > 5 ? nameInPeak(first, ...widths, width) : undefined;
      name.style.opacity = `${is?.seen ?? 0}`;
      if (group) group.style.opacity = `${is ? is.seen * is.groupSeen : 0}`;
      if (!is) continue;
      name.style.transform = `translate(${way * (is.middle - (widths[0] * is.scale) / 2)}px, ${base + is.top}px) scale(${is.scale.toFixed(4)})`;
      if (group) group.style.transform = `translate(${way * (is.middle - widths[1] / 2)}px, ${base + is.top + PEAK_LINE * is.scale}px)`;
    }

    for (const { id, sign, grows, ring, row, name, group } of drawn) {
      const its = stands.get(id);
      if (!its) continue;
      const isLit = id === atFinger && far > IS_LIT;
      sign.toggleAttribute('data-lit', isLit);
      const [at, away, there] = [sharp(its.along.at), sharp(its.away.at), Math.min(1, Math.max(0, its.part.at))];
      const [up, raised] = its.isRow ? [0, Math.min(1, Math.max(0, its.up.at))] : [Math.min(1, Math.max(0, its.up.at)), 0];
      const size = (GROWS_FROM + (1 - GROWS_FROM) * its.part.at) * sizeAt(its.along.at) * (its.isRow ? 1 : 1 + HELD_GROWS * its.up.at);
      if (away === 0) sign.style.transform = isSide ? `translateY(${at}px)` : `translateX(${way * at}px)`;
      else sign.style.transform = isSide ? `translate(${way * away}px, ${at}px)` : `translate(${way * at}px, ${away}px)`;
      // It lies above all others, as long as anything of that can be seen.
      sign.style.zIndex = up === 0 && raised === 0 && away === 0 ? '' : '1';
      for (const [name, part] of [['--nk-nl-up', up], ['--nk-nl-raised', raised]] as const) {
        if (part === 0) sign.style.removeProperty(name);
        else sign.style.setProperty(name, `${part}`);
      }
      sign.style.opacity = there * seen.signs === 1 ? '' : `${there * seen.signs}`;
      // Behind the list with all names, neither the keyboard nor a screen reader finds them.
      sign.style.visibility = !isSide && (isOut || isAll) && seen.signs === 0 ? 'hidden' : '';
      grows.style.transform = Math.abs(size - 1) < 0.0005 ? '' : `scale(${size.toFixed(4)})`;
      if (ring) ring.style.opacity = `${Math.max(0, its.ring.at) * (1 - up)}`;
      if (!row || !name) continue;
      Object.assign(row.style, { transform: `translateY(${at}px)`, opacity: there === 1 ? '' : `${there}` });
      // Its name is large at the finger, and what stands below it comes with that. Large letters are thin.
      const large = id === LOGO.id ? 0 : largeAt(its.along.at - tipAt) * far;
      row.toggleAttribute('data-lit', isLit);
      row.toggleAttribute('data-large', large > LARGE_FROM);
      name.style.transform = large === 0 ? '' : `scale(${(nameSize(large) / nameSize(Number(large > LARGE_FROM))).toFixed(4)})`;
      if (large > 0.5) row.style.setProperty('--nk-nl-names', `${Math.max(seen.names, 2 * large - 1)}`);
      else row.style.removeProperty('--nk-nl-names');
      if (group) group.style.transform = large === 0 ? '' : `translateY(${(nameSize(large) * 1.25 - 20) / 2}px)`;
    }
  }

  /** How far the finger is away from where the signs stand, and not from the line. */
  const fromSigns = ({ away }: NavHeld): number => wanted.room.base + away - signsAt(wanted.room);

  /** The one that somebody holds is where his finger is. */
  function follow(): void {
    if (!held) return;
    const { along, away } = stands.get(held.id)!;
    Object.assign(along, still(held.along + caught.part.at * caught.along));
    Object.assign(away, still(fromSigns(held) + caught.part.at * caught.away));
  }

  /** Everything is where it belongs. */
  function rest(): void {
    stopClock?.();
    stopClock = undefined;
    for (const [one, to] of moves) Object.assign(one, still(to));
    follow();
    // When the app has not opened that page until now, the peak goes back to the open one, and so does a project that it has not moved.
    const isLate = (chosen !== undefined && chosen !== wanted.open) || (order !== undefined && !held);
    chosen = undefined;
    if (!held) order = undefined;
    if (wanted.second === undefined) secondId = undefined;
    draw();
    onRest();
    if (isLate) go();
  }

  const isThere = (): boolean => moves.every(([one, to, , pixels]) => isStill(one, to, pixels));

  function go(): void {
    aim();
    if (wantsLessMotion() || isThere()) return rest();
    follow();
    draw();
    stopClock ??= play(
      () => {
        for (const [one, to, spring] of moves) pull(one, to, spring);
        follow();
        return isThere();
      },
      draw,
      rest,
    );
  }

  return {
    show(next) {
      const before = wanted as NavWanted | undefined;
      wanted = next;
      const { room, signs, open, second, isMirrored } = next;
      if (before?.open !== open || before.second !== second) chosen = undefined;
      // The app has an order of its own now. When it has taken the one that somebody wanted, nobody moves.
      if (!held && before && idsOf(before) !== idsOf(next)) order = undefined;
      // A new sign grows where it stands, and the others make room for it.
      for (const { item } of signs) if (!stands.has(item.id)) stands.set(item.id, { along: still(room.at.get(item.id) ?? 0), away: still(0), up: still(0), isRow: false, part: still(0), ring: still(0) });
      const ids = new Set(signs.map(({ item }) => item.id));
      if (held && !ids.has(held.id)) held = order = undefined;
      for (const id of stands.keys()) if (!ids.has(id)) stands.delete(id);
      look();
      if (before?.room.width === room.width && before.room.height === room.height && before.isMirrored === isMirrored) return go();
      dense = window.devicePixelRatio || 1;
      // A browser makes an edge as wide as whole pixels of the screen allow, and so does the line.
      const edge = parts.get('edge')!;
      edge.style.strokeWidth = '';
      thick = Math.max(1, Math.floor((parseFloat(getComputedStyle(edge).strokeWidth) || 1.5) * dense)) / dense;
      edge.style.strokeWidth = `${thick}px`;
      aim();
      rest();
    },
    choose(id) {
      chosen = id;
      go();
    },
    hold(next) {
      const its = stands.get(next.id);
      if (!its) return;
      if (held?.id !== next.id) {
        // It comes to the finger, and does not jump there.
        Object.assign(caught, { part: still(1), along: its.along.at - next.along, away: its.away.at - fromSigns(next) });
        if (bend.at < 0.5) Object.assign(bendsAt, still(its.along.at));
        const hint = parts.get('lets-go') as HTMLElement | undefined;
        if (hint) hintSize = { width: hint.offsetWidth, height: hint.offsetHeight };
      }
      held = next;
      order = next.order;
      its.isRow = next.isRow;
      go();
    },
    letGo(next) {
      held = undefined;
      order = next;
      go();
    },
    pullTo(finger, sign) {
      tip.to(finger, peak.at, wanted.room.isSide);
      atFinger = sign;
      go();
    },
    letsGo(isOut) {
      const { isSide } = wanted.room;
      // From there the peak runs to where it belongs.
      const { along } = tip.now(peak.at, isSide);
      tip.letGo(isOut, peak.at, isSide);
      Object.assign(peak, still(along));
      atFinger = undefined;
      go();
    },
    push(by) {
      pushed = by;
      const { room, isOut, isAll } = wanted;
      const [one, way] = isAll ? [all, room.allBase - (isOut ? room.outBase : room.base)] : [out, room.outBase - room.base];
      if (by !== undefined) Object.assign(one, still(Math.min(1, Math.max(0, 1 - by / way))));
      go();
    },
    mouseAt(along) {
      if (along === mouse) return;
      lastMouse = along ?? mouse ?? lastMouse;
      mouse = along;
      if (wanted) go();
    },
    stop() {
      stopClock?.();
      stopClock = undefined;
    },
  };
}
