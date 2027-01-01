/**
 * NockerlNumberTiles shows several numbers at once, and one slider for all of them: a tile for each number, and below them the slider of the one that is
 * chosen. It is for settings that most people leave alone, like the ones of a model. So a number that nobody has changed is gray, and as soon as one is
 * changed, "All back" stands at the end.
 *
 * The tiles are one group for the keys: the arrows go from one to the next, Tab goes on to the slider, and Enter on the chosen one lets somebody type.
 */
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, KeyboardEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { CHOSEN_TILE, flatTile } from '../flatTile.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { digitsOf, fmt, NockerlSlider } from '../primitives/Slider.js';

export interface NockerlNumber {
  /** Names the number. `onChange` is called with it. */
  id: string;
  /** What it is called, in one or two words. */
  label: string;
  /** What somebody has set. Without it, the number is its `own` one. */
  value?: number | undefined;
  /** What it is as long as nobody changes it. It is gray then. */
  own: number;
  /** The smallest number. */
  min?: number | undefined;
  /** The largest number. A number without both ends is not shown, because nobody could say how far its slider goes. */
  max?: number | undefined;
  /** How large one step of the slider is. The number has as many digits as its step. */
  step: number;
  /** The number that turns it off. The tile says "off" then. */
  off?: number | undefined;
}

export interface NockerlNumberTilesProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** What the numbers are, for a screen reader. */
  label: string;
  /** The numbers, in this order. */
  numbers: NockerlNumber[];
  /** Called with the `id` of a number and what it is now, for each step of the slider and each key that somebody types. */
  onChange: (id: string, value: number) => void;
  /** Called when somebody wants all of them as they were. */
  onReset: () => void;
}

type Shown = NockerlNumber & { min: number; max: number };

/** Four beside each other, as long as each one has this room. "Temperature" needs all of it. */
const LEAST = 91;
/** How large the number is, and the sign of "All back". */
const NUMBER = 22;
const SIGN = 18;
// Lucide: refresh-cw.
const REFRESH = 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5';

export const NOCKERL_NUMBER_TILES_STYLES = `
.nk-nt__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(${LEAST}px, (100% - 3 * var(--space-2)) / 4), 1fr)); gap: var(--space-2); }
/* For a screen reader, the tiles are a group. For the grid, there is none. */
.nk-nt__group { display: contents; }
${flatTile('nk-nt__tile')}
.nk-nt__tile { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-0-5); width: 100%; min-width: 0; margin: 0;
  padding: calc(var(--space-2) + var(--space-px)) calc(var(--space-2) + var(--space-0-5)) calc(var(--space-2) - var(--space-px)); }
.nk-nt__number { box-sizing: border-box; width: 100%; height: var(--font-line-height-26); margin: 0; padding: 0; border: 0; border-radius: 0; outline: none; appearance: none; background: none; text-align: start;
  font: var(--font-weight-extralight) ${NUMBER}px/var(--font-line-height-26) var(--font-family-sans); color: var(--color-on-chrome-muted); caret-color: var(--color-accent-primary); }
.nk-nt__name { max-width: 100%; font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); overflow-wrap: anywhere; color: var(--color-on-chrome-muted); }
.nk-nt__tile--changed .nk-nt__number { color: var(--color-on-chrome); }
.nk-nt__tile--on { ${CHOSEN_TILE} }
.nk-nt__tile--on .nk-nt__name { color: var(--color-accent-primary); }

/* It keeps its place while nothing is changed. Otherwise the slider would jump away below a finger. */
.nk-nt__back { border-color: transparent; background: none; transition: opacity .16s, visibility .16s; }
.nk-nt__back--away { opacity: 0; visibility: hidden; }
.nk-nt__back svg { display: block; width: ${SIGN}px; height: ${SIGN}px; margin: var(--space-1) 0; color: var(--color-on-chrome-muted); }

.nk-nt__slide { display: flex; align-items: center; gap: var(--space-3); margin: calc(var(--space-3) + var(--space-0-5)) var(--space-1) 0; }
.nk-nt__slide > .nk-sl { flex: 1 1 0; min-width: 0; }
@media (prefers-reduced-motion: reduce) { .nk-nt__back { transition: none; } }
`;

const hasEnds = (one: NockerlNumber): one is Shown => one.min !== undefined && one.max !== undefined;
const now = ({ value, own }: NockerlNumber): number => value ?? own;
const said = (one: NockerlNumber, value: number): string => (value === one.off ? 'off' : fmt(value, one.step));
const isChanged = (one: NockerlNumber): boolean => said(one, now(one)) !== said(one, one.own);

