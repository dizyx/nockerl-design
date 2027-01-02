/**
 * NockerlNavLine is the frame of an app: a thin cyan line at the side with a sign for each project, and beside it the page. There is no bar and no menu, so
 * nearly the whole window is for the page. At the open sign, the line goes in a peak that points at the page. In a window that is narrower than 600, the
 * same line lies across the top.
 *
 * It is an early version. What one can do with it will still change, and its options with it.
 *
 * What stands where says navRoom.ts, what the line looks like navShape.ts, and navMovement.ts moves all of it. useNavLine.ts knows what is open and who
 * has room. useNavPull.ts hears somebody who pulls the line, and useNavHold.ts one who holds a project.
 */
import { useCallback, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { NavAll } from '../behaviors/NavAll.js';
import { NAV_CLOSE_STYLES, NavClose } from '../behaviors/NavClose.js';
import { NAV_NAMES_STYLES, NavInPeak, NavList, NavNames, NavRowUp } from '../behaviors/NavNames.js';
import { NavPages } from '../behaviors/NavPages.js';
import { NAV_SIGN_STYLES, NavSign } from '../behaviors/NavSign.js';
import { NavStop } from '../behaviors/NavStop.js';
import { NOCKERL_TOOLTIP_STYLES, NockerlTooltip } from '../behaviors/Tooltip.js';
import { useNavLine } from '../behaviors/useNavLine.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { saidOfSign, type NavSign as Sign, type NockerlNavGroup, type NockerlNavStop } from '../navLine.js';
import { NavFrameContext } from '../navFrame.js';
import { hasRing } from '../navMovement.js';
import { leadsToAll, NAV_HEAD, PAGE_AT, PAGE_BESIDE_NAMES, roomForSecond, signOf, WIDE_ENOUGH, WIDE_FOR_BOTH, WIDE_FOR_NAMES } from '../navRoom.js';
import { ONLY_SAID } from '../onlySaid.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlFacetedBackground } from '../primitives/FacetedBackground.js';

const NOBODY: readonly NockerlNavStop[] = [];
const NO_GROUPS: readonly NockerlNavGroup[] = [];

/** The hard shadow of what lies above the page. Something at the side is lit from above and from the side of the window. */
const FALLS = 'color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-level3) * 100%), transparent)';

export const NOCKERL_NAV_LINE_STYLES = `
.nk-nl { position: relative; box-sizing: border-box; width: 100%; height: 100%; min-height: 240px; overflow: clip; isolation: isolate; color: var(--color-on-canvas); container: nk-nl / inline-size; }
.nk-nl--top > .nk-nl__line { --nk-ns-ink: var(--color-on-chrome); --nk-ns-quiet: var(--color-on-chrome-muted); }
.nk-nl--above > .nk-nl__line, .nk-nl--pulled > .nk-nl__line { --nk-ns-ink: var(--color-on-chrome); --nk-ns-quiet: var(--color-on-chrome-muted); }
.nk-nl > .nk-np { inset-inline-start: ${PAGE_AT}px; }
.nk-nl--side.nk-nl--out:not(.nk-nl--above) > .nk-np { inset-inline-start: ${PAGE_BESIDE_NAMES}px; }
.nk-nl--top > .nk-np { inset-block-start: ${NAV_HEAD}px; inset-inline-start: 0; }
.nk-nl--top > .nk-np > .nk-np__page--comes { --nk-np-from: 24px; }
/* The page is there before the line is: a server sends only the page, and what is in it measures itself before the line has looked how much room there is. So
   until then its own width says where the page begins: below the line, beside it, or beside the names, where those are there from the beginning. When a second
   page comes beside it, the room for that is free already. */
@container nk-nl (width < ${WIDE_ENOUGH}px) { .nk-nl--first > .nk-np { inset-block-start: ${NAV_HEAD}px; inset-inline-start: 0; } }
@container nk-nl (width >= ${WIDE_FOR_NAMES}px) {
  .nk-nl--first-two > .nk-np { inset-inline-end: ${roomForSecond(PAGE_AT)}; }
  .nk-nl--first-out > .nk-np { inset-inline-start: ${PAGE_BESIDE_NAMES}px; }
  .nk-nl--first-out.nk-nl--first-two > .nk-np { inset-inline-end: ${roomForSecond(PAGE_BESIDE_NAMES)}; }
}
@container nk-nl (width >= ${WIDE_FOR_BOTH}px) {
  .nk-nl--first-wide > .nk-np { inset-inline-start: ${PAGE_BESIDE_NAMES}px; }
  .nk-nl--first-wide.nk-nl--first-two > .nk-np { inset-inline-end: ${roomForSecond(PAGE_BESIDE_NAMES)}; }
}
/* Only what stands on the line can be clicked. All between that belongs to the page. */
.nk-nl__line { position: absolute; z-index: 2; inset: 0; pointer-events: none; }
.nk-nl__line > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.nk-nl__edge { fill: none; stroke: var(--color-accent-primary); stroke-width: var(--border-width-floating); stroke-linecap: round; stroke-linejoin: round; }
.nk-nl__sheet { fill: var(--color-chrome-surface); }
.nk-nl__falls { fill: ${FALLS}; transform: translate(var(--elevation-level3), var(--space-1)); }
.nk-nl__falls:dir(rtl) { transform: translate(calc(-1 * var(--elevation-level3)), var(--space-1)); }
.nk-nl--top .nk-nl__falls { transform: translateY(var(--elevation-level3)); }
/* The ground of the names beside the page. The triangles go through it. */
.nk-nl__ground { position: absolute; inset-block: 0; inset-inline-start: 0; background: var(--color-surface-translucency-sidebar); }
.nk-nl--top .nk-nl__ground { display: none; }
/* The line itself, everything between two signs, and its peak. The open sign does the same for the keyboard. */
.nk-nl__strip, .nk-nl__peak { all: unset; position: absolute; pointer-events: auto; cursor: pointer; touch-action: pinch-zoom; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.nk-nl__strip { inset-block: 0; inset-inline-start: 0; }
.nk-nl--top .nk-nl__strip { inset-inline: 0; inset-block: 0 auto; height: ${NAV_HEAD}px; }
.nk-nl__peak { inset-block-start: calc(-1 * var(--space-6)); inset-inline-start: calc(-1 * var(--space-1)); width: 36px; height: var(--space-12); }
.nk-nl--top .nk-nl__peak { inset-block-start: calc(-1 * var(--space-1)); inset-inline-start: calc(-1 * var(--space-6)); width: var(--space-12); height: 36px; }
.nk-nl__signs { margin: 0; padding: 0; list-style: none; touch-action: pinch-zoom; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.nk-nl__signs > li { position: absolute; inset-block-start: calc(-1 * var(--space-6)); inset-inline-start: var(--space-5); margin: 0; padding: 0; }
.nk-nl--top .nk-nl__signs > li { inset-block-start: calc(${NAV_HEAD / 2}px - var(--space-6)); inset-inline-start: calc(-1 * var(--space-6)); }
.nk-nl__signs .nk-ns__around { transition: none; }
.nk-nl-stop { all: unset; box-sizing: border-box; display: block; width: var(--space-12); height: var(--space-12); pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* With its name beside it, one can click on that as well. */
.nk-nl--side.nk-nl--out .nk-nl__signs .nk-nl-stop { width: var(--nk-nl-row); }
.nk-nl-stop:disabled { opacity: .38; cursor: not-allowed; }
.nk-nl-stop:focus-visible > .nk-ns::after { content: ""; position: absolute; inset: var(--space-1); border-radius: var(--radius-pill); outline: var(--space-0-5) solid var(--color-accent-primary); }
/* The x at the end of a row. It is only there when the line is beyond it. */
.nk-nl__cross { position: absolute; inset-block-start: var(--space-0-5); inset-inline-start: calc(var(--nk-nl-row) - 46px); width: 44px; height: 44px; opacity: var(--nk-nl-crosses, 0); }
/* The list with all projects. Nothing of it is seen beyond the line. */
.nk-nl__all { ${IS_SOLID} position: absolute; inset: 0; visibility: hidden; }
/* Somebody holds a sign. It has come up on a disc of its own, and nothing says any more what goes on there. */
.nk-nl--held, .nk-nl--held .nk-nl-stop, .nk-nl--pulled { cursor: grabbing; }
.nk-nl__signs > [data-lit] .nk-ns { color: var(--color-accent-primary); }
.nk-nl__signs > [data-lit] .nk-ns__picture { opacity: 1; }
.nk-nl__signs > [style*="--nk-nl-up"] .nk-ns { isolation: isolate; }
.nk-nl--held [data-held="sign"] .nk-ns { color: var(--color-on-chrome); }
.nk-nl--held [data-held="sign"] .nk-ns__picture { opacity: 1; }
.nk-nl__signs .nk-ns::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: var(--radius-pill); outline: var(--border-width-floating) solid var(--color-accent-primary); background: var(--color-chrome-surface); opacity: var(--nk-nl-up, 0); }
.nk-nl__lets-go { position: absolute; z-index: 1; inset-block-start: 0; inset-inline-start: 0; box-sizing: border-box; padding: var(--space-2) var(--space-3); border-radius: var(--radius-control); background: var(--color-on-canvas); color: var(--color-canvas); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); white-space: nowrap; opacity: 0; transition: opacity var(--motion-duration-fast) var(--motion-easing-standard); }
.nk-nl__said { ${ONLY_SAID} }
/* The names lie above the page, and a click beside them only closes them. */
.nk-nl__beside { position: absolute; z-index: 1; inset: 0; }
`;

export interface NockerlNavLineProps {
  /** What stands on the line, in the order of the app. Nobody changes his place by himself. */
  projects: readonly NockerlNavStop[];
  /** The `id` of the open project, or of a place. */
  open: string;
  /**
   * The `id` of a second page. It stands beside the open one on a card, and has a peak of its own. That needs a window from 1000 on. In a smaller one it
   * stands there alone, because it came later.
   */
  beside?: string | undefined;
  /**
   * Somebody goes to a page, with its `id`. The app then changes `open`, or `beside`. The page that stands beside another one goes with a second click on its
   * sign, and the app hears its `id` once more for that. A click that opens a new tab stays with the browser.
   */
  onOpen: (id: string) => void;
  /** Pages that belong to no project, like the inbox. They stand at the lower end, and in a small window below all names. */
  places?: readonly NockerlNavStop[] | undefined;
  /** Every organization with all of its projects. Its name stands below each project, and the list behind the plus shows all of them. */
  groups?: readonly NockerlNavGroup[] | undefined;
  /** Somebody wants to have this project on the line. The app puts it at the end of `projects` and opens it. Without this, there is no plus. */
  onAdd?: ((id: string) => void) | undefined;
  /**
   * Somebody takes this project off the line, with the x at the end of its row, with the Delete key, or by holding its sign and letting it go far away from
   * the line. The app then opens another one. Without this, nobody can. The last one has no x.
   */
  onClose?: ((id: string) => void) | undefined;
  /** Somebody wants to change an organization. A pencil stands behind the name of the open one then, in the list with all projects, and calls this with its `id` (or its `name` when it has none). */
  onEditGroup?: ((id: string) => void) | undefined;
  /**
   * Somebody has put a project at another place: he has held its sign, or its row while the names stand beside it, or pressed Alt with up or down. It hears
   * the `id` of every project in the new order, and the app keeps that. Without this, nobody can.
   */
  onMove?: ((ids: string[]) => void) | undefined;
  /**
   * Whether the names stand beside the page in the beginning. That is only so in a window that is wide enough for both, from 1000 on. Without it, they do
   * from 1440 on.
   */
  defaultOut?: boolean | undefined;
  /** Somebody lets the names stand there, or pushes them back, so that the app can remember it. */
  onOutChange?: ((isOut: boolean) => void) | undefined;
  /**
   * Opens the list with all projects, as the plus does, for example with a key of the app. The focus goes into its search, and with Escape it comes back to
   * where it was. Without `onAdd`, it does nothing.
   */
  isAdding?: boolean | undefined;
  /** That list has come or gone in another way: with the plus, with Escape, or because somebody has chosen a project. The app then changes `isAdding`. */
  onAddingChange?: ((isAdding: boolean) => void) | undefined;
  /** `false` holds the ground still. */
  animateBackground?: boolean | undefined;
  /** What the line is, for a screen reader. */
  ariaLabel?: string | undefined;
  /** The page for an `id`. It has all the room beside the line, and scrolls when it is longer. */
  children: (id: string) => ReactNode;
  /** A class for all of it. */
  className?: string | undefined;
  /** Its style. */
  style?: CSSProperties | undefined;
}

export function NockerlNavLine({ projects, open: main, beside, onOpen, places = NOBODY, groups = NO_GROUPS, onAdd, onClose, onMove, onEditGroup, defaultOut, onOutChange, isAdding, onAddingChange, animateBackground = true, ariaLabel = 'Projects', children, className, style }: NockerlNavLineProps) {
  const { refs, now, go, choose, close, toggle, pushBack, open, second, frames, isReached, heldId, isPulled, said, hears } = useNavLine({ projects, places, groups, open: main, beside, onOpen, onAdd, onClose, onMove, defaultOut, onOutChange, isAdding, onAddingChange });
  /** The row with the mouse on it. */
  const [pointed, setPointed] = useState<string>();
  const { room, isOut = false, isAll = false, liesAbove = false } = now ?? {};
  /** One can click on the names. */
  const hasNames = isOut && !isAll;
  const first = ['nk-nl--first', defaultOut === true && 'nk-nl--first-out', defaultOut === undefined && 'nk-nl--first-wide', beside !== undefined && beside !== main && 'nk-nl--first-two'];
  const classes = ['nk-nl', ...(room ? [room.isSide ? 'nk-nl--side' : 'nk-nl--top'] : first), hasNames && 'nk-nl--out', liesAbove && 'nk-nl--above', heldId !== undefined && 'nk-nl--held', isPulled && 'nk-nl--pulled', className];
  const besideSign = now?.isMirrored ? 'left' : 'right';
  const rowWidth = room && { '--nk-nl-row': `${room.outBase - 24}px` };
  /** The sign with the peak. */
  const lit = room && (isAll ? leadsToAll(room) : signOf(room, open));
  const secondSign = room && second !== undefined ? signOf(room, second) : undefined;
  const isOpen = (id: string): boolean => id === open || id === second;
  const hasPeak = (id: string): boolean => id === lit || id === secondSign;
  const hasCross = ({ kind }: Sign): boolean => !!now?.on.hasCrosses && hasNames && kind === 'project';
  const wantsCross = (sign: Sign): boolean => hasCross(sign) && (isOpen(sign.id) || sign.id === pointed);
  /** A row in somebody's hand says what goes on there. */
  const isCrossed = (sign: Sign): boolean => wantsCross(sign) && sign.id !== now?.raised;
  /** Each page knows how much room it has beside the line. */
  const pageOf = useCallback((id: string) => <NavFrameContext value={id === second ? frames?.second : frames?.first}>{children(id)}</NavFrameContext>, [children, second, frames]);
  return (
    <div className={classes.filter(Boolean).join(' ')} style={style} ref={refs.box}>
      <NockerlFacetedBackground bare reduced={!animateBackground} />
      <nav className="nk-nl__line" aria-label={ariaLabel} ref={refs.line} {...hears}>
        {now && (
          <>
            <div className="nk-nl__ground" data-part="ground" />
            <svg aria-hidden="true">
              <path className="nk-nl__falls" data-part="falls" />
              <path className="nk-nl__sheet" data-part="sheet" />
            </svg>
            {now.room.isSide ? (
              <NavNames signs={now.seen} isOpen={isOpen} room={now.room} isCrossed={isCrossed} raised={now.raised} />
            ) : (
              <NavList {...now.on} open={open} room={now.room} isOut={hasNames} onGo={go} onClose={now.on.hasCrosses ? close : undefined} />
            )}
            {now.hasAll && (
              <div className="nk-nl__all" data-part="all" inert={!isAll}>
                <NavAll on={now.on} room={now.room} open={open} isAll={isAll} onChoose={choose} onEditGroup={onEditGroup} />
              </div>
            )}
            <svg aria-hidden="true">
              <path className="nk-nl__edge" data-part="edge" />
            </svg>
            {isPulled && !now.room.isSide && <NavInPeak signs={now.seen} />}
            {(now.room.isSide || !liesAbove) && <button type="button" className="nk-nl__strip" style={now.room.isSide ? { width: now.pageAt } : undefined} tabIndex={-1} aria-hidden="true" onClick={toggle} />}
            <button type="button" className="nk-nl__peak" data-part="peak" tabIndex={-1} aria-hidden="true" onClick={toggle} />
            <ul className="nk-nl__signs" style={rowWidth as CSSProperties}>
              {now.seen.map(({ item, gone }) => {
                const { id, kind, stop } = item;
                const leadsToList = kind === 'plus' || (kind === 'dots' && now.room.isSide);
                // With the names beside it, a click on the open one opens what the page says the project is, or puts it away.
                const aboutHere = now.about !== undefined && kind === 'project' && id === open && isOut && !isAll && now.room.isBeside;
                const name = kind === 'logo' ? 'Nockerl, all names' : aboutHere ? `${saidOfSign(item)}, ${now.about!.label}` : saidOfSign(item);
                const expanded = aboutHere ? now.about!.isOpen : kind !== 'project' && kind !== 'place' ? (leadsToList ? isAll : isOut) : undefined;
                return (
                  <li key={id} data-sign={id} data-held={id === heldId ? (hasNames ? 'row' : 'sign') : undefined} inert={gone} onPointerEnter={({ pointerType }) => pointerType === 'mouse' && setPointed(id)} onPointerLeave={() => setPointed(undefined)}>
                    {id === now.raised && <NavRowUp sign={item} isOpen={isOpen(id)} room={now.room} isCrossed={wantsCross(item)} />}
                    <NockerlTooltip text={liesAbove || isOut || isPulled || heldId !== undefined ? undefined : kind === 'logo' ? 'All names' : stop.name} place={now.room.isSide ? besideSign : 'bottom'}>
                      <NavStop
                        sign={item}
                        isOpen={isOpen(id)}
                        onGo={go}
                        tabIndex={isReached(id) ? 0 : -1}
                        aria-label={name}
                        {...(expanded !== undefined && { 'aria-expanded': expanded })}
                      >
                        {/* The peak of the open one is where its mark would be. */}
                        <NavSign sign={item} isOpen={hasPeak(id)} hasRing={hasRing(item, { room: now.room, open, second, isOut, isAll })} isMarkAtStart={hasPeak(id) && now.room.isSide} isLast={kind === 'dots' && !now.room.isSide} />
                      </NavStop>
                    </NockerlTooltip>
                    {now.room.isSide && hasCross(item) && (
                      <span className="nk-nl__cross">
                        <NavClose sign={item} isOpen={isOpen(id)} isShown={isCrossed(item)} onClose={close} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <span className="nk-nl__lets-go" data-part="lets-go" aria-hidden="true">
              Let go to close it
            </span>
            <span className="nk-nl__said" role="status">
              {said}
            </span>
          </>
        )}
      </nav>
      {liesAbove && <div className="nk-nl__beside" onClick={pushBack} />}
      <NavPages open={open} beside={second} wide={frames?.second.width} hasCard={!!now?.hasSecond} isNew={!now} ref={refs.page}>
        {pageOf}
      </NavPages>
      <ComponentStyles name="nav-line" css={NOCKERL_NAV_LINE_STYLES} />
      <ComponentStyles name="nav-names" css={NAV_NAMES_STYLES} />
      <ComponentStyles name="nav-sign" css={NAV_SIGN_STYLES} />
      <ComponentStyles name="nav-close" css={NAV_CLOSE_STYLES} />
      <ComponentStyles name="tooltip" css={NOCKERL_TOOLTIP_STYLES} />
    </div>
  );
}

/** CONTAINER of the pages. OWNS button: the line itself and its peak, which only a mouse needs. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlNavLine;
