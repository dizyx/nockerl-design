/**
 * NockerlFilterPill is the filter of a page: a pill in the middle of its lower edge, with how many things there are and what is chosen. A tap opens it, and
 * out of its upper edge comes a mountain that becomes a card with all projects and kinds. It is the last thing in the page, and finds out by itself how
 * large that is, where its middle is and what scrolls in it.
 *
 * filter.ts knows the rules, filterShape.ts what it looks like in each moment, and filterMovement.ts moves all of it. useFilterPage.ts knows the page,
 * useFilterHands.ts hears a finger and a mouse, and useFilterKeys.ts the keyboard.
 */
import { forwardRef, useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { HTMLAttributes, KeyboardEvent } from 'react';
import { useAnnounce } from '../announce.js';
import { FilterCard } from '../behaviors/FilterCard.js';
import { FilterFade } from '../behaviors/FilterFade.js';
import { AFTER_CROSS, CROSS, FilterSum } from '../behaviors/FilterSum.js';
import { useFilterHands } from '../behaviors/useFilterHands.js';
import { useFilterKeys } from '../behaviors/useFilterKeys.js';
import { pageAround, useFilterPage } from '../behaviors/useFilterPage.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { chosenBy, findProjects, isAll, lastOf, meantBy, picksOf, pickOf, saidOfFilter, seenProjects, textOf, type FilterProject, type NockerlFilterGroup, type NockerlFilterKind, type NockerlFilterProject, type NockerlFilterValue } from '../filter.js';
import { FADE_ABOVE } from '../filterFade.js';
import { filterMovement, type FilterMovement } from '../filterMovement.js';
import { FILTER_TRIANGLES, PILL_HIGH } from '../filterShape.js';
import { hasLayers, isEscape, spendEscape } from '../layers.js';
import { signsOf } from '../navLine.js';
import { NavFrameContext } from '../navFrame.js';
import { focusIsLost, hasRing } from '../opening.js';

export interface NockerlFilterPillProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'children'> {
  /** How many things are on the page now, also while somebody only tries something. */
  count: number;
  /** What these are, for a screen reader: "widgets". */
  says: string;
  /** The kinds of things there are, in the order of the app. "All" comes first by itself. */
  kinds?: readonly NockerlFilterKind[] | undefined;
  /** What the projects belong to, like organizations. Whoever takes one takes all of its projects. */
  groups?: readonly NockerlFilterGroup[] | undefined;
  /** All projects, in the order of the app. */
  projects?: readonly NockerlFilterProject[] | undefined;
  /** The `id`s of the ones that were used last, the newest one first. On a phone, six of them stand below "All". */
  last?: readonly string[] | undefined;
  /** What is chosen. An empty one is "All". */
  value: NockerlFilterValue;
  /** Somebody has chosen something, or taken it away. */
  onChange: (value: NockerlFilterValue) => void;
  /**
   * Somebody rests on something, and has not taken it yet. With this, the page can show it already. It hears `undefined` as soon as nobody does any more.
   * Without it, the page only changes with a choice.
   */
  onTry?: ((value: NockerlFilterValue | undefined) => void) | undefined;
  /** Whether it is open, when the app decides that. */
  expanded?: boolean | undefined;
  /** Whether it is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Somebody opens it, or closes it. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** What it is, for a screen reader. */
  ariaLabel?: string | undefined;
}

/** From here on, all projects stand beside each other. */
const WIDE = 620;
/** The card is never wider than this. From the second number on, its groups are as wide as they want. */
const WIDEST = 1000;
const FULL = 960;
/** What stays free: below the pill, at each side of the card, at each side of the pill, and above it at the end of the page. */
const FOOT = { phone: 16, wide: 20 };
const BESIDE_CARD = { phone: 12, wide: 20 };
const BESIDE_PILL = 16;
const ABOVE = 28;
/** So long somebody rests on something before it is on the page. */
const TRIES_AFTER = 120;
/** A screen reader hears the new number when it has settled. */
const SAYS_AFTER = 300;

/** The hard shadow of everything that lies above the page. */
const FALLS = 'color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-level3) * 100%), transparent)';

const NO_KINDS: readonly NockerlFilterKind[] = [];
const NO_GROUPS: readonly NockerlFilterGroup[] = [];
const NO_PROJECTS: readonly NockerlFilterProject[] = [];

export const NOCKERL_FILTER_PILL_STYLES = `
/* It holds the room free that it covers, at the end of the page. The rest of it lies above the page, and lets everything through that does not hit it. */
.nk-fp { --nk-fp-below: ${FOOT.phone}px; --nk-fp-foot: calc(var(--nk-fp-below) + env(safe-area-inset-bottom, 0px)); position: sticky; z-index: 3; bottom: 0; flex: 0 0 auto; grid-column: 1 / -1; box-sizing: border-box; height: calc(${ABOVE + PILL_HIGH}px + var(--nk-fp-foot)); margin-top: auto; pointer-events: none; }
.nk-fp--wide { --nk-fp-below: ${FOOT.wide}px; }
.nk-fp__stage { position: absolute; bottom: 0; left: 0; width: 100%; height: 100%; overflow: clip; }
/* The strip through which the cards fade towards the pill. It stands behind the pill and its card, and shows what lies behind the page. */
.nk-fp__fade { position: absolute; bottom: 0; left: 0; width: 100%; height: calc(${FADE_ABOVE + PILL_HIGH}px + var(--nk-fp-foot)); pointer-events: none; opacity: 0; }
.nk-fp__fade > canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
@media (forced-colors: active) { .nk-fp__fade { display: none; } }
/* The middle of the lower edge of the pill. */
.nk-fp__box, .nk-fp__still { position: absolute; bottom: var(--nk-fp-foot); left: 50%; width: 0; height: 0; }
.nk-fp__box { transform-origin: 0 ${-PILL_HIGH / 2}px; }
.nk-fp__shape { position: absolute; top: 0; left: 0; width: var(--space-px); height: var(--space-px); overflow: visible; }
.nk-fp__falls { fill: ${FALLS}; transform: translateY(var(--elevation-level3)); }
.nk-fp__ground { fill: var(--color-chrome-surface); }
.nk-fp__edge { fill: none; stroke: var(--color-accent-primary); stroke-width: var(--border-width-floating); stroke-linejoin: miter; }
.nk-fp__lit { fill: var(--color-core-white); opacity: 0; }
.nk-fp__shaded { fill: var(--color-core-black); opacity: 0; }
.nk-fp__card { pointer-events: auto; visibility: hidden; }
.nk-fp__sum { position: absolute; bottom: 0; left: 50%; height: ${PILL_HIGH}px; translate: -50% 0; width: max-content; }
/* As long as nothing has been drawn, it is a plain pill. */
.nk-fp__stage:not([data-drawn]) .nk-fp__sum { border-radius: var(--radius-pill); outline: var(--border-width-floating) solid var(--color-accent-primary); outline-offset: calc(var(--border-width-floating) / -2); background: var(--color-chrome-surface); }
/* What hears a click stays where it is while the pill falls. So the keyboard can go there, and the page does not scroll for that. */
.nk-fp__press { all: unset; position: absolute; bottom: 0; left: calc(var(--nk-fp-wide) / -2); width: var(--nk-fp-wide); height: ${PILL_HIGH}px; border-radius: var(--radius-pill); cursor: pointer; pointer-events: auto; touch-action: manipulation; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
.nk-fp__press[aria-expanded="true"] { touch-action: none; }
.nk-fp__press:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-fp__press[aria-expanded="true"]:focus-visible { outline-offset: calc(-1 * var(--space-1)); }
.nk-fp__clear { all: unset; position: absolute; bottom: ${(PILL_HIGH - CROSS) / 2}px; inset-inline-start: calc(var(--nk-fp-wide) / 2 - ${AFTER_CROSS + CROSS}px); width: ${CROSS}px; height: ${CROSS}px; border-radius: var(--radius-pill); cursor: pointer; pointer-events: auto; -webkit-tap-highlight-color: transparent; }
.nk-fp__clear:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-1)); }
/* An app can keep a strip at the lower edge of its page free, so that whatever gets the focus never lies behind the pill. The pill itself stands in it, and the page must
   not scroll for that. So for the browser, both of its buttons lie right above the strip. */
.nk-fp .nk-fp__press, .nk-fp .nk-fp__clear { --nk-fp-up: max(var(--space-0), var(--nk-fp-kept, var(--space-0)) - var(--nk-fp-foot)); scroll-margin: var(--nk-fp-up) 0 calc(-1 * var(--nk-fp-up)); }
.nk-fp__stage[data-away] .nk-fp__press:not(:focus-visible), .nk-fp__stage[data-away] .nk-fp__clear:not(:focus-visible) { pointer-events: none; }
`;

/** A letter or a number, so that it is the beginning of a name. */
const isTyped = ({ key, ctrlKey, metaKey, altKey }: KeyboardEvent): boolean => !ctrlKey && !metaKey && !altKey && /^[\p{L}\p{N}]$/u.test(key);

/** As long as the card still opens, it is cut to the shape of its mountain, and a browser gives a press on the rest of it to the page behind. */
const isOnCut = (card: HTMLElement | null, { clientX: x, clientY: y }: PointerEvent): boolean => {
  if (!card || card.style.clipPath === 'none') return false;
  const { left, right, top, bottom } = card.getBoundingClientRect();
  return x >= left && x <= right && y >= top && y <= bottom;
};

/**
 * The filter of a page, as its last child.
 * @example
 * <NockerlFilterPill count={shown.length} says="widgets" kinds={kinds} groups={organizations} projects={projects} value={value} onChange={setValue} onTry={setTried} />
 */
export const NockerlFilterPill = forwardRef<HTMLDivElement, NockerlFilterPillProps>(function NockerlFilterPill(
  { count, says, kinds = NO_KINDS, groups = NO_GROUPS, projects = NO_PROJECTS, last, value, onChange, onTry, expanded, defaultExpanded = false, onExpandedChange, ariaLabel = 'Filter', className, ...rest },
  ref,
) {
  const [root, stage, box, card, sum, press] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLButtonElement>(null)];
  useImperativeHandle(ref, () => root.current!);
  const cardId = useId();
  const movement = useRef<FilterMovement>(undefined);
  const placed = useRef<() => void>(undefined);
  const announce = useAnnounce();

  const [own, setOwn] = useState(defaultExpanded);
  const isOpen = expanded ?? own;
  /** The group whose projects stand below its name, on a phone. */
  const [tab, setTab] = useState(value.group);
  /** What somebody has typed. Without it, nobody searches. */
  const [words, setWords] = useState<string>();
  /** What a finger rests on, and what the page shows because of that. */
  const [rests, setRests] = useState<string>();
  const [tried, setTried] = useState<NockerlFilterValue>();

  // ── What stands in it ──
  const letters = useContext(NavFrameContext)?.letters;
  const all = useMemo(() => {
    const its = groups.map(({ id, label }) => ({ name: label, projects: projects.filter(({ group }) => group === id) }));
    return seenProjects(projects, signsOf(projects, [], its).projects, letters);
  }, [projects, groups, letters]);
  const found = useMemo(() => findProjects(all, words ?? ''), [all, words]);
  const seen = tried ?? value;
  const marked = rests === undefined ? value : meantBy(rests, value);
  const byId = (ids: readonly string[] = []): FilterProject[] => ids.flatMap((id) => all.find((one) => one.id === id) ?? []);
  const isGroup = (id: string | undefined): boolean => groups.some((one) => one.id === id);
  const now = tab !== undefined && isGroup(tab) ? tab : undefined;
  const tiles = useMemo(() => {
    if (words?.trim()) return found.slice(0, 12);
    if (now !== undefined) return all.filter(({ group }) => group === now);
    // Without groups, nobody would find the others.
    if (groups.length === 0) return all;
    const used = lastOf(all, last);
    return [...used, ...all.filter((one) => !used.includes(one) && !groups.some(({ id }) => id === one.group))];
  }, [words, found, now, all, groups, last]);

  const room = useFilterPage({ root, stage, button: press, movement, placed, isOpen, value, tried });
  const isWide = !!room && room.wide >= WIDE;
  const wide = room ? Math.min(WIDEST, room.wide - 2 * (isWide ? BESIDE_CARD.wide : BESIDE_CARD.phone)) : 0;

  // ── What somebody does ──
  const setOpen = (next: boolean): void => {
    if (next === isOpen) return;
    if (!next) {
      setRests(undefined);
      setWords(undefined);
    } else if (value.projects?.[0] !== undefined && !tiles.some(({ id }) => value.projects!.includes(id))) {
      // What is chosen has to be there.
      setTab(all.find(({ id }) => id === value.projects![0])?.group);
    }
    setOwn(next);
    onExpandedChange?.(next);
  };
  const endTry = (): void => {
    setRests(undefined);
    if (!tried) return;
    setTried(undefined);
    onTry?.(undefined);
  };
  const choose = (pick: string, adds: boolean): void => {
    const next = chosenBy(pick, value, adds);
    if (pick.startsWith(pickOf('group'))) {
      setTab(pick.slice(pickOf('group').length) || undefined);
      setWords(undefined);
    }
    if (textOf(next) !== textOf(value)) onChange(next);
    endTry();
  };
  const clear = (): void => {
    setTab(undefined);
    setWords(undefined);
    endTry();
    onChange({});
    press.current?.focus({ preventScroll: true, focusVisible: hasRing(document.activeElement) });
  };

  // What somebody rests on is on the page a moment later.
  const wants = rests === undefined || textOf(marked) === textOf(value) ? undefined : marked;
  const latest = useRef({ onTry, wants, setOpen });
  useLayoutEffect(() => {
    latest.current = { onTry, wants, setOpen };
  });
  const [wanted, isTried] = [wants && textOf(wants), tried && textOf(tried)];
  useEffect(() => {
    if (wanted === isTried || !latest.current.onTry) return;
    const timer = setTimeout(
      () => {
        setTried(latest.current.wants);
        latest.current.onTry?.(latest.current.wants);
      },
      wanted === undefined ? 0 : TRIES_AFTER,
    );
    return () => clearTimeout(timer);
  }, [wanted, isTried]);

  const hands = useFilterHands({ card, movement, isOpen, value, onRest: setRests, onChoose: choose, onToggle: () => setOpen(!isOpen) });
  const keys = useFilterKeys(card, isOpen);

  // ── Its movement ──
  useLayoutEffect(() => {
    const its = (movement.current = filterMovement(box.current!));
    return () => {
      its.stop();
      movement.current = undefined;
    };
  }, [box]);
  const { kind, of } = picksOf(marked);
  const show = useRef(() => {});
  useLayoutEffect(() => {
    show.current = () => {
      const [its, pill] = [card.current, sum.current];
      // An app can hide its page for a moment. Then nothing here has a size, and it comes back as it was.
      if (!its || !pill || !room || pill.getClientRects().length === 0) return;
      const rows = its.querySelector<HTMLElement>('[data-part="rows"]')!;
      const end = rows.lastElementChild as HTMLElement;
      its.toggleAttribute('data-scrolls', end.offsetTop + end.offsetHeight > rows.clientHeight + 1);
      stage.current!.style.setProperty('--nk-fp-wide', `${pill.offsetWidth}px`);
      stage.current!.toggleAttribute('data-drawn', true);
      movement.current?.show({ isOpen, pill: pill.offsetWidth, card: { wide, high: its.offsetHeight }, kind, of });
    };
  });
  useLayoutEffect(() => show.current(), [isOpen, room, wide, kind, of, count, seen, tiles, words, kinds, groups, value]);
  // Its words are wider or narrower as soon as their font has arrived.
  useEffect(() => {
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(() => show.current());
    if (sum.current) sizes.observe(sum.current);
    if (card.current) sizes.observe(card.current);
    return () => sizes.disconnect();
  }, [card, sum, room]);

  // ── The focus ──
  const wasOpen = useRef(isOpen);
  const byLetter = useRef(false);
  const isThere = room !== undefined;
  /** What is chosen, as it stands in the card. Whoever is chosen comes before a kind. */
  const chosenThing = (): HTMLElement | null | undefined => {
    const thing = (pick: string): HTMLElement | null | undefined => card.current?.querySelector<HTMLElement>(`[data-pick="${CSS.escape(pick)}"]`);
    const ofKind = pickOf('kind', value.kind);
    if (value.kind && !value.group && !value.projects?.length) return thing(ofKind);
    return thing(value.projects?.[0] === undefined ? pickOf('group', value.group) : pickOf('project', value.projects[0])) ?? thing(ofKind);
  };
  const findsChosen = useRef(chosenThing);
  useLayoutEffect(() => {
    findsChosen.current = chosenThing;
  });
  useLayoutEffect(() => {
    if (!isOpen || !isThere) return;
    // On a page that is not high enough for all of it, one sees at least what is chosen.
    const one = findsChosen.current();
    const rows = card.current?.hasAttribute('data-scrolls') && card.current.querySelector<HTMLElement>('[data-part="rows"]');
    if (one && rows) rows.scrollTop += one.getBoundingClientRect().bottom - rows.getBoundingClientRect().bottom + one.offsetHeight;
  }, [isOpen, isThere, card]);
  useLayoutEffect(() => {
    if (wasOpen.current === isOpen) return;
    wasOpen.current = isOpen;
    const at = document.activeElement;
    const goesTo = (one: HTMLElement | null | undefined): void => one?.focus({ preventScroll: true, focusVisible: hasRing(at) });
    if (isOpen && !byLetter.current) goesTo(findsChosen.current() ?? card.current?.querySelector<HTMLElement>('[data-pick]'));
    if (!isOpen && (card.current?.contains(at) || focusIsLost())) goesTo(press.current);
  }, [isOpen, card, press]);
  // The search has come or gone.
  const isSearching = words !== undefined;
  const wasSearching = useRef(isSearching);
  useLayoutEffect(() => {
    byLetter.current = false;
    if (wasSearching.current === isSearching) return;
    wasSearching.current = isSearching;
    const field = card.current?.querySelector<HTMLElement>('[data-part="find"]');
    if (isSearching) field?.focus({ preventScroll: true });
    else if (isOpen && (focusIsLost() || document.activeElement === field)) card.current?.querySelector<HTMLElement>('[data-pick][tabindex="0"]')?.focus({ preventScroll: true });
  }, [isSearching, isOpen, card]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    rest.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const isInField = (event.target as Element).matches('[data-part="find"]');
    if (isInField && event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!found[0]) return;
      const { id, group } = found[0];
      setTab(group);
      setWords(undefined);
      if (!value.projects?.includes(id)) choose(pickOf('project', id), false);
    } else if (!isInField && all.length > 0 && isTyped(event)) {
      event.preventDefault();
      byLetter.current = true;
      setOpen(true);
      setWords(event.key);
    }
  };

  // Escape goes one step back. And a click beside it only closes it.
  useEffect(() => {
    if (!isOpen) return;
    const onEscape = (event: globalThis.KeyboardEvent): void => {
      const isOurs = root.current?.contains(event.target as Node) || focusIsLost();
      if (!isEscape(event) || !isOurs || hasLayers()) return;
      spendEscape(event);
      if (words !== undefined) setWords(undefined);
      else latest.current.setOpen(false);
    };
    /** Whoever has pressed something in it and lets go beside it has not clicked there. */
    let isOwn = false;
    const onPress = (event: PointerEvent): void => {
      isOwn = !!root.current?.contains(event.target as Node) || isOnCut(card.current, event);
    };
    const onClick = (event: MouseEvent): void => {
      const [own, target] = [root.current, event.target as Node];
      if (!own || hasLayers() || own.contains(target)) return;
      if (!isOwn) latest.current.setOpen(false);
      if (!isOwn && !pageAround(own).contains(target)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('pointerdown', onPress, true);
    window.addEventListener('keydown', onEscape, true);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('keydown', onEscape, true);
      window.removeEventListener('click', onClick, true);
    };
  }, [root, isOpen, words, card]);

  // The new number, for a screen reader.
  const chosen = textOf(value);
  const saidFor = useRef(chosen);
  useEffect(() => {
    if (saidFor.current === chosen || tried) return;
    const timer = setTimeout(() => {
      saidFor.current = chosen;
      announce(`${count} ${says}`);
    }, SAYS_AFTER);
    return () => clearTimeout(timer);
  }, [chosen, count, says, tried, announce]);

  const chosenKind = kinds.find(({ id }) => id === seen.kind);
  const chosenGroup = groups.find(({ id }) => id === seen.group);
  return (
    <div {...rest} className={['nk-fp', isWide && 'nk-fp--wide', className].filter(Boolean).join(' ')} ref={root} onKeyDown={onKeyDown}>
      <div className="nk-fp__stage" ref={stage}>
        <FilterFade root={root} movement={movement} placed={placed} />
        <div className="nk-fp__box" ref={box}>
          <svg className="nk-fp__shape" aria-hidden="true">
            <clipPath id={`${cardId}-inside`}>
              <path data-part="outline" />
            </clipPath>
            <path className="nk-fp__falls" data-part="outline" />
            <path className="nk-fp__ground" data-part="outline" />
            {/* Beside its peak the outline is hollow, and a triangle would go beyond it there. */}
            <g clipPath={`url(#${cardId}-inside)`}>
              {FILTER_TRIANGLES.map(({ corners, light }) => (
                <path key={corners.join()} className={light > 0 ? 'nk-fp__lit' : 'nk-fp__shaded'} data-part="triangle" />
              ))}
            </g>
            <path className="nk-fp__edge" data-part="outline" />
          </svg>
          {room && (
            <FilterCard
              id={cardId}
              className="nk-fp__card"
              role="group"
              aria-label={ariaLabel}
              inert={!isOpen}
              wide={wide}
              most={room.high - (isWide ? FOOT.wide : FOOT.phone) - BESIDE_CARD.phone}
              layout={!isWide ? 'phone' : wide > FULL ? 'full' : 'wide'}
              kinds={kinds}
              groups={groups}
              projects={all}
              tiles={tiles}
              tab={now}
              marked={marked}
              words={words}
              found={found}
              hasMouse={room.hasMouse}
              onWords={setWords}
              ref={card}
              {...hands.ofCard}
              {...keys}
            />
          )}
          <div className="nk-fp__sum" aria-hidden="true">
            <FilterSum count={count} kind={chosenKind} group={chosenGroup} projects={byId(seen.projects)} hasCross={!isAll(value)} most={room && room.wide - 2 * BESIDE_PILL} ref={sum} />
          </div>
        </div>
        <div className="nk-fp__still">
          <button type="button" className="nk-fp__press" aria-expanded={isOpen} aria-controls={room ? cardId : undefined} aria-label={saidOfFilter(ariaLabel, `${count} ${says}`, seen, kinds, groups, all)} ref={press} {...hands.ofPill} />
          {!isAll(value) && <button type="button" className="nk-fp__clear" aria-label="Clear the filter" onClick={clear} />}
        </div>
      </div>
      <ComponentStyles name="filter-pill" css={NOCKERL_FILTER_PILL_STYLES} />
    </div>
  );
});

/** Nothing of an app can go in here, apart from the signs of its kinds. OWNS button: the pill itself and its x lie above what one sees, and stay there while that falls. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlFilterPill;
