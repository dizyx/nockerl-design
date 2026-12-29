/**
 * NockerlSubagentGroup is several subagents that were started together: a title, what is known about all of them, and a
 * card for each. The cards know that they stand in it, and are smaller.
 */
import { Children, forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CARD_FRAME_STYLES } from '../behaviors/CardFrame.js';
import { CardHead } from '../behaviors/CardHead.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { spokenTime } from '../spokenTime.js';
import { InGroup } from './SubagentCard.js';

export interface NockerlSubagentGroupProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** What was started: "Spawning 3 subagents". */
  title: string;
  /** Beside the title: "interactive". */
  label?: string | undefined;
  /** What is known about all of them, ready to read: "2m 5s · 12.9k tok". */
  facts?: string | undefined;
  /** A `NockerlSubagentCard` for each. As long as there is none, a line says that the first one has not said anything yet. */
  children?: ReactNode;
}

export const NOCKERL_SUBAGENT_GROUP_STYLES = `
.nk-subs__cards { box-sizing: border-box; display: flex; flex-direction: column; gap: calc(var(--space-1) + var(--space-0-5)); padding: 0 var(--space-2) var(--space-2); }
.nk-subs__waits { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); padding: 0 var(--space-1) var(--space-1); --nk-sign-tone: var(--color-accent-primary);
  color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-20) var(--font-family-sans); }
`;

/**
 * Several subagents that were started together.
 *
 * @example
 * <NockerlSubagentGroup title="Spawning 2 subagents" facts="42s">
 *   <NockerlSubagentCard title="Find all uses of the storage" status="running" />
 * </NockerlSubagentGroup>
 */
export const NockerlSubagentGroup = forwardRef<HTMLElement, NockerlSubagentGroupProps>(function NockerlSubagentGroup({ title, label, facts, className, children, ...rest }, ref) {
  return (
    <NockerlSurface {...rest} ref={ref} variant="panel" level={1} className={['nk-frame', 'nk-subs', className].filter(Boolean).join(' ')}>
      <CardHead
        color="var(--color-family-agent)"
        icon={SIGNS.branch}
        letters="words"
        name={title}
        labels={label ? [label] : []}
        end={facts && <span className="nk-head__fact">{facts}</span>}
        said={[title, label, facts && spokenTime(facts)].filter(Boolean).join(', ')}
        open
      />
      <div className="nk-subs__cards">
        {Children.toArray(children).length > 0 ? (
          <InGroup.Provider value>{children}</InGroup.Provider>
        ) : (
          <div className="nk-subs__waits">
            {SIGNS.dot}
            Waiting for the first sign of life
          </div>
        )}
      </div>
      <ComponentStyles name="card-frame" css={CARD_FRAME_STYLES} />
      <ComponentStyles name="subagent-group" css={NOCKERL_SUBAGENT_GROUP_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: only cards of subagents. */
export const compose = { slots: { default: { accepts: ['NockerlSubagentCard'] } } } satisfies ComposeContract;

export default NockerlSubagentGroup;
