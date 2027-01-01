/**
 * NockerlListItem is the Tier-1 list-row primitive. ONE home for the flat-row grammar, the
 * leading status/selection slot, the trailing value/nav/expand affordance, the
 * flash-free hover/press feedback, the focus ring, and the accordion reveal, so a
 * future list-row change is ONE edit, not many. Composes ONLY tokens.
 *
 * Mirrors the canonical Compose `NockerlListItemRow` + `NockerlLeadingStatusMark`
 * (core/ui/NockerlListItem.kt): a row is leading slot -> primary + secondary text
 * -> trailing slot, laid out ON a containing card. The depth lives in the CARD;
 * the rows themselves are FLAT.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - rows are FLAT: no per-row shadow. Depth comes from the card the list sits
 *     on (lit-from-above: neutral shadow + top catch-light, never a glow).
 *   - flash-free feedback: the row fill is STATIC; hover/press animate a neutral
 *     wash + a subtle scale only, never a fill swap.
 *   - a SELECTED row reads via a cyan EDGE bounding the run, cyan ink, and a LEADING cyan check (in the
 *     leading slot, so it never fights the trailing chevron), NOT a glow, NOT a left
 *     rail, and NOT a brand fill swap.
 *   - an EXPANDABLE row is an accordion: the trailing chevron points DOWN at rest and
 *     ROTATES to UP when expanded (never the right-pointing nav chevron), revealing a
 *     sibling body region below via an interpolated height (grid-rows) + opacity.
 *   - leading STATUS marks use status colors (warning / error / info, and gray for success),
 *     never the brand cyan. Cyan is reserved for selection.
 *   - the whole row is ONE tap target with ONE accessible name: a button, or a link that leads
 *     to a page. What stands at its end lies beside that target and above it, so a button there
 *     is a separate one. A row with nothing to press is neither: it only shows something.
 *   - focus is an OUTLINE (focus-visible cyan ring), never a colored shadow.
 */
import { forwardRef, useEffect, useId, useRef } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, MouseEvent, Ref } from 'react';
import { isPlainClick, LINK_AS_BUTTON, type LinkAttributes } from '../asLink.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { cutOff } from '../oneLine.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { linesHigh, useUnfolds } from '../unfolds.js';

export type NockerlListItemStatus = 'success' | 'warning' | 'error' | 'info' | 'idle';

export interface NockerlListItemProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'value' | 'onSelect' | 'onToggle'>, LinkAttributes {
  /**
   * The main text. On one line, and what has no room is cut off, and the browser shows all of it under the mouse. All of it
   * stands there while the row is open, on as many lines as it needs.
   */
  primary: string;
  /** A second line below it, smaller and gray. Words, or a few facts with a sign before each. Nothing that one can click. */
  secondary?: React.ReactNode | undefined;
  /** An icon at the start that says how it is doing. Each one has a shape of its own. A screen reader doesn't hear it, so say it in the words, too. */
  status?: NockerlListItemStatus | undefined;
  /** An icon at the start, for a row that does something, like "Rename". A status or the check takes its place. */
  leadingIcon?: React.ReactNode | undefined;
  /** The main text and the icon in red, for a row that deletes something. */
  danger?: boolean | undefined;
  /** A short text at the end, like a time or a number. */
  value?: string | undefined;
  /**
   * Something at the end, before the arrow: a `NockerlBadge`, or a button of its own, like a `NockerlIconButton` with an x that takes something
   * away. A click on that button does not press the row.
   */
  trailing?: React.ReactNode | undefined;
  /** An arrow to the right at the end, for a row that leads somewhere. */
  chevron?: boolean | undefined;
  /** A click opens the row and shows `details` below it. The arrow at its end points down, and up when it is open. */
  expandable?: boolean | undefined;
  /** Whether an `expandable` row is open. */
  expanded?: boolean | undefined;
  /** Called on a click on an `expandable` row. */
  onToggle?: (() => void) | undefined;
  /** What stands below an `expandable` row when it is open. */
  details?: React.ReactNode | undefined;
  /**
   * The row is chosen: cyan words, a check at the start, and cyan lines to the rows beside it. `false` says that somebody can choose it. A
   * row that only leads somewhere goes without it.
   */
  selected?: boolean | undefined;
  /** Dims the row, and nobody can click it. A button at its end has a `disabled` of its own. */
  disabled?: boolean | undefined;
  /** Where the row leads. It is a real link then, so it opens in a new tab as well. With `onSelect`, a plain click calls that instead, for a router. */
  href?: string | undefined;
  /**
   * Called on a click on the row. Without it and without an `href`, a row only shows something: it is no button, its words can be selected, and
   * its `leadingIcon` is gray. An `expandable` row calls `onToggle` instead.
   */
  onSelect?: (() => void) | undefined;
}

