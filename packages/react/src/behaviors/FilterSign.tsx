/**
 * FilterSign is the sign of a project in the filter of a page: its picture or its letters, and the ring around it when something works there. It has the size
 * that the place around it gives it, and a drawn sign in it is always equally large. It is an inner part, and it is not published. It is only for the eye, because its name stands beside it.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { FilterProject } from '../filter.js';

/** A drawn sign is as large as this, whatever size the app has given it. A photo is as large as its place. */
export const ART = 22;

export const FILTER_SIGN_STYLES = `
.nk-fg { position: relative; flex: 0 0 auto; display: grid; place-items: center; min-width: var(--nk-fg-size, var(--space-5)); height: var(--nk-fg-size, var(--space-5)); white-space: nowrap; }
.nk-fg--picture { width: var(--nk-fg-size, var(--space-5)); }
.nk-fg--picture > :first-child { display: block; width: ${ART}px; height: ${ART}px; }
.nk-fg--picture > img:first-child { width: 100%; height: 100%; border-radius: var(--radius-pill); object-fit: cover; }
.nk-fg > .nk-fg__ring { position: absolute; inset: 50% auto auto 50%; translate: -50% -50%; fill: none; stroke-width: var(--border-width-floating); animation: nk-fg-turns .85s linear infinite; }
.nk-fg__ring circle { stroke: var(--color-divider); }
.nk-fg__ring circle + circle { stroke: var(--color-accent-primary); stroke-linecap: round; stroke-dasharray: 3 8; }
@keyframes nk-fg-turns { to { transform: rotate(360deg); } }
@keyframes nk-fg-pulses { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .nk-fg > .nk-fg__ring { animation: nk-fg-pulses 1.8s ease-in-out infinite; } }
`;

export interface FilterSignProps {
  project: Pick<FilterProject, 'picture' | 'letters'>;
  /** Something works there, and the ring that says so is as large as this. */
  ring?: number | false | undefined;
}

export function FilterSign({ project: { picture, letters }, ring }: FilterSignProps) {
  return (
    <span className={picture ? 'nk-fg nk-fg--picture' : 'nk-fg'} aria-hidden="true">
      {picture ?? letters}
      {ring && (
        // A part of it turns, and one sees all of it.
        <svg className="nk-fg__ring" width={ring} height={ring}>
          <circle cx={ring / 2} cy={ring / 2} r={(ring - 1.5) / 2} />
          <circle cx={ring / 2} cy={ring / 2} r={(ring - 1.5) / 2} pathLength="11" />
        </svg>
      )}
      <ComponentStyles name="filter-sign" css={FILTER_SIGN_STYLES} />
    </span>
  );
}

/** Nothing of an app can go in here. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default FilterSign;
