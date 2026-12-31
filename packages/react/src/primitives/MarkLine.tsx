/**
 * NockerlMarkLine is the line of a day or of a month, with a red peak at each time when something was wrong. Between them, everything was fine. Without a mark it is
 * only a line, and that is the good news.
 *
 * What was wrong stands above a mark as soon as somebody points at it: with the mouse, with a finger, or with the arrows of the keyboard.
 *
 * The number of them, and what they are, belong to the card around it.
 */
import { forwardRef, useRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { HIGH, markPaths, nearest, placeOf } from '../markLine.js';
import { THICK, within } from '../peakLine.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useDrawing } from '../useDrawing.js';
import { usePointed } from '../usePointed.js';
import { useSeen } from '../useSeen.js';
import { PEAKS } from './TaskSign.js';

/** One mark of a `NockerlMarkLine`. */
export interface NockerlMark {
  /** What it is, different from all others. */
  id: string;
  /** Where it stands: 0 is the beginning of the line, and 1 its end. */
  at: number;
  /** When it was, and what: "7:02 PM, website". */
  label: string;
}

export interface NockerlMarkLineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What was wrong, in any order: `{ id, at, label }`. */
  marks: readonly NockerlMark[];
  /** The word below the beginning of the line, such as "12 AM". */
  from: string;
  /** The word below its end, such as "Now". */
  to: string;
  /** Makes every mark a button, and is called with the `id` of the one that somebody has clicked on. */
  onOpen?: ((id: string) => void) | undefined;
  /** What it shows, for a screen reader, such as "Errors of today". Behind it come the marks. */
  ariaLabel?: string | undefined;
}

/** Above the marks there is room for the words of one of them. */
const MOST = HIGH + 22;
/** Whoever points further away than this means none of them. */
const REACH = 24;
/** A screen reader says so many of them at once. */
const FEW = 10;

export const NOCKERL_MARK_LINE_STYLES = `
/* It stands at the lower edge of its card. From left to right in every language, as the time in it. */
.nk-ml { box-sizing: border-box; position: relative; direction: ltr; display: flex; flex-direction: column; justify-content: flex-end; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; color: var(--color-on-card-muted);
  font: var(--font-weight-label) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); touch-action: pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; border-radius: var(--radius-small); }
.nk-ml:focus { outline: none; }
.nk-ml:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-1); }
.nk-ml__line { position: relative; flex: 0 1 auto; min-height: 0; pointer-events: none; }
.nk-ml__line > svg { position: absolute; top: 0; left: 0; display: block; overflow: visible; fill: none; stroke: currentColor; stroke-width: ${THICK}; stroke-miterlimit: 100; }
.nk-ml__line .nk-ml__red { stroke: var(--color-status-error); }
.nk-ml__said { position: absolute; box-sizing: border-box; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--color-on-card); }
.nk-ml__ends { flex: none; display: flex; justify-content: space-between; gap: var(--space-3); margin-top: calc(var(--space-1) + var(--space-0-5)); pointer-events: none; }
.nk-ml__ends > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The buttons lie below the drawing, so their ground does, too. */
.nk-ml__rooms { position: absolute; inset: 0; margin: 0; padding: 0; list-style: none; }
.nk-ml__rooms > li { position: absolute; inset-block: 0; display: grid; margin: 0; padding: 0; }
.nk-ml__room { all: unset; box-sizing: border-box; min-width: 0; border-radius: var(--radius-small); cursor: pointer; transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { .nk-ml__room:hover { background: ${UNDER_THE_MOUSE}; } }
.nk-ml__room:active { background: ${PRESSED}; }
.nk-ml__room:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
@media (prefers-reduced-motion: reduce) { .nk-ml__room { transition: none; } }
`;

/** Each button goes to the middle between its mark and the next one, and no further than somebody who points would mean. */
const roomOf = (places: readonly number[], i: number, wide: number): { left: number; width: number } => {
  const [x, before = -Infinity, after = Infinity] = [places[i]!, places[i - 1], places[i + 1]];
  const left = Math.max(0, x - REACH, (before + x) / 2);
  return { left, width: Math.max(0, Math.min(wide, x + REACH, (x + after) / 2) - left) };
};

/**
 * A line with a red peak at each time when something was wrong.
 *
 * @example
 * <NockerlMarkLine ariaLabel="Errors of today" marks={[{ id: 'a', at: 0.79, label: '7:02 PM, website' }]} from="12 AM" to="Now" />
 */
export const NockerlMarkLine = forwardRef<HTMLDivElement, NockerlMarkLineProps>(function NockerlMarkLine({ marks, from, to, onOpen, ariaLabel, className, ...rest }, ref) {
  const { box, wide, high: room, hasWords, style } = useDrawing<HTMLDivElement>('fill', { most: MOST, least: 12 });
  const rooms = useRef<HTMLUListElement>(null);
  const isSeen = useSeen(box);

  const all = [...marks].sort((a, b) => a.at - b.at);
  const high = Math.max(0, Math.min(HIGH, room - (hasWords ? 6 : THICK)));
  const places = all.map(({ at }) => placeOf(at, wide, high));
  // They rise out of the line, also one that is new.
  const now = useFollows(Object.fromEntries(all.map(({ id }) => [id, { at: isSeen ? high : 0, out: 0 }])), PEAKS, { unless: `${wide} ${high}` });
  const low = hasWords ? room : room - THICK / 2;
  const { gray, red } = markPaths(all.map(({ id }, i) => ({ x: places[i]!, high: now[id] ?? 0 })), wide, low);

  const { chosen, stop, handlers } = usePointed({ many: all.length, box, rooms, find: (x) => nearest(places, x, REACH), said: (i) => all[i]!.label });
  const labels = all.length > FEW ? `${all.length} in all, the last one ${all.at(-1)!.label}` : all.map(({ label }) => label).join('; ') || 'None';
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-ml', className].filter(Boolean).join(' ')}
      {...(!onOpen && { role: 'img', 'aria-label': `${ariaLabel ?? `${from} to ${to}`}. ${labels}`, tabIndex: all.length > 0 ? 0 : undefined })}
      {...(all.length > 0 && handlers(rest))}
    >
      {onOpen && (
        <ul ref={rooms} className="nk-ml__rooms" role="list" aria-label={ariaLabel}>
          {all.map(({ id, label }, i) => (
            <li key={id} style={roomOf(places, i, wide)}>
              <button type="button" className="nk-ml__room" tabIndex={i === stop ? 0 : -1} aria-label={label} onClick={() => onOpen(id)} />
            </li>
          ))}
        </ul>
      )}
      <div ref={box} className="nk-ml__line" aria-hidden="true" style={style}>
        {wide > 0 && (
          <svg width={wide} height={hasWords ? room + 2 : room}>
            <path d={gray} />
            {red && <path className="nk-ml__red" d={red} />}
          </svg>
        )}
        {chosen !== undefined && wide > 0 && (
          <span className="nk-ml__said" style={{ left: places[chosen], bottom: (hasWords ? 2 : 0) + high + 5, translate: within(places[chosen]!, wide) }}>
            {all[chosen]!.label}
          </span>
        )}
      </div>
      {hasWords && (
        <div className="nk-ml__ends" aria-hidden="true">
          <span>{from}</span>
          <span>{to}</span>
        </div>
      )}
      <ComponentStyles name="mark-line" css={NOCKERL_MARK_LINE_STYLES} />
    </div>
  );
});

/** LEAF: a line, its marks and words. OWNS button: with `onOpen`, the room of every mark is one, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlMarkLine;
