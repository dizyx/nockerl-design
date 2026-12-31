/**
 * Mountains is what a NockerlPeakChart draws with more than ten values: the mountains of the logo on a cyan line, in front of each other. Only the highest one
 * has its number. Under the mouse, a finger or the keyboard the line rises around one of them, and above it stands what it is.
 */
import { forwardRef, useEffect, useRef, useState } from 'react';
import type { FocusEvent, HTMLAttributes, KeyboardEvent, PointerEvent } from 'react';
import { useAnnounce } from '../announce.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { facesOf, LINE, lineAround, middlesOf, mountainOf, namesThere, namesWithRoom, slopeOf, SMALL_LINE } from '../mountains.js';
import { hasRing } from '../opening.js';
import { WITH_WORDS, within } from '../peakLine.js';
import { useSeen } from '../useSeen.js';
import { useWide } from '../useWide.js';
import { useWordWidths } from '../useWordWidths.js';
import { PEAKS } from './TaskSign.js';

export const MOUNTAINS_STYLES = `
.nk-pkc--many { touch-action: pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; border-radius: var(--radius-small); }
.nk-pkc--many:focus { outline: none; }
.nk-pkc--many:focus-visible, .nk-pkc--many:has(.nk-pkc__room:focus-visible) { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-1); }
/* Mountains lie in front of each other, so their sides are solid. The light comes from the left, so that side is the lighter one in both themes. */
.nk-pkc__light { fill: color-mix(in srgb, var(--color-on-card-muted) 50%, var(--color-card-surface1)); }
.nk-pkc__shade { fill: color-mix(in srgb, var(--color-on-card-muted) 78%, var(--color-card-surface1)); }
:where(.dark, :root[data-theme='dark']) .nk-pkc__light { fill: color-mix(in srgb, var(--color-on-card-muted) 85%, var(--color-card-surface1)); }
:where(.dark, :root[data-theme='dark']) .nk-pkc__shade { fill: color-mix(in srgb, var(--color-on-card-muted) 48%, var(--color-card-surface1)); }
.nk-pkc__line svg .nk-pkc__light, .nk-pkc__line svg .nk-pkc__shade { stroke: none; }
.nk-pkc__line svg .nk-pkc__ground { stroke: var(--color-accent-primary); stroke-width: ${LINE}; }
.nk-pkc--many:not(.nk-pkc--words) .nk-pkc__ground { stroke-width: ${SMALL_LINE}; opacity: .8; }
/* It stands above the middle of its mountain, and never beyond the end of the line. */
.nk-pkc__said { position: absolute; box-sizing: border-box; display: flex; align-items: baseline; gap: calc(var(--space-1) + var(--space-0-5)); max-width: 100%; white-space: nowrap; }
.nk-pkc__whose { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
.nk-pkc__names--many { display: flex; justify-content: space-between; gap: var(--space-3); }
.nk-pkc__names--many > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-pkc__names--many > .nk-pkc__between { position: absolute; top: 0; translate: -50%; overflow: visible; }
.nk-pkc__between[data-tight] { visibility: hidden; }
/* The line around its mountain says which one it is. */
.nk-pkc--many .nk-pkc__rooms { display: block; }
.nk-pkc--many .nk-pkc__rooms > li { position: absolute; inset-block: 0; }
.nk-pkc--many .nk-pkc__room { border-radius: 0; background: none; }
.nk-pkc--many .nk-pkc__room:focus-visible { outline: none; }
`;

const roomsOf = (list: HTMLElement): HTMLElement[] => [...list.querySelectorAll<HTMLElement>('.nk-pkc__room')];

/** What the part does, and what the app does with the same event. */
const both =
  <E,>(ours: (event: E) => unknown, theirs?: (event: E) => void) =>
  (event: E): void => {
    theirs?.(event);
    ours(event);
  };

interface Value {
  id: string;
  label: string;
  value: number;
}
/** The props of a NockerlPeakChart, with everything that has a default there. */
interface MountainsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  peaks: readonly Value[];
  height: number;
  max?: number | undefined;
  valueFormat: (value: number) => string;
  onOpen?: ((id: string) => void) | undefined;
  ariaLabel?: string | undefined;
  said: (one: Value) => string;
}

