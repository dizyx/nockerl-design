/**
 * FilterCard is everything in the open filter of a page: the groups, the projects, a search in them, and the kinds. It is an inner part, and it is not
 * published. filterMovement.ts says how much one sees of it and where the two cyan outlines are, and useFilterHands.ts hears the finger and the mouse.
 *
 * On a phone, the projects of one group stand there at a time. From 620 on, all of them do, each group with its own columns.
 */
import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { pickOf, picksOf, type FilterProject, type NockerlFilterGroup, type NockerlFilterKind, type NockerlFilterValue } from '../filter.js';
import { PILL_HIGH } from '../filterShape.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { ART, FilterSign } from './FilterSign.js';
import { ALL_SIGN } from './FilterSum.js';

export interface FilterCardProps extends HTMLAttributes<HTMLDivElement> {
  /** How wide it is, and how high it can be. When there is more in it, it scrolls. */
  wide: number;
  most: number;
  layout: 'phone' | 'wide' | 'full';
  kinds: readonly NockerlFilterKind[];
  groups: readonly NockerlFilterGroup[];
  /** All of them. */
  projects: readonly FilterProject[];
  /** The ones that stand there on a phone, and the group that they belong to. */
  tiles: readonly FilterProject[];
  tab: string | undefined;
  /** What is chosen, or what a finger rests on right now. */
  marked: NockerlFilterValue;
  /** What somebody has typed. Without it, nobody searches. */
  words: string | undefined;
  found: readonly FilterProject[];
  hasMouse: boolean;
  onWords: (words: string | undefined) => void;
  ref?: Ref<HTMLDivElement> | undefined;
}

/** Above the names, and so far from below each row comes. */
const ABOVE_NAMES = 10;
const COMES_FROM = 22;
const NAME_ROW = 52;
const NAME_HIGH = 38;
/** A name of a group begins where its words do, so its outline lies outside of that. */
const BESIDE_NAME = 11;
const KIND = { high: 60, wide: 96, gap: 5, above: 9 };
/** A project on a phone: its name stands below its sign. */
const TILE = { high: 76, sign: 28, gap: 10, below: 9, line: 15 };
/** A project beside all the others: its name stands after its sign. With enough room, both are a little larger. */
const ROW = { high: 38, gap: 7, before: 3, letters: 13 };
const LARGE_ROW = { gap: 9, name: 122, line: 17 };
/** The room for the pill, which stays where it was, and a little above it. */
const BELOW = { phone: PILL_HIGH + 8, wide: PILL_HIGH + 10 };
/** The search at the end of the last group: its sign, and what one sees of the words. */
const FIND_WIDE = 76;
const FIND_SIGN = 46;
const BESIDE_FIND = 10;
/** So many columns of projects there are at most beside each other. */
const COLUMNS = 6;
/** The ring around a sign that works. */
const RING = { phone: 42, wide: 33 };

const OUTLINE = 'var(--border-width-floating) solid color-mix(in srgb, var(--color-accent-primary) 70%, transparent)';

