/**
 * InboxRow is one message in the inbox. Closed, it is a sign, a name and a small line. Open, its name is large, and all that is in it stands below. It
 * is an inner part of `NockerlInbox`, and it is not published.
 *
 * Lucide: alarm-clock, circle-check, archive.
 */
import { memo, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { useComesAndGoes } from '../comesAndGoes.js';
import { FLAGS, piecesOf, saidOf, type NockerlInboxEntry } from '../inbox.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { useRow } from '../rows.js';
import { rises } from '../spring.js';
import { useUnfolds } from '../unfolds.js';
import { InboxEach } from './InboxEach.js';
import { InboxWords } from './InboxWords.js';
import { FLAG } from './TaskRow.js';
import { Unfolds } from './Unfolds.js';

export const INBOX_ROW_STYLES = `
.nk-ibr { position: relative; margin: 0; padding: 0; list-style: none; content-visibility: auto; contain-intrinsic-block-size: auto 75px; }
.nk-ibr__box { position: relative; transition: transform .12s var(--motion-easing-standard); }
/* Between two rows. Around a light there is none, and none above the first one. */
.nk-ibr__line { height: var(--space-px); background: var(--color-card-hairline); transition: opacity .12s; }
.nk-ibr:first-child .nk-ibr__line { opacity: 0; }
.nk-ibr__light { position: absolute; inset: 0; border-radius: var(--radius-control); background: color-mix(in srgb, var(--color-on-card) 6%, transparent); opacity: 0; transition: opacity .12s; }
.nk-ibr__head { box-sizing: border-box; position: relative; display: grid; grid-template-columns: 24px minmax(0, 1fr); column-gap: var(--space-3); align-items: start; width: 100%; margin: 0; padding: var(--space-4) var(--space-3); border: 0; border-radius: var(--radius-control);
  background: transparent; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; text-align: start; text-transform: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.nk-ibr__head:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* The sign stays beside the first line of a name. */
.nk-ibr__sign { display: grid; place-items: center; height: 22px; }
.nk-ibr__its { grid-area: 1 / 1; display: grid; }
.nk-ibr__its svg { display: block; width: 20px; height: 20px; stroke-width: 1.5; }
.nk-ibr__its--waits { color: var(--color-status-warning); }
.nk-ibr__its--waits svg { width: 22px; height: 22px; stroke-width: 1.75; }
.nk-ibr__its--new::before { content: ""; width: 8px; height: 8px; border-radius: var(--radius-pill); background: var(--color-accent-primary); }
.nk-ibr__its--failed { color: var(--color-status-error); }
.nk-ibr__its:is(.nk-ibr__its--failed, .nk-ibr__its--failed-read) svg { stroke-width: 1.75; }
.nk-ibr__its--archived svg { width: 18px; height: 18px; }
.nk-ibr__its--comes { animation: nk-ibr-comes .25s var(--motion-easing-standard); }
.nk-ibr__its--goes { animation: nk-ibr-comes .25s var(--motion-easing-standard) reverse forwards; }
@keyframes nk-ibr-comes { from { opacity: 0; transform: scale(.6); } }
.nk-ibr__says { display: block; position: relative; min-width: 0; }
.nk-ibr__face { box-sizing: border-box; display: block; padding-inline-end: calc(20px + var(--space-3)); }
.nk-ibr__name { box-sizing: border-box; display: block; color: var(--color-on-card); font-size: var(--font-size-16); overflow-wrap: anywhere; text-wrap: pretty; transform-origin: 0 0; transition: color .25s var(--motion-easing-standard); }
.nk-ibr--quiet .nk-ibr__name { color: var(--color-on-card-muted); }
.nk-ibr__name mark, .nk-ibr__found mark { background: none; color: var(--color-accent-primary); }
.nk-ibr__small { display: flex; flex-wrap: wrap; column-gap: var(--space-3); margin-top: var(--space-0-5); }
.nk-ibr__small > span { min-width: 0; overflow-wrap: anywhere; }
.nk-ibr__found { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-top: var(--space-0-5); overflow-wrap: anywhere; }
.nk-ibr__small .nk-ibr__flag { display: inline-flex; align-items: center; gap: var(--space-1); color: var(--color-on-card); }
.nk-ibr__flag svg { display: block; flex: none; }
.nk-ibr__small .nk-ibr__flag--urgent { color: var(--color-status-error); }
:where(.dark, :root[data-theme='dark']) .nk-ibr__small .nk-ibr__flag--urgent { color: color-mix(in srgb, var(--color-status-error) 60%, var(--color-on-card)); }
.nk-ibr__fresh { color: var(--color-accent-primary); }
/* Open. The words of the closed row lie below the ones of the open one, and one sees them only while it moves. */
.nk-ibr__face--large { padding: 0; }
.nk-ibr__face--large .nk-ibr__name.nk-ibr__name { margin-top: calc(-1 * var(--space-0-5)); color: var(--color-on-card); font-size: var(--font-size-24); font-weight: var(--font-weight-extralight); line-height: var(--font-line-height-28); }
.nk-ibr__face--under { position: absolute; inset: 0 0 auto; visibility: hidden; }
.nk-ibr__arrow { position: absolute; inset-block-start: var(--space-4); inset-inline-end: var(--space-3); width: 20px; height: 20px; stroke-width: 1.5; opacity: var(--nk-ibr-arrow, 1); }
.nk-ibr--there { --nk-ibr-arrow: 0; }
/* What is in it begins where its name begins, and goes below the arrow. */
.nk-ibr__inside { box-sizing: border-box; position: relative; display: flow-root; margin-top: calc(-1 * var(--space-4)); padding: 0 var(--space-3) var(--space-4) calc(24px + 2 * var(--space-3)); }
.nk-ibr__does { box-sizing: border-box; display: flex; flex-wrap: wrap; gap: var(--space-2); padding-top: var(--space-4); }
.nk-ibr__quiet-ones { box-sizing: border-box; display: flex; flex-wrap: wrap; column-gap: var(--space-5); padding-top: var(--space-4); }
.nk-ibr__quiet { box-sizing: border-box; position: relative; display: inline-flex; align-items: center; gap: 7px; height: 28px; margin: 0; padding: 0; border: 0; border-radius: var(--radius-small); background: transparent; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; text-transform: none; white-space: nowrap; cursor: pointer; transition: color .12s; -webkit-tap-highlight-color: transparent; }
/* A finger hits more than one sees. */
.nk-ibr__quiet::after { content: ""; position: absolute; inset: -8px calc(-.5 * var(--space-5)); }
.nk-ibr__quiet:hover { color: var(--color-on-card); }
.nk-ibr__quiet:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* At the end of a row there is a check and a box in place of the arrow, only for a mouse. Whoever has none opens the row, and both stand there with words. */
.nk-ibr__quick { position: absolute; inset-block-start: calc(var(--space-px) + var(--space-4)); inset-inline-end: 15px; display: none; gap: var(--space-3); color: var(--color-on-card); }
.nk-ibr__quick button { position: relative; display: block; margin: 0; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; transition: transform .12s var(--motion-easing-standard); }
.nk-ibr__quick button::after { content: ""; position: absolute; inset: -14px -6px; }
.nk-ibr__quick button:last-child::after { inset-inline-end: -14px; }
.nk-ibr__quick button:active { transform: scale(.9); }
.nk-ibr__quick svg { display: block; }
@media (hover: hover) {
  /* The words keep away from the check, so it never lies on one. */
  .nk-ibr__face:not(.nk-ibr__face--large) .nk-ibr__name { padding-inline-end: 20px; }
  .nk-ibr:not(.nk-ibr--open):hover .nk-ibr__light { opacity: 1; }
  .nk-ibr:not(.nk-ibr--open):hover .nk-ibr__line, .nk-ibr:not(.nk-ibr--open):hover + .nk-ibr .nk-ibr__line { opacity: 0; }
  .nk-ibr:hover .nk-ibr__quick { display: flex; }
  .nk-ibr:hover:has(.nk-ibr__quick) .nk-ibr__arrow { opacity: 0; }
}
.nk-ibr:not(.nk-ibr--open) .nk-ibr__box:has(> div > .nk-ibr__head:active) { transform: scale(.992); }
.nk-ibr:not(.nk-ibr--open) .nk-ibr__box:has(> div > .nk-ibr__head:active) .nk-ibr__light { opacity: 1; }
/* Something new has come into it. */
.nk-ibr__light--news { animation: nk-ibr-news 2s var(--motion-easing-standard); }
@keyframes nk-ibr-news { from, 30% { opacity: 1; } to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .nk-ibr__box, .nk-ibr__line, .nk-ibr__light, .nk-ibr__name, .nk-ibr__quiet, .nk-ibr__quick button { transition: none; }
  .nk-ibr__its--comes { animation: none; }
  .nk-ibr__its--goes { display: none; }
}
`;

type Sign = 'waits' | 'new' | 'failed' | 'timer' | 'read' | 'failed-read' | 'archived';
const BOX = (
  <>
    <rect width="20" height="5" x="2" y="3" rx="1" />
    <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" />
  </>
);
export const ArchiveSign = ({ size }: { size: number }) => (
  <NockerlIcon size={size} strokeWidth={1.5}>
    {BOX}
  </NockerlIcon>
);
const DRAWN: Record<Sign, ReactNode> = {
  waits: SIGNS.hand,
  new: null,
  failed: SIGNS.x,
  'failed-read': SIGNS.x,
  timer: (
    <NockerlIcon>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3M6.38 18.7 4 21M17.64 18.67 20 21" />
    </NockerlIcon>
  ),
  read: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="10" />
      <path d="m16 9-5.5 5.5L8 12" />
    </NockerlIcon>
  ),
  archived: <NockerlIcon>{BOX}</NockerlIcon>,
};
/** What happens to a message counts more than what it is about. Only one that has failed and a timer keep their sign when they have been read. */
const signOf = ({ state, kind }: NockerlInboxEntry): Sign => (state === 'waits' || state === 'archived' ? state : kind === 'timer' ? 'timer' : kind === 'failed' ? (state === 'read' ? 'failed-read' : 'failed') : state);

