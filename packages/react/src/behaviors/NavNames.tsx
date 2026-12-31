/**
 * NavNames are the names on the line of an app. At the side, each one stands beside its sign, and across the top of a small window the line goes down like
 * a blind, and all names stand above it in a list. Below a name stands its organization, and at the end of its row what goes on there.
 *
 * It is an inner part, and it is not published. Where a row stands and how much one sees of it says navMovement.ts.
 */
import { useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useComesAndGoes } from '../comesAndGoes.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import type { Kept } from '../kept.js';
import { countText, PLUS, type NavSign as Sign, type NockerlNavMark, type NockerlNavStop } from '../navLine.js';
import { PEAK_LINE } from '../navPull.js';
import { LIST_HEAD, LIST_PLACES, NAMES, NAV_PITCH, type NavRoom } from '../navRoom.js';
import { NockerlLogo } from '../primitives/Logo.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NavSign } from './NavSign.js';
import { NavClose } from './NavClose.js';
import { NavStop } from './NavStop.js';

/** The card of a row that somebody holds: so far from both edges, and so much higher and lower than its place. */
const UP_ASIDE = 11;
const UP_BEYOND = 3;

export const NAV_NAMES_STYLES = `
/* Until the line has gone out, nobody sees them, and nobody finds them. */
.nk-nn { position: absolute; inset: 0; visibility: hidden; color: var(--color-on-chrome); }
.nk-nn__row { position: absolute; top: calc(-1 * var(--space-6)); inset-inline-start: ${NAMES}px; display: flex; align-items: center; gap: var(--space-3); height: var(--space-12); }
.nk-nn__who { position: relative; flex: 1 1 0; min-width: 0; }
.nk-nn__who > :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-nn__who > b { font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
/* With something below it, a name goes up a little, so that both stand around the middle. */
.nk-nn__who > small { position: absolute; top: 100%; inset-inline: 0; opacity: var(--nk-nl-names, 0); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-nn__who:has(> small) { transform: translateY(calc(-1 * var(--space-2) * var(--nk-nl-names, 0))); }
.nk-nn__row--open .nk-nn__who > b { color: var(--color-accent-primary); }
/* Somebody pulls the line, and only the name at his finger is cyan. It gets large there, and large letters are thin. */
.nk-nn__who > b { transform-origin: 0 50%; }
.nk-nn__who > b:dir(rtl) { transform-origin: 100% 50%; }
.nk-nl--pulled .nk-nn__row--open .nk-nn__who > b { color: inherit; }
.nk-nn .nk-nn__row[data-lit] .nk-nn__who > b { color: var(--color-accent-primary); }
.nk-nn__row[data-large] .nk-nn__who > b { width: max-content; margin-block: calc(-1 * var(--space-2)); font: var(--font-weight-extralight) var(--font-size-32)/var(--font-line-height-36) var(--font-family-sans); }
.nk-nn__row[data-large] .nk-nn__who > small { width: max-content; }
.nk-nn__row--quiet .nk-nn__who > b { color: var(--color-on-chrome-muted); }
.nk-nn__row--logo .nk-nn__who > b, .nk-nn__head { font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-28) var(--font-family-sans); }
/* Each thing that goes on has a column of its own, so that one can go down it. */
.nk-nn__ends { flex: 0 0 auto; display: flex; align-items: center; opacity: var(--nk-nl-ends, 0); }
.nk-nn__ends > span { min-width: 22px; transition: opacity var(--motion-duration-base) var(--motion-easing-standard); }
.nk-nn__ends > .nk-nn__subagents { min-width: 34px; }
.nk-nn__ends > .nk-nn__new { min-width: 30px; }
/* Somebody holds a row. It lies on a card of its own above all others, and so its name and what goes on there stand on that. */
.nk-nn__row--up { visibility: hidden; }
.nk-nn__up { position: absolute; z-index: -1; inset-block: -${UP_BEYOND}px; color: var(--color-on-chrome); }
.nk-nn__up::before { content: ""; position: absolute; box-sizing: border-box; inset: 0; border: var(--border-width-selection) solid var(--color-accent-primary); border-radius: calc(var(--radius-card) + var(--border-width-selection)); background: var(--color-chrome-surface); box-shadow: ${dropShadow('level3')}; opacity: var(--nk-nl-raised, 0); }
.nk-nn__up > .nk-nn__row { top: ${UP_BEYOND}px; inset-inline-start: ${NAMES - UP_ASIDE}px; }
/* An x was there until now, and comes back. */
.nk-nn__up > .nk-nn__row--crossed .nk-nn__ends > span { opacity: var(--nk-nl-raised, 0); transition: none; }
/* The x takes its place. */
.nk-nn__row--crossed .nk-nn__ends > span, .nk-nn__list > .nk-nn__crossed .nk-nn__ends > span { opacity: 0; }
@media (hover: hover) { .nk-nn__list > :hover:has(> .nk-nx) .nk-nn__ends > span { opacity: 0; } }
.nk-nn__why, .nk-nn__subagents, .nk-nn__count { display: flex; align-items: center; gap: var(--space-1); color: var(--color-accent-primary); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-nn__why svg { display: block; width: var(--icon-lg); height: var(--icon-lg); stroke-width: 1.75; }
.nk-nn__subagents svg { display: block; width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
.nk-nn__dot { width: var(--space-2); height: var(--space-2); border-radius: var(--radius-pill); background: currentColor; }
.nk-nn__why--asks { color: var(--color-status-warning); }
.nk-nn__why--failed { color: var(--color-status-error); }

/* Across the top. More names than there is room for: they scroll, and the places stay. */
.nk-nn--list { inset-block-end: auto; display: flex; flex-direction: column; pointer-events: auto; }
.nk-nn__head { box-sizing: border-box; flex: 0 0 auto; display: flex; align-items: center; gap: var(--space-4); height: ${LIST_HEAD}px; padding-inline-start: var(--space-5); }
.nk-nn__head > span { display: grid; place-items: center; width: var(--space-12); }
/* A finger pushes all of it back. Only when the names scroll, it scrolls them. */
.nk-nn--list, .nk-nn__list { touch-action: pinch-zoom; -webkit-user-select: none; user-select: none; }
.nk-nn__list--scrolls { touch-action: pan-y pinch-zoom; }
.nk-nn__list { flex: 1 1 0; min-height: 0; margin: 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
.nk-nn__list > li { position: relative; margin: 0; padding: 0; }
.nk-nn__list .nk-nx { inset-block-start: var(--space-0-5); inset-inline-end: calc(var(--space-3) - 6px); }
@media (hover: hover) { .nk-nn__list > :hover > .nk-ico.nk-nx { opacity: 1; pointer-events: auto; } }
.nk-nn__places { box-sizing: border-box; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; height: ${LIST_PLACES}px; margin: 0; padding: 0 var(--space-5); list-style: none;
  /* A place has only its sign there, so its mark stays with that. */
  --nk-nl-names: 0; }
.nk-nl-stop.nk-nn__item { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-4); width: 100%; height: var(--space-12); padding-inline: var(--space-5) var(--space-3); }
.nk-nn__item[aria-current] .nk-nn__who > b { color: var(--color-accent-primary); }
.nk-nn__item--quiet .nk-nn__who > b { color: var(--color-on-chrome-muted); }

/* The names in the peak. Where one stands and how large it is says navMovement.ts. */
.nk-nn__in-peak :is(b, small) { position: absolute; inset-block-start: 0; inset-inline-start: 0; transform-origin: 0 0; opacity: 0; white-space: nowrap; }
.nk-nn__in-peak :is(b, small):dir(rtl) { transform-origin: 100% 0; }
.nk-nn__in-peak b { color: var(--color-accent-primary); font: var(--font-weight-extralight) var(--font-size-32)/${PEAK_LINE}px var(--font-family-sans); }
.nk-nn__in-peak small { color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
`;

