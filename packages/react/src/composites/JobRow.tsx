/**
 * NockerlJobRow, the JOB / NOTIFICATION row (the agent-console epic):
 * one background job or inbox notification as a list row. A THIN SHELL over the
 * NockerlListItem grammar. It maps job semantics onto shipped parts and invents no
 * new row anatomy:
 *
 *   • leading: the job STATE as the ListItem status mark (warning / error), a live
 *     NockerlSpinner while `running`, a yellow hand for `needsAnswer`, or a muted sign:
 *     a clock while `queued`, and a check for `success` (never a bare colored dot);
 *   • primary: the job title; secondary: the detail line;
 *   • trailing: the relative TIMESTAMP (the Timeline time idiom: display label +
 *     machine `dateTime` on the row title) and an optional count NockerlBadge for
 *     grouped notifications;
 *   • READ vs UNREAD: an inbox is a list of things that were seen and things
 *     that were not: unread rows keep the ListItem's full voice (+ the badge); read rows
 *     DIM their content (muted ink, regular weight). Emphasis lives in the INK,
 *     never a left-rail or a wash (law §6 keeps status in the leading mark).
 *
 * The "JobCard" of the catalog is a VIEW of this row: the same NockerlJobRow hosted
 * on a lifted card surface (see the doc page). It is not a second component.
 *
 * TOKEN-REACTIVE; no backticks in STYLES.
 */
import type { ReactNode } from 'react';
import { NockerlListItem, STATUS_ICON, type NockerlListItemStatus } from '../behaviors/ListItem.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { NockerlBadge } from '../primitives/Badge.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export type NockerlJobState = 'queued' | 'running' | 'needsAnswer' | 'success' | 'warning' | 'error';

export interface NockerlJobRowProps {
  /** What it is about. */
  title: string;
  /** One line more, in gray. */
  detail?: string | undefined;
  /**
   * How it is going: `queued` has a gray clock, `running` a ring that turns, `needsAnswer` a yellow hand, because it goes on when somebody has answered,
   * `success` a gray check, `warning` a yellow triangle, and `error` a red x.
   */
  state: NockerlJobState;
  /** When it was, ready to read: "2m ago". */
  time?: string | undefined;
  /** The exact time. The browser shows it under the mouse. */
  dateTime?: string | undefined;
  /** Nobody has read it yet, so its words are stronger. */
  unread?: boolean | undefined;
  /** How many messages it stands for. Only a row that is `unread` shows it. */
  count?: number | undefined;
  /** What else stands at the end, like a small label, or a button of its own. A click on that button does not press the row. */
  trailing?: ReactNode;
  /** Called when somebody clicks the row. Without it, the row only shows something. */
  onSelect?: (() => void) | undefined;
  /** Dims the row, and nobody can click it. */
  disabled?: boolean | undefined;
  /** A class for the row. */
  className?: string | undefined;
}

// The shell only voices READ-dimming and the leading queued/running slot metrics.
// Every structural rule (grid, hover, focus, status mark) is NockerlListItem's own.
export const NOCKERL_JOB_ROW_STYLES = `
/* READ rows dim their CONTENT (ink only, so the row stays fully interactive):
   muted primary at regular weight, fainter secondary + value. */
.nk-jr--read .nk-li__primary { color: var(--color-on-card-muted); font-weight: var(--font-weight-regular); }
.nk-jr--read .nk-li__secondary { color: color-mix(in srgb, var(--color-on-card-muted) 75%, transparent); }
.nk-jr--read .nk-li__value { color: color-mix(in srgb, var(--color-on-card-muted) 75%, transparent); }
/* UNREAD is simply the ListItem's own full voice (500 primary + full ink). In this
   light-type system semibold == medium == 500, so unread/read separate by the READ
   dimming above (regular weight + muted ink), never by a rail or a wash. */
/* the clock of a job that waits and the check of one that is done sit muted in the leading slot */
.nk-jr__queued, .nk-jr__done { display: inline-flex; color: var(--color-on-card-muted); }
.nk-jr__asks { display: inline-flex; color: var(--color-status-warning); }
`;

// A muted clock for `queued`: waiting is not a status (no warm color, no cyan). Lucide: clock.
const IconClock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </NockerlIcon>
);

// warning / error ride the ListItem status mark verbatim. What is done has the same check in gray.
const STATUS_FOR: Partial<Record<NockerlJobState, NockerlListItemStatus>> = {
  warning: 'warning',
  error: 'error',
};

/**
 * One job / notification row: leading state mark (status icon · live spinner ·
 * queued clock) + title / detail + relative time + an optional unread count badge.
 * Read rows dim; unread rows keep full ink.
 */
export function NockerlJobRow({
  title,
  detail,
  state,
  time,
  dateTime,
  unread = false,
  count,
  trailing,
  onSelect,
  disabled = false,
  className,
}: NockerlJobRowProps) {
  const status = STATUS_FOR[state];
  const leading =
    state === 'running' ? (
      <NockerlSpinner size="sm" label="Running" />
    ) : state === 'queued' ? (
      <span className="nk-jr__queued">{IconClock}</span>
    ) : state === 'needsAnswer' ? (
      <span className="nk-jr__asks">{SIGNS.hand}</span>
    ) : state === 'success' ? (
      <span className="nk-jr__done">{STATUS_ICON.success}</span>
    ) : undefined;
  const badge = unread && typeof count === 'number' ? <NockerlBadge count={count} tone="accent" ariaLabel={count === 1 ? '1 message' : `${count} messages`} /> : undefined;

  return (
    <>
      <NockerlListItem
        className={['nk-jr', unread ? 'nk-jr--unread' : 'nk-jr--read', className].filter(Boolean).join(' ')}
        primary={title}
        secondary={detail}
        status={status}
        leadingIcon={leading}
        value={time}
        trailing={
          badge || trailing ? (
            <>
              {badge}
              {trailing}
            </>
          ) : undefined
        }
        title={dateTime}
        onSelect={onSelect}
        disabled={disabled}
      />
      <ComponentStyles name="job-row" css={NOCKERL_JOB_ROW_STYLES} />
    </>
  );
}

// THIN SHELL: a fixed composition of NockerlListItem + NockerlSpinner + NockerlBadge +
// NockerlIcon with one open slot for extra trailing content (a chip).
export const compose = {
  slots: { trailing: { accepts: '*', required: false } },
} satisfies ComposeContract;

export default NockerlJobRow;