/** When it becomes another one, both are there for a moment. */
function RowSign({ sign }: { sign: Sign }) {
  const [{ now, before }, setSign] = useState<{ now: Sign; before: Sign | undefined }>({ now: sign, before: undefined });
  if (now !== sign) setSign({ now: sign, before: now });
  return (
    <span className="nk-ibr__sign">
      {before && (
        <span key={`${before} goes`} className={`nk-ibr__its nk-ibr__its--${before} nk-ibr__its--goes`}>
          {DRAWN[before]}
        </span>
      )}
      <span key={sign} className={`nk-ibr__its nk-ibr__its--${sign}${before ? ' nk-ibr__its--comes' : ''}`}>
        {DRAWN[sign]}
      </span>
    </span>
  );
}

const Marked = ({ text, words }: { text: string; words: readonly string[] }) => piecesOf(text, words).map((piece, at) => (at % 2 ? <mark key={at}>{piece}</mark> : piece));

interface FaceProps {
  entry: NockerlInboxEntry;
  /** What somebody searches for. */
  words: readonly string[];
  time: string;
  /** How the open one looks, and the closed one that lies below it then. */
  look?: 'large' | 'under' | undefined;
  found?: string | undefined;
}
/** The words of a row, as they are while it is closed, or while it is open. */
function Face({ entry: { name, flag, outcome, from, fresh }, words, time, look, found }: FaceProps) {
  return (
    <span className={look ? `nk-ibr__face nk-ibr__face--${look}` : 'nk-ibr__face'}>
      <span className="nk-ibr__name">
        <Marked text={name} words={words} />
      </span>
      {found && (
        <span className="nk-ibr__found">
          <Marked text={found} words={words} />
        </span>
      )}
      <span className="nk-ibr__small">
        {flag && (
          <span className={`nk-ibr__flag nk-ibr__flag--${flag}`}>
            <NockerlIcon path={FLAG} size={13} strokeWidth={1.75} />
            {FLAGS[flag]}
          </span>
        )}
        {[outcome, from, time].map((text, at) => text && <span key={at}>{text}</span>)}
        {fresh && <span className="nk-ibr__fresh">{fresh}</span>}
      </span>
    </span>
  );
}

