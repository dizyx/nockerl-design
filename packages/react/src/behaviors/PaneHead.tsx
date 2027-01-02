/**
 * PaneHead is the head of a pane, and of the same thing when it comes from below: a few words to choose from, and the open one is large. When something in
 * it is open, a way back stands in their place. NockerlPageHead is the same for a whole page, with sizes of its own. It is an inner part, and it is not
 * published.
 */
import { useId, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { wantsLessMotion } from '../spring.js';
import { endsSearch, HeadSearch, useHeadSearch } from './HeadSearch.js';

/** A page, and the word that leads to it. */
export interface NockerlPageWord {
  /** Its own name for the app. */
  id: string;
  /** The word. */
  label: string;
  /** A number behind the word while the page is open, like how many tasks there are. A screen reader hears it at each word. */
  count?: number | undefined;
}

export interface PaneHeadProps {
  pages: readonly NockerlPageWord[];
  open: string;
  onOpen: ((id: string) => void) | undefined;
  /** What the words lead to, for a screen reader. */
  bodyId: string | undefined;
  back?: string | undefined;
  onBack?: (() => void) | undefined;
  actions?: ReactNode;
  /** The x. Without it, there is none. */
  onDismiss?: (() => void) | undefined;
  /** The head of a whole page. The word of one that has no other is its title. */
  isPage?: boolean | undefined;
  /** What somebody searches for. Only the head of a page has a place for that. */
  search?: string | undefined;
  onSearch?: ((search: string | undefined) => void) | undefined;
  searchLabel?: string | undefined;
}

/** The word of a page, for whatever it leads to. */
export const wordId = (bodyId: string, id: string): string => `${bodyId}-${id}`;

export const PANE_HEAD_STYLES = `
.nk-pnh { --nk-pnh-start: var(--space-3); box-sizing: border-box; flex: 0 0 auto; display: flex; align-items: center; height: 72px; color: var(--color-on-card-muted); }
/* The ring of the keyboard has some room around a word. What has no room scrolls, up to the edge. */
.nk-pnh__words { box-sizing: border-box; flex: 1 1 0; min-width: 0; display: flex; align-items: baseline; gap: var(--space-2); margin: 0; padding-inline-start: calc(var(--nk-pnh-start) - var(--space-1)); overflow: auto hidden; scrollbar-width: none; white-space: nowrap; }
.nk-pnh__word { all: unset; box-sizing: border-box; padding-inline: var(--space-1); border-radius: var(--radius-control); font: var(--font-weight-light) var(--font-size-20)/var(--font-line-height-36) var(--font-family-sans); }
button.nk-pnh__word { cursor: pointer; }
.nk-pnh__word--on { color: var(--color-accent-primary); font-size: var(--font-size-32); font-weight: var(--font-weight-extralight); }
.nk-pnh__word small { margin-inline-start: var(--space-2); color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-pnh__word:focus-visible, .nk-pnh__back:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-pnh__back { all: unset; flex: 0 1 auto; min-width: 0; box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); height: 44px; margin-inline: calc(var(--nk-pnh-start) - var(--space-1)) auto; padding-inline: var(--space-1) var(--space-3); border-radius: var(--radius-control); cursor: pointer; font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); }
.nk-pnh__back > svg { flex: 0 0 auto; display: block; color: var(--color-accent-primary); }
.nk-pnh__back:dir(rtl) > svg { transform: scaleX(-1); }
.nk-pnh__back > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-pnh__end { flex: 0 0 auto; display: flex; align-items: center; }
`;

/** Some room beside the open word, so that one sees that there are more. */
const BESIDE = 16;

/** The same place, or the nearest one that the row can scroll to. */
function within(row: HTMLElement, at: number): number {
  const room = row.scrollWidth - row.clientWidth;
  const [least, most] = getComputedStyle(row).direction === 'rtl' ? [-room, 0] : [0, room];
  return Math.min(Math.max(at, least), most);
}

/** Brings the open word into view, and says where the row stands then. Only the row of words moves, and never the page around it. */
function showsOpen(row: HTMLElement, behavior: ScrollBehavior): number {
  const open = row.querySelector('[aria-selected="true"]');
  if (!open || row.scrollWidth <= row.clientWidth) return row.scrollLeft;
  const [all, one] = [row.getBoundingClientRect(), open.getBoundingClientRect()];
  const [before, behind] = [one.left - BESIDE - all.left, one.right + BESIDE - all.right];
  // One that is wider than the row shows its beginning.
  const by = before < 0 ? before : Math.min(Math.max(behind, 0), before);
  const there = within(row, row.scrollLeft + by);
  if (by !== 0) row.scrollTo({ left: there, behavior });
  return there;
}

export function PaneHead({ pages, open, onOpen, bodyId, back, onBack, actions, onDismiss, isPage = false, search, onSearch, searchLabel = 'Search' }: PaneHeadProps) {
  const own = useId();
  const head = useRef<HTMLDivElement>(null);
  const move = useHeadSearch(search);
  const words = useRef<HTMLDivElement>(null);
  const isChoice = pages.length > 1 && back === undefined;
  const Title = isPage ? 'h1' : 'h2';

  const isNew = useRef(true);
  /** Where the row was put. When it stands somewhere else, somebody has moved it. */
  const put = useRef(0);
  useLayoutEffect(() => {
    if (words.current) put.current = showsOpen(words.current, isNew.current || wantsLessMotion() ? 'instant' : 'smooth');
    isNew.current = false;
  }, [open]);
  useLayoutEffect(() => {
    const row = words.current;
    if (!isChoice || !row) return;
    const shows = (): void => void (put.current = showsOpen(row, 'instant'));
    const sizes = new ResizeObserver(shows);
    sizes.observe(row);
    let isThere = true;
    // Until their font comes, the words are wider or narrower. So the row begins anew then, unless somebody has moved it.
    void document.fonts?.ready.then(() => {
      if (!isThere || Math.abs(row.scrollLeft - within(row, put.current)) > 1) return;
      row.scrollLeft = 0;
      shows();
    });
    return () => {
      isThere = false;
      sizes.disconnect();
    };
  }, [isChoice]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const isMirrored = getComputedStyle(event.currentTarget).direction === 'rtl';
    const [last, at] = [pages.length - 1, pages.findIndex(({ id }) => id === open)];
    const to = { [isMirrored ? 'ArrowLeft' : 'ArrowRight']: at === last ? 0 : at + 1, [isMirrored ? 'ArrowRight' : 'ArrowLeft']: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onOpen?.(pages[to]!.id);
    words.current?.querySelectorAll<HTMLElement>('button')[to]?.focus();
  };

  const end = (
    <span className="nk-pnh__end" {...move.rest}>
      {actions}
      {onDismiss && <NockerlIconButton icon={<NockerlIcon name="x" strokeWidth={1.5} />} label="Close" size={44} onClick={() => onDismiss()} />}
    </span>
  );
  return (
    <div ref={head} className={onSearch || move.at > 0 ? 'nk-pnh nk-pnh--finds' : 'nk-pnh'} onKeyDown={(event) => endsSearch(event, search, onSearch)}>
      {back !== undefined ? (
        <button type="button" className="nk-pnh__back" aria-label={`Back to ${back}`} onClick={() => onBack?.()} {...move.rest}>
          <NockerlIcon size={20} strokeWidth={1.5} path="M19 12H5m7 7-7-7 7-7" />
          <span>{back}</span>
        </button>
      ) : isChoice ? (
        <div className="nk-pnh__words" role="tablist" ref={words} onKeyDown={onKeyDown} {...move.rest}>
          {pages.map(({ id, label, count = 0 }) => {
            const isOpen = id === open;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={wordId(bodyId ?? own, id)}
                className={`nk-pnh__word${isOpen ? ' nk-pnh__word--on' : ''}`}
                aria-selected={isOpen}
                aria-controls={isOpen ? bodyId : undefined}
                aria-label={count > 0 ? `${label}, ${count}` : label}
                tabIndex={isOpen ? 0 : -1}
                onClick={() => onOpen?.(id)}
              >
                {label}
                {isOpen && count > 0 && <small>{count}</small>}
              </button>
            );
          })}
        </div>
      ) : (
        pages.map(({ id, label, count = 0 }) => (
          <Title key={id} className="nk-pnh__words" id={wordId(bodyId ?? own, id)} {...move.rest}>
            <span className="nk-pnh__word nk-pnh__word--on">
              {label}
              {count > 0 && <small>{count}</small>}
            </span>
          </Title>
        ))
      )}
      {isPage ? <HeadSearch {...{ head, move, search, onSearch }} label={searchLabel}>{end}</HeadSearch> : end}
      <ComponentStyles name="pane-head" css={PANE_HEAD_STYLES} />
    </div>
  );
}

/** CONTAINER of the app's own buttons. OWNS button, tablist and tab: its words are tabs without a line below them, and the open one is large. */
export const compose = { slots: { actions: { accepts: '*' } }, owns: ['button', 'role=tab', 'role=tablist'] } satisfies ComposeContract;

export default PaneHead;
