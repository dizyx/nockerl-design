/**
 * NockerlInbox is what somebody has to know or to answer, one row for each message: the ones that wait first, then the new ones, and below them in gray
 * what has been read. One at a time opens in its place. It brings its own card along.
 *
 * The app says what there is, in which order it stands, and what a button does. What is open and what moves is up to the inbox. A row that has been read
 * keeps its place while somebody looks at it, and goes to the other gray ones when nobody does.
 *
 * Lucide: inbox.
 */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { HTMLAttributes, KeyboardEvent, RefObject } from 'react';
import { useAnnounce } from '../announce.js';
import { InboxHead, type InboxHeadCalls } from '../behaviors/InboxHead.js';
import { INBOX_ROW_STYLES, InboxRow, type InboxCalls } from '../behaviors/InboxRow.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { endsAWord } from '../composing.js';
import { dropShadow } from '../dropShadow.js';
import { isQuiet, nothingOf, wordsOf, type NockerlInboxEntry, type NockerlInboxFilter, type NockerlInboxShow } from '../inbox.js';
import { useInboxPlace } from '../inboxPlace.js';
import { arrives, isOther, listOf, marks, NOTHING_YET, opens, released, type InboxView } from '../inboxView.js';
import { spend } from '../layers.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlSkeleton, NockerlSkeletonGroup } from '../primitives/Skeleton.js';
import { useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { useUnfolds } from '../unfolds.js';
import { NockerlEmptyState } from './EmptyState.js';

export const NOCKERL_INBOX_STYLES = `
/* As high as what is in it, and never higher than the room around it. Then the rows scroll, and the head stays. */
.nk-ib { ${IS_SOLID} box-sizing: border-box; position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; max-height: 100%; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card);
  background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); box-shadow: ${dropShadow('level2')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); color: var(--color-on-card); font-family: var(--font-family-sans); text-align: start; }
/* The rows are as wide as the card without its edges, also when a scroll bar lies over the free space beside them. */
.nk-ib__room { flex: 0 1 auto; display: flex; flex-direction: column; min-height: 0; container-type: inline-size; }
.nk-ib__scrolls { flex: 0 1 auto; min-height: 0; overflow: hidden auto; scrollbar-width: thin; border-radius: 0 0 calc(var(--radius-card) - var(--space-px)) calc(var(--radius-card) - var(--space-px)); }
/* While the card gets higher, there is more in it than one sees, and that is no reason for a scroll bar. */
.nk-ib__room[style*="height"] > .nk-ib__scrolls { scrollbar-width: none; }
.nk-ib__body { position: relative; box-sizing: border-box; width: calc(100cqi - 2 * var(--space-3)); margin-inline-start: var(--space-3); }
/* The last rows are near, and the app gets more of them in time. */
.nk-ib__end { position: absolute; inset: auto 0 0; height: min(600px, 100%); visibility: hidden; pointer-events: none; }
/* The first row has no line above it, only its place. */
.nk-ib__rows { box-sizing: border-box; margin: calc(-1 * var(--space-px)) 0 0; padding: 0 0 var(--space-3); list-style: none; }
.nk-ib__rows:empty { padding: 0; }
.nk-ib__rows--drawn > .nk-ibr { content-visibility: visible; }
.nk-ib__failed { box-sizing: border-box; display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; align-items: center; column-gap: var(--space-3); padding: var(--space-2) var(--space-3) var(--space-3); border-bottom: var(--space-px) solid var(--color-card-hairline); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
.nk-ib__failed > svg { justify-self: center; width: 20px; height: 20px; stroke-width: 1.75; color: var(--color-status-error); }
.nk-ib__nothing .nk-es.nk-es { padding-block: var(--space-6) var(--space-10); }
.nk-ib__nothing .nk-es__title.nk-es__title { font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; }
.nk-ib__gray { box-sizing: border-box; padding-bottom: var(--space-3); }
.nk-ib__gray-row { box-sizing: border-box; display: grid; grid-template-columns: 24px minmax(0, 1fr); column-gap: var(--space-3); justify-items: start; padding: var(--space-4) var(--space-3); }
.nk-ib__gray-row + .nk-ib__gray-row { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-ib__gray-row > .nk-sk:first-child { justify-self: center; }
.nk-ib__gray-row > div { box-sizing: border-box; display: grid; gap: calc(var(--space-2) + var(--space-0-5)); width: 100%; padding-block: var(--space-1); }
`;

export interface NockerlInboxProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The messages, in the order in which they should stand: what waits, what is new, what has been read. */
  entries: readonly NockerlInboxEntry[];
  /** How many wait or are new, also the ones that `entries` does not have. Without it, the inbox counts the ones that it has. */
  count?: number | undefined;
  /** Which ones they are: `open` for everything that is not in the archive, `new`, `archived`, or `all`. */
  show?: NockerlInboxShow | undefined;
  /** Called when somebody chooses something else behind the three dots. */
  onShow?: ((show: NockerlInboxShow) => void) | undefined;
  /** Called with the `id` of the message that somebody has opened, so that the app marks it as read. Not for the one that is open by itself. */
  onOpen?: ((id: string) => void) | undefined;
  /** Called with the `id` of a row for several messages, and with the one of the message in it that somebody has opened, so that the app loads its words. */
  onOpenEach?: ((id: string, one: string) => void) | undefined;
  /** Called with "Mark as read", which a new message has. */
  onRead?: ((id: string) => void) | undefined;
  /** Called with "Archive". The row folds up as soon as `entries` has the message no more. */
  onArchive?: ((id: string) => void) | undefined;
  /** Called with "Mark all as read", behind the three dots. */
  onReadAll?: (() => void) | undefined;
  /** Called with "Archive all that is read", behind the three dots. */
  onArchiveRead?: (() => void) | undefined;
  /** What somebody searches for. An empty text is the empty field, and without it nobody searches. */
  search?: string | undefined;
  /** Called with each letter, and with nothing when the search is over. With it, there is a magnifier in the head. */
  onSearch?: ((search: string | undefined) => void) | undefined;
  /** What somebody can search by, below the field. */
  filters?: readonly NockerlInboxFilter[] | undefined;
  /** Called with the `id` of a filter and the one of a choice, or without a choice when somebody takes it away. */
  onFilter?: ((filter: string, choice: string | undefined) => void) | undefined;
  /** There are more than these. */
  more?: boolean | undefined;
  /** Called before somebody reaches the last one of them. */
  onMore?: (() => void) | undefined;
  /** The app is still asking. The rows that are there stay, and without any there are gray ones after a moment. */
  isLoading?: boolean | undefined;
  /** The app has no answer. That stands above the rows. */
  hasFailed?: boolean | undefined;
  /** Called with "Try again". */
  onRetry?: (() => void) | undefined;
  /** The `id` of the message that is open at the beginning, like the one that a notification on a phone has led to. Without it, the first one that waits is. */
  firstOpen?: string | undefined;
  /** Called with the x in the head. Without it, there is none. */
  onClose?: (() => void) | undefined;
}