export const Mountains = forwardRef<HTMLDivElement, MountainsProps>(function Mountains({ peaks, height, max, valueFormat, onOpen, ariaLabel, said, className, ...rest }, ref) {
  const [box, wide] = useWide<HTMLDivElement>();
  const rooms = useRef<HTMLUListElement>(null);
  const isSeen = useSeen(box);
  const announce = useAnnounce();
  const hasWords = height >= WITH_WORDS;
  const last = peaks.length - 1;

  const top = max ?? Math.max(...peaks.map(({ value }) => value), 0);
  const highs = peaks.map(({ value }) => mountainOf(value, top, height));
  const slope = slopeOf(height, wide, peaks.length);
  const middles = middlesOf(highs, wide, slope);
  const now = useFollows(Object.fromEntries(peaks.map(({ id }, i) => [id, { at: isSeen ? highs[i]! : 0 }])), PEAKS, { unless: height });
  const ends = useFollows({ first: { at: middles[0]! }, last: { at: middles[last]! } }, PEAKS, { unless: `${wide} ${height}` });
  const step = (ends.last! - ends.first!) / last;
  const best = highs.indexOf(Math.max(...highs));

  // The mouse or a finger is over one of them, or the keyboard is on one. The line rises around it, and sinks again at the place where it was.
  const [over, setOver] = useState<number>();
  const [on, setOn] = useState<number>();
  const one = over ?? on;
  const chosen = one === undefined ? undefined : Math.min(one, last);
  const peak = useFollows(chosen === undefined ? {} : { x: { at: middles[chosen]! }, high: { at: highs[chosen]!, out: 0 } }, PEAKS, { unless: wide });

  const point = ({ clientX }: PointerEvent): void => {
    const { left, width } = box.current!.getBoundingClientRect();
    if (step > 0) setOver(Math.max(0, Math.min(last, Math.round((((clientX - left) * wide) / width - ends.first!) / step))));
  };
  const go = (event: KeyboardEvent): void => {
    const from = chosen ?? last;
    const to = new Map([['ArrowLeft', from - 1], ['ArrowRight', from + 1], ['Home', 0], ['End', last]]).get(event.key);
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, to));
    setOver(undefined);
    setOn(next);
    if (rooms.current) roomsOf(rooms.current)[next]!.focus();
    else if (next !== on) announce(said(peaks[next]!));
  };
  const isPointed = hasWords || !!onOpen;
  const isOver = over !== undefined;
  useEffect(() => {
    if (!isOver) return;
    const elsewhere = ({ target }: Event): void => void (box.current?.parentElement?.contains(target as Node) || setOver(undefined));
    document.addEventListener('pointerdown', elsewhere, true);
    return () => document.removeEventListener('pointerdown', elsewhere, true);
  }, [box, isOver]);

  // As many names as have room. The ones that could have some are there, so that their width is known.
  const there = namesThere(peaks.length, wide);
  const names = useRef<HTMLDivElement>(null);
  const widths = useWordWidths(names, [...there.map((i) => peaks[i]!.label), wide].join('\n'));
  const shown = widths.length === there.length ? namesWithRoom(there, widths, middles, wide) : [];

  const low = hasWords ? height : height - SMALL_LINE / 2;
  const x = (i: number): number => ends.first! + step * i;
  const saidAt = chosen === undefined ? x(best) : (peak.x ?? middles[chosen]!);
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-pkc nk-pkc--many', hasWords && 'nk-pkc--words', className].filter(Boolean).join(' ')}
      {...(!onOpen && { role: 'img', 'aria-label': [ariaLabel, peaks.map(said).join(', ')].filter(Boolean).join('. '), tabIndex: hasWords ? 0 : undefined })}
      {...(isPointed && {
        onPointerDown: both(point, rest.onPointerDown),
        onPointerMove: both(point, rest.onPointerMove),
        // A finger that has gone leaves the words there. They go when it touches something else, and when it scrolls.
        onPointerLeave: both(({ pointerType }: PointerEvent) => pointerType !== 'touch' && setOver(undefined), rest.onPointerLeave),
        onPointerCancel: both(() => setOver(undefined), rest.onPointerCancel),
        onKeyDown: both(go, rest.onKeyDown),
        onFocus: both(({ target }: FocusEvent) => hasRing(target) && setOn((was) => (rooms.current ? roomsOf(rooms.current).indexOf(target as HTMLElement) : (was ?? last))), rest.onFocus),
        onBlur: both(() => setOn(undefined), rest.onBlur),
      })}
    >
      {onOpen && (
        <ul ref={rooms} className="nk-pkc__rooms" role="list" aria-label={ariaLabel}>
          {peaks.map((each, i) => (
            <li key={each.id} style={{ left: i === 0 ? 0 : x(i - 0.5), right: i === last ? 0 : wide - x(i + 0.5) }}>
              <button type="button" className="nk-pkc__room" tabIndex={i === (on ?? last) ? 0 : -1} aria-label={said(each)} onClick={() => onOpen(each.id)} />
            </li>
          ))}
        </ul>
      )}
      <div ref={box} className="nk-pkc__line" aria-hidden="true" style={{ height: hasWords ? height + 2 : height }}>
        {wide > 0 && (
          <svg width={wide} height={hasWords ? height + 2 : height}>
            {peaks
              .map(({ id }, i) => ({ id, i, high: now[id] ?? 0 }))
              .filter(({ high }) => high > 0)
              .sort((a, b) => b.high - a.high)
              .map(({ id, i, high }) => {
                const { light, shade } = facesOf(x(i), high, low, slope);
                return (
                  <g key={id}>
                    <path className="nk-pkc__shade" d={shade} />
                    <path className="nk-pkc__light" d={light} />
                  </g>
                );
              })}
            <path className="nk-pkc__ground" d={lineAround(peak.x ?? 0, peak.high ?? 0, low, slope, wide)} />
          </svg>
        )}
        {hasWords && wide > 0 && (
          <span
            className="nk-pkc__said"
            style={{ bottom: chosen === undefined ? (now[peaks[best]!.id] ?? 0) + 5 : height - 19, left: saidAt, translate: within(saidAt, wide) }}
          >
            {chosen !== undefined && <span className="nk-pkc__whose">{peaks[chosen]!.label}</span>}
            <span>{valueFormat(peaks[chosen ?? best]!.value)}</span>
          </span>
        )}
      </div>
      {hasWords && (
        <div ref={names} className="nk-pkc__names nk-pkc__names--many" aria-hidden="true">
          {there.map((i) => (
            <span key={peaks[i]!.id} {...(i > 0 && i < last && { className: 'nk-pkc__between', style: { left: x(i) }, 'data-tight': shown.includes(i) ? undefined : '' })}>
              {peaks[i]!.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

/** LEAF: a line, its mountains and words. OWNS button: with `onOpen`, the room of every one is a button, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;
