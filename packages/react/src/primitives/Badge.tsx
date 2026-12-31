/**
 * NockerlBadge is the Tier-1 count / dot / status-label indicator primitive. ONE home
 * for the count keycap, the 99+ overflow, the bare unseen dot, the solid-vs-soft tonal
 * fill ladder, and the anchored-to-host corner grammar. A future badge change is ONE
 * edit, not many. Composes ONLY tokens.
 *
 * A badge is a PASSIVE indicator (not a chip; chips are interactive filters): a
 * tiny count, an unseen dot, or a compact status label. It mirrors the canonical
 * Compose BadgedBox + NockerlBadge in core/ui/GlobalTopBar.kt (the inbox bell that carries
 * an unread count -> "99+" overflow -> a bare 8dp dot when there is only
 * unseen-but-uncounted activity), plus the small tonal status pills the app uses
 * inline (SpawnPriorityBadge, RiskBadge, SourceBadge: statusColor @ 15% fill + a
 * label in the same tone). Voice ships only the outlined ProviderBadge (a tiny
 * capsule label) and has no count/dot badge. See the drift note.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - a count/anchored badge is a PILL (a count keycap / dot is the one place the
 *     stadium is allowed alongside chips + the input bar); a standalone label
 *     badge is also a compact pill, never the control radius of a button.
 *   - SOLID badge = a flat status/accent fill + a contrast-picked label
 *     (var(--color-on-accent) on any cyan fill). A SOFT badge is gray, because nobody
 *     can press it, and a cyan one would look like a chip. Only `warning` and `danger`
 *     have their hue there, at low alpha + words mixed half and half from the hue and
 *     the card's ink, so that they can be read. The fill is STATIC.
 *   - status hues are WARM (info/success/warning/danger) + a neutral grey; the
 *     brand cyan is its own "accent" tone. It is never a decorative glow.
 *   - depth is a NEUTRAL drop shadow + a top catch-light; the ring that separates
 *     an anchored badge from its host is a token-colored stroke, NOT a halo.
 *   - the badge is PASSIVE: it carries no focus/hover/press affordance.
 *   - A word is text, and a screen reader reads it where it stands. A number or a dot says
 *     nothing by itself, so it is quiet: the name of what it belongs to says it, or `ariaLabel`.
 *     Nothing here speaks up by itself. 50 of them in a table would all be read aloud when they
 *     come, so `role="status"` is only for an app that asks for it.
 *   - motion animates interpolatable props only: an anchored badge POPS in on
 *     mount (scale + opacity), frozen under prefers-reduced-motion.
 */
import { forwardRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { ONLY_SAID } from '../onlySaid.js';
import { ON_TRIANGLES } from '../onTriangles.js';
import { softInk } from '../softInk.js';
import { unseen } from '../unseen.js';

export type NockerlBadgeTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral';
export type NockerlBadgeVariant = 'solid' | 'soft';
export type NockerlBadgeSize = 'sm' | 'md';

export interface NockerlBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  /** A number. */
  count?: number | undefined;
  /** A word instead of a number, like "Draft". */
  label?: string | undefined;
  /** Only a dot, for something new that has no number. */
  dot?: boolean | undefined;
  /** Its color: `accent` and `info` are cyan, `success` is green, `warning` yellow, `danger` red and `neutral` gray. With `soft`, only `warning` and `danger` have one, and all others are gray. */
  tone?: NockerlBadgeTone | undefined;
  /** `solid` has a full fill, and `soft` a light one. */
  variant?: NockerlBadgeVariant | undefined;
  /** Any other color instead of `tone`. */
  color?: string | undefined;
  /** In the letters for code, for a version or a type of file. */
  mono?: boolean | undefined;
  /** `sm` is 16 high, and `md` 20. */
  size?: NockerlBadgeSize | undefined;
  /** The largest number that it shows. Above it, there is a plus: "99+". */
  max?: number | undefined;
  /**
   * Puts it on the top right corner of what is around it. That needs the class `nk-badge-anchor`, or
   * `position: relative` of its own. Without it, the badge ends up in the corner of the page.
   */
  anchored?: boolean | undefined;
  /**
   * What a screen reader says in place of what is shown, like "3 unread". Without it, it reads a word as it stands there, and
   * nothing at a number or a dot. On a corner, say it in the name of the button below it instead.
   */
  ariaLabel?: string | undefined;
}

