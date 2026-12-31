/**
 * NockerlBarList says how many there are of a few things: a name, its number, and a bar below them that is as wide as the card. For parts of a whole and for
 * things that one compares in a small card.
 *
 * The longest bar has the largest value. What is over and would make all others tiny is one quiet line below them, without a bar.
 *
 * With `height="fill"` it takes what its card has left: the rows share that height, and when there are more than have room, the last line says how many.
 *
 * The card, its title and its sum belong to the app.
 */
import { forwardRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { MORE_STYLES, moreSaid } from '../moreRows.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { inLarge, sharesHeight, useCardRoom } from '../useCardRoom.js';

/** One row of a `NockerlBarList`. */
export interface NockerlBarRow {
  /** What it is, different from all others. */
  id: string;
  /** Its name. */
  label: string;
  value: number;
  /** What stands there in place of the number, such as "€ 41". */
  said?: string | undefined;
  /** A sign in front of the name, 20 high. */
  icon?: ReactNode;
  /** The color of the bar. `runs` is cyan, for what runs right now. `waits` is yellow, for what is nearly full or empty. `urgent` is red. Every other one is gray. */
  tone?: 'runs' | 'waits' | 'urgent' | undefined;
}

export interface NockerlBarListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The rows, from the top to the bottom: `{ id, label, value, said, icon, tone }`. */
  bars: readonly NockerlBarRow[];
  /** How many there are besides these. The last line says it, and counts the ones that have no room, too. */
  more?: number | undefined;
  /** One quiet line below them, for what is over and would make all others tiny, such as "2,967 done, 588 cancelled". */
  over?: string | undefined;
  /** The value of a bar that is as wide as the card. Without it, that is the largest one. */
  max?: number | undefined;
  /** Makes the words out of a number. Without it, 2967 is "2,967". */
  valueFormat?: ((value: number) => string) | undefined;
  /** `fill` takes what its card has left. Without it, the list is as high as its rows. */
  height?: 'fill' | undefined;
  /** Makes every row a button, and is called with the `id` of the one that somebody has clicked on. */
  onOpen?: ((id: string) => void) | undefined;
  /** What a screen reader calls the list, such as "Open tasks". */
  ariaLabel?: string | undefined;
}

export const NOCKERL_BAR_LIST_STYLES = `
.nk-bl { box-sizing: border-box; min-width: 0; color: var(--color-on-card);
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-bl__rows { display: grid; gap: var(--space-3); margin: 0; padding: 0; list-style: none; }
.nk-bl__rows > li { margin: 0; padding: 0; min-width: 0; }
.nk-bl__row { all: unset; box-sizing: border-box; position: relative; isolation: isolate; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: calc(var(--space-1) + var(--space-0-5)) var(--space-2); width: 100%; }
.nk-bl__icon { display: grid; place-items: center; min-width: var(--space-5); height: var(--space-5); color: var(--color-on-card-muted); }
.nk-bl__icon > svg:not(.nk-ts) { width: var(--icon-md); height: var(--icon-md); }
.nk-bl__name { grid-column: 2; overflow-wrap: anywhere; }
/* Without a sign, the name begins where the bar does. */
.nk-bl__name:first-child { grid-column: 1 / 3; }
.nk-bl__value { white-space: nowrap; }
.nk-bl__track { grid-column: 1 / -1; height: var(--space-1); border-radius: var(--radius-track); background: color-mix(in srgb, var(--color-on-card) 8%, transparent); }
.nk-bl__bar { display: block; height: 100%; width: max(var(--space-1), calc(var(--nk-bl-part) * 100%)); border-radius: inherit; background: var(--color-on-card-muted); transition: width var(--motion-duration-slow) var(--motion-easing-standard); }
.nk-bl__bar--none { width: 0; }
.nk-bl__bar--runs { background: var(--color-accent-primary); }
.nk-bl__bar--waits { background: var(--color-status-warning); }
.nk-bl__bar--urgent { background: var(--color-status-error); }
.nk-bl__over { box-sizing: border-box; margin: 0; padding-top: calc(var(--space-3) + var(--space-0-5)); color: var(--color-on-card-muted); overflow-wrap: anywhere; }
/* As a button, it is as high as its row, with half of the room above and below. So there is nothing between two of them that does nothing. */
button.nk-bl__row { cursor: pointer; }
button.nk-bl__row::before { content: ""; position: absolute; z-index: -1; inset: calc(-1 * var(--space-1) - var(--space-0-5)) calc(-1 * var(--space-2)); border-radius: var(--radius-small); transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { button.nk-bl__row:hover::before { background: ${UNDER_THE_MOUSE}; } }
button.nk-bl__row:active::before { background: ${PRESSED}; }
button.nk-bl__row:focus-visible::before { outline: var(--space-0-5) solid var(--color-accent-primary); }
/* In a card, the rows share its height, and each one has all of the room up to the next. */
.nk-bl--fill { display: flex; flex-direction: column; flex: 1 1 0%; height: 100%; min-height: 0; padding-top: var(--space-1); }
.nk-bl--fill > .nk-bl__over { flex: none; padding-top: var(--space-1); }
${sharesHeight('.nk-bl--fill > .nk-bl__rows', '.nk-bl__row')}
.nk-bl--fill > .nk-bl__rows { gap: 0; }
.nk-bl--fill .nk-bl__row { align-content: center; }
.nk-bl--fill .nk-bl__value { color: var(--color-on-card-muted); }
.nk-bl--fill button.nk-bl__row::before { inset-block: 0; }
${inLarge('.nk-bl--large', '.nk-bl__rows', '.nk-bl__row')}
${MORE_STYLES}
@media (prefers-reduced-motion: reduce) { .nk-bl__bar, button.nk-bl__row::before { transition: none; } }
`;