const TRAY = (
  <NockerlIcon strokeWidth={1.5}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </NockerlIcon>
);
/** How wide the names and the small lines of the gray rows are. */
const GRAY = ['64% 34%', '82% 42%', '56% 30%', '74% 38%', '48% 28%'];

/** Whether something takes longer than a moment, after 0.3 seconds. */
function useLong(isRunning: boolean): boolean {
  const [isLong, setLong] = useState(false);
  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => setLong(true), 300);
    return () => {
      clearTimeout(timer);
      setLong(false);
    };
  }, [isRunning]);
  return isRunning && isLong;
}

interface RowsProps {
  view: InboxView;
  words: readonly string[];
  reads: boolean;
  archives: boolean;
  calls: RefObject<InboxCalls>;
}
function Rows({ view: { shown, open, news }, words, reads, archives, calls }: RowsProps) {
  const [rows, onDone] = useRows(shown);
  const list = useRef<HTMLUListElement>(null);
  // Whatever can make a row higher counts, too, or the ones below it would jump.
  const order = JSON.stringify(rows.map(({ item: { id, name, flag, outcome, from, ago, fresh, found }, comes }) => [id, comes, name, flag, outcome, from, ago, fresh, found]));
  return (
    <Slides order={order} list={list}>
      <ul ref={list} className="nk-ib__rows" aria-label="Inbox">
        {rows.map(({ item, comes, goes }) => (
          <InboxRow key={`${comes} ${item.id}`} entry={item} comes={comes} goes={goes} open={item.id === open} news={news.get(item.id)} words={words} reads={reads} archives={archives} calls={calls} onDone={onDone} />
        ))}
      </ul>
    </Slides>
  );
}

