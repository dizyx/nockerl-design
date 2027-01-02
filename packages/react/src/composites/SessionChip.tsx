/**
 * NockerlSessionChip is a session as a small pill: what it does, its name, how many subagents run for it, and below that a line that says how full its
 * context is.
 */
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { LINK_AS_BUTTON } from '../asLink.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { saidOfSession, type NockerlHarness } from '../sessions.js';

/** Cyan, yellow from 0.6 on, and red from 0.85 on, when there is hardly any room left. */
export function contextLineColor(ratio: number): string {
  if (ratio >= 0.85) return 'var(--color-status-error)';
  if (ratio >= 0.6) return 'var(--color-status-warning)';
  return 'var(--color-accent-primary)';
}

/** What a session does. When it is several of these at once, the first one counts. */
export type NockerlSessionChipDot = 'attention' | 'failed' | 'streaming' | 'unread' | 'active' | 'idle';

const RESTS = <span className="nk-cchip__dot" />;
/** The sign of each in front of the name, and the same in words, because nobody hears a sign. */
const DOES: Record<NockerlSessionChipDot, { sign: ReactNode; said?: string | undefined }> = {
  attention: { sign: <span className="nk-cchip__asks">{SIGNS.hand}</span>, said: 'waits for an answer' },
  failed: { sign: <span className="nk-cchip__failed">{SIGNS.x}</span>, said: 'failed' },
  streaming: { sign: <NockerlSpinner size="xs" track />, said: 'works' },
  unread: { sign: <span className="nk-cchip__dot nk-cchip__dot--new" />, said: 'something new' },
  active: { sign: RESTS },
  idle: { sign: RESTS },
};

export const NOCKERL_SESSION_CHIP_STYLES = `
.nk-cchip { flex: 0 0 auto; display: flex; background: transparent; border: 0; padding: 0; color: inherit; font-family: var(--font-family-sans); border-radius: var(--radius-pill); }
:where(a).nk-cchip { ${LINK_AS_BUTTON} }
:is(a, button).nk-cchip { cursor: pointer; }
:is(a, button).nk-cchip:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* 40 high with its edge: a row of words, and the line inside of the pill, so that it belongs to it. */
.nk-cchip__body {
  box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; gap: var(--space-1);
  min-height: var(--space-10); padding: calc(var(--space-2) - var(--space-px)) calc(var(--space-3) - var(--space-px));
  border: var(--space-px) solid var(--color-chrome-hairline); border-radius: var(--radius-pill);
  font-size: var(--font-size-12); font-weight: var(--font-weight-label); line-height: var(--font-line-height-16); white-space: nowrap;
  box-shadow: ${dropShadow('level1')}, inset 0 var(--space-px) 0 var(--color-surface-highlight);
  transition: transform .14s var(--motion-easing-standard), filter .14s, box-shadow .14s;
}
.nk-cchip__label { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.nk-cchip__name { flex: 0 1 auto; min-width: 0; max-width: 130px; overflow: hidden; text-overflow: ellipsis; }
/* What it does always has the same room, so that its name stays where it is when that changes. */
.nk-cchip__does { flex: 0 0 auto; display: grid; place-items: center; width: var(--icon-sm); height: var(--icon-sm); }
.nk-cchip__does svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
/* A logo has a little more room, and the row is not higher for it. */
.nk-cchip__does--harness { position: relative; width: var(--icon-xl); height: var(--icon-xl); margin-block: calc(-1 * (var(--space-1) - var(--space-px))); }
.nk-cchip__does--harness > * { grid-area: 1 / 1; }
.nk-cchip__logo { display: grid; place-items: center; width: var(--icon-sm); height: var(--icon-sm); }
.nk-cchip__does--harness .nk-cchip__logo > * { max-width: 100%; max-height: 100%; }
.nk-cchip__does--harness .nk-cchip__logo :is(svg, img) { display: block; width: 100%; height: 100%; object-fit: contain; }
.nk-cchip__does--works .nk-cchip__logo { width: calc(var(--space-3) - var(--space-px)); height: calc(var(--space-3) - var(--space-px)); }
.nk-cchip__does--works .nk-spin, .nk-cchip__does--works .nk-spin svg { width: var(--icon-xl); height: var(--icon-xl); }
.nk-cchip__does--new .nk-cchip__dot--new { position: absolute; inset-inline-end: calc(-1 * var(--space-0-5)); top: 0; }
.nk-cchip__asks { color: var(--color-status-warning); }
.nk-cchip__failed { color: var(--color-status-error); }
.nk-cchip__dot { width: var(--space-2); height: var(--space-2); border-radius: var(--radius-pill); background: var(--color-dot-idle); }
.nk-cchip__dot--new { background: var(--color-dot-unread); }
.nk-cchip__engine, .nk-cchip__mark, .nk-cchip__subagents { display: inline-flex; align-items: center; flex: 0 0 auto; }
.nk-cchip__engine svg, .nk-cchip__mark svg, .nk-cchip__subagents svg { display: block; width: 13px; height: 13px; }
.nk-cchip__mark, .nk-cchip__subagents { color: var(--color-accent-primary); }
.nk-cchip__subagents { gap: calc(var(--space-0-5) + var(--space-px)); }
.nk-cchip__line { height: var(--space-1); border-radius: var(--radius-pill); background: var(--color-canvas-edge); overflow: hidden; }
.nk-cchip__line-fill { display: block; height: 100%; border-radius: var(--radius-pill); }
/* Nobody knows how full it is. */
.nk-cchip__line--empty { opacity: .6; }

.nk-cchip--static .nk-cchip__body { background: var(--color-chrome-surface); color: var(--color-on-chrome); }
.nk-cchip--off .nk-cchip__body { background: var(--color-card-surface1); color: color-mix(in srgb, var(--color-on-card) 78%, transparent); }
.nk-cchip--off:hover .nk-cchip__body { filter: brightness(1.1); transform: translateY(-1px); }
.nk-cchip--off:active .nk-cchip__body { transform: scale(.97); filter: brightness(.96); }
/* The open one lies a little higher, on a cyan ground. */
.nk-cchip--on .nk-cchip__body {
  background: color-mix(in srgb, var(--color-accent-primary) 18%, var(--color-card-surface2)); color: var(--color-on-card);
  border: var(--border-width-selection) solid color-mix(in srgb, var(--color-accent-primary) 45%, transparent);
  box-shadow: ${dropShadow('level2')}, inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
.nk-cchip--on:hover .nk-cchip__body { filter: brightness(1.06); transform: translateY(-1px); }
.nk-cchip--on:active .nk-cchip__body { transform: scale(.97); filter: brightness(.92); }
@media (prefers-reduced-motion: reduce) { .nk-cchip__body { transition: none; } }
`;

