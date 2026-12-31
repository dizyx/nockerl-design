/**
 * NockerlPeakChart is one line with a peak for each value. The higher a peak, the more there is. For a few things that one compares, and for days or hours. For
 * parts of a whole take a NockerlBarList.
 *
 * Up to ten values have their number above the peak and their name below the line. More than ten are mountains in front of each other, see Mountains.tsx. A small
 * one has no words at all, so it fits into a row.
 *
 * The card and its title belong to the app.
 */
import { forwardRef, useRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { FEW, haveRoom, highOf, namePlaces, peakPaths, THICK, within } from '../peakLine.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useDrawing } from '../useDrawing.js';
import { useSeen } from '../useSeen.js';
import { useWordWidths } from '../useWordWidths.js';
import { Mountains, MOUNTAINS_STYLES } from './Mountains.js';
import { PEAKS } from './TaskSign.js';

/** One peak of a `NockerlPeakChart`. */
export interface NockerlPeak {
  /** What it is, different from all others. */
  id: string;
  /** Its name. */
  label: string;
  value: number;
  /** What stands there in place of the number, such as "8 GB". */
  said?: string | undefined;
  /** `runs` is cyan, for the one that runs right now, or for today. Every other one is gray, and so are all of them when there are more than ten. */
  tone?: 'runs' | undefined;
}

export interface NockerlPeakChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The values, from left to right: `{ id, label, value, said, tone }`. Up to ten are peaks in one line, and more are mountains in front of each other. */
  peaks: readonly NockerlPeak[];
  /**
   * How high the drawing is down to its line, in pixels. The names stand below that. With less than 48 there are no names and no numbers, so it fits into a row.
   * `fill` takes what its card has left, and the line stands at the lower edge.
   */
  height?: number | 'fill' | undefined;
  /** The value of a peak that is as high as it can be. Without it, that is the largest one. */
  max?: number | undefined;
  /** Makes the words out of a number. Without it, 2967 is "2,967". */
  valueFormat?: ((value: number) => string) | undefined;
  /** Makes every peak a button, and is called with the `id` of the one that somebody has clicked on. */
  onOpen?: ((id: string) => void) | undefined;
  /** What it shows, for a screen reader, such as "Their priority". Behind it come every name and its number. */
  ariaLabel?: string | undefined;
}

export const NOCKERL_PEAK_CHART_STYLES = `
/* From left to right in every language, as the time in it. */
.nk-pkc { box-sizing: border-box; position: relative; direction: ltr; min-width: 0; color: var(--color-on-card);
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-pkc--words { padding-top: calc(var(--space-2) + var(--space-0-5)); }
.nk-pkc__line { position: relative; pointer-events: none; }
/* In a card, everything is a little closer. The drawing gives way when there is little room, and the names never do. */
.nk-pkc--fill { display: flex; flex-direction: column; justify-content: flex-end; flex: 1 1 0%; height: 100%; min-height: 0; }
.nk-pkc--fill.nk-pkc--words { padding-top: calc(var(--space-1) + var(--space-0-5)); }
.nk-pkc--fill > .nk-pkc__line { flex: 0 1 auto; min-height: 0; }
.nk-pkc--fill > .nk-pkc__names { flex: none; margin-top: calc(var(--space-1) + var(--space-0-5)); }
.nk-pkc__line svg { position: absolute; top: 0; left: 0; display: block; overflow: visible; fill: none; stroke: var(--color-on-card-muted); stroke-width: ${THICK}; stroke-miterlimit: 100; }
.nk-pkc__line svg .nk-pkc__runs { stroke: var(--color-accent-primary); }
/* A word that has no room any more is simply gone. In a card that grows or shrinks, it fades. */
.nk-pkc__value, .nk-pkc__names > span { transition: opacity var(--nk-pkc-fades, 0s), visibility var(--nk-pkc-fades, 0s); }
.nk-pkc__value { position: absolute; white-space: nowrap; font-size: var(--nk-widget-words, inherit); }
:is(.nk-pkc__value, .nk-pkc__names > span)[data-tight] { visibility: hidden; opacity: 0; }
.nk-pkc__names { position: relative; display: grid; margin-top: var(--space-2); color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); text-align: center; overflow-wrap: anywhere; pointer-events: none; }
/* Each name stands below its peak. In little room they stand in one line and give way a little, or every other one stands lower. Of many, some are left out then, and of
   a few, a long word breaks. */
.nk-pkc__names[data-lines] { display: block; height: var(--font-line-height-16); }
.nk-pkc__names[data-lines='2'] { height: calc(2 * var(--font-line-height-16)); }
.nk-pkc__names[data-lines] > span { position: absolute; top: 0; }
.nk-pkc__names[data-lines] > [data-line='1'] { top: var(--font-line-height-16); }
.nk-pkc__names[data-measured] > span, .nk-pkc__names[data-lines] > span { width: max-content; white-space: nowrap; }
.nk-pkc__name--runs { color: var(--color-accent-primary); }
/* The buttons lie below the drawing, so their ground does, too. */
.nk-pkc__rooms { position: absolute; inset: 0; display: grid; margin: 0; padding: 0; list-style: none; }
.nk-pkc__rooms > li { display: grid; min-width: 0; margin: 0; padding: 0; }
.nk-pkc__room { all: unset; box-sizing: border-box; min-width: 0; border-radius: var(--radius-small); cursor: pointer; transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { .nk-pkc__room:hover { background: ${UNDER_THE_MOUSE}; } }
.nk-pkc__room:active { background: ${PRESSED}; }
.nk-pkc__room:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
@media (prefers-reduced-motion: reduce) { .nk-pkc__room { transition: none; } }
${MOUNTAINS_STYLES}`;