/** The hand of somebody who waits, or the red x. */
export const NavWhy = ({ mark }: { mark: NockerlNavMark }) => <span className={`nk-nn__why nk-nn__why--${mark}`}>{mark === 'asks' ? SIGNS.hand : SIGNS.x}</span>;

/** A dot, and how much there is to read. */
export const NavCount = ({ count }: { count: number }) => (
  <span className="nk-nn__count">
    <i className="nk-nn__dot" />
    {countText(count)}
  </span>
);

/** What goes on in a project: how many subagents run, how many of its sessions wait to be read, and the hand or the red x. */
function GoesOn({ stop: { subagents = 0, count = 0, mark } }: { stop: NockerlNavStop }) {
  if (!subagents && !count && !mark) return null;
  return (
    <span className="nk-nn__ends" aria-hidden="true">
      {subagents > 0 && (
        <span className="nk-nn__subagents">
          {SIGNS.robot}
          {countText(subagents)}
        </span>
      )}
      {(subagents > 0 || count > 0) && <span className="nk-nn__new">{count > 0 && <NavCount count={count} />}</span>}
      <span>{mark && <NavWhy mark={mark} />}</span>
    </span>
  );
}

/** A name, and small below it the organization that it belongs to. */
const Who = ({ sign: { stop, group } }: { sign: Sign }) => (
  <span className="nk-nn__who" aria-hidden="true">
    <b>{stop.name}</b>
    {group && <small>{group}</small>}
  </span>
);

interface Row {
  sign: Sign;
  isOpen: boolean;
  room: NavRoom;
  /** An x stands at the end of this row, in the place of what goes on there. */
  isCrossed: boolean;
}
const rowOf = ({ sign: { kind }, isOpen, room, isCrossed }: Row, isUp = false) => ({
  className: ['nk-nn__row', isOpen && 'nk-nn__row--open', kind === 'plus' && 'nk-nn__row--quiet', kind === 'logo' && 'nk-nn__row--logo', isCrossed && 'nk-nn__row--crossed', isUp && 'nk-nn__row--up'].filter(Boolean).join(' '),
  style: { width: room.outBase - NAMES - BEFORE_LINE },
});