/** What somebody has typed, as a number that this one can be. It may lie between two steps of the slider. */
function read(text: string, { off, min, max, step }: Shown): number | undefined {
  const words = text.trim().replace(',', '.').toLowerCase();
  if (words === 'off') return off;
  const value = Number(words);
  return words === '' || Number.isNaN(value) ? undefined : Math.min(max, Math.max(min, Number(value.toFixed(digitsOf(step)))));
}

/** Whoever types begins with all of it marked, so that the first key replaces it. */
const begin = (field: HTMLInputElement | null): void => {
  field?.focus();
  field?.select();
};

export const NockerlNumberTiles = forwardRef<HTMLDivElement, NockerlNumberTilesProps>(function NockerlNumberTiles({ label, numbers, onChange, onReset, ...rest }, ref) {
  const [picked, pick] = useState<string>();
  /** What somebody types right now, and what it was before. */
  const [typing, type] = useState<{ text: string; before: number }>();
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  const returns = useRef(false);

  const shown = numbers.filter(hasEnds);
  const chosen = shown.find(({ id }) => id === picked) ?? shown[0];
  // Whoever has ended typing with a key is on the tile again.
  useLayoutEffect(() => {
    if (!typing && returns.current && chosen) tiles.current.get(chosen.id)?.focus();
    returns.current = false;
  }, [typing, chosen]);
  if (!chosen) return null;

  const set = (value: number): void => {
    if (value !== now(chosen)) onChange(chosen.id, value);
  };
  const onTileKey = (event: KeyboardEvent): void => {
    const by = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const next = shown[(shown.indexOf(chosen) + by + shown.length) % shown.length]!;
    pick(next.id);
    tiles.current.get(next.id)?.focus();
  };
  const onFieldKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault();
    // A panel around it must not close by the same key.
    event.stopPropagation();
    if (event.key === 'Escape') set(typing!.before);
    returns.current = true;
    type(undefined);
  };

  const tileOf = (one: Shown) => {
    const isChosen = one === chosen;
    const look = `nk-nt__tile${isChosen ? ' nk-nt__tile--on' : ''}${isChanged(one) || (isChosen && typing) ? ' nk-nt__tile--changed' : ''}`;
    if (isChosen && typing)
      return (
        <label key={one.id} className={look}>
          <input
            ref={begin}
            className="nk-nt__number"
            inputMode="decimal"
            autoComplete="off"
            value={typing.text}
            onChange={({ target: { value: text } }) => {
              type({ ...typing, text });
              set(read(text, one) ?? typing.before);
            }}
            onKeyDown={onFieldKey}
            onBlur={() => type(undefined)}
          />
          <span className="nk-nt__name">{one.label}</span>
        </label>
      );
    return (
      <button
        key={one.id}
        ref={(tile) => {
          if (tile) tiles.current.set(one.id, tile);
          else tiles.current.delete(one.id);
        }}
        type="button"
        role="radio"
        aria-checked={isChosen}
        aria-label={`${one.label}, ${said(one, now(one))}${isChanged(one) ? ', changed' : ''}`}
        tabIndex={isChosen ? 0 : -1}
        className={look}
        onClick={() => (isChosen ? type({ text: said(one, now(one)), before: now(one) }) : pick(one.id))}
        onKeyDown={onTileKey}
      >
        <span className="nk-nt__number">{said(one, now(one))}</span>
        <span className="nk-nt__name">{one.label}</span>
      </button>
    );
  };
  // At the ends of the slider stands the number alone, without the digits of its step.
  const end = (value: number) => <span className="nk-nt__name" aria-hidden="true">{value === chosen.off ? 'off' : value}</span>;

  return (
    <div {...rest} ref={ref}>
      <div className="nk-nt__grid">
        <div role="radiogroup" aria-label={label} className="nk-nt__group">
          {shown.map(tileOf)}
        </div>
        <button
          type="button"
          className={`nk-nt__tile nk-nt__back${shown.some(isChanged) ? '' : ' nk-nt__back--away'}`}
          onClick={() => {
            onReset();
            // It goes away, and the keys must not get lost.
            tiles.current.get(chosen.id)?.focus();
          }}
        >
          <NockerlIcon path={REFRESH} strokeWidth={1.6} />
          <span className="nk-nt__name">All back</span>
        </button>
      </div>
      <div className="nk-nt__slide">
        {end(chosen.min)}
        <NockerlSlider label={chosen.label} value={now(chosen)} min={chosen.min} max={chosen.max} step={chosen.step} onChange={set} valueText={(value) => said(chosen, value)} />
        {end(chosen.max)}
      </div>
      <ComponentStyles name="number-tiles" css={NOCKERL_NUMBER_TILES_STYLES} />
    </div>
  );
});

/** LEAF: a group of tiles, each of them a radio, with a field in the one that somebody types in. The slider is ours. */
export const compose = { tier: 'leaf', owns: ['button', 'input', 'role=radio', 'role=radiogroup'] } satisfies ComposeContract;

export default NockerlNumberTiles;
