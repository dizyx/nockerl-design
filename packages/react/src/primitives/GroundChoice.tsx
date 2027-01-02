/**
 * NockerlGroundChoice lets somebody pick one of the eight geometric grounds in settings.
 *
 * One frame is cut into eight slanted strips by straight lines. The chosen strip opens wider (or taller
 * in a narrow place), wears a cyan edge around its cut shape, and turns its name cyan. Every strip draws
 * its own live ground at half scale (`zoom: 0.5`) on the shared clock.
 *
 * Switches between stacked strips and side-by-side strips by its own width (`@container`, 560 wide),
 * never the window width. Behaves as a radio group: one stop for Tab, all four arrow keys, Home, and End.
 * Because `clip-path` clips a native CSS outline, `:focus-visible` paints a cyan focus frame inset along
 * the same slanted polygon.
 */
import { forwardRef, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlGround } from '../ground/grounds.js';
import { NOCKERL_GROUND_LIST } from '../ground/names.js';
import { GroundCanvas } from './FacetedBackground.js';

export interface NockerlGroundChoiceProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The chosen ground. */
  value: NockerlGround;
  /** Called with the `id` of the ground that somebody chooses. */
  onChange: (next: NockerlGround) => void;
  /** What there is to choose, for a screen reader. Defaults to "Background". */
  label?: string | undefined;
}

/** Structural geometry of the eight slanted strips. */
const CUT_STACK = 22;
const CUT_ROW = 30;
const STRIP_GAP = 3;
const STRIP_THIN = 58;
const STRIP_OPEN = 168;
const ROW_HIGH = 220;
const ROW_MIN_WIDTH = 560;
const ROW_OPEN_MIN = 230;

