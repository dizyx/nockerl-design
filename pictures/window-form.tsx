/** window-form.tsx: the form of a new task, for the pictures of a window and for its tests. */
import { useState } from 'react';
import { NockerlSelect, NockerlTextArea, NockerlTextField } from '../packages/react/src/index';

const optionsOf = (...names: string[]): { value: string; label: string }[] => names.map((label) => ({ value: label, label }));
const TEXT = '## What it needs\n\n- Water in the morning\n- `+` and `-` stay in front';

const Two = ({ children }: { children: React.ReactNode }) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, alignItems: 'end' }}>{children}</div>;

export function TaskForm({ steps = 0 }: { steps?: number }) {
  const [name, setName] = useState('Water the tomatoes');
  const [group, setGroup] = useState<string | null>('Garden');
  const [project, setProject] = useState<string | null>('Greenhouse');
  const [priority, setPriority] = useState<string | null>('High');
  const [until, setUntil] = useState('');
  const [text, setText] = useState(TEXT);
  return (
    <>
      <NockerlTextField name="name" label="Name" value={name} onChange={setName} />
      <Two>
        <NockerlSelect label="Workspace" value={group} onChange={setGroup} options={optionsOf('Garden', 'Kitchen')} />
        <NockerlSelect label="Project" value={project} onChange={setProject} options={optionsOf('Greenhouse', 'Orchard')} />
      </Two>
      <Two>
        <NockerlSelect label="Priority" value={priority} onChange={setPriority} options={optionsOf('High', 'Low')} />
        <NockerlTextField name="until" label="Until" value={until} placeholder="No date" onChange={setUntil} />
      </Two>
      <NockerlTextArea label="What it is about, in Markdown" value={text} minRows={6} onChange={setText} />
      {Array.from({ length: steps }, (_, n) => (
        <NockerlTextField key={n} name={`step-${n + 1}`} label={`Step ${n + 1}`} value="" onChange={() => {}} />
      ))}
    </>
  );
}

/** A keyboard on the screen, so high in pixels. A browser only says how much of the page one still sees, and how far it has pushed it up for the field in use. */
export function keyboard(high: number, up = 0): void {
  const seen = window.visualViewport!;
  Object.defineProperty(seen, 'height', { configurable: true, get: () => window.innerHeight - high });
  Object.defineProperty(seen, 'offsetTop', { configurable: true, get: () => up });
  seen.dispatchEvent(new Event('resize'));
}
