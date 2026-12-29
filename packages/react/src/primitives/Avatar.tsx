/**
 * NockerlAvatar: the Tier-1 avatar primitive. ONE home for the image → initials → icon
 * fallback ladder, the size ramp, the circle/rounded grammar, the presence dot, and
 * the overlapping group stack, so a future avatar change is ONE edit, not many.
 * Composes ONLY tokens.
 *
 * The look is sourced from the SHIPPED Android app: the avatar is a CIRCULAR
 * profile image (core/ui/GlobalTopBar.kt + AvatarSettingsSheet.kt, both CircleShape
 * + ContentScale.Crop), tappable to open settings. Android ships only the image
 * form; the fallbacks (initials / icon), the size ramp, the presence dot, and the
 * overlap stack are designed ORIGINALLY here from the design laws + the existing
 * component vocabulary (the same pickOnAccent luminance-contrast rule the controls
 * use, the BadgedBox "+N / 99+" overflow count, the Voice PulsingDot).
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - depth = neutral drop shadow + a TOP catch-light (inset highlight). NO glow,
 *     NO colored shadow. The cyan never emits. A status dot is a SHAPE, not a halo.
 *   - the fill is STATIC; interactive feedback animates brightness + transform +
 *     neutral shadow only, never a fill/gradient swap.
 *   - a tappable avatar is a real button (one accessible name) with an OUTLINE
 *     focus-visible ring, never a colored shadow.
 *   - cyan is reserved: initials tints come from the categorical DATA ramp, never
 *     the brand accent; the presence dot uses STATUS tokens.
 */
import { forwardRef, useState, type ButtonHTMLAttributes, type CSSProperties } from 'react';
import { NockerlIcon } from './Icon.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';

export type NockerlAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type NockerlAvatarShape = 'circle' | 'rounded';
export type Presence = 'active' | 'streaming' | 'attention' | 'idle' | 'offline';

/**
 * When `onClick` is set the avatar renders a real <button>, so it extends the native
 * button attributes (minus the ones it owns) + forwards a ref, making it fully
 * TRIGGER-COMPOSABLE: a popover / menu trigger passes onClick (WITH the event, to anchor
 * to e.currentTarget), onKeyDown / onFocus / onBlur, tabIndex, id, title, and
 * aria-haspopup / aria-expanded / aria-controls / aria-describedby straight through to the
 * <button>, and the ref reaches the element for measuring/focus. The accessible name stays
 * derived from `name` (so it is `aria-label`-owned). In the static (non-clickable) form
 * these button-only props are inert.
 */
export interface NockerlAvatarProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children' | 'type'> {
  /** The address of a picture. When it can't be loaded, the initials stand there. */
  src?: string | undefined;
  /**
   * The name, which a screen reader says. Without a picture, its initials stand there, and each name has its color. Without a name, there is the
   * sign of a person.
   */
  name?: string | undefined;
  /** `xs` is 24 large, `sm` 32, `md` 40, `lg` 48 and `xl` 64. */
  size?: NockerlAvatarSize | undefined;
  /** `rounded` is a square with round corners. */
  shape?: NockerlAvatarShape | undefined;
  /**
   * A dot for how somebody is doing: `active` is green, `streaming` cyan, `attention` yellow and `idle` gray. `offline` is only a ring, and dims the
   * picture. A screen reader hears it after the name: "Ada Lovelace, idle".
   */
  presence?: Presence | undefined;
  /** Dims the picture, and nobody can click it. */
  disabled?: boolean | undefined;
  /** Makes a button of the picture. */
  onClick?: ((e: React.MouseEvent<HTMLButtonElement>) => void) | undefined;
}

// Size ramp on the spacing scale: xs 24 · sm 32 · md 40 (top-bar) · lg 48 · xl 64.
const SIZE_VAR: Record<NockerlAvatarSize, string> = {
  xs: 'var(--space-6)',
  sm: 'var(--space-8)',
  md: 'var(--space-10)',
  lg: 'var(--space-12)',
  xl: 'var(--space-16)',
};
// Initials type tracks the diameter: small glyph in small wells, big in big.
const FONT_VAR: Record<NockerlAvatarSize, string> = {
  xs: 'var(--font-size-10)',
  sm: 'var(--font-size-12)',
  md: 'var(--font-size-14)',
  lg: 'var(--font-size-18)',
  xl: 'var(--font-size-24)',
};