// A color is for what has to catch the eye, so what is fine is gray. Cyan is reserved for selection.
const STATUS_COLOR: Record<NockerlListItemStatus, string> = {
  success: 'var(--color-on-card-muted)',
  warning: 'var(--color-status-warning)',
  error: 'var(--color-status-error)',
  info: 'var(--color-status-info)',
  idle: 'var(--color-dot-idle)',
};

// The leading status mark is an ICON: shape + color dual-coding (design law 6),
// NEVER a bare colored dot. Distinct silhouettes so the state reads without relying on hue alone:
// ring+check (success), alert triangle (warning), x (error, as everywhere for what has failed), ring+i (info), a hollow ring (idle).
// Canonicalized HERE so every consumer that passes `status` gets the dual-coded icon by default. The wrapper path
// (`leadingIcon`) stays available for action-row glyphs. Lucide: circle-check, triangle-alert, x, info.
export const STATUS_ICON: Record<NockerlListItemStatus, React.ReactNode> = {
  success: <NockerlIcon><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.4 2.4 4.6-5" /></NockerlIcon>,
  warning: <NockerlIcon><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17h.01" /></NockerlIcon>,
  error: <NockerlIcon name="x" />,
  info: <NockerlIcon><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></NockerlIcon>,
  idle: <NockerlIcon><circle cx="12" cy="12" r="8" /></NockerlIcon>,
};

/** What takes a click for itself, and a layer that has opened there. */
const CLICKS = 'a, button, input, select, textarea, label, summary, [role="button"], [tabindex], [popover]';
/** The arrow at the end, in pixels. */
const ARROW = 18;