/**
 * The name gets larger from its upper left corner. Its small words and its large ones lie over each other while it does, equally large, and soon one sees
 * only the ones that stay. So no word goes into another line half way.
 */
function grow(box: HTMLElement, at: number | undefined): void {
  const says = box.querySelector<HTMLElement>('.nk-ibr__says')!;
  const faces = [...says.children] as HTMLElement[];
  const arrow = box.querySelector<SVGElement>('.nk-ibr__arrow')!;
  if (at === undefined || faces.length < 2) {
    for (const one of [says, arrow, ...faces, ...faces.flatMap((face) => [...face.children])]) one.removeAttribute('style');
    return;
  }
  const between = (from: number, to: number): number => from + (to - from) * at;
  const [small, large] = faces.map((face) => {
    const [name, last] = [face.firstElementChild as HTMLElement, face.lastElementChild as HTMLElement];
    return { face, name, top: name.offsetTop, below: last.offsetTop, high: last.offsetTop + last.offsetHeight, size: parseFloat(getComputedStyle(name).fontSize) };
  });
  const [size, top, below] = [between(small!.size, large!.size), between(small!.top, large!.top), between(small!.below, large!.below)];
  const seen = rises(at, 0, 0.35);
  for (const one of [small!, large!]) {
    one.face.style.visibility = 'visible';
    one.face.style.opacity = `${one === large ? seen : 1 - seen}`;
    one.name.style.transform = `translateY(${top - one.top}px) scale(${size / one.size})`;
    for (const other of [...one.face.children].slice(1) as HTMLElement[]) other.style.transform = `translateY(${below - one.below}px)`;
  }
  says.style.height = `${between(small!.high, large!.high)}px`;
  arrow.style.setProperty('--nk-ibr-arrow', `${1 - rises(at, 0, 0.5)}`);
}