export const NOCKERL_GROUND_CHOICE_STYLES = `
/* Outer container measures its own width so the strips switch from stacked to side-by-side at 560 wide. */
.nk-gc { box-sizing: border-box; container: nk-gc / inline-size; width: 100%; }
/* One picture cut into eight by straight lines. Each strip uses the same polygon twice: outside is the cyan edge, and inside, smaller by --ring, is the ground. */
.nk-gc__strips {
  --cut: ${CUT_STACK}px;
  --gap: ${STRIP_GAP}px;
  --thin: ${STRIP_THIN}px;
  --open: ${STRIP_OPEN}px;
  --high: ${ROW_HIGH}px;
  --round: var(--radius-control);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  border-radius: var(--round);
  overflow: clip;
}
.nk-gc__strip {
  --shape: polygon(0 var(--cut), 100% 0, 100% calc(100% - var(--cut)), 0 100%);
  --ring: var(--space-0);
  box-sizing: border-box;
  position: relative;
  flex: none;
  height: calc(var(--thin) + var(--cut));
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-family-sans);
  cursor: pointer;
  text-align: start;
  clip-path: var(--shape);
  transition: height var(--motion-duration-slow) var(--motion-easing-standard), flex-grow var(--motion-duration-slow) var(--motion-easing-standard);
}
.nk-gc__strip:not(:first-child) { margin-top: calc(var(--gap) - var(--cut)); }
.nk-gc__strip:first-child { --shape: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 0 100%); }
.nk-gc__strip:last-child { --shape: polygon(0 var(--cut), 100% 0, 100% 100%, 0 100%); }
.nk-gc__strip[aria-checked="true"] { --ring: var(--space-0-5); background: var(--color-accent-primary); height: calc(var(--open) + var(--cut)); }
/* clip-path removes a native outline, so keyboard focus draws its own cyan ring with a canvas gap along the same slanted polygon. */
.nk-gc__strip:focus-visible { outline: none; --ring: var(--space-1); background: var(--color-accent-primary); }
.nk-gc__strip:focus-visible::before { content: ""; position: absolute; inset: var(--space-0-5); clip-path: var(--shape); background: var(--color-canvas); pointer-events: none; }
.nk-gc__strip:first-child:focus-visible::before { border-radius: calc(var(--round) - var(--space-0-5)) calc(var(--round) - var(--space-0-5)) 0 0; }
.nk-gc__strip:last-child:focus-visible::before { border-radius: 0 0 calc(var(--round) - var(--space-0-5)) calc(var(--round) - var(--space-0-5)); }
.nk-gc__strip[aria-checked="true"]:focus-visible { --ring: calc(var(--space-1) + var(--space-0-5)); }
.nk-gc__strip[aria-checked="true"]:focus-visible::after { content: ""; position: absolute; inset: var(--space-1); clip-path: var(--shape); background: var(--color-accent-primary); pointer-events: none; }
.nk-gc__strip[aria-checked="true"]:first-child:focus-visible::after { border-radius: calc(var(--round) - var(--space-1)) calc(var(--round) - var(--space-1)) 0 0; }
.nk-gc__strip[aria-checked="true"]:last-child:focus-visible::after { border-radius: 0 0 calc(var(--round) - var(--space-1)) calc(var(--round) - var(--space-1)); }
.nk-gc__in { box-sizing: border-box; position: absolute; z-index: 1; inset: var(--ring); overflow: clip; clip-path: var(--shape); }
.nk-gc__strip:first-child .nk-gc__in { border-radius: calc(var(--round) - var(--ring)) calc(var(--round) - var(--ring)) 0 0; }
.nk-gc__strip:last-child .nk-gc__in { border-radius: 0 0 calc(var(--round) - var(--ring)) calc(var(--round) - var(--ring)); }
.nk-gc__behind { position: absolute; inset-inline: 0; top: 0; width: 100%; height: calc(var(--open) + var(--cut)); display: block; background: var(--color-surface-facet-base); }
.nk-gc__name {
  position: absolute;
  inset-inline-start: var(--space-4);
  bottom: calc(var(--space-4) - var(--space-px));
  font: var(--font-weight-extralight) var(--font-size-20)/var(--font-line-height-26) var(--font-family-sans);
  color: var(--color-on-canvas);
  transition: font-size var(--motion-duration-slow) var(--motion-easing-standard);
}
.nk-gc__strip:last-child .nk-gc__name { bottom: calc(var(--space-4) + var(--space-0-5)); }
.nk-gc__strip[aria-checked="true"] .nk-gc__name { bottom: calc(var(--space-6) - var(--space-0-5)); font-size: var(--font-size-28); line-height: calc(var(--font-line-height-32) + var(--space-0-5)); color: var(--color-accent-primary); }
/* The focus ring makes the inside smaller by 4, and its ground and its name stay where they are. */
.nk-gc__strip:focus-visible .nk-gc__behind { translate: calc(-1 * var(--space-1)) calc(-1 * var(--space-1)); }
.nk-gc__strip:focus-visible .nk-gc__name { translate: calc(-1 * var(--space-1)) var(--space-1); }

@container nk-gc (width >= ${ROW_MIN_WIDTH}px) {
  .nk-gc__strips { --cut: ${CUT_ROW}px; flex-direction: row; height: var(--high); }
  .nk-gc__strip, .nk-gc__strip[aria-checked="true"] {
    --shape: polygon(var(--cut) 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%);
    height: 100%;
    flex: 1 1 0;
  }
  /* Keep the open strip at least 230 wide so the longest name clears the slanted cut; above 637 this equals 2.7. */
  .nk-gc__strip[aria-checked="true"] {
    flex-grow: max(2.7, tan(atan2(7 * ${ROW_OPEN_MIN}px, 100cqw + 7 * (var(--cut) - var(--gap)) - ${ROW_OPEN_MIN}px)));
  }
  .nk-gc__strip:not(:first-child) { margin-top: 0; margin-inline-start: calc(var(--gap) - var(--cut)); }
  .nk-gc__strip:first-child { --shape: polygon(0 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%); }
  .nk-gc__strip:last-child { --shape: polygon(var(--cut) 0, 100% 0, 100% 100%, 0 100%); }
  .nk-gc__strip:first-child .nk-gc__in { border-radius: calc(var(--round) - var(--ring)) 0 0 calc(var(--round) - var(--ring)); }
  .nk-gc__strip:last-child .nk-gc__in { border-radius: 0 calc(var(--round) - var(--ring)) calc(var(--round) - var(--ring)) 0; }
  .nk-gc__strip:first-child:focus-visible::before { border-radius: calc(var(--round) - var(--space-0-5)) 0 0 calc(var(--round) - var(--space-0-5)); }
  .nk-gc__strip:last-child:focus-visible::before { border-radius: 0 calc(var(--round) - var(--space-0-5)) calc(var(--round) - var(--space-0-5)) 0; }
  .nk-gc__strip[aria-checked="true"]:first-child:focus-visible::after { border-radius: calc(var(--round) - var(--space-1)) 0 0 calc(var(--round) - var(--space-1)); }
  .nk-gc__strip[aria-checked="true"]:last-child:focus-visible::after { border-radius: 0 calc(var(--round) - var(--space-1)) calc(var(--round) - var(--space-1)) 0; }
  .nk-gc__behind { inset-inline: 0 auto; width: 46cqw; height: var(--high); }
  /* A narrow strip cannot hold its name horizontally, so the name lies along the cut and settles flat when opened. */
  .nk-gc__name, .nk-gc__strip:last-child .nk-gc__name {
    inset-inline-start: calc(50% - var(--cut) / 2 + var(--space-2) + var(--space-px));
    bottom: calc(var(--space-4) - var(--space-0-5));
    font-size: var(--font-size-20);
    line-height: var(--font-line-height-24);
    white-space: nowrap;
    transform-origin: 0 100%;
    transform: rotate(calc(atan2(var(--cut), var(--high)) - 90deg));
    transition-property: font-size, transform, inset-inline-start;
  }
  /* This one stands in the middle, and that does not move when both sides come in. */
  .nk-gc__strip:not([aria-checked="true"]):focus-visible .nk-gc__name { translate: 0 var(--space-1); }
  .nk-gc__strip[aria-checked="true"] .nk-gc__name {
    inset-inline-start: calc(var(--space-4) + var(--space-0-5));
    bottom: calc(var(--space-4) - var(--space-0-5));
    font-size: var(--font-size-28);
    line-height: calc(var(--font-line-height-32) + var(--space-0-5));
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nk-gc__strip, .nk-gc__name { transition: none; }
}
`;