export const FILTER_CARD_STYLES = `
.nk-fc { position: absolute; bottom: 0; color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.nk-fc[data-scrolls] { touch-action: pan-y; }
.nk-fc__name, .nk-fc__find, .nk-fc__tiles, .nk-fc__tile, .nk-fc__nobody, .nk-fc__kinds, .nk-fc__groups { box-sizing: border-box; }
.nk-fc__rows { position: relative; box-sizing: border-box; padding: ${ABOVE_NAMES}px var(--space-3) 0; margin-bottom: ${BELOW.phone}px; }
.nk-fc--wide .nk-fc__rows { padding: var(--space-3) var(--space-5) 0; margin-bottom: ${BELOW.wide}px; }
.nk-fc--full .nk-fc__rows { padding: var(--space-4) var(--space-6) 0; }
.nk-fc[data-scrolls] .nk-fc__rows { overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; }
.nk-fc button { all: unset; box-sizing: border-box; cursor: pointer; border-radius: var(--radius-control); -webkit-tap-highlight-color: transparent; }
.nk-fc button:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-px); }
/* Each row comes from below, and the later its turn, the later it comes. The upper one goes along with the edge of the card. */
.nk-fc [data-row] { opacity: var(--nk-fp-part, 0); transform: translateY(calc((1 - var(--nk-fp-part, 0)) * ${COMES_FROM}px + var(--nk-fp-behind, var(--space-0)))); }
.nk-fc [data-pick] { position: relative; opacity: calc(var(--nk-fp-seen, 1) * var(--nk-fc-pale, 1)); }
/* The outline around what is chosen. One is for the kinds and one for the rest, and with several projects each of them has its own. */
.nk-fc__ring, .nk-fc__tile--own::after, [data-own] > .nk-fc__name--on::after { box-sizing: border-box; border: ${OUTLINE}; border-radius: var(--radius-control); pointer-events: none; }
.nk-fc__ring { position: absolute; bottom: 0; left: 50%; opacity: 0; }
.nk-fc__tile--own::after, [data-own] > .nk-fc__name--on::after { content: ""; position: absolute; inset: 0; }

.nk-fc__top { display: flex; align-items: center; height: ${NAME_ROW}px; }
.nk-fc__names { position: relative; flex: 1 1 0; min-width: 0; display: flex; align-items: center; justify-content: space-between; overflow: auto hidden; scrollbar-width: none; }
.nk-fc__names::after { content: ""; }
.nk-fc__names[data-own] { touch-action: pan-x; }
.nk-fc .nk-fc__name { flex: 0 0 auto; padding-inline: ${BESIDE_NAME}px; color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-18)/${NAME_HIGH}px var(--font-family-sans); white-space: nowrap; transition: color var(--motion-duration-fast); }
.nk-fc .nk-fc__name--seen { color: var(--color-on-chrome); }
.nk-fc .nk-fc__name--on { color: var(--color-accent-primary); }
.nk-fc__name > span { margin-inline-start: var(--space-2); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-fc .nk-fc__look { flex: 0 0 auto; display: grid; place-items: center; width: var(--size-min-touch); height: var(--size-min-touch); color: var(--color-on-chrome-muted); }
.nk-fc__find { flex: 1; display: flex; align-items: center; gap: var(--space-3); padding-inline-start: ${BESIDE_FIND}px; color: var(--color-on-chrome-muted); cursor: text; }
.nk-fc__find > svg { flex: 0 0 auto; }
.nk-fc__find > input { all: unset; flex: 1; min-width: 0; color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); -webkit-user-select: text; user-select: text; }
.nk-fc__find > input::placeholder { color: var(--color-on-chrome-muted); opacity: 1; }
.nk-fc__find > input::-webkit-search-cancel-button { display: none; }

.nk-fc__tiles { display: grid; grid-template-columns: repeat(${COLUMNS}, minmax(0, 1fr)); gap: var(--space-0-5) 0; padding: var(--space-0-5) 0 var(--space-2); }
.nk-fc .nk-fc__tile { --nk-fg-size: ${TILE.sign}px; display: grid; grid-template: ${TILE.sign}px auto / minmax(0, 1fr); align-content: start; justify-items: center; gap: ${TILE.gap}px; min-height: ${TILE.high}px; padding: ${BESIDE_NAME}px var(--space-px) ${TILE.below}px; font-size: var(--font-size-16); line-height: var(--font-line-height-28); animation: nk-fc-comes .24s cubic-bezier(.2, .8, .2, 1) calc(var(--nk-fc-turn) * 9ms) backwards; }
@keyframes nk-fc-comes { from { opacity: 0; transform: translateY(var(--space-2)); } }
/* Two words can stand below each other. One long word is cut off. */
.nk-fc__tile > small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; max-width: 100%; overflow: hidden; color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/${TILE.line}px var(--font-family-sans); text-align: center; text-wrap: balance; overflow-wrap: break-word; transition: color var(--motion-duration-fast); }
.nk-fc__tile > .nk-fc__one { display: block; text-overflow: ellipsis; white-space: nowrap; }
.nk-fc .nk-fc__tile--on, .nk-fc__tile--on > small { color: var(--color-accent-primary); }
.nk-fc__nobody { display: grid; align-items: center; justify-items: center; min-height: calc(${TILE.high}px + var(--space-0-5) + var(--space-2)); padding: var(--space-0-5) 0 var(--space-2); color: var(--color-on-chrome-muted); }

.nk-fc__kinds { display: grid; grid-template-columns: repeat(var(--nk-fc-kinds), minmax(0, 1fr)); padding: ${KIND.above}px 0 var(--space-2); border: solid var(--color-divider); border-width: var(--space-px) 0; }
.nk-fc__kinds--only { border-top: 0; }
.nk-fc .nk-fc__kind { display: grid; align-content: center; justify-items: center; gap: ${KIND.gap}px; height: ${KIND.high}px; transform: translateX(calc((var(--nk-fp-part, 0) - 1) * var(--nk-fp-shift, var(--space-0)))); }
.nk-fc__kind > svg { width: ${ART}px; height: ${ART}px; }
/* The words come as soon as the signs are far enough apart. */
.nk-fc__kind > small { color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); white-space: nowrap; opacity: clamp(0, calc(var(--nk-fp-part, 0) * 3.2 - 2.2), 1); }
.nk-fc .nk-fc__kind--on, .nk-fc__kind--on > small { color: var(--color-accent-primary); }
.nk-fc--wide .nk-fc__kinds { grid-template-columns: repeat(auto-fit, ${KIND.wide}px); justify-content: center; }

/* All groups beside each other. For a screen reader their names are one thing and the projects another one, so both only stand in the same columns. */
.nk-fc__groups { display: grid; grid-template-columns: repeat(var(--nk-fc-groups), minmax(0, 1fr)); column-gap: var(--space-4); padding-bottom: var(--space-3); }
.nk-fc__groups .nk-fc__names, .nk-fc__projects { display: contents; }
.nk-fc__groups .nk-fc__names::after { content: none; }
/* Each group gets the same room at first, and what one of them does not need is for the others. */
.nk-fc__groups > *, .nk-fc__head, .nk-fc__groups .nk-fc__tiles { min-width: 0; }
.nk-fc__head { display: flex; align-items: center; height: var(--size-min-touch); margin-inline-start: -${BESIDE_NAME}px; }
.nk-fc__head--last::after { content: ""; flex: 0 0 ${FIND_WIDE + FIND_SIGN}px; }
.nk-fc__groups .nk-fc__find { flex: none; justify-self: end; height: var(--size-min-touch); padding: 0; }
.nk-fc__groups .nk-fc__find > input { flex: none; width: ${FIND_WIDE}px; }
.nk-fc__groups .nk-fc__name { color: var(--color-on-chrome); font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-40) var(--font-family-sans); }
.nk-fc__groups .nk-fc__name--on { color: var(--color-accent-primary); }
.nk-fc__groups .nk-fc__tiles { grid-template-columns: repeat(var(--nk-fc-tiles), minmax(0, 1fr)); align-content: start; gap: 0; margin: var(--space-1) calc(-1 * var(--space-2)) 0; padding: 0; }
.nk-fc__groups .nk-fc__tile { grid-template: auto / var(--space-8) minmax(0, 1fr); align-content: center; align-items: center; justify-items: start; gap: ${ROW.gap}px; min-height: ${ROW.high}px; padding: 0 var(--space-1) 0 ${ROW.before}px; color: var(--color-on-chrome-muted); font-size: ${ROW.letters}px; animation: none; }
.nk-fc__groups .nk-fc__tile > .nk-fg { justify-self: center; }
.nk-fc__groups .nk-fc__tile > small { color: var(--color-on-chrome); font-size: ${ROW.letters}px; line-height: var(--font-line-height-16); text-align: start; }
.nk-fc__groups .nk-fc__tile--on, .nk-fc__groups .nk-fc__tile--on > small { color: var(--color-accent-primary); }
.nk-fc--full .nk-fc__groups { grid-template-columns: repeat(var(--nk-fc-groups), auto); justify-content: space-between; }
.nk-fc--full .nk-fc__groups .nk-fc__tiles { grid-template-columns: repeat(var(--nk-fc-tiles), auto); justify-content: start; }
.nk-fc--full .nk-fc__groups .nk-fc__tile { gap: ${LARGE_ROW.gap}px; padding-inline-end: var(--space-2); font-size: var(--font-size-14); }
.nk-fc--full .nk-fc__groups .nk-fc__tile > small { max-width: ${LARGE_ROW.name}px; font-size: var(--font-size-14); line-height: ${LARGE_ROW.line}px; }
@media (hover: none) { .nk-fc__groups .nk-fc__tile { min-height: var(--size-min-touch); } }
@media (prefers-reduced-motion: reduce) { .nk-fc .nk-fc__tile { animation: none; } }
`;

