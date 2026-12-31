/**
 * RadioTile is one option of `NockerlRadioGroup` in its third form: a small flat tile that says something about its option. How much of it is gone, what
 * runs there, or why nobody can choose it. All of it is one label around the radio button that the group makes, so the keys and a screen reader find the
 * same as in the other two forms. It is an inner part, and it is not published.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { IS_SOLID } from '../onTriangles.js';
import { SIGNS } from '../primitives/SignChip.js';
import type { RadioOption } from '../radioOption.js';

/** From this width of the group on there is more room between the tiles, and the note stands beside the description. */
const WIDE = 560;
/** Narrower than this, the words of a tile have no room, and the tiles stand below each other. */
const LEAST = 100;
/** How wide it wants to be, in a place that asks for it. */
const WANTED = 180;
/** The sign before the name, and the one before the note. */
const SIGN = 18;
const SMALL_SIGN = 13;

/** Whoever counts 1 minus 0.15 can get a hair less than 0.85. */
const HAIR = 0.0005;
/** Cyan, then yellow when 15 percent are left, and red when nothing is. */
const inkOfUsed = (part: number): string =>
  part > 1 - HAIR ? 'var(--color-status-error)' : part > 0.85 - HAIR ? 'var(--color-status-warning)' : 'var(--color-accent-primary)';

const RADIO_TILE_STYLES = `
/* The group measures itself, and not the window. In a place that asks it how wide it wants to be, it says a width for each tile. */
.nk-rts { container: nk-rts / inline-size; contain-intrinsic-inline-size: calc(var(--nk-rts-count) * ${WANTED}px); }
/* Beside each other as long as each one has room. Otherwise all of them stand below each other, and never two and one: then each wants far more than there is. */
.nk-rts__row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.nk-rt { flex: 1 1 calc((var(--nk-rts-count) * (${LEAST}px + var(--space-2)) - var(--space-2) - 100%) * 999); min-width: 0; }

.nk-rt { ${IS_SOLID} --nk-rt-9: calc(var(--space-2) + var(--space-px)); position: relative; box-sizing: border-box; padding: calc(var(--space-3) - var(--space-px)) var(--space-3) calc(var(--space-2) + var(--space-0-5)); border: var(--space-px) solid var(--color-chrome-hairline); border-radius: var(--radius-control);
  background: var(--color-canvas-alt); color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); text-align: start; overflow-wrap: break-word;
  cursor: pointer; -webkit-tap-highlight-color: transparent; transition: border-color .16s, filter .12s, transform .12s var(--motion-easing-standard); }
.nk-rt:hover { filter: brightness(1.04); }
.nk-rt:active { transform: scale(.99); }
.nk-rt:has(:focus-visible) { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-rt__input { position: absolute; inset: 0; box-sizing: border-box; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }

.nk-rt__head { display: flex; align-items: center; gap: var(--nk-rt-9); font-size: var(--font-size-16); }
/* A thinner line than elsewhere, because the words beside it are thin and larger. */
.nk-rt__head > svg { flex: 0 0 auto; width: ${SIGN}px; height: ${SIGN}px; stroke-width: 1.6; color: var(--color-on-chrome-muted); }
.nk-rt__head > span { min-width: 0; }

.nk-rt__line { display: block; height: var(--space-1); margin: var(--nk-rt-9) 0 var(--space-2); border-radius: var(--radius-pill); background: var(--color-divider); overflow: hidden; }
.nk-rt__line > span { display: block; height: 100%; border-radius: inherit; }

/* The description and the note: below each other, or at both ends of one line. */
.nk-rt__words { box-sizing: border-box; display: grid; padding-top: var(--nk-rt-9); }
.nk-rt__line + .nk-rt__words { padding-top: 0; }
.nk-rt__line + .nk-rt__words, .nk-rt__note, .nk-rt__why { font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
.nk-rt__says, .nk-rt__note { display: flex; min-width: 0; gap: calc(var(--space-2) - var(--space-px)); }
.nk-rt__note { gap: calc(var(--space-1) + var(--space-0-5)); }
.nk-rt__note, .nk-rt__why { color: var(--color-on-chrome-muted); }
/* A sign stands in the middle of the first line. */
.nk-rt__sign { flex: 0 0 auto; display: inline-flex; align-items: center; height: 1lh; }
.nk-rt__sign svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-rt__sign--warning { color: var(--color-status-warning); }
.nk-rt__sign--warning svg { width: var(--icon-md); height: var(--icon-md); }
.nk-rt__note svg { width: ${SMALL_SIGN}px; height: ${SMALL_SIGN}px; }
.nk-rt__text { align-self: baseline; min-width: 0; }

/* Why nobody can choose it. The words go on below their sign. */
.nk-rt__why { display: block; margin-top: calc(var(--space-2) - var(--space-px)); }
.nk-rt__why svg { display: inline-block; width: var(--icon-sm); height: var(--icon-sm); margin: 0 calc(var(--space-1) + var(--space-0-5)) 0 0; vertical-align: -.2em; color: var(--color-status-warning); }

/* Chosen: an outline of 1.5 and a cyan name, and no other ground. Nothing moves by it. */
.nk-rt--on { border-color: var(--color-accent-primary); box-shadow: inset 0 0 0 calc(var(--border-width-floating) - var(--space-px)) var(--color-accent-primary); }
.nk-rt--on .nk-rt__head { color: var(--color-accent-primary); font-weight: var(--font-weight-label); }
.nk-rt--on .nk-rt__head > svg { color: inherit; }
.nk-rts--invalid .nk-rt:not(.nk-rt--on) { border-color: var(--color-status-error); }

/* Nobody can choose it. With a reason, one can read all of it, and only the name is gray. */
.nk-rt--off, .nk-rt--off:is(:hover, :active) { cursor: not-allowed; filter: none; transform: none; }
.nk-rt--off:not(:has(.nk-rt__why)) { opacity: .55; }
.nk-rt--off:has(.nk-rt__why) .nk-rt__head { color: var(--color-on-chrome-muted); }

@container nk-rts (width >= ${WIDE}px) {
  .nk-rts__row { gap: var(--space-3); }
  .nk-rt__words { grid-template-columns: fit-content(calc(100% * 2 / 3)) 1fr; column-gap: var(--space-2); align-items: baseline; }
  .nk-rt__words > :only-child { grid-column: 1 / -1; }
  .nk-rt__says + .nk-rt__note { justify-content: flex-end; text-align: end; }
}
@media (prefers-reduced-motion: reduce) { .nk-rt { transition: none; } }
`;