// Initials tints come from the CATEGORICAL data ramp (NOT the brand cyan, which is
// reserved for selection/brand). Each pairs a fill with a luminance-safe on-color,
// mirroring the apps' `pickOnAccent` so the monogram always clears 4.5:1.
const TINTS: ReadonlyArray<{ bg: string; fg: string }> = [
  { bg: 'var(--color-core-categorical-indigo400)', fg: 'var(--color-core-black)' },
  { bg: 'var(--color-core-categorical-emerald400)', fg: 'var(--color-core-black)' },
  { bg: 'var(--color-core-categorical-orange400)', fg: 'var(--color-core-black)' },
  { bg: 'var(--color-core-categorical-violet400)', fg: 'var(--color-core-black)' },
  { bg: 'var(--color-core-categorical-teal400)', fg: 'var(--color-core-black)' },
  { bg: 'var(--color-core-categorical-pink400)', fg: 'var(--color-core-black)' },
];
/** The color of the dot, and the same in words, because nobody hears a color. */
const PRESENCE: Record<Presence, { color: string; said: string }> = {
  active: { color: 'var(--color-dot-active)', said: 'active' },
  streaming: { color: 'var(--color-dot-streaming)', said: 'streaming' },
  attention: { color: 'var(--color-dot-attention)', said: 'needs attention' },
  idle: { color: 'var(--color-dot-idle)', said: 'idle' },
  offline: { color: 'var(--color-dot-idle)', said: 'offline' },
};

/** The first letters of a word. An emoji counts as one, also when it is made of several signs. */
const first = (word: string, count: number): string => Array.from(new Intl.Segmenter().segment(word), ({ segment }) => segment).slice(0, count).join('');

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return first(parts[0]!, 2).toUpperCase();
  return (first(parts[0]!, 1) + first(parts.at(-1)!, 1)).toUpperCase();
}
function tintOf(name: string): { bg: string; fg: string } {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length]!;
}

