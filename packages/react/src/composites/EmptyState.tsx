/**
 * NockerlEmptyState stands where nothing is: a list without entries, a search without a match, or something that could
 * not be loaded. It has a sunken icon, a title, a sentence about what somebody can do, and buttons for that.
 *
 * It takes all the room that a column or a grid has left and stands in its middle. It has no ground of its own, so it can
 * lie on a card, on the page and on the faceted background.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { assertComposeChildren, type ComposeContract } from '../compose-contract.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { InsetIcon } from '../primitives/InsetIcon.js';

export type NockerlEmptyStateTone = 'neutral' | 'brand' | 'error';

export interface NockerlEmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
  /** What is missing, in a few words: "No matches". */
  title: string;
  /** A sign for it, an svg. A screen reader does not hear it. */
  icon?: ReactNode;
  /** Why nothing is there, or what somebody can do about it. */
  description?: ReactNode;
  /** The color of the icon: `neutral` is gray, `brand` is cyan, for somebody who is there for the first time, and `error` is red. */
  tone?: NockerlEmptyStateTone | undefined;
  /** Buttons below the words, or a link. */
  actions?: ReactNode;
  /** Smaller, for a card or a narrow column. */
  compact?: boolean | undefined;
}

export const NOCKERL_EMPTY_STATE_STYLES = `
/* It has a place of its own, so it lies above a background that comes before it. */
.nk-es { position: relative; box-sizing: border-box; flex: 1 1 auto; align-self: stretch; display: flex; align-items: center; justify-content: center; padding: var(--space-8) var(--space-6); font-family: var(--font-family-sans); text-align: center; overflow-wrap: break-word; }
.nk-es__body { min-width: 0; max-width: 22rem; display: flex; flex-direction: column; align-items: center; gap: var(--space-3); }
.nk-es__body > * { max-width: 100%; }
.nk-es__icon { display: flex; margin-bottom: var(--space-1); }
.nk-es__title { margin: 0; color: var(--color-on-card); font: var(--type-title-large-font-weight) var(--type-title-large-font-size)/var(--type-title-large-line-height) var(--type-title-large-font-family); letter-spacing: var(--font-tracking-snug); }
.nk-es__text { margin: 0; color: var(--color-on-card-muted); font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-es__actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-2); margin-top: var(--space-3); }
.nk-es--compact { padding: var(--space-6) var(--space-4); }
.nk-es--compact .nk-es__title { font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-es--compact .nk-es__text { font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
`;

/**
 * Where nothing is.
 *
 * @example
 * <NockerlEmptyState icon={<InboxIcon />} title="No matches" description="Try a different search." />
 */
export const NockerlEmptyState = forwardRef<HTMLDivElement, NockerlEmptyStateProps>(function NockerlEmptyState({ title, icon, description, tone = 'neutral', actions, compact = false, className, ...rest }, ref) {
  assertComposeChildren('NockerlEmptyState', compose.slots.actions.accepts, actions, 'actions');
  return (
    // A screen reader hears it when a list turns empty. The title is no heading, or it would be one too many on somebody's page.
    <div role="status" {...rest} ref={ref} className={['nk-es', compact && 'nk-es--compact', className].filter(Boolean).join(' ')}>
      <div className="nk-es__body">
        {icon && (
          <span className="nk-es__icon">
            <InsetIcon tone={tone} small={compact}>
              {icon}
            </InsetIcon>
          </span>
        )}
        <p className="nk-es__title">{title}</p>
        {description && <p className="nk-es__text">{description}</p>}
        {actions && <div className="nk-es__actions">{actions}</div>}
      </div>
      <ComponentStyles name="empty-state" css={NOCKERL_EMPTY_STATE_STYLES} />
    </div>
  );
});

/** CONTAINER: `actions` are its buttons, or a link to where somebody can change something. */
export const compose = { slots: { actions: { accepts: ['NockerlButton', 'NockerlIconButton', 'NockerlLink'] } } } satisfies ComposeContract;

export default NockerlEmptyState;