/** The tiles of a group, beside each other. */
export function RadioTiles({ count, invalid, children }: { count: number; invalid: boolean; children: ReactNode }) {
  return (
    <div className={`nk-rts${invalid ? ' nk-rts--invalid' : ''}`} style={{ '--nk-rts-count': count } as CSSProperties}>
      <div className="nk-rts__row">{children}</div>
      <ComponentStyles name="radio-tile" css={RADIO_TILE_STYLES} />
    </div>
  );
}

interface RadioTileProps {
  option: RadioOption;
  isChosen: boolean;
  isOff: boolean;
  /** The radio button itself, which lies over all of the tile. */
  input: ReactNode;
}

export function RadioTile({ option, isChosen, isOff, input }: RadioTileProps) {
  const { label, icon, used, description, note, noteIcon, state = 'ready', disabledBecause } = option;
  return (
    <label className={`nk-rt${isChosen ? ' nk-rt--on' : ''}${isOff ? ' nk-rt--off' : ''}`}>
      {input}
      <span className="nk-rt__head">
        {icon}
        <span>{label}</span>
      </span>
      {disabledBecause ? (
        <span className="nk-rt__why">
          {SIGNS.risk}
          {disabledBecause}
        </span>
      ) : (
        <>
          {/* The words below it say it, too, so nobody hears it. */}
          {used !== undefined && (
            <span className="nk-rt__line" aria-hidden="true">
              <span style={{ width: `${Math.min(1, Math.max(0, used)) * 100}%`, background: inkOfUsed(used) }} />
            </span>
          )}
          {(description || note) && (
            <span className="nk-rt__words">
              {description && (
                <span className="nk-rt__says">
                  {state !== 'ready' && <span className={`nk-rt__sign nk-rt__sign--${state}`}>{state === 'busy' ? SIGNS.ring : SIGNS.risk}</span>}
                  <span className="nk-rt__text">{description}</span>
                </span>
              )}
              {note && (
                <span className="nk-rt__note">
                  {noteIcon && <span className="nk-rt__sign">{noteIcon}</span>}
                  <span className="nk-rt__text">{note}</span>
                </span>
              )}
            </span>
          )}
        </>
      )}
    </label>
  );
}

/** LEAF: a label with the radio button of its group, a line and a few words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default RadioTile;