// Depth lives in the avatar: a neutral drop shadow + a TOP catch-light (inset
// highlight) + a hairline ring that separates it from any surface. No glow. The
// presence dot sits in a "notch" punched by a ring the color of the host surface,
// so it reads as a chip ON the avatar (the BadgedBox precedent), not a halo.
export const NOCKERL_AVATAR_STYLES = `
.nk-av {
  position: relative; flex: 0 0 auto; display: inline-block;
  width: var(--nk-av-size); height: var(--nk-av-size);
  border: 0; padding: 0; background: transparent; font-family: inherit;
  transition: transform .12s var(--motion-easing-standard), filter .12s, box-shadow .12s;
}
.nk-av--circle { border-radius: var(--radius-pill); }
.nk-av--rounded { border-radius: var(--radius-control); }

/* the visible disc: fill + image, clipped, with the lit-from-above grammar */
.nk-av__disc {
  position: absolute; inset: 0; overflow: hidden; border-radius: inherit;
  display: flex; align-items: center; justify-content: center;
  background: var(--nk-av-fill, var(--color-card-surface3));
  color: var(--nk-av-ink, var(--color-on-card));
  box-shadow:
    ${dropShadow('level1')},
    inset 0 var(--space-px) 0 var(--color-surface-highlight),
    inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-on-card) 12%, transparent);
}
.nk-av__img { width: 100%; height: 100%; object-fit: cover; display: block; }
.nk-av__initials {
  font-weight: var(--font-weight-label); font-size: var(--nk-av-font);
  line-height: 1; letter-spacing: var(--font-tracking-normal); user-select: none;
  display: flex; align-items: center; justify-content: center; height: 1em;
}
.nk-av__icon { width: 56%; height: 56%; display: block; color: var(--color-on-card-muted); }

/* tappable avatar = a real button (one name), brightness/transform feedback only */
button.nk-av { cursor: pointer; }
button.nk-av:hover:not(:disabled) { transform: translateY(-1px); }
button.nk-av:hover:not(:disabled) .nk-av__disc { filter: brightness(1.06); }
button.nk-av:active:not(:disabled) { transform: scale(.96); }
button.nk-av:active:not(:disabled) .nk-av__disc { filter: brightness(.94); }
button.nk-av:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
button.nk-av:disabled { cursor: not-allowed; }

/* disabled / offline: desaturated + dimmed, never invisible */
.nk-av--off .nk-av__disc { filter: grayscale(.7) brightness(.82); }
.nk-av--off { opacity: .7; }

/* the presence dot is a SHAPE in a notch, bottom-right; status color, never a glow */
.nk-av__dot {
  box-sizing: border-box;
  position: absolute; right: 0; bottom: 0;
  width: var(--nk-av-dot); height: var(--nk-av-dot); border-radius: var(--radius-pill);
  background: var(--nk-av-presence, var(--color-dot-idle));
  box-shadow: 0 0 0 var(--nk-av-ring) var(--nk-av-ground, transparent);  /* a notch in the disc, where the app says which color lies behind it */
}
.nk-av__dot--ring { background: transparent; border: var(--space-0-5) solid var(--color-dot-idle); }
.nk-av__dot--pulse { animation: nk-av-pulse 1.4s ease-in-out infinite; }
@keyframes nk-av-pulse { 0%,100% { opacity: 1; } 50% { opacity: .35; } }

/* the overlapping stack: each avatar overlaps the previous; a ring matches the
   ground so neighbours read as separate discs. The "+N" overflow chip reuses the
   initials grammar (the BadgedBox count precedent). */
.nk-av-stack { display: inline-flex; align-items: center; }
.nk-av-stack > * { box-shadow: 0 0 0 var(--nk-av-ring) var(--nk-av-ground, transparent); border-radius: var(--radius-pill); }
.nk-av-stack > * + * { margin-left: var(--nk-av-overlap); }
.nk-av-stack > .nk-av { transition: transform .12s var(--motion-easing-standard); }
.nk-av-stack:hover > .nk-av:hover { transform: translateY(-2px); z-index: 1; }
.nk-av__more {
  position: relative; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  width: var(--nk-av-size); height: var(--nk-av-size); border-radius: var(--radius-pill);
  background: var(--color-card-surface3); color: var(--color-on-card-muted);
  font-weight: var(--font-weight-label); font-size: var(--nk-av-font);
  box-shadow: inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-on-card) 12%, transparent),
              inset 0 var(--space-px) 0 var(--color-surface-highlight);
}

@media (prefers-reduced-motion: reduce) {
  .nk-av, .nk-av-stack > .nk-av, button.nk-av:hover:not(:disabled) { transition: none; transform: none; }
  .nk-av__dot--pulse { animation: none; }
}
`;

// Feather: user.
const IconUser = (
  <NockerlIcon className="nk-av__icon">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </NockerlIcon>
);

// Dot diameter + notch-ring width scale with the avatar (geometry, derived from
// the size token via calc, so it stays reactive to the spacing scale).
function dotVars(size: NockerlAvatarSize): Record<string, string> {
  const s = SIZE_VAR[size];
  return {
    '--nk-av-dot': `calc(${s} * 0.3)`,
    '--nk-av-ring': `calc(${s} * 0.06)`,
  };
}

/**
 * A single Nockerl avatar, the unit the spec documents. Resolves to image →
 * initials → icon, in that order. A presence dot (status color) sits bottom-right
 * in a notch; a tappable avatar is a real button with one accessible name.
 */
