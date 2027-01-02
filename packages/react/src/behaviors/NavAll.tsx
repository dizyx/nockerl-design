/**
 * NavAll is the list with all projects of all organizations, and a search in them. It stands beside the signs on the line of an app, and in a small window
 * in their place. A click puts a project on the line. Above them is whatever has no room there, so that nothing is out of reach.
 *
 * It is an inner part, and it is not published. How much one sees of it says navMovement.ts.
 */
import { memo, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { findAll, type NavFound } from '../navFind.js';
import { saidOfSign, type OnNavLine } from '../navLine.js';
import { ALL_NAMES, type NavRoom } from '../navRoom.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlWell } from '../primitives/Well.js';
import { NavCount, NavWhy } from './NavNames.js';
import { NavStop } from './NavStop.js';

export interface NavAllProps {
  on: OnNavLine;
  room: NavRoom;
  open: string;
  /** Whether it is there. While it goes, everybody in it stays where he was. */
  isAll: boolean;
  onChoose: (found: NavFound) => void;
  /** Somebody wants to change the open organization. Without it, there is no pencil behind its name. */
  onEditGroup?: ((id: string) => void) | undefined;
}

/** Lucide: pencil. The one that changes a name in a session panel. */
const PENCIL = 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4';

export const NAV_ALL_STYLES = `
.nk-na { position: absolute; inset-block-start: 0; inset-inline: var(--space-4); box-sizing: border-box; display: flex; flex-direction: column; padding-top: var(--space-2); color: var(--color-on-chrome); pointer-events: auto; }
.nk-na--side { inset-inline: ${ALL_NAMES}px auto; }
/* All organizations stand on one line, also when none of them is large. More than there is room for scroll sideways. */
.nk-na__groups { box-sizing: border-box; flex: 0 0 auto; display: flex; gap: var(--space-5); align-items: baseline; height: var(--space-12); padding-inline: var(--space-3); overflow: auto hidden; scrollbar-width: none; white-space: nowrap; }
.nk-na__groups::before { content: "\\200b"; margin-inline-end: calc(-1 * var(--space-5)); font: var(--font-weight-extralight) var(--font-size-32)/var(--space-12) var(--font-family-sans); }
.nk-na__group-cell { display: inline-flex; align-items: baseline; gap: var(--space-1); }
.nk-na__group { all: unset; cursor: pointer; border-radius: var(--radius-control); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-20)/var(--space-12) var(--font-family-sans); }
.nk-na__group[aria-pressed="true"] { color: var(--color-accent-primary); font-size: var(--font-size-32); font-weight: var(--font-weight-extralight); }
.nk-na__group:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* The pencil lies behind the name of the open one. It stands in the middle of its height and never joins the baseline of the words. */
.nk-na__edit.nk-ico { align-self: center; margin-inline-end: calc(-1 * var(--space-2)); color: var(--color-on-chrome-muted); }
.nk-na__edit.nk-ico:hover:not(:disabled) { color: var(--color-on-chrome); }
.nk-na__edit.nk-ico svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-well.nk-na__field { flex: 0 0 auto; min-height: var(--space-12); margin-block: var(--space-1) var(--space-2); padding-inline: var(--space-3) 0; gap: var(--space-3); cursor: text; }
.nk-na__field > svg { flex: 0 0 auto; display: block; color: var(--color-on-chrome-muted); }
.nk-na__field > input { all: unset; flex: 1 1 0; min-width: 0; color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
.nk-na__field > input::placeholder { color: var(--color-on-chrome-muted); opacity: 1; }
.nk-na__field > input::-webkit-search-cancel-button { display: none; }
.nk-na__rows { box-sizing: border-box; flex: 1 1 0; min-height: 0; margin: 0; padding: 0 0 var(--space-4); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; list-style: none; }
.nk-na__rows > li { margin: 0; padding: 0; }
.nk-na__rows > .nk-na__next { margin-top: var(--space-3); }
.nk-nl-stop.nk-na__row { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-3); width: 100%; height: var(--space-12); padding-inline: var(--space-3); border-radius: var(--radius-control); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
.nk-na__row:hover:not(:disabled), .nk-na__row:focus-visible { background: var(--color-accent-primary-soft); }
.nk-na__row:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-na__sign { flex: 0 0 var(--space-8); display: grid; place-items: center; color: var(--color-on-chrome-muted); white-space: nowrap; }
.nk-na__sign > span { display: grid; place-items: center; width: var(--space-6); height: var(--space-6); }
.nk-na__sign img { display: block; width: 100%; height: 100%; border-radius: var(--radius-pill); object-fit: cover; }
.nk-na__sign > .nk-na__icon > svg { width: 20px; height: 20px; }
.nk-na__name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-na__row small { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-na__name, .nk-na__row small { white-space: nowrap; }
/* Whoever is on the line already is gray here, because the line itself says what goes on there. */
.nk-nl-stop.nk-na__row--on { color: var(--color-on-chrome-muted); }
.nk-na__row--on .nk-na__sign > span { opacity: .62; }
.nk-na__check { flex: 0 0 auto; display: block; color: var(--color-accent-primary); }
`;

/** Somebody has a real keyboard, or he has come here with it. On a phone, the one on the screen would hide half of the list. */
const canType = (): boolean => window.matchMedia('(pointer: fine)').matches || !!document.activeElement?.matches(':focus-visible');

/** A project in the list: its sign, its name, and why somebody should go there. */
function Row({ found: { sign, where, kind }, isOpen, onChoose }: { found: NavFound; isOpen: boolean; onChoose: () => void }) {
  const { name, icon, picture, mark, count = 0 } = sign.stop;
  const isOn = kind === 'on';
  return (
    <NavStop sign={sign} isOpen={isOpen} onGo={onChoose} className={`nk-na__row${isOn ? ' nk-na__row--on' : ''}`} aria-label={`${saidOfSign(sign)}${isOn ? ', on the line' : ''}`}>
      <span className="nk-na__sign">{picture ? <span>{picture}</span> : icon ? <span className="nk-na__icon">{icon}</span> : sign.letters}</span>
      <span className="nk-na__name">{name}</span>
      {where && <small>{where}</small>}
      {isOn ? <NockerlIcon className="nk-na__check" name="check" size={18} strokeWidth={1.75} /> : mark ? <NavWhy mark={mark} /> : count > 0 && <NavCount count={count} />}
    </NavStop>
  );
}

export const NavAll = memo(
  function NavAll({ on, room, open, onChoose, onEditGroup }: NavAllProps) {
    const { groups } = on;
    const fallback = (groups.find(({ projects }) => projects.some(({ id }) => id === open)) ?? groups[0])?.id;
    const [chosen, setChosen] = useState(fallback);
    const active = groups.some(({ id }) => id === chosen) ? chosen : fallback;
    const [words, setWords] = useState('');
    const own = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const rowsId = useId();
    const isBlank = words.trim() === '';
    // Across the top, all names stand in the list that leads here.
    const found = findAll(words, active, on, room.isSide ? room.hidden : []);
    useEffect(() => {
      if (canType()) (field.current ?? own.current!.querySelector<HTMLElement>('button, a'))?.focus({ preventScroll: true });
    }, []);

    /** Up and down go from the search to the first one, and from one to the next. */
    const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
      const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!by || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const stops = [field.current, ...own.current!.querySelectorAll<HTMLElement>('.nk-na__row:not(:disabled)')].filter((one) => one !== null);
      const at = stops.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      stops[at < 0 ? 0 : at + by]?.focus();
    };
    const onSearchKey = (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.key !== 'Enter' || event.nativeEvent.isComposing || !found[0]) return;
      event.preventDefault();
      onChoose(found[0]);
    };
    const size: CSSProperties = room.isSide ? { height: room.height, width: room.allBase - ALL_NAMES - 12 } : { height: room.allBase };
    return (
      <div className={`nk-na${room.isSide ? ' nk-na--side' : ''}`} style={size} ref={own} onKeyDown={onKeyDown}>
        {groups.length > 0 && (
          <>
            {/* The words look in all of them, so none is the open one then. */}
            <div className="nk-na__groups" role="group" aria-label="Organizations">
              {groups.map(({ id, name }) => {
                const isChosen = isBlank && id === active;
                return (
                  <span key={id} className="nk-na__group-cell">
                    <button
                      type="button"
                      className="nk-na__group"
                      aria-pressed={isChosen}
                      onClick={() => {
                        setChosen(id);
                        setWords('');
                      }}
                    >
                      {name}
                    </button>
                    {isChosen && onEditGroup && (
                      <NockerlIconButton className="nk-na__edit" icon={<NockerlIcon size={18} strokeWidth={1.6} path={PENCIL} />} label={`Edit ${name}`} size={32} onClick={() => onEditGroup(id)} />
                    )}
                  </span>
                );
              })}
            </div>
            <NockerlWell as="label" layout="field" className="nk-na__field">
              <NockerlIcon size={18} strokeWidth={1.5}>
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </NockerlIcon>
              <input ref={field} type="search" aria-label="Find a project" aria-controls={rowsId} placeholder="Find a project" enterKeyHint="go" autoComplete="off" spellCheck={false} value={words} onChange={(event) => setWords(event.target.value)} onKeyDown={onSearchKey} />
              {words && (
                <NockerlIconButton
                  icon={<NockerlIcon name="x" strokeWidth={1.5} />}
                  label="Clear the search"
                  onClick={() => {
                    setWords('');
                    field.current?.focus();
                  }}
                />
              )}
            </NockerlWell>
          </>
        )}
        <ul className="nk-na__rows" id={rowsId}>
          {found.map((one, i) => (
            <li key={one.sign.id} className={i > 0 && found[i - 1]!.kind !== one.kind ? 'nk-na__next' : undefined}>
              <Row found={one} isOpen={one.sign.id === open} onChoose={() => onChoose(one)} />
            </li>
          ))}
        </ul>
        <ComponentStyles name="nav-all" css={NAV_ALL_STYLES} />
      </div>
    );
  },
  (_, { isAll }) => !isAll,
);

/** CONTAINER of nothing that an app puts in. OWNS button and input: an organization is a word, and the search has no part of its own on the web yet. */
export const compose = { tier: 'leaf', owns: ['button', 'input'] } satisfies ComposeContract;

export default NavAll;