export interface NavNamesProps {
  signs: readonly Kept<Sign>[];
  isOpen: (id: string) => boolean;
  room: NavRoom;
  /** Whether an x stands at the end of this row, in the place of what goes on there. */
  isCrossed: (sign: Sign) => boolean;
  /** Somebody holds this row, so its name stands on a card of its own. */
  raised: string | undefined;
}

/** All names beside their signs. The sign is what somebody clicks and what a screen reader hears, so nobody finds these. */
export function NavNames({ signs, isOpen, room, isCrossed, raised }: NavNamesProps) {
  return (
    <div className="nk-nn" data-part="names" aria-hidden="true">
      {signs.map(({ item }) => (
        <div key={item.id} data-row={item.id} {...rowOf({ sign: item, isOpen: isOpen(item.id), room, isCrossed: isCrossed(item) }, item.id === raised)}>
          <Who sign={item} />
          <GoesOn stop={item.stop} />
        </div>
      ))}
      <ComponentStyles name="nav-names" css={NAV_NAMES_STYLES} />
    </div>
  );
}

/** The card of the row that somebody holds. It belongs to its sign, and lies behind that. */
export function NavRowUp(row: Row) {
  const { base, outBase } = row.room;
  return (
    <span className="nk-nn__up" style={{ insetInlineStart: UP_ASIDE - (base - NAV_PITCH / 2), width: outBase - 2 * UP_ASIDE }} aria-hidden="true">
      <span {...rowOf(row)}>
        <Who sign={row.sign} />
        <GoesOn stop={row.sign.stop} />
      </span>
    </span>
  );
}

/** The names for the peak of a line that somebody pulls down from the top. Only the one at his finger is seen. */
export function NavInPeak({ signs }: { signs: readonly Kept<Sign>[] }) {
  return (
    <div className="nk-nn__in-peak" aria-hidden="true">
      {signs.map(({ item: { id, stop, group } }) => (
        <span key={id} data-in-peak={id}>
          <b>{stop.name}</b>
          {group && <small>{group}</small>}
        </span>
      ))}
      <ComponentStyles name="nav-names" css={NAV_NAMES_STYLES} />
    </div>
  );
}

/** What goes on in a project ends so far from the line. */
const BEFORE_LINE = 12;

export interface NavListProps {
  projects: readonly Sign[];
  places: readonly Sign[];
  open: string;
  room: NavRoom;
  /** Whether it is there. While it goes, nobody can click on it any more. */
  isOut: boolean;
  onGo: (sign: Sign) => void;
  /** Its last row is the plus. */
  hasPlus: boolean;
  /** Somebody takes this one off the line. Without it, nobody can. */
  onClose: ((sign: Sign) => void) | undefined;
}

/** All names below each other, across the top. */
export function NavList({ projects, places, open, room, isOut, onGo, hasPlus, onClose }: NavListProps) {
  const list = useRef<HTMLUListElement>(null);
  const seen = useComesAndGoes(projects, { elements: () => list.current?.children });
  const isLong = LIST_HEAD + (projects.length + Number(hasPlus)) * NAV_PITCH + LIST_PLACES > room.outBase;
  return (
    <div className="nk-nn nk-nn--list" data-part="names" style={{ height: room.outBase }} inert={!isOut}>
      <div className="nk-nn__head" aria-hidden="true">
        <span>
          <NockerlLogo size={28} ariaLabel={null} />
        </span>
        Nockerl
      </div>
      <ul className={`nk-nn__list${isLong ? ' nk-nn__list--scrolls' : ''}`} ref={list}>
        {seen.map(({ item }) => (
          <li key={item.id} data-name={item.id} className={onClose && item.id === open ? 'nk-nn__crossed' : undefined}>
            <NavStop sign={item} isOpen={item.id === open} onGo={onGo} className="nk-nn__item">
              <NavSign sign={item} isOpen={item.id === open} hasRing={!!item.stop.works} hasNoMark />
              <Who sign={item} />
              <GoesOn stop={item.stop} />
            </NavStop>
            {onClose && <NavClose sign={item} isOpen={item.id === open} isShown={item.id === open} onClose={onClose} />}
          </li>
        ))}
        {hasPlus && (
          <li key={PLUS.id}>
            <NavStop sign={PLUS} isOpen={false} onGo={onGo} className="nk-nn__item nk-nn__item--quiet">
              <NavSign sign={PLUS} isOpen={false} />
              <Who sign={PLUS} />
            </NavStop>
          </li>
        )}
      </ul>
      {places.length > 0 && (
        <ul className="nk-nn__places">
          {places.map((item) => (
            <li key={item.id}>
              <NavStop sign={item} isOpen={item.id === open} onGo={onGo}>
                <NavSign sign={item} isOpen={item.id === open} hasRing={!!item.stop.works} />
              </NavStop>
            </li>
          ))}
        </ul>
      )}
      <ComponentStyles name="nav-names" css={NAV_NAMES_STYLES} />
    </div>
  );
}

/** LEAF: what somebody can click there is a NavStop, and the rest is only for the eye. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NavNames;