/** What a row asks the inbox for. */
export interface InboxCalls {
  onToggle: (id: string, row: HTMLElement) => void;
  onLater: (id: string) => void;
  /** Without them, nobody can do that, and there is no button for it. */
  onRead: ((id: string) => void) | undefined;
  onArchive: ((id: string) => void) | undefined;
  /** In a row for several messages, somebody has pressed the line of one. It has opened, or with nothing in place of its `id`, it closes. */
  onEach: (id: string, one: string | undefined, line: HTMLElement) => void;
  /** It calls what draws a movement, and holds the row in its place that somebody has touched. */
  around: (draw: () => void) => void;
}

export interface InboxRowProps {
  entry: NockerlInboxEntry;
  words: readonly string[];
  open: boolean;
  comes: boolean;
  goes: boolean;
  /** How many times something new has come into it. */
  news: number | undefined;
  /** Which of both can be done at all. */
  reads: boolean;
  archives: boolean;
  calls: RefObject<InboxCalls>;
  onDone: (id: string) => void;
}

/** What one can do with a message that waits for nobody: "Mark as read", as long as it is new, and "Archive". */
function QuietOnes({ entry: { id, state }, reads, archives, calls }: Pick<InboxRowProps, 'entry' | 'reads' | 'archives' | 'calls'>) {
  const row = useRef<HTMLDivElement>(null);
  const [canRead, canArchive] = [reads && state === 'new', archives && state !== 'archived'];
  const wanted = useMemo(() => [canRead && { id: 'read' }, canArchive && { id: 'archive' }].filter((one) => one !== false), [canRead, canArchive]);
  const seen = useComesAndGoes(wanted, { elements: () => row.current?.children, across: true });
  return (
    <div ref={row} className="nk-ibr__quiet-ones">
      {seen.map(({ item }) =>
        item.id === 'read' ? (
          <button key="read" type="button" className="nk-ibr__quiet" onClick={() => calls.current.onRead?.(id)}>
            <NockerlIcon name="check" size={17} strokeWidth={1.75} />
            Mark as read
          </button>
        ) : (
          <button key="archive" type="button" className="nk-ibr__quiet" onClick={() => calls.current.onArchive?.(id)}>
            <ArchiveSign size={16} />
            Archive
          </button>
        ),
      )}
    </div>
  );
}

