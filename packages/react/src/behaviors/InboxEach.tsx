/**
 * InboxEach is what stands in a row for several messages: a line that shows when they came, and below it each of them, the newest first. One at a time
 * opens in its place. It is an inner part of the inbox, and it is not published.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import type { NockerlInboxOne } from '../inbox.js';
import { dayOf, HIGH, highOf, knownOf, pathsOf, placeOf, type DayPart } from '../inboxEach.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { PEAKS } from '../primitives/TaskSign.js';
import { useRow, useRows, type Row } from '../rows.js';
import { useUnfolds } from '../unfolds.js';
import { useWide } from '../useWide.js';
import { InboxWords } from './InboxWords.js';
import { Unfolds } from './Unfolds.js';

/** Above the flat line is room for the highest peak and for the half of a stroke. */
const LOW = HIGH + 2;

export const INBOX_EACH_STYLES = `
/* It begins where the row has its sign, so that a dot is in the line that it belongs to. */
.nk-ibe { --nk-ibe-words: calc(var(--space-6) + var(--space-3)); box-sizing: border-box; margin-inline-start: calc(-1 * var(--nk-ibe-words)); padding-bottom: var(--space-2); color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
.nk-ibe__day { box-sizing: border-box; padding-top: var(--space-5); padding-inline-start: var(--nk-ibe-words); }
.nk-ibe__line { height: ${LOW + 2}px; }
.nk-ibe__line svg { display: block; overflow: visible; fill: none; stroke: var(--color-on-card-muted); stroke-width: 1.5; stroke-linecap: round; }
.nk-ibe__line .nk-ibe__cyan { stroke: var(--color-accent-primary); }
.nk-ibe__ends { display: flex; justify-content: space-between; column-gap: var(--space-3); margin-top: var(--space-1); font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
.nk-ibe__list { box-sizing: border-box; margin: 0; padding: var(--space-3) 0 0; list-style: none; }
.nk-ibe__one { margin: 0; padding: 0; }
.nk-ibe__head { box-sizing: border-box; position: relative; display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: 44px; margin: 0; padding: 0; padding-inline-start: var(--nk-ibe-words); border: 0; border-radius: var(--radius-control); background: transparent; color: inherit; font: inherit; letter-spacing: normal; text-align: start; text-transform: none; -webkit-tap-highlight-color: transparent; }
button.nk-ibe__head { cursor: pointer; }
.nk-ibe__head:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* Without an arrow, the time still stands below the other ones. */
div.nk-ibe__head { padding-inline-end: calc(var(--icon-md) + var(--space-3)); }
.nk-ibe__name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color .12s; }
.nk-ibe__one--new .nk-ibe__name, button.nk-ibe__head:hover .nk-ibe__name { color: var(--color-on-card); }
.nk-ibe__dot { position: absolute; inset-block-start: calc(50% - var(--space-1)); inset-inline-start: var(--space-2); width: var(--space-2); height: var(--space-2); border-radius: var(--radius-pill); background: var(--color-accent-primary); }
.nk-ibe__said { ${ONLY_SAID} }
.nk-ibe__ago { flex: none; font-size: var(--font-size-14); }
.nk-ibe__head svg { display: block; flex: none; width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; transition: transform var(--motion-duration-fast); }
.nk-ibe__head[aria-expanded="true"] svg { transform: rotate(180deg); }
.nk-ibe__inside { box-sizing: border-box; padding-inline-start: var(--nk-ibe-words); padding-bottom: var(--space-4); }
.nk-ibe__inside .nk-ibw.nk-ibw { padding-top: 0; }
.nk-ibe__does { box-sizing: border-box; padding-top: var(--space-3); }
.nk-ibe__more { box-sizing: border-box; padding-top: var(--space-1); padding-inline-start: var(--nk-ibe-words); padding-bottom: var(--space-1); }
.nk-ibe .nk-ibe__more .nk-more { margin-bottom: 0; color: var(--color-on-card-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-ibe .nk-ibe__more .nk-more svg { width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
@media (prefers-reduced-motion: reduce) { .nk-ibe__name, .nk-ibe__head svg { transition: none; } }
`;

