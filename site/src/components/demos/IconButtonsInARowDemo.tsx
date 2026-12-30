/**
 * IconButtonsInARowDemo: a strip of buttons for a text. Two of them stay on, and one is filled. Everything in it is a published part.
 */
import { useState } from 'react';
import { NockerlButton, NockerlDivider, NockerlIcon, NockerlIconButton, NockerlSegmentedControl, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-ibr { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-1); padding: var(--space-1); background: var(--color-chrome-surface); }
.nk-ibr__said { margin: var(--space-4) 0 0; font-family: var(--font-family-sans); font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
`;

const Bold = <NockerlIcon path="M6 4h7a4 4 0 0 1 0 8H6zM6 12h8a4 4 0 0 1 0 8H6z" />;
const Italic = <NockerlIcon path="M19 4h-9M14 20H5M15 4 9 20" />;
const Plus = <NockerlIcon path="M12 5v14M5 12h14" />;

/** LEAF: it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function IconButtonsInARowDemo() {
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  const [view, setView] = useState('split');
  const [notes, setNotes] = useState(0);
  return (
    <div>
      <style>{STYLES}</style>
      <NockerlSurface role="group" aria-label="Notes" variant="panel" level={2} className="nk-ibr">
        <NockerlIconButton icon={Bold} label="Bold" size={32} pressed={bold} onClick={() => setBold(!bold)} />
        <NockerlIconButton icon={Italic} label="Italic" size={32} pressed={italic} onClick={() => setItalic(!italic)} />
        <NockerlDivider orientation="vertical" />
        <NockerlSegmentedControl
          label="View"
          size="sm"
          value={view}
          onChange={setView}
          segments={[{ value: 'split', icon: 'split', title: 'Split' }, { value: 'list', icon: 'list', title: 'List' }]}
        />
        <NockerlDivider orientation="vertical" />
        <NockerlButton text="New note" size="sm" leadingIcon={Plus} onClick={() => setNotes(notes + 1)} />
      </NockerlSurface>
      <p className="nk-ibr__said">
        {notes} {notes === 1 ? 'new note' : 'new notes'}
      </p>
    </div>
  );
}
