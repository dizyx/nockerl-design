/**
 * ChooseSeveralDemo: the labels of a task. What is chosen stands above the list as chips, and everything in it is a published part.
 */
import { useState } from 'react';
import { NockerlCheckbox, NockerlChip, NockerlDivider, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-csd { max-width: 420px; padding: var(--space-4); font-family: var(--font-family-sans); }
/* As high as one row of chips, also without any. So nothing below it moves when the last one goes. */
.nk-csd__chosen { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); min-height: calc(var(--space-8) + var(--space-0-5)); margin-bottom: var(--space-3); color: var(--color-on-card-muted); font-size: var(--font-size-14); }
.nk-csd__all { display: grid; gap: var(--space-3); margin-top: var(--space-4); }
`;

const LABELS = ['android', 'bug', 'design', 'docs', 'web'];

/** LEAF: what can be chosen is data, and it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function ChooseSeveralDemo() {
  const [chosen, setChosen] = useState(['design', 'web']);
  const drop = (label: string) => setChosen((now) => now.filter((one) => one !== label));
  return (
    <NockerlSurface level={2} className="nk-csd">
      <style>{STYLES}</style>
      <div className="nk-csd__chosen">
        {chosen.length === 0 && 'No labels yet'}
        {chosen.map((label) => (
          <NockerlChip key={label} text={label} onRemove={() => drop(label)} />
        ))}
      </div>
      <NockerlDivider />
      <div className="nk-csd__all" role="group" aria-label="Labels">
        {LABELS.map((label) => (
          <NockerlCheckbox key={label} label={label} checked={chosen.includes(label)} onChange={(on) => (on ? setChosen((now) => [...now, label]) : drop(label))} />
        ))}
      </div>
    </NockerlSurface>
  );
}