// Rows are FLAT; the card carries the depth. Feedback animates a neutral wash +
// a subtle scale only. The fill never swaps. All values are tokens.
export const NOCKERL_LIST_ITEM_STYLES = `
/* The ROW is flat, with no shadow. All of it is one button or one link, and what an app puts at its end lies beside that, so no button lies in a button.
   Three values come from what holds the list: --nk-li-inset, the room at its sides; --nk-li-reach, how far its ground goes past them; and --nk-li-corner,
   the corners of that ground. The row itself stays square, because the line above it is its border, and that would bend. Without them, a row is as on a card. */
.nk-li {
  box-sizing: border-box;
  position: relative;
  isolation: isolate;
  width: 100%;
  display: flex;
  min-height: calc(var(--space-12) + var(--space-2));   /* 56, clears the 48dp law */
  border-radius: var(--radius-none);
  color: var(--color-on-card);
  transition: transform .12s var(--motion-easing-standard);
}
.nk-li + .nk-li { border-top: var(--space-px) solid var(--color-card-hairline); }  /* hairline, not a shadow */
:where(a, div).nk-li__main { ${LINK_AS_BUTTON} }
.nk-li__main {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin: 0;
  padding: var(--space-3) var(--nk-li-inset, var(--space-4));
  background: transparent;     /* FLAT: no per-row fill or shadow */
  border: 0;
  border-radius: inherit;
  text-align: start;
  color: inherit;
  font: inherit;
}
/* Its ground reaches over the hairline and over what stands at the end. So one can click anywhere, and all of the row lights up. */
:is(button, a).nk-li__main { cursor: pointer; }
:is(button, a).nk-li__main::before { content: ""; position: absolute; z-index: -1; inset: 0 calc(-1 * var(--nk-li-reach, var(--space-0))); border-radius: var(--nk-li-corner, inherit); transition: background-color .12s; }
.nk-li + .nk-li > .nk-li__main::before { top: calc(-1 * var(--space-px)); }
.nk-li__main:not(:disabled):hover::before { background-color: ${UNDER_THE_MOUSE}; }
.nk-li__main:not(:disabled):active::before { background-color: ${PRESSED}; }
.nk-li:has(> :is(button, a).nk-li__main:active:not(:disabled)) { transform: scale(.992); }
.nk-li__main:focus-visible { outline: 0; }
.nk-li__main:focus-visible::before { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: -2px; }
/* SELECTED (LAW 6, reduce-fills): cyan INK plus the leading check the row already carries,
   and a cyan EDGE bounding the run. No wash, so selection never reads as a fill. Hover keeps
   the same neutral highlight every other row uses: unlike the nav row, a list row does not own
   its own edge (the hairline belongs to the row below it), so there is no edge here to
   brighten, and inventing one would be a second selection channel. */
/* The primary line sets its own colour, so the accent has to be applied to it directly
   rather than inherited from the row, exactly as the danger row does below. */
.nk-li--selected { color: var(--color-accent-primary); }
.nk-li--selected .nk-li__primary { color: var(--color-accent-primary); }
/* NESTED-RADIUS CAP: rows are square, so a selected FIRST/LAST row's edge gets
   sliced by a rounded clipping container. Containers opt in via --nk-nest-cap (= container
   radius - inset); default keeps rows square exactly as before. */
.nk-li:nth-child(1 of .nk-li) { border-start-start-radius: var(--nk-nest-cap, var(--radius-none)); border-start-end-radius: var(--nk-nest-cap, var(--radius-none)); }
.nk-li:nth-last-child(1 of .nk-li) { border-end-start-radius: var(--nk-nest-cap, var(--radius-none)); border-end-end-radius: var(--nk-nest-cap, var(--radius-none)); }
/* No left rail (LAW 6): selection reads from the cyan edge, the cyan ink and the leading
   check, never a vertical stripe.
   CONTIGUOUS RUN. Rows are square and full bleed, and the hairline between two rows belongs
   to the LOWER one, so the run's boundary is drawn by promoting exactly two of those shared
   hairlines to cyan: the one where the run opens, and the one where it closes. Interior seams
   go transparent, so three adjacent selected rows read as ONE outlined block rather than three
   stacked edges, which is the same idea a single selected row shows. A run that starts at the
   first row or ends at the last simply takes the container edge as its boundary. */
.nk-li:not(.nk-li--selected) + .nk-li--selected { border-top-color: color-mix(in srgb, var(--color-accent-primary) calc(var(--border-opacity-selection) * 100%), transparent); }
.nk-li--selected + .nk-li:not(.nk-li--selected) { border-top-color: color-mix(in srgb, var(--color-accent-primary) calc(var(--border-opacity-selection) * 100%), transparent); }
.nk-li--selected + .nk-li--selected { border-top-color: transparent; }
/* Inert, but still legible. A button at the end is not off with the row, so it is not dimmed either. */
.nk-li--disabled > :is(.nk-li__main, .nk-li__end:not(:has(${CLICKS}))), .nk-li--disabled > .nk-li__end:has(${CLICKS}) > :not(${CLICKS}, :has(${CLICKS})) { opacity: .55; }
.nk-li + .nk-li--disabled { border-top-color: color-mix(in srgb, var(--color-card-hairline) 55%, transparent); }
.nk-li__main:disabled { cursor: not-allowed; }
/* the leading slot holds the status mark OR the selection check (selection lives here,
   so it never fights the trailing nav/expand chevron for one slot). */
.nk-li__lead { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: var(--space-5); }
.nk-li__avatar {
  width: 28px; height: 28px; border-radius: var(--radius-pill);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--color-card-surface3); color: var(--color-on-card);
  font-size: var(--font-size-12); font-weight: var(--font-weight-label);
}
.nk-li__lead--avatar { width: 28px; }
/* leading ICON (action rows), sized like the row's other glyphs; tints via currentColor. */
.nk-li__ico { display: inline-flex; }
.nk-li__ico svg { display: block; width: 18px; height: 18px; }
/* Nobody can press a row that only shows something, so its sign is as quiet as an arrow. */
.nk-li--shows .nk-li__lead { color: var(--color-on-card-muted); }
/* On a DESTRUCTIVE row the primary text + leading icon go status-error (a delete action). */
.nk-li--danger .nk-li__primary { color: var(--color-on-card-error); }
.nk-li--danger .nk-li__lead { color: var(--color-status-error); }
/* text block */
.nk-li__text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-li__primary { font-size: var(--font-size-14); font-weight: var(--font-weight-label); line-height: var(--font-line-height-20); color: var(--color-on-card);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* An open row shows all of its name, on as many lines as it needs, and a long word breaks rather than reaching out. */
.nk-li--open .nk-li__primary { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
.nk-li__secondary { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* trailing slot */
.nk-li__trail { flex: 0 0 auto; display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-on-card-muted); }
.nk-li__value { font-size: var(--font-size-12); color: var(--color-on-card-muted); }
/* What an app puts there comes behind the value and before the arrow, with the same room as they have. */
.nk-li__end { flex: 0 0 auto; align-self: center; display: inline-flex; align-items: center; gap: var(--space-2); margin-inline-end: var(--nk-li-inset, var(--space-4)); color: var(--color-on-card-muted); }
.nk-li__main:has(+ .nk-li__end) { padding-inline-end: 0; }
.nk-li__main:has(.nk-li__value) + .nk-li__end:not(:empty) { margin-inline-start: var(--space-2); }
/* It lies above the button of the row. A click on a badge is one on the row, and only what one can click takes its own. A layer that opens there does so, too. */
:is(button, a).nk-li__main + .nk-li__end { pointer-events: none; }
:where(.nk-li__end) :where(${CLICKS}) { pointer-events: auto; }
/* An icon button at the end is as quiet as the arrow and stands in its place: below one, their middles are in one line. A finger hits more than one sees. */
span.nk-li__end > :where(.nk-ico--plain) { color: inherit; }
span.nk-li__end > :where(.nk-ico--plain) svg { width: ${ARROW}px; height: ${ARROW}px; }
span.nk-li__end > :where(.nk-ico) { position: relative; }
span.nk-li__end > :where(.nk-ico:last-child) { margin-inline-end: calc((${ARROW}px - var(--nk-ico-size)) / 2); }
span.nk-li__end > :where(.nk-ico)::after { content: ""; position: absolute; inset: min(0px, calc((100% - var(--space-12)) / 2)); }
/* The SELECTION check now lives in the LEADING slot (cyan mark), never the trailing chevron slot. */
.nk-li__check { color: var(--color-accent-primary); display: inline-flex; }
/* NAV chevron: static, right-pointing; for genuinely navigational rows only. */
.nk-li__chev { color: var(--color-on-card-muted); display: inline-flex; }
.nk-li__chev svg, .nk-li__check svg { display: block; width: ${ARROW}px; height: ${ARROW}px; }
/* The EXPAND chevron points DOWN at rest and ROTATES to UP when expanded (the canonical
   tree disclosure pattern, made interpolatable). Reused 1:1 from TreeDemo nk-tree__chev. */
.nk-li__chev--expand { transition: transform .2s var(--motion-easing-standard), color .12s; }
.nk-li__chev--open { transform: rotate(180deg); color: var(--color-on-card); }
/* ── Accordion item: the row + its revealed body are ONE unit; hairlines sit
      between units (not between a row and its own body). ── */
.nk-li-acc { box-sizing: border-box; display: block; }
.nk-li-acc + .nk-li-acc, .nk-li-acc + .nk-li, .nk-li + .nk-li-acc {
  border-top: var(--space-px) solid var(--color-card-hairline);
}
/* The body REGION below the row. The reveal animates INTERPOLATED props only: a
   grid row track (0fr collapsed -> 1fr expanded) + opacity, never a display swap,
   never a fill swap. Matches the canonical nk-acc__panel reveal. The grid outweighs the
   hidden attribute, so visibility keeps what is closed away from the keyboard and a
   screen reader. */
.nk-li__body {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  visibility: hidden;
  transition: grid-template-rows .24s var(--motion-easing-standard), opacity .18s, visibility .24s;
  margin-inline: calc(-1 * var(--nk-li-reach, var(--space-0)));
  border-radius: var(--nk-li-corner, var(--radius-none));
  background: color-mix(in srgb, var(--color-on-card) 3%, transparent);
}
.nk-li__body--open { grid-template-rows: 1fr; opacity: 1; visibility: inherit; }
/* In the inner clip, overflow hides the body until the track opens; min-height:0 lets
   the 0fr track actually collapse the grid child. */
.nk-li__body-inner { overflow: hidden; min-height: 0; }
.nk-li__body-content {
  box-sizing: border-box;
  padding: var(--space-3) calc(var(--nk-li-inset, var(--space-4)) + var(--nk-li-reach, var(--space-0))) var(--space-4);
  font-size: var(--font-size-14); line-height: var(--font-line-height-20);
  color: var(--color-on-card-muted); overflow-wrap: break-word;
}
@media (prefers-reduced-motion: reduce) {
  .nk-li, .nk-li__main::before, .nk-li__chev--expand, .nk-li__body { transition: none; }
}
`;

