/** TaskSignsDemo.tsx: the sign of each state, large, with its name below it. */
import { NockerlTaskSign, type NockerlTaskState } from '@dizyx/nockerl-react';

const STYLES = `
.nk-tsd { container-type: inline-size; }
.nk-tsd ul { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-6) var(--space-4); margin: 0; padding: 0; list-style: none; }
@container (width >= 29rem) { .nk-tsd ul { grid-template-columns: repeat(6, 1fr); } }
.nk-tsd li { display: grid; justify-items: center; gap: var(--space-2); font-size: var(--font-size-14); line-height: var(--font-line-height-20); text-align: center; color: var(--color-on-card-muted); }
`;
const STATES: [NockerlTaskState, string][] = [
  ['backlog', 'Backlog'],
  ['todo', 'To do'],
  ['inProgress', 'In progress'],
  ['inReview', 'In review'],
  ['done', 'Done'],
  ['cancelled', 'Cancelled'],
];

export default function TaskSignsDemo() {
  return (
    <div className="nk-tsd not-content">
      <style>{STYLES}</style>
      <ul>
        {STATES.map(([state, name]) => (
          <li key={state}>
            <NockerlTaskSign size="lg" state={state} steps={state === 'inProgress' ? { done: 3, of: 5 } : undefined} ariaLabel={null} />
            {name}
          </li>
        ))}
        <li>
          <NockerlTaskSign size="lg" state="inProgress" steps={{ done: 3, of: 5 }} hasTasks ariaLabel={null} />
          With tasks below it
        </li>
      </ul>
    </div>
  );
}