/**
 * The inbox.
 *
 * @example
 * <NockerlInbox entries={entries} count={4} show={show} onShow={setShow} onOpen={markAsRead} onArchive={archive} search={search} onSearch={setSearch} />
 */
export const NockerlInbox = forwardRef<HTMLDivElement, NockerlInboxProps>(function NockerlInbox(
  {
    entries, count: counted, show = 'open', onShow, onOpen, onOpenEach, onRead, onArchive, onReadAll, onArchiveRead, search, onSearch, filters = [], onFilter,
    more = false, onMore, isLoading = false, hasFailed = false, onRetry, firstOpen, onClose, className, onKeyDown, ...rest
  },
  ref,
) {
  const count = counted ?? entries.filter((entry) => !isQuiet(entry)).length;
  const [isScrolled, setScrolled] = useState(false);
  const [view, setView] = useState(NOTHING_YET);
  let now = view;
  // Without an answer of the app, everything stays as it is for a moment.
  const isEmptyYet = isLoading && entries.length === 0;
  const arrival = { entries, list: listOf(show, search, filters), firstOpen, isScrolled };
  if (!isEmptyYet && isOther(view, arrival)) setView((now = arrives(view, arrival)));
  const isGray = useLong(isEmptyYet);
  const isThere = now.entries !== undefined;
  // Another list makes the card higher or lower, and what is in it is simply there.
  const { box: room } = useUnfolds<HTMLDivElement>(isThere || isGray, { holds: isGray ? 'gray rows' : `${now.turn}` });

  const scroller = useRef<HTMLDivElement>(null);
  const { touch, around, remember, keepFocus } = useInboxPlace(scroller, now);
  const calls = useRef<InboxCalls>({ onToggle: () => {}, onLater: () => {}, onRead: undefined, onArchive: undefined, onEach: () => {}, around });
  useLayoutEffect(() => {
    calls.current = {
      around,
      onToggle: (id, row) => {
        touch(row);
        setView((one) => opens(one, one.open === id ? undefined : id));
        if (now.open !== id) onOpen?.(id);
      },
      onLater: () => {
        keepFocus();
        setView((one) => opens(one, undefined));
      },
      onRead: (id) => {
        keepFocus();
        setView((one) => marks(one, 'read', [id]));
        onRead?.(id);
      },
      onArchive: (id) => {
        keepFocus(show !== 'all');
        setView((one) => marks(one, 'archived', [id]));
        onArchive?.(id);
      },
      onEach: (id, one, line) => {
        touch(line);
        if (one !== undefined) onOpenEach?.(id, one);
      },
    };
  });

  const root = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  useEffect(() => {
    // Nobody looks at it any more.
    const release = (): void => setView(released);
    const onHide = (): void => void (document.hidden && release());
    document.addEventListener('visibilitychange', onHide);
    const isSeen = new IntersectionObserver((all) => void (all.at(-1)!.isIntersecting || release()));
    isSeen.observe(root.current!);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      isSeen.disconnect();
    };
  }, []);

  const onScroll = (): void => setScrolled(scroller.current!.scrollTop > 0);

  const end = useRef<HTMLDivElement>(null);
  const asks = useRef(onMore);
  useLayoutEffect(() => void (asks.current = onMore));
  useEffect(() => {
    if (!more || isLoading || !end.current) return;
    // A new one each time, because it says at once whether the end is still near.
    const isNear = new IntersectionObserver((all) => {
      if (!all.at(-1)!.isIntersecting) return;
      isNear.disconnect();
      asks.current?.();
    });
    isNear.observe(end.current);
    return () => isNear.disconnect();
  }, [more, isLoading, now.entries]);

  const announce = useAnnounce();
  const said = useRef(count);
  useEffect(() => {
    if (said.current === count) return;
    said.current = count;
    announce(count > 0 ? `${count} new` : 'Nothing new');
  }, [count, announce]);

  const words = useMemo(() => wordsOf(search), [search]);
  const { shown } = now;
  const head: InboxHeadCalls = {
    onShow,
    onSearch: onSearch && ((to) => {
      remember();
      onSearch(to);
    }),
    onFilter: onFilter && ((filter, choice) => {
      remember();
      onFilter(filter, choice);
    }),
    onClose,
    onReadAll: onReadAll && (() => {
      setView((one) => marks(one, 'read', one.shown.filter(({ state }) => state === 'new').map(({ id }) => id)));
      onReadAll();
    }),
    onArchiveRead: onArchiveRead && (() => {
      setView((one) => marks(one, 'archived', one.shown.filter(({ state }) => state === 'read').map(({ id }) => id)));
      onArchiveRead();
    }),
  };
  const isKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.key !== 'Escape' || search === undefined || event.defaultPrevented || endsAWord(event.nativeEvent)) return;
    spend(event);
    onSearch?.(undefined);
  };
  return (
    <div {...rest} ref={root} className={['nk-ib', className].filter(Boolean).join(' ')} onKeyDown={isKey}>
      <InboxHead
        {...head} count={count} show={show} search={search} filters={filters} isOver={isScrolled}
        canRead={shown.some(({ state }) => state === 'new') || count > shown.filter((entry) => !isQuiet(entry)).length}
        canArchive={shown.some(({ state }) => state === 'read') || more || show === 'new' || show === 'archived'}
      />
      <div ref={room} className="nk-ib__room">
        <div ref={scroller} className="nk-ib__scrolls" onScroll={onScroll}>
          <div className="nk-ib__body">
            {isGray && (
              <NockerlSkeletonGroup label="Loading the inbox" className="nk-ib__gray">
                {GRAY.map((wide) => (
                  <div key={wide} className="nk-ib__gray-row">
                    <NockerlSkeleton shape="avatar" size={20} />
                    <div>
                      {wide.split(' ').map((one) => <NockerlSkeleton key={one} width={one} />)}
                    </div>
                  </div>
                ))}
              </NockerlSkeletonGroup>
            )}
            {isThere && !isGray && (
              <>
                <Unfolds open={hasFailed}>
                  {() => (
                    <div role="alert" className="nk-ib__failed">
                      {SIGNS.x}
                      Could not load the inbox
                      {onRetry && <NockerlButton size="sm" variant="ghost" text="Try again" onClick={onRetry} />}
                    </div>
                  )}
                </Unfolds>
                <Rows key={now.turn} view={now} words={words} reads={Boolean(onRead)} archives={Boolean(onArchive)} calls={calls} />
                <Unfolds open={shown.length === 0 && !hasFailed}>
                  {() => (
                    <div className="nk-ib__nothing">
                      <NockerlEmptyState compact icon={TRAY} title={nothingOf(show, search)} />
                    </div>
                  )}
                </Unfolds>
              </>
            )}
            {more && <div ref={end} className="nk-ib__end" />}
          </div>
        </div>
      </div>
      <ComponentStyles name="inbox-row" css={INBOX_ROW_STYLES} />
      <ComponentStyles name="inbox" css={NOCKERL_INBOX_STYLES} />
    </div>
  );
});

/** CONTAINER: what stands in a message is up to the app. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlInbox;