export interface NockerlSessionChipProps {
  /** Whether it is the open session. Then it has a cyan ground and lies a little higher. */
  active: boolean;
  /**
   * What it does, as a sign in front of its name: `attention` is a yellow hand, `failed` a red sign, `streaming` a thin ring that turns, `unread` a cyan
   * dot, and `active` and `idle` are a gray one.
   */
  dot: NockerlSessionChipDot;
  /**
   * The program that runs the session. Its logo is the sign of the session then: a ring turns around it while the session works, a dot at its corner says that
   * something is new, and the yellow hand and the red x take its place.
   */
  harness?: NockerlHarness | undefined;
  /** Another sign in front of its name, like for where it runs. */
  engineGlyph?: ReactNode;
  /** Its name. What has no room is cut off. */
  name: string;
  /** How many subagents run for it. */
  subagents?: number | undefined;
  /** A sign behind the name, like a check. Only the open session shows it. */
  mark?: ReactNode;
  /**
   * How full its context is, between 0 and 1. The line below the name is cyan at first, yellow from 0.6 and red from 0.85. `null` leaves it empty,
   * for a session that does not say it.
   */
  ratio: number | null;
  /** Called when somebody clicks it. For a link, only for a plain click, and then the app opens the page. A new tab stays with the browser. */
  onSelect?: (() => void) | undefined;
  /** Called for a long press, the right button of the mouse or the menu key: for what can be done with it. */
  onHold?: (() => void) | undefined;
  /** The address of its page. With it, the chip is a link, so the middle button of the mouse opens it in a new tab. */
  href?: string | undefined;
  /** A class for the chip. */
  className?: string | undefined;
  /** Its style. */
  style?: CSSProperties | undefined;
  /** What a screen reader says. By default the name, what it does, its subagents and how full its context is. */
  ariaLabel?: string | undefined;
}

export interface NockerlContextChipProps {
  /** A sign in front of its name, like for where it runs. */
  engineGlyph: ReactNode;
  /** Its name. What has no room is cut off. */
  name: string;
  /** How full its context is, between 0 and 1, or `null` when nobody knows. */
  ratio: number | null;
  /** What the browser shows under the mouse. */
  tooltip?: string | undefined;
  /** What a screen reader says. */
  ariaLabel?: string | undefined;
}

