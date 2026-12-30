/**
 * InboxHead is the upper end of the inbox: its name, how many are new, the magnifier and the three dots. The magnifier turns it into the field for a
 * search, and below that stands what somebody can search by. It is an inner part of `NockerlInbox`, and it is not published.
 *
 * Lucide: search, ellipsis, check-check.
 */
import { useLayoutEffect, useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { SHOWS, type NockerlInboxFilter, type NockerlInboxShow } from '../inbox.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { SLIDES } from '../slides.js';
import { rises } from '../spring.js';
import { ArchiveSign } from './InboxRow.js';
import { NockerlMenu } from './Menu.js';
import { OneColumn, type MenuItem } from './MenuList.js';
import { Unfolds } from './Unfolds.js';

export const INBOX_HEAD_STYLES = `
.nk-ibh { box-sizing: border-box; position: relative; flex: none; padding-inline: var(--space-3); }
/* As soon as rows go below it, it has a line at its lower edge, like the ones between them. */
.nk-ibh::after { content: ""; position: absolute; inset: auto var(--space-3) 0; height: var(--space-px); background: var(--color-card-hairline); opacity: 0; transition: opacity var(--motion-duration-fast); }
.nk-ibh--over::after { opacity: 1; }
.nk-ibh__bar { position: relative; height: 72px; }
.nk-ibh__names { position: absolute; inset: 0 auto 0 var(--space-3); display: flex; align-items: center; gap: var(--space-3); white-space: nowrap; }
.nk-ibh__name { margin: 0; color: var(--color-on-card); font: var(--font-weight-extralight) var(--font-size-32)/var(--font-line-height-36) var(--font-family-sans); letter-spacing: normal; }
.nk-ibh__many { margin-top: var(--space-2); color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-ibh__sign.nk-ico { position: absolute; inset-block-start: 14px; color: var(--color-on-card-muted); }
.nk-ibh__sign.nk-ico svg { width: 22px; height: 22px; stroke-width: 1.5; }
.nk-ibh__sign.nk-ibh__find svg { width: 21px; height: 21px; }
.nk-ibh__field { box-sizing: border-box; position: absolute; inset-block: 0; inset-inline: calc(21px + 2 * var(--space-3)) 44px; width: auto; min-width: 0; margin: 0; padding: 0; border: 0; border-radius: 0; outline: 0; background: transparent; appearance: none;
  color: var(--color-on-card); caret-color: var(--color-accent-primary); font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-28) var(--font-family-sans); letter-spacing: normal; }
.nk-ibh__field::-webkit-search-cancel-button, .nk-ibh__field::-webkit-search-decoration { display: none; }
.nk-ibh__by { box-sizing: border-box; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-5); padding: 0 var(--space-3) var(--space-3); }
.nk-ibh__only { box-sizing: border-box; position: relative; display: inline-flex; align-items: center; gap: 5px; min-width: 0; max-width: 100%; margin: 0; padding: 0; border: 0; border-radius: var(--radius-small); background: transparent; color: var(--color-on-card-muted);
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; text-transform: none; text-align: start; cursor: pointer; transition: color .12s; -webkit-tap-highlight-color: transparent; }
/* A finger hits more than one sees. */
.nk-ibh__only::after { content: ""; position: absolute; inset: -10px calc(-.5 * var(--space-5)); }
.nk-ibh__only:hover, .nk-ibh__only[aria-expanded="true"] { color: var(--color-on-card); }
.nk-ibh__only.nk-ibh__only--chosen { color: var(--color-accent-primary); }
.nk-ibh__only:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-1); }
.nk-ibh__only span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-ibh__only svg { display: block; flex: none; }
@media (prefers-reduced-motion: reduce) { .nk-ibh::after, .nk-ibh__only { transition: none; } }
`;

const FIND = (
  <NockerlIcon>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.34-4.34" />
  </NockerlIcon>
);
const DOTS = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </NockerlIcon>
);
const TWO_CHECKS = <NockerlIcon path="M18 6 7 17l-5-5M22 10l-7.5 7.5L13 16" strokeWidth={1.75} />;

/** What it asks the app for. Whatever the app does not know has no button either. */
export interface InboxHeadCalls {
  onShow?: ((show: NockerlInboxShow) => void) | undefined;
  onReadAll?: (() => void) | undefined;
  onArchiveRead?: (() => void) | undefined;
  onSearch?: ((search: string | undefined) => void) | undefined;
  onFilter?: ((filter: string, choice: string | undefined) => void) | undefined;
  onClose?: (() => void) | undefined;
}
export interface InboxHeadProps extends InboxHeadCalls {
  count: number | undefined;
  show: NockerlInboxShow;
  search: string | undefined;
  filters: readonly NockerlInboxFilter[];
  /** Whether there is anything to mark as read, and anything to archive. */
  canRead: boolean;
  canArchive: boolean;
  /** Some rows are below it. */
  isOver: boolean;
}