/**
 * Picks one of the eight geometric grounds. Shows all eight live in one frame cut by straight lines;
 * the chosen strip opens with a cyan edge and a cyan name.
 */
export const NockerlGroundChoice = forwardRef<HTMLDivElement, NockerlGroundChoiceProps>(function NockerlGroundChoice(
  { value, onChange, label = 'Background', className, 'aria-labelledby': ariaLabelledBy, 'aria-describedby': ariaDescribedBy, ...rest },
  ref,
) {
  const stripRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = NOCKERL_GROUND_LIST.length;
  const selIdx = NOCKERL_GROUND_LIST.findIndex((item) => item.id === value);
  const tabbable = selIdx >= 0 ? selIdx : 0;

  const selectAt = (index: number): void => {
    const next = NOCKERL_GROUND_LIST[index];
    if (!next) return;
    stripRefs.current[index]?.focus();
    onChange(next.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number): void => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      selectAt((idx + 1) % count);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      selectAt((idx - 1 + count) % count);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectAt(count - 1);
    }
  };

  return (
    <div {...rest} ref={ref} className={['nk-gc', className].filter(Boolean).join(' ')}>
      <div
        className="nk-gc__strips"
        role="radiogroup"
        aria-label={ariaLabelledBy ? undefined : label}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
      >
        {NOCKERL_GROUND_LIST.map(({ id, name }, i) => {
          const checked = id === value;
          return (
            <button
              key={id}
              ref={(el) => {
                stripRefs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={i === tabbable ? 0 : -1}
              className="nk-gc__strip"
              onClick={() => onChange(id)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <span className="nk-gc__in">
                <GroundCanvas ground={id} zoom={0.5} className="nk-gc__behind" />
                <span className="nk-gc__name">{name}</span>
              </span>
            </button>
          );
        })}
      </div>
      <ComponentStyles name="ground-choice" css={NOCKERL_GROUND_CHOICE_STYLES} />
    </div>
  );
});

/** LEAF: a radio group of eight slanted strips, owning its button and radio roles. */
export const compose = {
  tier: 'leaf',
  owns: ['button', 'role=radiogroup', 'role=radio'],
} satisfies ComposeContract;

export default NockerlGroundChoice;
