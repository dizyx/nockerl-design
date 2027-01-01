/**
 * NockerlSessionChipsBar has all sessions of a project in one pill that floats above a chat. Behind the last session stands a plus for a new one, and at
 * the end of the pill what belongs to the whole project, like its tasks and its files. When `panel` is given, the pill opens downward with a thin divider
 * line whose small peak points at the session the panel is about.
 *
 * A session that comes grows into the row, and one that goes makes room for the others. With more sessions than have room, they scroll. The open one never leaves: the browser holds it at the edge, and the others go by behind it.
 * useSessionRow.ts knows who waits for an answer out of view, and then a yellow hand stands at that edge.
 */
import { useContext, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { EdgeLabel } from '../behaviors/EdgeLabel.js';
import { useSessionPanelFrame } from '../behaviors/useSessionPanelFrame.js';
import { useSessionRow } from '../behaviors/useSessionRow.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { useComesAndGoes } from '../comesAndGoes.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { NavFrameContext } from '../navFrame.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { SIGNS } from '../primitives/SignChip.js';
import { CORNER_OPEN, LINE_HEIGHT, PANEL_MAX_WIDTH, PANEL_WIDE } from '../sessionPanelMovement.js';
import { warningOf, type NockerlSession, type NockerlSessionState, type NockerlTool } from '../sessions.js';
import { NockerlSessionChip, type NockerlSessionChipDot } from './SessionChip.js';

const DOT: Record<NockerlSessionState, NockerlSessionChipDot> = { asks: 'attention', failed: 'failed', works: 'streaming', new: 'unread', rests: 'idle' };
const TONE = { low: 'var(--color-status-warning)', empty: 'var(--color-status-error)' };
const NOBODY: readonly NockerlSession[] = [];
const NOTHING: readonly NockerlTool[] = [];
/** The thin line in front of the tools comes and goes with them. */
const RULE: NockerlTool = { id: 'nockerl:rule', label: '', icon: undefined };

/** How far a label reaches out of the pill, and how much of it is free inside where one hangs into it. */
const LABEL_OUT = 'calc(var(--space-3) - var(--space-px))';
const LABEL_IN = 'calc(var(--space-3) + var(--space-0-5))';
/** A hand makes the row fade further. The first part of that is all gone, because the hand stands there. */
const behindHand = (end: string): string => `max(0px, var(--nk-scb-fades-${end}, 0px) - var(--space-10))`;
/** What the ground of the open one covers beside it, out to the edge where it is held. */
const outTo = (end: string): string => `calc(-1 * min(var(--nk-scb-held-${end}, 0px), var(--space-2)))`;
/** Closed pill max width from 600 on. */
const PILL_MAX_WIDTH = 680;

export const NOCKERL_SESSION_CHIPS_BAR_STYLES = `
.nk-scb {
  ${IS_SOLID}
  box-sizing: border-box; position: relative; display: flex; align-items: center; width: fit-content; max-width: min(100%, ${PILL_MAX_WIDTH}px); padding: var(--nk-scb-above) var(--space-2) var(--nk-scb-below); pointer-events: auto;
  --nk-scb-above: var(--space-2); --nk-scb-below: var(--space-2);
  /* Somebody pulls the line of the app down to another project, and this one belongs to the open one. */
  opacity: calc(1 - var(--nk-nl-gone, 0));
  border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: var(--radius-pill);
  background: var(--color-chrome-surface); color: var(--color-on-chrome);
  box-shadow: ${dropShadow('level3')}, inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
/* A label lies on the edge, so half of it stands out of the pill, and the other half needs room in it. */
.nk-scb, .nk-scb__scroll { transition: padding var(--motion-duration-base) var(--motion-easing-standard), margin var(--motion-duration-base) var(--motion-easing-standard); }
.nk-scb--named { margin-top: ${LABEL_OUT}; --nk-scb-above: ${LABEL_IN}; }
/* Its name stands beside the page, so nothing hangs into it. Its edge stays where it is. */
.nk-scb--named-beside { margin-top: ${LABEL_OUT}; }
.nk-scb--runs { margin-bottom: ${LABEL_OUT}; --nk-scb-below: ${LABEL_IN}; }
/* Open with a panel: same edge, ground and shadow, corner 28, width up to 860, sessions + tools at the left end. */
.nk-scb--panel {
  display: grid; grid-template-columns: minmax(0, 1fr); align-items: center;
  width: min(100%, ${PANEL_MAX_WIDTH}px); max-width: min(100%, ${PANEL_MAX_WIDTH}px);
  padding: var(--nk-scb-above) var(--space-2) 0;
  border-radius: ${CORNER_OPEN}px;
}
.nk-scb--panel.nk-scb--tools { grid-template-columns: minmax(0, max-content) auto; }
.nk-scb--panel > .nk-scb__sessions, .nk-scb--panel > .nk-scb__tools { margin-bottom: var(--space-2); }
/* The sessions reach to the edge of the pill and have its round end, so that nothing in them ever covers the edge. */
.nk-scb__sessions { position: relative; box-sizing: border-box; display: flex; min-width: 0; margin: 0 calc(-1 * var(--space-2)); }
.nk-scb--tools > .nk-scb__sessions { margin-inline-end: calc(-1 * var(--space-1)); }
/* What goes on fades. */
.nk-scb__scroll {
  --nk-scb-from: var(--nk-scb-held-start, 0px); --nk-scb-to: calc(100% - var(--nk-scb-held-end, 0px)); --nk-scb-way: 90deg;
  box-sizing: border-box; flex: 1 1 auto; min-width: 0; margin: calc(-1 * var(--nk-scb-above)) 0 calc(-1 * var(--nk-scb-below)); padding: var(--nk-scb-above) 0 var(--nk-scb-below); border-radius: var(--radius-pill); overflow-x: auto; overscroll-behavior-x: contain; scroll-behavior: smooth; scrollbar-width: none;
  scroll-padding-inline: calc(var(--nk-scb-held-start, 0px) + var(--space-8)) calc(var(--nk-scb-held-end, 0px) + var(--space-8));
  mask-image: linear-gradient(var(--nk-scb-way), #000 var(--nk-scb-from), transparent var(--nk-scb-from), transparent calc(var(--nk-scb-from) + ${behindHand('start')}), #000 calc(var(--nk-scb-from) + var(--nk-scb-fades-start, 0px)),
    #000 calc(var(--nk-scb-to) - var(--nk-scb-fades-end, 0px)), transparent calc(var(--nk-scb-to) - ${behindHand('end')}), transparent var(--nk-scb-to), #000 var(--nk-scb-to));
}
.nk-scb__scroll:dir(rtl) { --nk-scb-way: -90deg; }
.nk-scb--tools .nk-scb__scroll { border-start-end-radius: 0; border-end-end-radius: 0; }
.nk-scb--panel .nk-scb__scroll { border-start-start-radius: ${CORNER_OPEN - 1}px; border-start-end-radius: ${CORNER_OPEN - 1}px; border-end-start-radius: 0; border-end-end-radius: 0; }
.nk-scb--panel.nk-scb--tools .nk-scb__scroll { border-start-end-radius: 0; }
.nk-scb__scroll::-webkit-scrollbar { display: none; }
.nk-scb__row { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); width: max-content; padding: 0 var(--space-2); }
.nk-scb--tools .nk-scb__row { padding-inline-end: var(--space-1); }
/* The open one stays in view. Whoever goes by behind it is not seen at its round ends, and neither is the shadow. Its ground has corners, because Chrome draws
   whatever is sticky as a layer of its own. Where that is full up to every corner, a pixel at its side that it covers only by half gets the color of the
   session, and at a zoom of 1.5 that was a line beside it. */
.nk-scb__row > .nk-cchip--on { position: sticky; z-index: 1; inset-inline: var(--space-2); }
.nk-scb--tools .nk-scb__row > .nk-cchip--on { inset-inline-end: var(--space-1); }
.nk-scb--panel .nk-scb__row > .nk-cchip--on { inset-inline-end: calc(var(--space-2) + var(--space-10) + var(--space-2)); }
.nk-scb--panel.nk-scb--tools .nk-scb__row > .nk-cchip--on { inset-inline-end: calc(var(--space-1) + var(--space-10) + var(--space-2)); }
.nk-scb__row > .nk-cchip--on::before { content: ""; position: absolute; z-index: -1; inset-block: calc(-1 * var(--space-1)); inset-inline: ${outTo('start')} ${outTo('end')}; border-radius: var(--space-px); background: var(--color-chrome-surface); }
/* While the panel is open, the plus turns 45 deg into an x and stays held at the end of the row, with a solid rectangular ground behind its round ends. */
.nk-scb__add-wrap {
  position: sticky; z-index: 2; inset-inline-end: var(--space-2);
  flex: 0 0 auto; display: flex; align-items: center;
}
.nk-scb--tools .nk-scb__add-wrap { inset-inline-end: var(--space-1); }
.nk-scb__add-wrap::before {
  content: ""; position: absolute; z-index: -1;
  inset-block: calc(-1 * var(--space-1));
  inset-inline: calc(-1 * var(--space-1)) calc(-1 * var(--space-2));
  border-radius: var(--space-px);
  background: var(--color-chrome-surface);
}
.nk-scb .nk-scb__add--open > span { transform: rotate(45deg); }
/* Somebody waits further on. */
.nk-scb__waits { all: unset; position: absolute; z-index: 1; top: 0; bottom: 0; box-sizing: border-box; display: flex; align-items: center; width: var(--space-10); padding: 0 calc(var(--space-1) + var(--space-0-5)); border-radius: var(--radius-pill); color: var(--color-status-warning); cursor: pointer; }
.nk-scb__waits--start { inset-inline-start: var(--nk-scb-held-start, 0px); }
.nk-scb__waits--end { inset-inline-end: var(--nk-scb-held-end, 0px); justify-content: flex-end; }
.nk-scb__waits svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-scb__waits:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-scb__tools { box-sizing: border-box; flex: 0 0 auto; display: flex; align-items: center; }
.nk-scb__rule { flex: 0 0 auto; width: var(--space-px); height: var(--space-6); margin-inline: var(--space-2) var(--space-0-5); background: var(--color-divider); }
.nk-scb__tool { all: unset; box-sizing: border-box; flex: 0 0 auto; display: flex; align-items: center; gap: var(--space-2); height: var(--space-10); padding: 0 calc(var(--space-3) - var(--space-px));
  border: var(--border-width-selection) solid transparent; border-radius: var(--radius-pill); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); white-space: nowrap; cursor: pointer; }
.nk-scb__tool:hover { background: color-mix(in srgb, var(--color-on-chrome) 6%, transparent); }
.nk-scb__tool:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-scb__tool svg { display: block; width: var(--icon-xl); height: var(--icon-xl); }
.nk-scb__count { color: var(--color-on-chrome-muted); }
/* The open one has an outline, as whatever is chosen. */
.nk-scb__tool[aria-pressed="true"] { border-color: color-mix(in srgb, var(--color-accent-primary) 45%, transparent); }
.nk-scb__tool[aria-pressed="true"], .nk-scb__tool[aria-pressed="true"] .nk-scb__count { color: var(--color-accent-primary); }
/* The panel area below the row: divider line with peak, then the panel content. */
.nk-scb__panel-frame {
  container: nk-scb-panel / inline-size;
  box-sizing: border-box;
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin-inline: calc(-1 * var(--space-2));
  border-radius: 0 0 ${CORNER_OPEN - 1}px ${CORNER_OPEN - 1}px;
  overflow: hidden;
}
.nk-scb__line-wrap {
  box-sizing: border-box;
  flex: 0 0 auto;
  padding: var(--space-0-5) calc(var(--space-3) + var(--space-0-5)) 0;
}
.nk-scb__line {
  display: block;
  width: 100%;
  height: ${LINE_HEIGHT}px;
  overflow: visible;
}
.nk-scb__line path {
  fill: none;
  stroke: var(--color-divider);
  stroke-width: var(--space-px);
}
.nk-scb__panel-content {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
@container nk-scb-panel (width >= ${PANEL_WIDE}px) {
  .nk-scb__line-wrap { padding-inline: var(--space-5); }
}
@media (prefers-reduced-motion: reduce) { .nk-scb, .nk-scb__scroll { scroll-behavior: auto; transition: none; } }
/* A phone: the pill is as wide as it can be, and tools are only signs. */
@media (width < ${PANEL_WIDE}px) {
  .nk-scb { width: 100%; }
  .nk-scb--panel.nk-scb--tools { grid-template-columns: minmax(0, 1fr) auto; }
  .nk-scb__sessions { flex: 1 1 0; }
  .nk-scb__row { gap: calc(var(--space-1) + var(--space-0-5)); }
  .nk-scb--panel .nk-scb__row > .nk-cchip--on { inset-inline-end: calc(var(--space-2) + var(--space-10) + var(--space-1) + var(--space-0-5)); }
  .nk-scb--panel.nk-scb--tools .nk-scb__row > .nk-cchip--on { inset-inline-end: calc(var(--space-1) + var(--space-10) + var(--space-1) + var(--space-0-5)); }
  .nk-scb__row .nk-cchip__body { padding-left: calc(var(--space-2) + var(--space-px)); padding-right: calc(var(--space-2) + var(--space-0-5)); }
  .nk-scb__row .nk-cchip__label { gap: calc(var(--space-1) + var(--space-0-5)); }
  .nk-scb__rule { margin-inline: calc(var(--space-1) + var(--space-0-5)) var(--space-px); }
  .nk-scb__tool { justify-content: center; width: var(--space-10); padding: 0; }
  .nk-scb__tool > :is(.nk-scb__word, .nk-scb__count) { display: none; }
}
`;

export interface NockerlSessionChipsBarProps {
  /** All sessions of the project, in the order in which they stand there. */
  sessions?: readonly NockerlSession[] | undefined;
  /** The `id` of the open one. It always stays in view, also when the others scroll. */
  open?: string | undefined;
  /** Somebody goes to a session, with its `id`. Also to the open one. A click that opens a new tab stays with the browser. */
  onOpen?: ((id: string) => void) | undefined;
  /** The name of the project. It stands in the upper edge of the pill, unless all names of a `NockerlNavLine` stand beside the page. */
  title?: string | undefined;
  /** A click on that name. Without it, it brings all names of the `NockerlNavLine` around it. Where there is none, it only says something. */
  onTitle?: (() => void) | undefined;
  /** The plus behind the last session, for a new one. Without it, there is none. */
  onAdd?: (() => void) | undefined;
  /** What that button does, for a screen reader. */
  addLabel?: string | undefined;
  /** What can be done with a session, with its `id`: a long press on it, the right button of the mouse, the menu key, or a click on what the open one runs on. */
  onHold?: ((id: string) => void) | undefined;
  /** What belongs to the whole project, like its tasks and its files. They stand at the end of the pill and don't scroll. In a window below 600 only their signs are there. */
  tools?: readonly NockerlTool[] | undefined;
  /** The `id` of the one of them that is open. */
  tool?: string | undefined;
  /** A click on one of them, also on the open one. */
  onTool?: ((id: string) => void) | undefined;
  /** What opens below the row, like a `NockerlSessionPanel`. While it is given, the pill is open. */
  panel?: ReactNode;
  /** The `id` of the session the panel is about, or `'new'` for the plus. The peak in the divider line points there. */
  panelAbout?: string | undefined;
  /** Called when the panel is closed with the x button or Escape. The app removes `panel`. */
  onPanelClose?: (() => void) | undefined;
  /** Space left free below the open panel in the window, for the message box. Defaults to 96. */
  panelFreeBelow?: number | undefined;
  /** More chips behind the ones of `sessions`, each a `NockerlSessionChip` of its own. For them, no hand can say that one waits out of view. */
  children?: ReactNode;
  /** What the row is, for a screen reader. */
  ariaLabel?: string | undefined;
  /** A class for the pill. */
  className?: string | undefined;
  /** Its style, like where it stands above the chat. */
  style?: CSSProperties | undefined;
}

export function NockerlSessionChipsBar({
  sessions = NOBODY,
  open,
  onOpen,
  title,
  onTitle,
  onAdd,
  addLabel = 'New session',
  onHold,
  tools = NOTHING,
  tool,
  onTool,
  panel,
  panelAbout,
  onPanelClose,
  panelFreeBelow,
  children,
  ariaLabel = 'Sessions',
  className,
  style,
}: NockerlSessionChipsBarProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const its = useRef<HTMLSpanElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const lineWrapRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGSVGElement>(null);
  const peakPathRef = useRef<SVGPathElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const seen = useComesAndGoes(sessions, { elements: () => box.current?.firstElementChild?.children, across: true });
  const hasPanelProp = panel !== undefined && panel !== null && panel !== false;
  const { waits, bringsToMiddle, bringsIntoView } = useSessionRow(box, seen, open, children, hasPanelProp);
  const { hasPanel, isThere, shownPanel, onRootKeyDown } = useSessionPanelFrame({
    rootRef,
    scrollRef: box,
    toolsRef: its,
    addRef,
    frameRef,
    lineWrapRef,
    lineRef,
    peakPathRef,
    contentRef,
    seen,
    panel,
    panelAbout,
    onPanelClose,
    panelFreeBelow,
    bringsIntoView,
  });

  const seenTools = useComesAndGoes(useMemo(() => (tools.length > 0 ? [RULE, ...tools] : NOTHING), [tools]), { elements: () => its.current?.children, across: true });
  const frame = useContext(NavFrameContext);
  const isBeside = !!frame?.hasNames;
  const runsOn = sessions.find(({ id }) => id === open)?.runsOn;
  const warning = runsOn && warningOf(runsOn);
  const showRunsOn = !!runsOn && !isThere;
  const classes = [
    'nk-scb',
    title && (isBeside ? 'nk-scb--named-beside' : 'nk-scb--named'),
    showRunsOn && 'nk-scb--runs',
    seenTools.length > 0 && 'nk-scb--tools',
    isThere && 'nk-scb--panel',
    className,
  ];
  const waiting = waits && seen[waits.at]?.item;
  const showAddOrClose = Boolean(onAdd) || isThere;

  return (
    <div ref={rootRef} className={classes.filter(Boolean).join(' ')} style={style} role="group" aria-label={ariaLabel} onKeyDown={isThere ? onRootKeyDown : undefined}>
      {title && (
        <EdgeLabel edge="upper" onClick={onTitle ?? frame?.toggleNames} isAway={isBeside}>
          {title}
        </EdgeLabel>
      )}
      <div className="nk-scb__sessions">
        <div className="nk-scb__scroll" ref={box}>
          <div className="nk-scb__row">
            {seen.map(({ item: { id, name, state = 'rests', context, subagents, href } }) => (
              <NockerlSessionChip
                key={id}
                active={id === open}
                dot={DOT[state]}
                name={name}
                subagents={subagents}
                ratio={context ?? null}
                href={href}
                onSelect={onOpen && (() => onOpen(id))}
                onHold={onHold && (() => onHold(id))}
              />
            ))}
            {children}
            {showAddOrClose &&
              (isThere ? (
                <span className="nk-scb__add-wrap">
                  <NockerlIconButton
                    ref={addRef}
                    className={hasPanel ? 'nk-scb__add nk-scb__add--open' : 'nk-scb__add'}
                    variant="filled-circle"
                    accent="var(--color-session-chip-active)"
                    icon={<NockerlIcon name="plus" />}
                    label={hasPanel ? 'Close' : addLabel}
                    size={40}
                    onClick={hasPanel ? () => onPanelClose?.() : onAdd ? () => onAdd() : undefined}
                  />
                </span>
              ) : (
                <NockerlIconButton
                  ref={addRef}
                  variant="filled-circle"
                  accent="var(--color-session-chip-active)"
                  icon={<NockerlIcon name="plus" />}
                  label={addLabel}
                  size={40}
                  onClick={() => onAdd!()}
                />
              ))}
          </div>
        </div>
        {waiting && (
          <button type="button" className={`nk-scb__waits nk-scb__waits--${waits.end}`} aria-label={`${waiting.name} waits for an answer`} onClick={() => bringsToMiddle(waits.at)}>
            {SIGNS.hand}
          </button>
        )}
      </div>
      {seenTools.length > 0 && (
        <span className="nk-scb__tools" ref={its}>
          {seenTools.map(({ item, gone }) => {
            if (item === RULE) return <span key={item.id} className="nk-scb__rule" />;
            const { id, label, icon, count = 0 } = item;
            return (
              <button key={id} type="button" className="nk-scb__tool" data-tool={id} aria-pressed={id === tool} aria-label={count > 0 ? `${label}, ${count}` : label} inert={gone} onClick={() => onTool?.(id)}>
                {icon}
                <span className="nk-scb__word">{label}</span>
                {count > 0 && <span className="nk-scb__count">{count}</span>}
              </button>
            );
          })}
        </span>
      )}
      {isThere && (
        <div ref={frameRef} className="nk-scb__panel-frame">
          <div ref={lineWrapRef} className="nk-scb__line-wrap">
            <svg ref={lineRef} className="nk-scb__line" height={LINE_HEIGHT} aria-hidden="true">
              <path ref={peakPathRef} />
            </svg>
          </div>
          <div ref={contentRef} className="nk-scb__panel-content" inert={!hasPanel}>
            {shownPanel}
          </div>
        </div>
      )}
      {showRunsOn && (
        <EdgeLabel edge="lower" quiet sign={runsOn.icon} tone={warning && TONE[warning.tone]} onClick={onHold && open !== undefined ? () => onHold(open) : undefined}>
          {[runsOn.model, runsOn.account].filter(Boolean).join(' · ')}
          {warning && (
            <>
              {' · '}
              <b>{warning.words}</b>
            </>
          )}
        </EdgeLabel>
      )}
      <ComponentStyles name="session-chips-bar" css={NOCKERL_SESSION_CHIPS_BAR_STYLES} />
    </div>
  );
}

/** CONTAINER of the chips and optional session panel. OWNS button: the hand at the edge, and a tool, which has the shape of the pill that it stands in. */
export const compose = {
  slots: { default: { accepts: ['NockerlSessionChip'] }, panel: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlSessionChipsBar;