const hasButtons = ({ state, action, each }: NockerlInboxEntry): boolean => state === 'waits' || (action !== undefined && !each);
/** Everything in an open row below its name. */
function Inside(props: Pick<InboxRowProps, 'entry' | 'reads' | 'archives' | 'calls'>) {
  const { entry, reads, archives, calls } = props;
  // While the buttons of a question that has been answered fold up, they are still the ones of the question.
  const [asked, setAsked] = useState(entry);
  if (hasButtons(entry) && asked !== entry) setAsked(entry);
  const { action, state } = asked;
  const { id, name, each } = entry;
  return (
    <>
      <Unfolds open holds={each ? 'each' : 'words'}>
        {() => (each ? <InboxEach id={id} about={name} each={each} calls={calls} /> : <InboxWords about={name}>{entry.words}</InboxWords>)}
      </Unfolds>
      <Unfolds open={hasButtons(entry)}>
        {() => (
          <div className="nk-ibr__does">
            {action && !asked.each && <NockerlButton variant="primary" text={action.label} href={action.href} onClick={action.onSelect} />}
            {state === 'waits' && <NockerlButton variant="ghost" text="Later" onClick={() => calls.current.onLater(id)} />}
          </div>
        )}
      </Unfolds>
      <Unfolds open={entry.state !== 'waits' && ((reads && entry.state === 'new') || (archives && entry.state !== 'archived'))}>{() => <QuietOnes {...props} />}</Unfolds>
    </>
  );
}

const isSame = (one: InboxRowProps, other: InboxRowProps): boolean =>
  (Object.keys(one) as (keyof InboxRowProps)[]).every((name) => name === 'entry' || one[name] === other[name]) &&
  (Object.keys({ ...one.entry, ...other.entry }) as (keyof NockerlInboxEntry)[]).every(
    // What one only sees in an open row can be made anew each time that the app draws.
    (name) => one.entry[name] === other.entry[name] || (!one.open && (name === 'words' || name === 'action' || name === 'each' || name === 'at')),
  );

/** One message. As long as nothing about it has changed, it is not drawn again, also when the app has asked its server and has all of them anew. */
export const InboxRow = memo(function InboxRow({ entry, words, open, comes, goes, news, reads, archives, calls, onDone }: InboxRowProps) {
  const { id, state } = entry;
  const { row, box, there: isHere } = useRow({ id, comes, goes, onDone });
  const { there, box: whole } = useUnfolds<HTMLDivElement>(open, { closed: (one) => (one.firstElementChild as HTMLElement).offsetHeight, along: grow, around: (draw) => calls.current.around(draw) });
  const inside = useId();
  const [canRead, canArchive] = [reads && state === 'new', archives && (state === 'new' || state === 'read')];
  const look = ['nk-ibr', state === 'read' || state === 'archived' ? 'nk-ibr--quiet' : '', open ? 'nk-ibr--open' : '', there ? 'nk-ibr--there' : ''].filter(Boolean).join(' ');
  return (
    <li ref={row} className={look} inert={goes}>
      {isHere && (
        <div ref={box} className="nk-ibr__box">
          <div className="nk-ibr__line" />
          <div key={news} className={news ? 'nk-ibr__light nk-ibr__light--news' : 'nk-ibr__light'} />
          <div ref={whole}>
            <button
              type="button"
              className="nk-ibr__head"
              aria-expanded={open}
              aria-controls={there ? inside : undefined}
              aria-label={saidOf(open ? { ...entry, ago: entry.at } : entry)}
              onClick={(event) => calls.current.onToggle(id, event.currentTarget)}
            >
              <RowSign sign={signOf(entry)} />
              <span className="nk-ibr__says">
                <Face entry={entry} words={words} time={entry.ago} found={entry.found} look={there ? 'under' : undefined} />
                {there && <Face entry={entry} words={words} time={entry.at} look="large" />}
              </span>
              <NockerlIcon name="chevronDown" className="nk-ibr__arrow" />
            </button>
            {there && (
              <div id={inside} className="nk-ibr__inside" inert={!open}>
                <Inside entry={entry} reads={reads} archives={archives} calls={calls} />
              </div>
            )}
          </div>
          {!open && (canRead || canArchive) && (
            <div className="nk-ibr__quick" aria-hidden="true">
              {canRead && (
                <button type="button" tabIndex={-1} title="Mark as read" onClick={() => calls.current.onRead?.(id)}>
                  <NockerlIcon name="check" size={19} strokeWidth={1.75} />
                </button>
              )}
              {canArchive && (
                <button type="button" tabIndex={-1} title="Archive" onClick={() => calls.current.onArchive?.(id)}>
                  <ArchiveSign size={18} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}, isSame);

/** CONTAINER: what stands in a message is up to the app. OWNS button: a row, and what one can do with it. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default InboxRow;
