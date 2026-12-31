/**
 * NockerlSessionChipsBar has all sessions of a project in one pill that floats above a chat. Behind the last session stands a plus for a new one, and at
 * the end of the pill what belongs to the whole project, like its tasks and its files.
 *
 * A session that comes grows into the row, and one that goes makes room for the others. With more sessions than have room, they scroll. The open one never leaves: the browser holds it at the edge, and the others go by behind it.
 * useSessionRow.ts knows who waits for an answer out of view, and then a yellow hand stands at that edge.
 */
import { useContext, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { EdgeLabel } from '../behaviors/EdgeLabel.js';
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

export const NOCKERL_SESSION_CHIPS_BAR_STYLES = `
.nk-scb {
  ${IS_SOLID}
  box-sizing: border-box; position: relative; display: flex; align-items: center; width: fit-content; max-width: min(100%, 680px); padding: var(--nk-scb-above) var(--space-2) var(--nk-scb-below); pointer-events: auto;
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
.nk-scb__scroll::-webkit-scrollbar { display: none; }
.nk-scb__row { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); width: max-content; padding: 0 var(--space-2); }
.nk-scb--tools .nk-scb__row { padding-inline-end: var(--space-1); }
/* The open one stays in view. Whoever goes by behind it is not seen at its round ends, and neither is the shadow. Its ground has corners, because Chrome draws
   whatever is sticky as a layer of its own. Where that is full up to every corner, a pixel at its side that it covers only by half gets the color of the
   session, and at a zoom of 1.5 that was a line beside it. */
.nk-scb__row > .nk-cchip--on { position: sticky; z-index: 1; inset-inline: var(--space-2); }
.nk-scb--tools .nk-scb__row > .nk-cchip--on { inset-inline-end: var(--space-1); }
.nk-scb__row > .nk-cchip--on::before { content: ""; position: absolute; z-index: -1; inset-block: calc(-1 * var(--space-1)); inset-inline: ${outTo('start')} ${outTo('end')}; border-radius: var(--space-px); background: var(--color-chrome-surface); }
/* Somebody waits further on. */
.nk-scb__waits { all: unset; position: absolute; z-index: 1; top: 0; bottom: 0; box-sizing: border-box; display: flex; align-items: center; width: var(--space-10); padding: 0 calc(var(--space-1) + var(--space-0-5)); border-radius: var(--radius-pill); color: var(--color-status-warning); cursor: pointer; }
.nk-scb__waits--start { inset-inline-start: var(--nk-scb-held-start, 0px); }
.nk-scb__waits--end { inset-inline-end: var(--nk-scb-held-end, 0px); justify-content: flex-end; }
.nk-scb__waits svg { display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-scb__waits:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-scb__tools { flex: 0 0 auto; display: flex; align-items: center; }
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
@media (prefers-reduced-motion: reduce) { .nk-scb, .nk-scb__scroll { scroll-behavior: auto; transition: none; } }
/* A phone: the pill is as wide as it can be, tools are only signs, and nothing stands in the lower edge as long as there is enough of the budget. */
@media (width < 600px) {
  .nk-scb { width: 100%; }
  .nk-scb__sessions { flex: 1 1 0; }
  .nk-scb__row { gap: calc(var(--space-1) + var(--space-0-5)); }
  .nk-scb__row .nk-cchip__body { padding-left: calc(var(--space-2) + var(--space-px)); padding-right: calc(var(--space-2) + var(--space-0-5)); }
  .nk-scb__row .nk-cchip__label { gap: calc(var(--space-1) + var(--space-0-5)); }
  .nk-scb__rule { margin-inline: calc(var(--space-1) + var(--space-0-5)) var(--space-px); }
  .nk-scb__tool { justify-content: center; width: var(--space-10); padding: 0; }
  .nk-scb__tool > :is(.nk-scb__word, .nk-scb__count) { display: none; }
  .nk-scb--enough { margin-bottom: 0; --nk-scb-below: var(--space-2); }
  .nk-scb--enough > .nk-edge--lower { display: none; }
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
  /** More chips behind the ones of `sessions`, each a `NockerlSessionChip` of its own. For them, no hand can say that one waits out of view. */
  children?: ReactNode;
  /** What the row is, for a screen reader. */
  ariaLabel?: string | undefined;
  /** A class for the pill. */
  className?: string | undefined;
  /** Its style, like where it stands above the chat. */
  style?: CSSProperties | undefined;
}

export function NockerlSessionChipsBar({ sessions = NOBODY, open, onOpen, title, onTitle, onAdd, addLabel = 'New session', onHold, tools = NOTHING, tool, onTool, children, ariaLabel = 'Sessions', className, style }: NockerlSessionChipsBarProps) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useComesAndGoes(sessions, { elements: () => box.current?.firstElementChild?.children, across: true });
  const { waits, bringsToMiddle } = useSessionRow(box, seen, open, children);
  const its = useRef<HTMLSpanElement>(null);
  const seenTools = useComesAndGoes(useMemo(() => (tools.length > 0 ? [RULE, ...tools] : NOTHING), [tools]), { elements: () => its.current?.children, across: true });
  const frame = useContext(NavFrameContext);
  const isBeside = !!frame?.hasNames;
  const runsOn = sessions.find(({ id }) => id === open)?.runsOn;
  const warning = runsOn && warningOf(runsOn);
  const classes = ['nk-scb', title && (isBeside ? 'nk-scb--named-beside' : 'nk-scb--named'), runsOn && 'nk-scb--runs', runsOn && !warning && 'nk-scb--enough', seenTools.length > 0 && 'nk-scb--tools', className];
  const waiting = waits && seen[waits.at]?.item;
  return (
    <div className={classes.filter(Boolean).join(' ')} style={style} role="group" aria-label={ariaLabel}>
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
            {onAdd && <NockerlIconButton variant="filled-circle" accent="var(--color-session-chip-active)" icon={<NockerlIcon name="plus" />} label={addLabel} size={40} onClick={() => onAdd()} />}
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
      {runsOn && (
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

/** CONTAINER of the chips. OWNS button: the hand at the edge, and a tool, which has the shape of the pill that it stands in. */
export const compose = { slots: { default: { accepts: ['NockerlSessionChip'] } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlSessionChipsBar;
