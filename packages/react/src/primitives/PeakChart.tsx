/**
 * NockerlPeakChart is one line with a peak for each value. The higher a peak, the more there is. For a few things that one compares, and for days. For parts of
 * a whole take a NockerlBarList.
 *
 * The number stands above its peak, and the name below the line. Up to ten have both of them. With more, only the first and the last name are there, and the
 * number of the highest peak. A small one has no words at all, so it fits into a row.
 *
 * The card and its title belong to the app.
 */
import { forwardRef, useLayoutEffect, useState } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { FEW, haveRoom, highOf, peakPaths, THICK, WITH_WORDS, within } from '../peakLine.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useSeen } from '../useSeen.js';
import { useWide } from '../useWide.js';
import { Mountains, MOUNTAINS_STYLES } from './Mountains.js';
import { PEAKS } from './TaskSign.js';

/** One peak of a `NockerlPeakChart`. */
export interface NockerlPeak {
  /** What it is, different from all others. */
  id: string;
  /** Its name. */
  label: string;
  value: number;
  /** `runs` is cyan, for the one that runs right now, or for today. Every other one is gray. */
  tone?: 'runs' | undefined;
}

export interface NockerlPeakChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The values, from left to right: `{ id, label, value, tone }`. */
  peaks: readonly NockerlPeak[];
  /** How high the drawing is down to its line, in pixels. The names stand below that. With less than 48 there are no names and no numbers, so it fits into a row. */
  height?: number | undefined;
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
.nk-pkc__line svg { position: absolute; top: 0; left: 0; display: block; overflow: visible; fill: none; stroke: var(--color-on-card-muted); stroke-width: ${THICK}; stroke-miterlimit: 100; }
.nk-pkc__line svg .nk-pkc__runs { stroke: var(--color-accent-primary); }
.nk-pkc__value { position: absolute; white-space: nowrap; }
.nk-pkc__value[data-tight] { visibility: hidden; }
.nk-pkc__names { position: relative; display: grid; margin-top: var(--space-2); color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); text-align: center; overflow-wrap: anywhere; pointer-events: none; }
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

const written = (value: number): string => value.toLocaleString('en');

interface PeaksProps extends NockerlPeakChartProps {
  height: number;
  said: (one: NockerlPeak) => string;
  valueFormat: (value: number) => string;
}

/** Up to ten values: a line with a peak for each of them. */
const Peaks = forwardRef<HTMLDivElement, PeaksProps>(function Peaks({ peaks, height, max, valueFormat, onOpen, ariaLabel, said, className, ...rest }, ref) {
  const [box, wide] = useWide<HTMLDivElement>();
  const isSeen = useSeen(box);
  const hasWords = height >= WITH_WORDS;
  const top = max ?? Math.max(...peaks.map(({ value }) => value), 0);
  const highs = peaks.map(({ value }) => highOf(value, top, height));
  const now = useFollows(Object.fromEntries(peaks.map(({ id }, i) => [id, { at: isSeen ? highs[i]! : 0 }])), PEAKS, { unless: height });
  const best = highs.indexOf(Math.max(...highs));

  // With words, there is room for the line below its middle and a little more. Without them, its lower edge is the one of the drawing.
  const low = hasWords ? height : height - THICK / 2;
  const { gray, cyan } = peakPaths(peaks.map(({ id, tone }) => ({ high: now[id] ?? 0, isCyan: tone === 'runs' })), wide, low);

  // How wide the numbers are says whether all of them have room, or only the highest one is there.
  const [widths, setWidths] = useState<readonly number[]>([]);
  const numbers = peaks.map(({ value }) => valueFormat(value));
  const key = numbers.join('\n');
  useLayoutEffect(() => {
    const next = [...box.current!.querySelectorAll<HTMLElement>('.nk-pkc__value')].map((one) => one.offsetWidth);
    setWidths((was) => (was.join() === next.join() ? was : next));
  }, [box, key, wide]);
  const room = wide / peaks.length;
  const isTight = wide > 0 && widths.length === numbers.length && !haveRoom(widths, highs, room);

  const columns = { gridTemplateColumns: `repeat(${peaks.length}, minmax(0, 1fr))` };
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-pkc', hasWords && 'nk-pkc--words', className].filter(Boolean).join(' ')}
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
      <div ref={box} className="nk-pkc__line" aria-hidden="true" style={{ height: hasWords ? height + 2 : height }}>
        {wide > 0 && (
          <svg width={wide} height={hasWords ? height + 2 : height}>
            <path d={gray} />
            {cyan && <path className="nk-pkc__runs" d={cyan} />}
          </svg>
        )}
        {hasWords &&
          peaks.map(({ id }, i) => (
            <span key={id} className="nk-pkc__value" data-tight={isTight && i !== best ? '' : undefined} style={{ left: `${((i + 0.5) / peaks.length) * 100}%`, bottom: (now[id] ?? 0) + 7, translate: within((i + 0.5) * room, wide) }}>
              {numbers[i]}
            </span>
          ))}
      </div>
      {hasWords && peaks.length > 0 && (
        <div className="nk-pkc__names" aria-hidden="true" style={columns}>
          {peaks.map(({ id, label, tone }) => (
            <span key={id} className={tone === 'runs' ? 'nk-pkc__name--runs' : undefined}>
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
 * <NockerlPeakChart ariaLabel="Messages of the last days" height={24} peaks={days} />
 */
export const NockerlPeakChart = forwardRef<HTMLDivElement, NockerlPeakChartProps>(function NockerlPeakChart({ height = 132, valueFormat = written, ...props }, ref) {
  const Drawing = props.peaks.length > FEW ? Mountains : Peaks;
  return (
    <>
      <Drawing {...props} ref={ref} height={height} valueFormat={valueFormat} said={({ label, value }) => `${label}: ${valueFormat(value)}`} />
      <ComponentStyles name="peak-chart" css={NOCKERL_PEAK_CHART_STYLES} />
    </>
  );
});

/** LEAF: a line, numbers and names. OWNS button: with `onOpen`, the room of every peak is one, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlPeakChart;