type Parts = ReadonlyMap<number, DayPart>;

/** The peaks begin flat, and each one rises out of the line. */
function Peaks({ parts, wide }: { parts: Parts; wide: number }) {
  const [isUp, setUp] = useState(false);
  useLayoutEffect(() => setUp(true), []);
  const wishes = Object.fromEntries([...parts].map(([part, { many }]) => [`${part}`, { at: isUp ? highOf(many) : 0, out: 0 }]));
  const now = useFollows(wishes, PEAKS, { unless: wide });
  const peaks = Object.entries(now).map(([part, high]) => ({ x: placeOf(Number(part), wide), high, isNew: parts.get(Number(part))?.isNew ?? false }));
  const { gray, cyan } = pathsOf(peaks, wide, LOW);
  return (
    <svg width={wide} height={LOW + 2} viewBox={`0 0 ${wide} ${LOW + 2}`}>
      <path d={gray} />
      {cyan && <path className="nk-ibe__cyan" d={cyan} />}
    </svg>
  );
}

/** When they came. A screen reader hears nothing of it, because the list below it says all of that. */
function Day({ parts, since }: { parts: Parts; since: string }) {
  const [box, wide] = useWide<HTMLDivElement>();
  return (
    <div className="nk-ibe__day" aria-hidden="true">
      <div ref={box} className="nk-ibe__line">
        {wide > 0 && <Peaks parts={parts} wide={wide} />}
      </div>
      <div className="nk-ibe__ends">
        <span>{since}</span>
        <span>now</span>
      </div>
    </div>
  );
}

interface OnesProps {
  ones: readonly NockerlInboxOne[];
  fresh: ReadonlySet<string>;
  open: string | undefined;
  /** They stand behind "Show all". */
  isRest?: boolean | undefined;
  onToggle: (id: string, line: HTMLElement) => void;
  around: (draw: () => void) => void;
}
interface OneProps extends Omit<OnesProps, 'ones' | 'open' | 'fresh'>, Omit<Row<NockerlInboxOne>, 'item'> {
  one: NockerlInboxOne;
  isNew: boolean;
  isOpen: boolean;
  onDone: (id: string) => void;
}

function One({ one: { id, name, ago, words, action }, isNew, isOpen, isRest, comes, goes, onDone, onToggle, around }: OneProps) {
  const { row, box, there } = useRow({ id, comes, goes, onDone, around });
  const inside = useId();
  // While its button folds up, it is still the one that it was.
  const [does, setDoes] = useState(action);
  if (action && does !== action) setDoes(action);
  const canOpen = words !== null || action !== undefined;
  const says = (
    <>
      {isNew && <i className="nk-ibe__dot" />}
      <span className="nk-ibe__name">{name}</span>
      <span className="nk-ibe__ago">{ago}</span>
    </>
  );
  return (
    <li ref={row} className={isNew ? 'nk-ibe__one nk-ibe__one--new' : 'nk-ibe__one'} data-rest={isRest} inert={goes}>
      {there && (
        <div ref={box}>
          {canOpen ? (
            <button
              type="button"
              className="nk-ibe__head"
              aria-expanded={isOpen}
              aria-controls={isOpen ? inside : undefined}
              aria-label={[isNew && 'New', name, ago].filter(Boolean).join(', ')}
              onClick={(event) => onToggle(id, event.currentTarget)}
            >
              {says}
              <NockerlIcon name="chevronDown" />
            </button>
          ) : (
            <div className="nk-ibe__head">
              {isNew && <span className="nk-ibe__said">New, </span>}
              {says}
            </div>
          )}
          <Unfolds open={isOpen && canOpen} around={around}>
            {() => (
              <div id={inside} className="nk-ibe__inside">
                <InboxWords about={name}>{words}</InboxWords>
                <Unfolds open={action !== undefined}>
                  {() => <div className="nk-ibe__does">{does && <NockerlButton size="sm" variant="secondary" text={does.label} href={does.href} onClick={does.onSelect} />}</div>}
                </Unfolds>
              </div>
            )}
          </Unfolds>
        </div>
      )}
    </li>
  );
}

