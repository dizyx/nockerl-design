/**
 * LineCounts says how many lines are new in a file, and how many of the old ones are gone: `+10 −4`. A zero is left out. It stands in the list of what has
 * changed and in the window for a file. It is an inner part, and it is not published.
 */
import { linesSaid } from '../changes.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { ONLY_SAID } from '../onlySaid.js';
import { softInk } from '../softInk.js';

export const LINE_COUNTS_STYLES = `
.nk-lc { flex: 0 0 auto; display: flex; gap: var(--space-2); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); white-space: nowrap; }
.nk-lc__new { color: ${softInk('var(--color-status-success)')}; }
.nk-lc__old { color: ${softInk('var(--color-status-error)')}; }
.nk-lc__said { ${ONLY_SAID} }
`;

export interface LineCountsProps {
  added?: number | undefined;
  removed?: number | undefined;
  /** Whoever says it already doesn't say it twice. */
  isSaid?: boolean | undefined;
}

export function LineCounts({ added = 0, removed = 0, isSaid = false }: LineCountsProps) {
  if (added <= 0 && removed <= 0) return null;
  return (
    <span className="nk-lc">
      {added > 0 && (
        <span className="nk-lc__new" aria-hidden="true">
          +{added.toLocaleString('en')}
        </span>
      )}
      {removed > 0 && (
        <span className="nk-lc__old" aria-hidden="true">
          −{removed.toLocaleString('en')}
        </span>
      )}
      {!isSaid && <span className="nk-lc__said">{linesSaid({ added, removed })}</span>}
      <ComponentStyles name="line-counts" css={LINE_COUNTS_STYLES} />
    </span>
  );
}

/** LEAF: two numbers. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default LineCounts;