// SOLID per tone: a flat status/accent fill + a contrast label. The cyan fill
// uses the derived var(--color-on-accent) the demo stage provides; the warm
// status fills are dark enough to take a near-white on-color, which we mix from
// the canvas foreground so it stays reactive.
const SOLID: Record<NockerlBadgeTone, { bg: string; fg: string }> = {
  accent: { bg: 'var(--color-accent-primary)', fg: 'var(--color-on-accent)' },
  info: { bg: 'var(--color-status-info)', fg: 'var(--color-on-accent)' },
  success: { bg: 'var(--color-status-success)', fg: 'var(--color-canvas)' },
  warning: { bg: 'var(--color-status-warning)', fg: 'var(--color-canvas)' },
  danger: { bg: 'var(--color-status-error)', fg: 'var(--color-canvas)' },
  neutral: { bg: 'var(--color-dot-idle)', fg: 'var(--color-canvas)' },
};

// SOFT per tone, for the wash and the edge: a color is for what needs somebody. Everything else is gray, because a label is no button.
const GRAY = 'var(--color-on-card-muted)';
const SOFT: Record<NockerlBadgeTone, string> = {
  accent: GRAY,
  info: GRAY,
  success: GRAY,
  warning: 'var(--color-status-warning)',
  danger: 'var(--color-status-error)',
  neutral: GRAY,
};
/** The words of a soft one. Without any color, `accent` and `info` still stand out from `neutral` and `success`, which only stand beside something. */
const softWords = (tone: NockerlBadgeTone): string => (tone === 'accent' || tone === 'info' ? 'var(--color-on-card)' : softInk(SOFT[tone]));

// The dot uses the SOLID fill of its tone (a pure signal, no label).
const DOT: Record<NockerlBadgeTone, string> = {
  accent: 'var(--color-accent-primary)',
  info: 'var(--color-status-info)',
  success: 'var(--color-status-success)',
  warning: 'var(--color-status-warning)',
  danger: 'var(--color-status-error)',
  neutral: 'var(--color-dot-idle)',
};

// A passive pill. The fill is static; an anchored badge only POPS in (scale +
// opacity) on mount. Every visual value is a token; geometry literals (dot size,
// anchor circle, the corner overlap offsets) carry a why-comment.
export const NOCKERL_BADGE_STYLES = `
.nk-badge {
  box-sizing: border-box;
  font-family: var(--font-family-sans);
  font-weight: var(--font-weight-label);
  font-variant-numeric: tabular-nums;   /* counts don't jitter as digits change */
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: var(--space-px) solid transparent;
  border-radius: var(--radius-pill);    /* a count keycap / status pill (reserved stadium) */
  white-space: nowrap;
}
/* sizes: a count badge stays a CIRCLE until it needs to grow for 2+ glyphs */
.nk-badge--sm { font-size: var(--font-size-10); min-width: var(--space-4); height: var(--space-4); padding: 0 var(--space-1); }
.nk-badge--md { font-size: var(--font-size-12); min-width: var(--space-5); height: var(--space-5); padding: 0 var(--space-2); }
.nk-badge--label { letter-spacing: var(--font-tracking-normal); }
.nk-badge--label.nk-badge--sm { padding: 0 var(--space-2); }
.nk-badge--label.nk-badge--md { padding: var(--space-0-5) var(--space-3); }
/* MONO renders a code / file-type / version pill (the label reads in the mono family). */
.nk-badge--mono { font-family: var(--font-family-mono); }
/* What only a screen reader finds stays at its place in here, so no list that scrolls gets longer by it. */
.nk-badge__both { position: relative; }
.nk-badge__said { ${ONLY_SAID} }
/* DOT is a bare signal (8px / 10px geometry; circle, no label) */
.nk-badge-dot { display: inline-block; border-radius: var(--radius-pill); }
.nk-badge-dot--sm { width: 8px; height: 8px; }
.nk-badge-dot--md { width: 10px; height: 10px; }
/* a solid badge is lit from above: neutral shadow + a top catch-light (no glow) */
.nk-badge--solid {
  box-shadow: ${dropShadow('level1')},
              inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
/* On the triangles, its wash lies on their plain gray, so no edge of one goes through its words. */
.nk-badge--soft { --nk-badge-ground: ${ON_TRIANGLES} var(--color-chat-bg); box-shadow: none; }

/* ── anchoring: a host (icon / avatar) with a badge pinned to a corner ── */
.nk-badge-anchor { position: relative; display: inline-flex; }
/* the token-colored ring that punches the badge out of the host: a shape, not a halo */
.nk-badge-anchor__badge {
  --nk-ring: 0 0 0 var(--space-0-5) var(--nk-anchor-ring, var(--color-canvas));
  position: absolute;
  top: 0; right: 0;
  transform: translate(40%, -40%);      /* sit the badge ON the corner, overlapping the host edge */
  transform-origin: center;
  box-shadow: var(--nk-ring);
}
/* a SOLID anchored badge keeps its lit-from-above shadow + catch-light AND the ring */
.nk-badge-anchor__badge.nk-badge--solid {
  box-shadow:
    var(--nk-ring),
    ${dropShadow('level1')},
    inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
/* the pop-in: interpolatable only (scale + opacity), choreographed, not a pulse */
@keyframes nk-badge-pop {
  0% { opacity: 0; transform: translate(40%, -40%) scale(0); }
  60% { transform: translate(40%, -40%) scale(1.12); }
  100% { opacity: 1; transform: translate(40%, -40%) scale(1); }
}
.nk-badge-anchor__badge--pop { animation: nk-badge-pop .34s var(--motion-easing-standard) both; }
@media (prefers-reduced-motion: reduce) {
  .nk-badge-anchor__badge--pop { animation: none; }
}
`;