function Ones({ ones, fresh, open, ...rest }: OnesProps) {
  const [rows, onDone] = useRows(ones);
  return rows.map(({ item, comes, goes }) => <One key={`${comes} ${item.id}`} {...rest} one={item} isNew={fresh.has(item.id)} isOpen={open === item.id} comes={comes} goes={goes} onDone={onDone} />);
}

/** Where the rest of them begins. */
function endOf(list: HTMLElement): number {
  const first = list.querySelector('[data-rest]');
  return first ? first.getBoundingClientRect().top - list.getBoundingClientRect().top : list.offsetHeight;
}

/** What it asks the inbox for. */
export interface EachCalls {
  /** In the row with this `id`, somebody has pressed the line of a message. That one opens, or with nothing in place of its own `id`, it closes. */
  onEach: (id: string, one: string | undefined, line: HTMLElement) => void;
  /** It calls what draws a movement, and holds the line in its place that somebody has touched. */
  around: (draw: () => void) => void;
}

export interface InboxEachProps {
  /** The `id` of the row, and its name. */
  id: string;
  about: string;
  each: readonly NockerlInboxOne[];
  calls: RefObject<EachCalls>;
}

export function InboxEach({ id, about, each, calls }: InboxEachProps) {
  const [known, setKnown] = useState(() => knownOf(each));
  let now = known;
  if (known.ones !== each) setKnown((now = knownOf(each, known)));
  const { ones, fresh, many } = now;
  const [moment, setMoment] = useState(Date.now);
  useLayoutEffect(() => setMoment(Date.now()), [ones]);
  const parts = useMemo(() => dayOf(ones, fresh, moment), [ones, fresh, moment]);
  // While the line folds up, it is still the one that it was.
  const [line, setLine] = useState(parts);
  if (parts && line !== parts) setLine(parts);

  const [open, setOpen] = useState<string>();
  const [isAll, setAll] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const hasMore = many < ones.length;
  const { there, box } = useUnfolds<HTMLDivElement>(isAll, { can: hasMore, closed: endOf, button: (list) => list.nextElementSibling });
  const comesBack = useBackIntoView(frame, there);
  const [first, rest] = useMemo(() => [ones.slice(0, many), ones.slice(many)], [ones, many]);
  const [around] = useState(() => (draw: () => void): void => calls.current.around(draw));
  const all: Omit<OnesProps, 'ones'> = {
    fresh, open, around,
    onToggle: (one, button) => {
      const next = open === one ? undefined : one;
      calls.current.onEach(id, next, button);
      setOpen(next);
    },
  };
  const word = isAll ? 'Show less' : `Show all ${ones.length}`;
  return (
    <div ref={frame} className="nk-ibe">
      <Unfolds open={parts !== undefined}>{() => line && <Day parts={line} since={ones.at(-1)?.ago ?? ''} />}</Unfolds>
      <div ref={box}>
        <ul className="nk-ibe__list" aria-label={about}>
          <Ones {...all} ones={first} />
          {there && hasMore && <Ones {...all} ones={rest} isRest />}
        </ul>
      </div>
      {hasMore && (
        <div className="nk-ibe__more">
          <MoreButton
            words={word}
            label={`${word}: ${about}`}
            open={isAll}
            onClick={() => {
              comesBack();
              setAll(!isAll);
            }}
          />
        </div>
      )}
      <ComponentStyles name="inbox-each" css={INBOX_EACH_STYLES} />
    </div>
  );
}

/** CONTAINER: what stands in a message is up to the app. OWNS button: a line, and what opens it. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default InboxEach;
