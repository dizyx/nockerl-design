/**
 * slides.ts: a list in which a row that gets another place slides there, and the ones that make room for it, too.
 */
import { Component, type ReactNode, type RefObject } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';
import { isInto, scrollerOf, viewOf } from './unfolds.js';

/** Whatever goes to another place goes a little too far and comes back. */
export const SLIDES: Spring = { stiffness: 380, damping: 0.9 };
/** A row that passes others steps back while it does, or nobody could read any of them. */
const INK: Spring = { stiffness: 900, damping: 1 };
const PASSING = 0.25;

export interface SlidesProps {
  /** Which rows there are, one after the other, and whatever else moves them. Only when it changes, something slides. */
  order: string;
  list: RefObject<HTMLElement | null>;
  children: ReactNode;
}

interface Sliding {
  /** How far it still is from its new place. */
  way: Moving;
  ink: Moving;
  /** From this distance on it is on top of others. Whoever only makes room for one never is. */
  passes: number;
}

type Places = Map<HTMLElement, number>;

/** One row in the window: how high it is, where it was, and where it is now. */
interface Place {
  row: HTMLElement;
  high: number;
  was: number | undefined;
  is: number;
}

/** How far most of them have moved. */
function mostly(places: Place[]): number {
  const ways = new Map<number, number>();
  for (const { was, is } of places) if (was !== undefined) ways.set(Math.round(is - was), (ways.get(Math.round(is - was)) ?? 0) + 1);
  return [...ways].reduce((most, one) => (one[1] > most[1] ? one : most), [0, 0])[0];
}

/** Where a row stood before a change is something that React only tells a class. So this one draws nothing, and does only that. */
export class Slides extends Component<SlidesProps> {
  private readonly sliding = new Map<HTMLElement, Sliding>();
  private stop: (() => void) | undefined;

  private get rows(): HTMLElement[] {
    return [...(this.props.list.current?.children ?? [])] as HTMLElement[];
  }

  /** Where one sees each row in the window, also in the middle of a movement. */
  override getSnapshotBeforeUpdate(before: SlidesProps): Places | null {
    return before.order === this.props.order ? null : new Map(this.rows.map((row) => [row, row.getBoundingClientRect().top]));
  }

  override componentDidUpdate(_: SlidesProps, __: unknown, before: Places | null): void {
    if (!before) return;
    // All of them first, because each write in between would make the browser work everything out again.
    const places = this.rows.map((row): Place => ({ row, high: row.offsetHeight, was: before.get(row), is: row.getBoundingClientRect().top - (this.sliding.get(row)?.way.at ?? 0) }));
    const scrolled = this.readOn(places);
    if (wantsLessMotion()) return;
    // With hundreds of rows, only the ones move that somebody can see.
    const isNear = (place: number, high: number): boolean => place > -2 * high && place < window.innerHeight + high;
    for (const { row, high, was, is } of places) {
      const at = was === undefined ? 0 : was - is + scrolled;
      if (Math.abs(at) < 0.5 || !(isNear(was!, high) || isNear(is - scrolled, high))) {
        this.rests(row);
        continue;
      }
      const now = this.sliding.get(row);
      this.sliding.set(row, { way: { at, speed: now?.way.speed ?? 0 }, ink: now?.ink ?? { at: 1, speed: 0 }, passes: Math.abs(at) > 1.5 * high ? high / 2 : Infinity });
    }
    this.draw();
    if (this.sliding.size) this.stop ??= play(this.step, this.draw, this.end);
  }

  /**
   * Whoever has scrolled into the list reads on, whatever happens above: the page scrolls along. Some browsers do that by themselves, but not when a row
   * goes up, because then React takes all the others out and puts them in again. Returns how far it has scrolled.
   */
  private readOn(places: Place[]): number {
    const list = this.props.list.current;
    if (!list || !isInto(list)) return 0;
    const scroller = scrollerOf(list);
    const { top, bottom } = viewOf(scroller);
    const before = scroller.scrollTop;
    scroller.scrollBy({ top: mostly(places.filter(({ was, high }) => was !== undefined && was + high > top && was < bottom)), behavior: 'instant' });
    return scroller.scrollTop - before;
  }

  override componentWillUnmount(): void {
    this.stop?.();
  }

  private rests(row: HTMLElement): void {
    this.sliding.delete(row);
    for (const name of ['transform', 'opacity']) row.style.removeProperty(name);
  }

  private readonly step = (): boolean => {
    let still = true;
    for (const { way, ink, passes } of this.sliding.values()) {
      pull(way, 0, SLIDES);
      pull(ink, Math.abs(way.at) > passes ? PASSING : 1, INK);
      still &&= isStill(way, 0, 1) && isStill(ink, 1, 50);
    }
    return still;
  };

  private readonly draw = (): void => {
    for (const [row, { way, ink }] of this.sliding) {
      row.style.transform = `translateY(${Math.round(way.at * 10) / 10}px)`;
      row.style.opacity = String(Math.round(ink.at * 100) / 100);
    }
  };

  private readonly end = (): void => {
    this.stop = undefined;
    for (const row of [...this.sliding.keys()]) this.rests(row);
  };

  override render(): ReactNode {
    return this.props.children;
  }
}