const written = (value: number): string => value.toLocaleString('en');

/**
 * A name, its number, and a bar below them, for each of a few things.
 *
 * @example
 * <NockerlBarList ariaLabel="Open tasks" bars={[{ id: 'todo', label: 'To do', value: 113 }, { id: 'runs', label: 'In progress', value: 32, tone: 'runs' }]} over="2,967 done" />
 */
export const NockerlBarList = forwardRef<HTMLDivElement, NockerlBarListProps>(function NockerlBarList({ bars, more = 0, over, max, valueFormat = written, height, onOpen, ariaLabel, className, style, ...rest }, ref) {
  const { list, drawn, shown, isFew, isLarge } = useCardRoom<HTMLUListElement>(bars.length, { isOn: height === 'fill', hasMore: more > 0 });
  const top = max ?? Math.max(...bars.map(({ value }) => value), 0);
  const Row = onOpen ? 'button' : 'div';
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-bl', height === 'fill' && 'nk-bl--fill', isLarge && 'nk-bl--large', className].filter(Boolean).join(' ')}
      style={{ ...(isLarge && { '--nk-rows': bars.length + (more > 0 ? 0.8 : 0) }), ...style } as CSSProperties}
    >
      <ul ref={list} className="nk-bl__rows" role="list" aria-label={ariaLabel} data-few={isFew ? '' : undefined}>
        {bars.slice(0, drawn).map(({ id, label, value, said, icon, tone }, i) => (
          <li key={id} data-row={label} data-away={i < shown ? undefined : ''}>
            <Row className="nk-bl__row" {...(onOpen && { type: 'button' as const, onClick: () => onOpen(id) })}>
              {icon && (
                <span className="nk-bl__icon" aria-hidden="true">
                  {icon}
                </span>
              )}
              <span className="nk-bl__name">{label}</span> <span className="nk-bl__value">{said ?? valueFormat(value)}</span>
              <span className="nk-bl__track" aria-hidden="true">
                <span
                  className={['nk-bl__bar', tone && `nk-bl__bar--${tone}`, !(value > 0) && 'nk-bl__bar--none'].filter(Boolean).join(' ')}
                  style={{ '--nk-bl-part': top > 0 ? Math.min(1, Math.max(0, value / top)) : 0 } as CSSProperties}
                />
              </span>
            </Row>
          </li>
        ))}
        {moreSaid(bars.length - shown + more)}
      </ul>
      {over && <p className="nk-bl__over">{over}</p>}
      <ComponentStyles name="bar-list" css={NOCKERL_BAR_LIST_STYLES} />
    </div>
  );
});

/** LEAF: names, numbers and bars. OWNS button: with `onOpen`, a whole row is one, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlBarList;