const SEARCH_SIGN = (
  <NockerlIcon size="lg" strokeWidth={1.5}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </NockerlIcon>
);

/** Which row comes when. The kinds are the first ones. */
const TURNS = { kinds: 0, tiles: 1.6, names: 3, columns: 2.4, nextColumn: 0.2 };
/** So far apart two kinds are at first, less than at rest. */
const APART = { phone: 30, wide: 44 };

export function FilterCard({ wide, most, layout, kinds, groups, projects, tiles, tab, marked, words, found, hasMouse, onWords, ref, className, ...rest }: FilterCardProps) {
  const names = useRef<HTMLDivElement>(null);
  const isWide = layout !== 'phone';
  const picks = picksOf(marked);
  const isChosen = (id: string): boolean => !!marked.projects?.includes(id);
  const isSeveral = (marked.projects?.length ?? 0) > 1;

  // When not all names have room beside each other, they can be pushed to the side, and the outline goes along with its name. The open one is in view.
  useLayoutEffect(() => {
    const row = names.current;
    row?.toggleAttribute('data-own', !isWide && row.scrollWidth > row.clientWidth + 1);
  });
  useLayoutEffect(() => {
    const row = names.current;
    const one = row?.querySelector('.nk-fc__name--on, .nk-fc__name--seen');
    if (!row || !one) return;
    const [its, all] = [one.getBoundingClientRect(), row.getBoundingClientRect()];
    row.scrollLeft += Math.max(0, its.right - all.right) - Math.max(0, all.left - its.left);
  }, [tab, picks.of, isWide, wide]);

  const nameOf = (id: string | undefined, label: string, count?: number): ReactNode => {
    const pick = pickOf('group', id);
    const isOn = picks.of === pick;
    const isSeen = !isWide && words === undefined && tab === id;
    return (
      <button key={pick} type="button" role="radio" aria-checked={isOn} className={`nk-fc__name${isOn ? ' nk-fc__name--on' : isSeen ? ' nk-fc__name--seen' : ''}`} data-pick={pick}>
        {label}
        {count !== undefined && <span>{count}</span>}
      </button>
    );
  };
  const tileOf = (project: FilterProject, turn: number): ReactNode => {
    const { id, name, calls, works } = project;
    const isOn = isChosen(id);
    const isPale = isWide && !!words?.trim() && !found.includes(project);
    return (
      <button
        key={id}
        type="button"
        className={`nk-fc__tile${isOn ? ' nk-fc__tile--on' : ''}${isOn && isSeveral ? ' nk-fc__tile--own' : ''}`}
        style={{ '--nk-fc-turn': turn, ...(isPale && { '--nk-fc-pale': 0.2 }) } as CSSProperties}
        title={name === calls ? undefined : name}
        aria-label={works ? `${name}, works` : name}
        aria-pressed={isOn}
        data-pick={pickOf('project', id)}
      >
        <FilterSign project={project} ring={works && (isWide ? RING.wide : RING.phone)} />
        <small className={calls.includes(' ') ? undefined : 'nk-fc__one'}>{calls}</small>
      </button>
    );
  };
  const find = (more: HTMLAttributes<HTMLLabelElement>, placeholder: string, back?: ReactNode): ReactNode => (
    <label {...more} className="nk-fc__find">
      {SEARCH_SIGN}
      <input
        type="search"
        value={words ?? ''}
        placeholder={placeholder}
        aria-label="Find a project"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        data-part="find"
        onFocus={() => words === undefined && onWords('')}
        onChange={(event) => onWords(event.target.value)}
      />
      {back}
    </label>
  );

  const isSearching = words !== undefined;
  const hasNames = groups.length > 0;
  const homeless = projects.filter(({ group }) => !groups.some(({ id }) => id === group));
  /** Each group with its projects, and the ones without a group at the end. */
  const columns = [...groups.map((group) => ({ group, its: projects.filter((one) => one.group === group.id) })), ...(homeless.length > 0 ? [{ group: undefined, its: homeless }] : [])];
  const beside = Math.min(columns.length, COLUMNS);
  /** Three groups have two columns each. From four on, each has only one, and then the search needs a row of its own. */
  const each = Math.max(1, Math.floor(COLUMNS / Math.max(1, beside)));
  const above = beside > 3 ? 1 : 0;
  const placeOf = (i: number, isTiles: boolean): CSSProperties => ({ gridColumn: (i % COLUMNS) + 1, gridRow: Math.floor(i / COLUMNS) * 2 + (isTiles ? 2 : 1) + above });
  const turnOf = (i: number): number => TURNS.columns - (i % COLUMNS) * TURNS.nextColumn;

  return (
    <div {...rest} className={['nk-fc', isWide && 'nk-fc--wide', layout === 'full' && 'nk-fc--full', className].filter(Boolean).join(' ')} style={{ width: wide, left: -wide / 2 }} data-part="card" ref={ref}>
      <div className="nk-fc__rows" data-part="rows" style={{ maxHeight: most - (isWide ? BELOW.wide : BELOW.phone) }}>
        <span className="nk-fc__ring" data-part="ring-of" />
        <span className="nk-fc__ring" data-part="ring-kind" />
        {projects.length > 0 && isWide && (
          <div className="nk-fc__groups" style={{ '--nk-fc-groups': beside, '--nk-fc-tiles': each } as CSSProperties}>
            {hasNames && (
              <div className="nk-fc__names" role="radiogroup" aria-label="Organizations" data-keys="">
                {columns.map(
                  ({ group, its }, i) =>
                    group && (
                      <div key={group.id} className={`nk-fc__head${i === beside - 1 && !above ? ' nk-fc__head--last' : ''}`} style={placeOf(i, false)} data-row={turnOf(i)}>
                        {nameOf(group.id, group.label, layout === 'full' ? its.length : undefined)}
                      </div>
                    ),
                )}
              </div>
            )}
            {find({ style: { gridColumn: above ? '1 / -1' : beside, gridRow: 1 }, ...{ 'data-row': turnOf(beside - 1) } }, hasMouse ? 'Just type' : 'Find')}
            <div className="nk-fc__projects" role="group" aria-label="Projects" data-keys="">
              {columns.map(({ group, its }, i) => (
                <div key={group?.id ?? ''} className="nk-fc__tiles" style={placeOf(i, true)} data-row={turnOf(i)}>
                  {its.map(tileOf)}
                </div>
              ))}
            </div>
          </div>
        )}
        {projects.length > 0 && !isWide && (
          <>
            <div className="nk-fc__top" data-row={TURNS.names} data-along="">
              {isSearching ? (
                find(
                  {},
                  'Find a project',
                  <button type="button" className="nk-fc__look" aria-label="Back" data-part="back" onClick={() => onWords(undefined)}>
                    <NockerlIcon name="x" size="lg" strokeWidth={1.5} />
                  </button>,
                )
              ) : (
                <>
                  <div className="nk-fc__names" role="radiogroup" aria-label="Organizations" data-keys="" ref={names}>
                    {nameOf(undefined, 'All')}
                    {groups.map(({ id, label }) => nameOf(id, label))}
                  </div>
                  <button type="button" className="nk-fc__look" aria-label="Find a project" data-part="look" onClick={() => onWords('')}>
                    {SEARCH_SIGN}
                  </button>
                </>
              )}
            </div>
            {tiles.length > 0 ? (
              <div key={words?.trim() ? 'found' : `tab:${tab ?? ''}`} className="nk-fc__tiles" role="group" aria-label="Projects" data-row={TURNS.tiles} data-keys="">
                {tiles.map(tileOf)}
              </div>
            ) : (
              <div className="nk-fc__nobody" role="status" data-row={TURNS.tiles}>
                No project is called that
              </div>
            )}
          </>
        )}
        {kinds.length > 0 && (
          <div
            className={`nk-fc__kinds${projects.length > 0 ? '' : ' nk-fc__kinds--only'}`}
            role="radiogroup"
            aria-label="Kinds"
            style={{ '--nk-fc-kinds': Math.min(kinds.length + 1, COLUMNS) } as CSSProperties}
            data-row={TURNS.kinds}
            data-apart={isWide ? APART.wide : APART.phone}
            data-keys=""
          >
            {[{ id: undefined, label: 'All', short: undefined, icon: ALL_SIGN, isEmpty: false }, ...kinds].map(({ id, label, short, icon, isEmpty }) => {
              const isOn = picks.kind === pickOf('kind', id);
              return (
                <button
                  key={id ?? ''}
                  type="button"
                  role="radio"
                  className={`nk-fc__kind${isOn ? ' nk-fc__kind--on' : ''}`}
                  style={(isEmpty && !isOn ? { '--nk-fc-pale': 0.34 } : undefined) as CSSProperties | undefined}
                  aria-checked={isOn}
                  aria-label={isEmpty ? `${label}, nothing there` : label}
                  data-pick={pickOf('kind', id)}
                >
                  {icon}
                  <small>{isWide ? label : (short ?? label)}</small>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <ComponentStyles name="filter-card" css={FILTER_CARD_STYLES} />
    </div>
  );
}

/** Nothing of an app can go in here, apart from the signs of its kinds. OWNS all of its controls: names, projects and kinds share one outline that glides from one to the next, and the search is only words on the card. */
export const compose = { tier: 'leaf', owns: ['button', 'input', 'role=radiogroup', 'role=radio'] } satisfies ComposeContract;

export default FilterCard;