/** One thing to search by. A tap opens its choices, and the next one takes the chosen one away. */
function Filters({ filters, onFilter }: Pick<InboxHeadProps, 'filters' | 'onFilter'>) {
  return (
    <NockerlMenu
      onActivate={({ id }) => {
        const [at, ...choice] = id.split(' ');
        onFilter?.(filters[Number(at)]!.id, choice.join(' '));
      }}
    >
      {({ toggle, triggerKey, openTrigger }) => (
        <div className="nk-ibh__by">
          {filters.map(({ id, name, chosen, choices }, at) => {
            const items = choices.map((choice): MenuItem => ({ id: `${at} ${choice.id}`, label: choice.name }));
            const its = choices.find((choice) => choice.id === chosen)?.name ?? name;
            return chosen === undefined ? (
              <button key={id} type="button" className="nk-ibh__only" aria-haspopup="menu" aria-expanded={openTrigger === name} onClick={(event) => toggle(name, items, event)} onKeyDown={triggerKey(name, items)}>
                <span>{name}</span>
                <NockerlIcon name="chevronDown" size={16} strokeWidth={1.5} />
              </button>
            ) : (
              <button key={id} type="button" className="nk-ibh__only nk-ibh__only--chosen" aria-label={`${name}: ${its}. Take it away`} onClick={() => onFilter?.(id, undefined)}>
                <span>{its}</span>
                <NockerlIcon name="x" size={15} strokeWidth={1.75} />
              </button>
            );
          })}
        </div>
      )}
    </NockerlMenu>
  );
}

export function InboxHead({ count = 0, show, search, filters, canRead, canArchive, isOver, onShow, onReadAll, onArchiveRead, onSearch, onFilter, onClose }: InboxHeadProps) {
  const isSearching = search !== undefined;
  const { at = 0 } = useFollows({ at: { at: isSearching ? 1 : 0 } }, SLIDES, { pixels: 400 });
  const head = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const magnifier = useRef<HTMLButtonElement>(null);
  const was = useRef(isSearching);
  useLayoutEffect(() => {
    if (was.current === isSearching) return;
    was.current = isSearching;
    if (isSearching) field.current?.focus({ preventScroll: true });
    // Whoever has clicked on a row in between stays there.
    else if (!document.activeElement || document.activeElement === document.body || head.current?.contains(document.activeElement)) magnifier.current?.focus({ preventScroll: true });
  }, [isSearching]);

  const items: MenuItem[] = [
    ...(onShow ? (Object.keys(SHOWS) as NockerlInboxShow[]) : []).map((id): MenuItem => ({ id, label: SHOWS[id], kind: 'radio', group: 'show', count: id === 'new' && count ? count : undefined })),
    ...(onReadAll ? [{ id: 'readAll', label: 'Mark all as read', icon: TWO_CHECKS, disabled: !canRead, dividerAbove: Boolean(onShow) }] : []),
    ...(onArchiveRead ? [{ id: 'archiveRead', label: 'Archive all that is read', icon: <ArchiveSign size={17} />, disabled: !canArchive, dividerAbove: Boolean(onShow) && !onReadAll }] : []),
  ];
  const run = ({ id }: MenuItem): void => (id === 'readAll' ? onReadAll?.() : id === 'archiveRead' ? onArchiveRead?.() : onShow?.(id as NockerlInboxShow));

  const says = show !== 'open' ? SHOWS[show] : count > 0 ? `${count.toLocaleString('en-US')} new` : undefined;
  // From the end of the head, where it has its place beside the other signs, to its beginning.
  const beside = 44 * (1 + (items.length ? 1 : 0) + (onClose ? 1 : 0));
  const [names, words] = [1 - rises(at, 0, 0.5), rises(at, 0.3, 1)];
  const isThere = isSearching || at > 0;
  return (
    <header ref={head} className={isOver ? 'nk-ibh nk-ibh--over' : 'nk-ibh'}>
      <div className="nk-ibh__bar">
        <div className="nk-ibh__names" style={{ opacity: names }} inert={isSearching}>
          <h2 className="nk-ibh__name">Inbox</h2>
          {says && <span className="nk-ibh__many">{says}</span>}
        </div>
        {isThere && (
          <input
            ref={field} className="nk-ibh__field" type="search" aria-label="Search in the inbox" enterKeyHint="search" autoComplete="off" spellCheck={false}
            value={search ?? ''} onChange={(event) => onSearch?.(event.target.value)} inert={!isSearching} style={{ opacity: words }}
          />
        )}
        {onSearch && (
          <NockerlIconButton
            ref={magnifier} icon={FIND} label="Search in the inbox" size={44} className="nk-ibh__sign nk-ibh__find" inert={isSearching} onClick={() => onSearch('')}
            style={{ insetInlineStart: `calc(${1 - at} * (100% - ${beside}px) + ${at / 2}px)`, color: at > 0 ? `color-mix(in srgb, var(--color-accent-primary) ${Math.round(100 * rises(at))}%, var(--color-on-card-muted))` : undefined }}
          />
        )}
        {items.length > 0 && names > 0 && (
          <OneColumn.Provider value>
            <NockerlMenu items={items} radio={show} onActivate={run}>
              <NockerlIconButton icon={DOTS} label="More" size={44} className="nk-ibh__sign" inert={isSearching} style={{ insetInlineEnd: onClose ? 44 : 0, opacity: names }} />
            </NockerlMenu>
          </OneColumn.Provider>
        )}
        {(onClose || isThere) && (
          <NockerlIconButton
            icon={<NockerlIcon name="x" />} label={isSearching ? 'Close the search' : 'Close the inbox'} size={44} className="nk-ibh__sign"
            style={{ insetInlineEnd: 0, opacity: onClose ? undefined : words }} inert={!onClose && !isSearching} onClick={() => (isSearching ? onSearch?.(undefined) : onClose?.())}
          />
        )}
      </div>
      <Unfolds open={isSearching && filters.length > 0}>{() => <Filters filters={filters} onFilter={onFilter} />}</Unfolds>
      <ComponentStyles name="inbox-head" css={INBOX_HEAD_STYLES} />
    </header>
  );
}

/** LEAF: its words and its choices are data. OWNS: the field for the search, and the buttons below it, which have no edge and no ground. */
export const compose = { tier: 'leaf', owns: ['button', 'input'] } satisfies ComposeContract;

export default InboxHead;