/** What is cut off, in full. The browser shows it under the mouse, and an own `title` below it. */
function showsAll(row: HTMLElement, title: string | undefined): void {
  const cut = [...row.querySelectorAll('.nk-li__primary, .nk-li__secondary')].filter((words) => cutOff(words)).map((words) => words.textContent);
  const full = [...cut, title].filter(Boolean).join('\n');
  if (full) row.title = full;
  else row.removeAttribute('title');
}

/**
 * A single Nockerl list item, the unit the spec documents. The WHOLE row is ONE button, or a link with an `href`
 * (one accessible name); without anything to press, it only shows something. A leading status mark (status color,
 * never cyan) OR a leading selection check (cyan); primary + optional secondary text; an optional value, then what the
 * app puts at the end, beside the button, and a trailing chevron. The trailing chevron is EITHER a static
 * right-pointing NAV chevron (`chevron`) OR a down/up rotating EXPAND affordance
 * (`expandable`). Selection now lives in the LEADING slot so it never fights the
 * trailing chevron for one place. A selected row reads via a cyan edge, cyan ink and the
 * leading check, never a glow, never a left-rail.
 *
 * `className` and `style` belong to the row, and the ref and everything else to its button or its link.
 */
export const NockerlListItem = forwardRef<HTMLButtonElement, NockerlListItemProps>(function NockerlListItem({
  primary,
  secondary,
  status,
  leadingIcon,
  danger = false,
  value,
  trailing,
  chevron = false,
  expandable = false,
  expanded = false,
  onToggle,
  details,
  selected,
  disabled = false,
  href,
  target,
  rel,
  download,
  onSelect,
  onClick,
  onPointerEnter,
  title,
  className,
  style,
  ...rest
}, ref) {
  const reactId = useId();
  const bodyId = `nk-li-body-${reactId}`;
  const primaryId = `nk-li-primary-${reactId}`;
  const all = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const isLink = href !== undefined && !expandable && !disabled;
  const isButton = !isLink && (expandable || onSelect !== undefined || onClick !== undefined || href !== undefined);

  // An open row shows all of its name, so the row gets higher as its body unfolds. Both are one movement, because neither
  // begins before the other, and the name of a row that fits on one line moves nothing.
  // How high the row is with one line of the name: the rest of it, but no space below the name, and never below what the row
  // is at least.
  const oneLine = (row: HTMLElement): number => {
    const up = name.current;
    const least = parseFloat(getComputedStyle(row).minHeight) || 0;
    return up ? Math.max(linesHigh(row, 1, up), least) : row.offsetHeight;
  };
  const { there, box } = useUnfolds<HTMLDivElement>(expandable && expanded, { can: expandable, closed: oneLine });
  /** The row, which gets higher, and whose parts the effect above looks at. */
  const its = (one: HTMLDivElement | null): void => {
    all.current = one;
    box.current = one;
  };

  // A badge at the end belongs to the name of the row, and a button there has a name of its own. Only the page knows which of the two it is.
  useEffect(() => {
    if (rest['aria-labelledby'] !== undefined) return;
    const [main, end] = [...all.current!.children];
    const isSaid = (one: Element): boolean => !one.matches(`${CLICKS}, .nk-li__chev`) && !one.querySelector(CLICKS);
    const said = !end || !(isLink || isButton) || rest['aria-label'] !== undefined ? [] : isSaid(end) ? [end] : [...end.children].filter(isSaid);
    for (const [i, one] of said.entries()) one.id ||= `${end!.id}-${i}`;
    if (said.length > 0) main!.setAttribute('aria-labelledby', [main!, ...said].map(({ id }) => id).join(' '));
    else main!.removeAttribute('aria-labelledby');
  });

  // An expandable row toggles; a selectable/nav row selects. A link does it with a plain click, and any other one is for the browser.
  const click = (event: MouseEvent<HTMLElement>): void => {
    onClick?.(event as MouseEvent<HTMLButtonElement>);
    if (event.defaultPrevented) return;
    if (expandable) return onToggle?.();
    if (!onSelect || (isLink && !isPlainClick(event))) return;
    if (isLink) event.preventDefault();
    onSelect();
  };
  const props: HTMLAttributes<HTMLElement> = {
    ...rest,
    id: rest.id ?? `nk-li-${reactId}`,
    className: 'nk-li__main',
    title,
    onPointerEnter: (event) => {
      onPointerEnter?.(event as Parameters<typeof onPointerEnter>[0]);
      showsAll(event.currentTarget, title);
    },
  };
  const arrow = expandable ? (
    <span className={`nk-li__chev nk-li__chev--expand${expanded ? ' nk-li__chev--open' : ''}`}>
      <NockerlIcon name="chevronDown" />
    </span>
  ) : (
    chevron && <span className="nk-li__chev"><NockerlIcon name="chevronRight" /></span>
  );
  // A selected row shows the LEADING check; the status mark yields to it.
  const inside = (
    <>
      <span className="nk-li__lead" aria-hidden="true">
        {selected ? (
          <span className="nk-li__check"><NockerlIcon name="check" /></span>
        ) : status ? (
          <span className="nk-li__ico" style={{ color: STATUS_COLOR[status] }}>{STATUS_ICON[status]}</span>
        ) : leadingIcon ? (
          <span className="nk-li__ico">{leadingIcon}</span>
        ) : null}
      </span>
      <span className="nk-li__text">
        <span className="nk-li__primary" id={expandable ? primaryId : undefined} ref={name}>{primary}</span>
        {secondary && <span className="nk-li__secondary">{secondary}</span>}
      </span>
      <span className="nk-li__trail">
        {value && <span className="nk-li__value">{value}</span>}
        {!trailing && arrow}
      </span>
    </>
  );
  const main = isLink ? (
    <a {...props} ref={ref as unknown as Ref<HTMLAnchorElement>} href={href} target={target} rel={rel} download={download} aria-current={selected || rest['aria-current']} onClick={click}>
      {inside}
    </a>
  ) : isButton ? (
    <button
      {...props}
      ref={ref}
      type="button"
      disabled={disabled}
      // Without `selected` nobody can choose the row, so it is a plain button for a screen reader.
      {...(expandable ? { 'aria-expanded': expanded, 'aria-controls': bodyId } : selected !== undefined && { 'aria-pressed': selected })}
      onClick={click}
    >
      {inside}
    </button>
  ) : (
    <div {...props} ref={ref as unknown as Ref<HTMLDivElement>} aria-current={selected || rest['aria-current']}>
      {inside}
    </div>
  );

  const row = (
    <div
      ref={its}
      className={[
        'nk-li',
        isLink || isButton ? '' : 'nk-li--shows',
        selected ? 'nk-li--selected' : '',
        disabled ? 'nk-li--disabled' : '',
        danger ? 'nk-li--danger' : '',
        expandable && there ? 'nk-li--open' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {main}
      {trailing && (
        <span className="nk-li__end" id={`nk-li-end-${reactId}`}>
          {trailing}
          {arrow}
        </span>
      )}
      <ComponentStyles name="list-item" css={NOCKERL_LIST_ITEM_STYLES} />
    </div>
  );

  if (!expandable) return row;

  // Accordion: the row + a sibling body REGION below it, wrapped as ONE unit so
  // hairlines fall between units (not between a row and its own body). The reveal is
  // an interpolated grid-row track (0fr -> 1fr); the region is `hidden` when collapsed
  // so collapsed content stays out of the a11y tree + tab order.
  return (
    <div className="nk-li-acc">
      {row}
      <div
        id={bodyId}
        role="region"
        aria-labelledby={primaryId}
        hidden={!expanded}
        className={`nk-li__body${expanded ? ' nk-li__body--open' : ''}`}
      >
        <div className="nk-li__body-inner">
          <div className="nk-li__body-content">{details}</div>
        </div>
      </div>
    </div>
  );
});

/** CONTAINER: the list-row primitive. Owns its raw <button> or <a>; composes NockerlIcon for
 *  the check/chevron. `details` holds the accordion body (any content). leadingIcon is
 *  glyph ornamentation, not a modeled slot. */
export const compose = {
  slots: { details: { accepts: '*' }, trailing: { accepts: '*' } },
  owns: ['button', 'a'],
} satisfies ComposeContract;

export default NockerlListItem;
