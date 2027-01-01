/**
 * InboxHead is the upper end of the inbox: its name, how many are new, the magnifier and the three dots. The magnifier turns it into the field for a
 * search, and below that stands what somebody can search by. It is an inner part of `NockerlInbox`, and it is not published.
 *
 * Lucide: ellipsis, check-check.
 */
import { useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { SHOWS, type NockerlInboxFilter, type NockerlInboxShow } from '../inbox.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { HeadSearch, useHeadSearch } from './HeadSearch.js';
import { ArchiveSign } from './InboxRow.js';
import { NockerlMenu } from './Menu.js';
import { OneColumn, type MenuItem } from './MenuList.js';
import { Unfolds } from './Unfolds.js';

export const INBOX_HEAD_STYLES = `
.nk-ibh { box-sizing: border-box; position: relative; flex: none; padding-inline: var(--space-3); }
/* As soon as rows go below it, it has a line at its lower edge, like the ones between them. */
.nk-ibh::after { content: ""; position: absolute; inset: auto var(--space-3) 0; height: var(--space-px); background: var(--color-card-hairline); opacity: 0; transition: opacity var(--motion-duration-fast); }
.nk-ibh--over::after { opacity: 1; }
.nk-ibh__bar { position: relative; height: 72px; --nk-hs-start: var(--space-3); --nk-hs-end: 0px; --nk-hs-top: 14px; --nk-hs-ink: var(--color-on-card); --nk-hs-muted: var(--color-on-card-muted); }
.nk-ibh__names { position: absolute; inset: 0 auto 0 var(--space-3); display: flex; align-items: center; gap: var(--space-3); white-space: nowrap; }
.nk-ibh__name { margin: 0; color: var(--color-on-card); font: var(--font-weight-extralight) var(--font-size-32)/var(--font-line-height-36) var(--font-family-sans); letter-spacing: normal; }
.nk-ibh__many { margin-top: var(--space-2); color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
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
  const head = useRef<HTMLElement>(null);
  const move = useHeadSearch(search);

  const items: MenuItem[] = [
    ...(onShow ? (Object.keys(SHOWS) as NockerlInboxShow[]) : []).map((id): MenuItem => ({ id, label: SHOWS[id], kind: 'radio', group: 'show', count: id === 'new' && count ? count : undefined })),
    ...(onReadAll ? [{ id: 'readAll', label: 'Mark all as read', icon: TWO_CHECKS, disabled: !canRead, dividerAbove: Boolean(onShow) }] : []),
    ...(onArchiveRead ? [{ id: 'archiveRead', label: 'Archive all that is read', icon: <ArchiveSign size={17} />, disabled: !canArchive, dividerAbove: Boolean(onShow) && !onReadAll }] : []),
  ];
  const run = ({ id }: MenuItem): void => (id === 'readAll' ? onReadAll?.() : id === 'archiveRead' ? onArchiveRead?.() : onShow?.(id as NockerlInboxShow));

  const says = show !== 'open' ? SHOWS[show] : count > 0 ? `${count.toLocaleString('en-US')} new` : undefined;
  return (
    <header ref={head} className={isOver ? 'nk-ibh nk-ibh--over' : 'nk-ibh'}>
      <div className="nk-ibh__bar">
        <div className="nk-ibh__names" {...move.rest}>
          <h2 className="nk-ibh__name">Inbox</h2>
          {says && <span className="nk-ibh__many">{says}</span>}
        </div>
        <HeadSearch
          {...{ head, move, search, onSearch, onClose }} label="Search in the inbox" closeLabel="Close the inbox"
          beside={44 * (1 + (items.length ? 1 : 0) + (onClose ? 1 : 0))}
        >
          {items.length > 0 && move.at < 0.5 && (
            <OneColumn.Provider value>
              <NockerlMenu items={items} radio={show} onActivate={run}>
                <NockerlIconButton icon={DOTS} label="More" size={44} className="nk-hs__sign" {...move.rest} style={{ ...move.rest.style, insetInlineEnd: onClose ? 44 : 0 }} />
              </NockerlMenu>
            </OneColumn.Provider>
          )}
        </HeadSearch>
      </div>
      <Unfolds open={move.isSearching && filters.length > 0}>{() => <Filters filters={filters} onFilter={onFilter} />}</Unfolds>
      <ComponentStyles name="inbox-head" css={INBOX_HEAD_STYLES} />
    </header>
  );
}

/** LEAF: its words and its choices are data. OWNS: the buttons below the field for the search, which have no edge and no ground. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default InboxHead;