export const NockerlAvatar = forwardRef<HTMLButtonElement, NockerlAvatarProps>(function NockerlAvatar({
  src,
  name,
  size = 'md',
  shape = 'circle',
  presence,
  disabled = false,
  onClick,
  className,
  style: styleProp,
  ...rest
}, ref) {
  // Which picture could not be loaded. Another one gets its chance.
  const [broken, setBroken] = useState<string>();
  const showImg = !!src && src !== broken;
  const tint = name ? tintOf(name) : null;
  const label = `${name || 'User'}${presence ? `, ${PRESENCE[presence].said}` : ''}`;
  const off = disabled || presence === 'offline';

  const style: Record<string, string> = {
    '--nk-av-size': SIZE_VAR[size],
    '--nk-av-font': FONT_VAR[size],
    ...dotVars(size),
  };
  if (!showImg && tint) {
    style['--nk-av-fill'] = tint.bg;
    style['--nk-av-ink'] = tint.fg;
  }

  // The <img> can fail its network load BEFORE React attaches its delegated onError
  // listener. The ladder is SSR'd (Astro islands, RSC, any server render) and the
  // browser starts fetching the src on parse, so a broken image fires (and finishes)
  // its native `error` event during hydration and React's synthetic onError never
  // sees it. A ref callback runs synchronously when the node mounts: if the image has
  // already settled broken (`complete` with zero `naturalWidth`), trip the fallback so
  // the initials/icon still win. onError stays for images that fail AFTER hydration.
  const imgRef = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0) setBroken(src);
  };

  const disc = (
    <span className="nk-av__disc">
      {showImg ? (
        <img className="nk-av__img" ref={imgRef} src={src} alt="" onError={() => setBroken(src)} />
      ) : name ? (
        <span className="nk-av__initials">{initialsOf(name)}</span>
      ) : (
        IconUser
      )}
    </span>
  );
  const dot = presence && (
    <span
      className={[
        'nk-av__dot',
        presence === 'offline' ? 'nk-av__dot--ring' : '',
        presence === 'streaming' ? 'nk-av__dot--pulse' : '',
      ].filter(Boolean).join(' ')}
      style={{ '--nk-av-presence': PRESENCE[presence].color } as CSSProperties}
    />
  );
  const cls = [`nk-av`, `nk-av--${shape}`, off ? 'nk-av--off' : '', className].filter(Boolean).join(' ');
  const mergedStyle = { ...style, ...styleProp } as CSSProperties;

  if (onClick) {
    return (
      <button {...rest} ref={ref} type="button" className={cls} style={mergedStyle}
        disabled={disabled} aria-label={label} onClick={disabled ? undefined : onClick}>
        {disc}
        {dot}
        <ComponentStyles name="avatar" css={NOCKERL_AVATAR_STYLES} />
      </button>
    );
  }
  return (
    <span className={cls} style={mergedStyle} role="img" aria-label={label}>
      {disc}
      {dot}
      <ComponentStyles name="avatar" css={NOCKERL_AVATAR_STYLES} />
    </span>
  );
});

export interface NockerlAvatarStackProps {
  /** Who is in it, from the first to the last. `src` is the address of a picture. */
  people: { name: string; src?: string | undefined }[];
  /** How many of them are shown. All others become a number, like "+2". */
  max?: number | undefined;
  /** How large each of them is. */
  size?: NockerlAvatarSize | undefined;
}

/** Several avatars that overlap, with a number for those that have no room. */
export function NockerlAvatarStack({ people, max = 4, size = 'md' }: NockerlAvatarStackProps) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  /** Two of them can have the same name. */
  const keyOf = (name: string, at: number): string => `${name} ${shown.slice(0, at).filter((other) => other.name === name).length}`;
  const stackVars = {
    '--nk-av-ring': `calc(${SIZE_VAR[size]} * 0.07)`,
    '--nk-av-overlap': `calc(${SIZE_VAR[size]} * -0.32)`,
    '--nk-av-size': SIZE_VAR[size],
    '--nk-av-font': FONT_VAR[size],
  } as CSSProperties;
  return (
    <div className="nk-av-stack" style={stackVars} role="group" aria-label={`${people.length} ${people.length === 1 ? 'member' : 'members'}`}>
      {shown.map((p, at) => <NockerlAvatar key={keyOf(p.name, at)} src={p.src} name={p.name} size={size} />)}
      {extra > 0 && <span className="nk-av__more" role="img" aria-label={`${extra} more`}>+{extra}</span>}
      <ComponentStyles name="avatar" css={NOCKERL_AVATAR_STYLES} />
    </div>
  );
}

/** LEAF: owns its raw <button> (the tappable avatar); the image/initials/icon fallback
 *  is its own markup, not a slot. <img> is not a facsimile element. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlAvatar;