/** The sign in front of the name. With a harness, its logo is the sign. */
function doesOf(dot: NockerlSessionChipDot, harness?: NockerlHarness): { className: string; sign: ReactNode } {
  if (!harness) return { className: 'nk-cchip__does', sign: DOES[dot].sign };
  if (dot === 'attention' || dot === 'failed') return { className: 'nk-cchip__does nk-cchip__does--harness', sign: DOES[dot].sign };
  const logo = <span className="nk-cchip__logo">{harness.logo}</span>;
  if (dot === 'streaming') {
    return {
      className: 'nk-cchip__does nk-cchip__does--harness nk-cchip__does--works',
      sign: (
        <>
          {DOES.streaming.sign}
          {logo}
        </>
      ),
    };
  }
  if (dot === 'unread') {
    return {
      className: 'nk-cchip__does nk-cchip__does--harness nk-cchip__does--new',
      sign: (
        <>
          {logo}
          {DOES.unread.sign}
        </>
      ),
    };
  }
  return { className: 'nk-cchip__does nk-cchip__does--harness', sign: logo };
}

/** What stands in the pill: a row of words, and the line below it. */
function ChipBody({
  does,
  doesClass = 'nk-cchip__does',
  engineGlyph,
  name,
  subagents = 0,
  mark,
  ratio,
}: {
  does?: ReactNode;
  doesClass?: string | undefined;
  engineGlyph?: ReactNode;
  name: ReactNode;
  subagents?: number | undefined;
  mark?: ReactNode;
  ratio: number | null;
}) {
  const full = ratio === null ? null : Math.min(1, Math.max(0, ratio));
  return (
    <span className="nk-cchip__body">
      <span className="nk-cchip__label">
        {does && (
          <span className={doesClass} aria-hidden="true">
            {does}
          </span>
        )}
        {engineGlyph && <span className="nk-cchip__engine">{engineGlyph}</span>}
        <span className="nk-cchip__name">{name}</span>
        {subagents > 0 && (
          <span className="nk-cchip__subagents">
            {SIGNS.robot}
            {subagents}
          </span>
        )}
        {mark && (
          <span className="nk-cchip__mark" aria-hidden="true">
            {mark}
          </span>
        )}
      </span>
      <span className={`nk-cchip__line${full === null ? ' nk-cchip__line--empty' : ''}`} aria-hidden="true">
        {full !== null && <span className="nk-cchip__line-fill" style={{ width: `${Math.round(full * 100)}%`, background: contextLineColor(full) }} />}
      </span>
      <ComponentStyles name="session-chip" css={NOCKERL_SESSION_CHIP_STYLES} />
    </span>
  );
}

/** A session that somebody can open. In a row of them, take a `NockerlSessionChipsBar`. */
export function NockerlSessionChip({ active, dot, harness, engineGlyph, name, subagents, mark, ratio, onSelect, onHold, href, className, style, ariaLabel }: NockerlSessionChipProps) {
  const { said } = DOES[dot];
  const { className: doesClass, sign } = doesOf(dot, harness);
  const props = {
    className: ['nk-cchip', active ? 'nk-cchip--on' : 'nk-cchip--off', className].filter(Boolean).join(' '),
    style,
    'aria-label': ariaLabel ?? saidOfSession(name, said, subagents, ratio, harness?.name),
    onContextMenu:
      onHold &&
      ((event: MouseEvent) => {
        event.preventDefault();
        onHold();
      }),
  };
  const body = <ChipBody does={sign} doesClass={doesClass} engineGlyph={engineGlyph} name={name} subagents={subagents} mark={active ? mark : undefined} ratio={ratio} />;
  if (href === undefined)
    return (
      <button type="button" {...props} aria-pressed={active} onClick={() => onSelect?.()}>
        {body}
      </button>
    );
  // A new tab or a new window belongs to the browser.
  const opensHere = (event: MouseEvent): void => {
    if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelect();
  };
  return (
    <a {...props} href={href} aria-current={active ? 'page' : undefined} onClick={opensHere}>
      {body}
    </a>
  );
}

/**
 * The same pill only to look at: a sign, a name, and how full its context is.
 *
 * @deprecated Take `NockerlSessionChip`. This one goes with 3.0.
 */
export function NockerlContextChip({ engineGlyph, name, ratio, tooltip, ariaLabel }: NockerlContextChipProps) {
  return (
    <span className="nk-cchip nk-cchip--static" title={tooltip} aria-label={ariaLabel}>
      <ChipBody engineGlyph={engineGlyph} name={name} ratio={ratio} />
    </span>
  );
}

/** LEAF. OWNS button and a: a pill with two rows in it, which no other button has. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default NockerlSessionChip;