const inWords = (value: number): string => value.toLocaleString('en');

interface PeaksProps extends Omit<NockerlPeakChartProps, 'valueFormat'> {
  height: number | 'fill';
  /** The words of its number. */
  written: (one: NockerlPeak) => string;
  /** The same with its name. */
  said: (one: NockerlPeak) => string;
}

/** So high is a drawing at most, however much room its card has. */
const MOST = 132;

/** Up to ten values: a line with a peak for each of them. */
const Peaks = forwardRef<HTMLDivElement, PeaksProps>(function Peaks({ peaks, height: asked, max, written, onOpen, ariaLabel, said, className, ...rest }, ref) {
  const { box, wide, forWords, high: height, hasWords, style } = useDrawing<HTMLDivElement>(asked, { most: MOST });
  const isSeen = useSeen(box);
  const top = max ?? Math.max(...peaks.map(({ value }) => value), 0);
  const highs = peaks.map(({ value }) => highOf(value, top, height, hasWords));
  const now = useFollows(Object.fromEntries(peaks.map(({ id }, i) => [id, { at: isSeen ? highs[i]! : 0 }])), PEAKS, { unless: height });
  const best = highs.indexOf(Math.max(...highs));

  // With words, there is room for the line below its middle and a little more. Without them, its lower edge is the one of the drawing.
  const low = hasWords ? height : height - THICK / 2;
  const { gray, cyan } = peakPaths(peaks.map(({ id, tone }) => ({ high: now[id] ?? 0, isCyan: tone === 'runs' })), wide, low);

  // How wide the numbers are says whether all of them have room, or only the highest one is there. And the names stand in one line or in two, or some are left out.
  const [numbers, names] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const words = peaks.map(written);
  const numbersWide = useWordWidths(numbers, [...words, wide, hasWords].join('\n'));
  const namesWide = useWordWidths(names, [...peaks.map(({ label }) => label), wide, hasWords].join('\n'));
  const room = wide / peaks.length;
  const isTight = wide > 0 && numbersWide.length === peaks.length && !haveRoom(numbersWide, highs, forWords / peaks.length);
  const places = wide > 0 && namesWide.length === peaks.length ? namePlaces(namesWide, wide) : undefined;

  const columns = { gridTemplateColumns: `repeat(${peaks.length}, minmax(0, 1fr))` };
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-pkc', hasWords && 'nk-pkc--words', asked === 'fill' && 'nk-pkc--fill', className].filter(Boolean).join(' ')}
      {...(!onOpen && { role: 'img', 'aria-label': [ariaLabel, peaks.map(said).join(', ')].filter(Boolean).join('. ') })}
    >
      {onOpen && (
        <ul className="nk-pkc__rooms" role="list" aria-label={ariaLabel} style={columns}>
          {peaks.map((one) => (
            <li key={one.id}>
              <button type="button" className="nk-pkc__room" aria-label={said(one)} onClick={() => onOpen(one.id)} />
            </li>
          ))}
        </ul>
      )}
      <div ref={box} className="nk-pkc__line" aria-hidden="true" style={style}>
        {wide > 0 && (
          <svg width={wide} height={hasWords ? height + 2 : height}>
            <path d={gray} />
            {cyan && <path className="nk-pkc__runs" d={cyan} />}
          </svg>
        )}
        {hasWords && (
          <div ref={numbers}>
            {peaks.map(({ id }, i) => (
              <span key={id} className="nk-pkc__value" data-tight={isTight && i !== best ? '' : undefined} style={{ left: `${((i + 0.5) / peaks.length) * 100}%`, bottom: (now[id] ?? 0) + (asked === 'fill' ? 5 : 7), translate: within((i + 0.5) * room, wide) }}>
                {words[i]}
              </span>
            ))}
          </div>
        )}
      </div>
      {hasWords && peaks.length > 0 && (
        <div ref={names} className="nk-pkc__names" data-lines={places && Math.max(...places.map((one) => one?.line ?? 0)) + 1} aria-hidden="true" style={columns}>
          {peaks.map(({ id, label, tone }, i) => (
            <span key={id} className={tone === 'runs' ? 'nk-pkc__name--runs' : undefined} data-line={places?.[i]?.line} data-tight={places && !places[i] ? '' : undefined} style={places?.[i] && { left: places[i].left }}>
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

/**
 * One line with a peak for each value.
 *
 * @example
 * <NockerlPeakChart ariaLabel="Their priority" peaks={[{ id: 'high', label: 'High', value: 41 }, { id: 'medium', label: 'Medium', value: 93 }]} />
 * <NockerlPeakChart ariaLabel="Messages of the last 30 days" peaks={days} />
 */
export const NockerlPeakChart = forwardRef<HTMLDivElement, NockerlPeakChartProps>(function NockerlPeakChart({ height = MOST, valueFormat = inWords, ...props }, ref) {
  const Drawing = props.peaks.length > FEW ? Mountains : Peaks;
  const written = ({ value, said }: NockerlPeak): string => said ?? valueFormat(value);
  return (
    <>
      <Drawing {...props} ref={ref} height={height} written={written} said={(one) => `${one.label}: ${written(one)}`} />
      <ComponentStyles name="peak-chart" css={NOCKERL_PEAK_CHART_STYLES} />
    </>
  );
});

/** LEAF: a line, numbers and names. OWNS button: with `onOpen`, the room of every peak is one, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlPeakChart;