const fmtCount = (count: number, max: number) => (count > max ? `${max}+` : `${count}`);

/**
 * A single Nockerl badge, the unit the spec documents. Pass `count` for a number
 * badge (clamped to `max` → e.g. `99+`), `dot` for a bare unseen signal, or
 * `label` for a compact status pill. `tone` picks the hue, `variant` picks
 * solid-vs-soft. Passive: no interaction. A number or a dot that stands alone needs an
 * `ariaLabel`, and a word is read as it is.
 */
export const NockerlBadge = forwardRef<HTMLSpanElement, NockerlBadgeProps>(function NockerlBadge({
  count,
  label,
  dot = false,
  tone = 'accent',
  variant = 'solid',
  size = 'md',
  max = 99,
  anchored = false,
  ariaLabel,
  color,
  mono = false,
  className,
  style,
  ...rest
}, ref) {
  // When anchored, the badge pins to the host corner (ringed) and pops in.
  const anchor = anchored ? ' nk-badge-anchor__badge nk-badge-anchor__badge--pop' : '';
  // A name on something without a role is not heard, so the words are text.
  const withWords = (shown?: ReactNode): ReactNode =>
    ariaLabel ? (
      <span className="nk-badge__both">
        {shown !== undefined && <span aria-hidden="true">{shown}</span>}
        <span className="nk-badge__said">{ariaLabel}</span>
      </span>
    ) : (
      shown
    );

  if (dot) {
    return (
      <span
        aria-hidden={ariaLabel ? undefined : true}
        {...rest}
        ref={ref}
        className={`nk-badge-dot nk-badge-dot--${size}${anchor}${className ? ` ${className}` : ''}`}
        style={{ background: DOT[tone], ...style }}
      >
        {withWords()}
        <ComponentStyles name="badge" css={NOCKERL_BADGE_STYLES} />
      </span>
    );
  }

  const isLabel = label !== undefined;
  // In the card of a tool, a label can come from what the tool was given.
  const content = isLabel ? unseen(label) : fmtCount(count ?? 0, max);
  // An explicit `color` overrides the tone hue (soft tint/label/border, or solid fill).
  const hue = color ?? SOFT[tone];
  const ownStyle: CSSProperties =
    variant === 'solid'
      ? { background: color ?? SOLID[tone].bg, color: color ? 'var(--color-on-accent)' : SOLID[tone].fg }
      : {
          background: `color-mix(in srgb, ${hue} 16%, var(--nk-badge-ground, transparent))`,
          color: color ? softInk(color) : softWords(tone),
          borderColor: `color-mix(in srgb, ${hue} 30%, transparent)`,
        };

  return (
    <span
      aria-hidden={ariaLabel || isLabel ? undefined : true}
      {...rest}
      ref={ref}
      className={`nk-badge nk-badge--${variant} nk-badge--${size}${isLabel ? ' nk-badge--label' : ''}${mono ? ' nk-badge--mono' : ''}${anchor}${className ? ` ${className}` : ''}`}
      style={{ ...ownStyle, ...style }}
    >
      {withWords(content)}
      <ComponentStyles name="badge" css={NOCKERL_BADGE_STYLES} />
    </span>
  );
});

/** LEAF: a passive indicator; renders span markup (no facsimile elements) + tokens. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlBadge;
