/**
 * WindowDemo: a list of tasks, with a window for a new one, and one to look at a task. On this screen it lies above the whole page. The phone is a narrow
 * stage, so there it comes from below, and somebody can pull it down.
 */
import { useState } from 'react';
import {
  NockerlButton,
  NockerlFacetedBackground,
  NockerlSegmentedControl,
  NockerlSelect,
  NockerlTaskList,
  NockerlTextArea,
  NockerlTextField,
  NockerlWindow,
  type NockerlTask,
} from '@dizyx/nockerl-react';

/** So high that a whole form has room in it. */
const STAGE_HIGH = 600;

const STYLES = `
.nk-wind { display: grid; gap: var(--space-3); justify-items: center; }
.nk-wind__stage { position: relative; box-sizing: border-box; width: 100%; max-width: 400px; height: ${STAGE_HIGH}px; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); overflow: hidden; isolation: isolate; }
.nk-wind__stage[data-place="screen"] { max-width: none; }
.nk-wind__page { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); justify-items: end; padding: var(--space-5) var(--space-3); }
.nk-wind__page > :last-child { width: 100%; }
.nk-wind__two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); align-items: end; }
`;

const PLACES = [{ value: 'screen', label: 'This screen' }, { value: 'phone', label: 'A phone' }];
const optionsOf = (...names: string[]) => names.map((label) => ({ value: label, label }));

interface Task extends NockerlTask {
  text: string;
}
const TASKS: Task[] = [
  { id: 'tomatoes', state: 'inProgress', name: 'Water the tomatoes', steps: { done: 2, of: 5 }, text: 'Every morning, before it gets hot. The large ones at the door need more than the others.' },
  { id: 'roof', state: 'todo', name: 'Repair the roof', text: 'Two panes are broken. The new ones stand behind the shed.' },
];

export default function WindowDemo() {
  const [place, setPlace] = useState('screen');
  const [phone, setPhone] = useState<HTMLDivElement | null>(null);
  const [tasks, setTasks] = useState(TASKS);
  const [isNew, setIsNew] = useState(false);
  const [seen, setSeen] = useState<Task>();
  const [isSeen, setIsSeen] = useState(false);
  // What somebody has typed is still there when he opens it again. Only a new task empties it.
  const [name, setName] = useState('');
  const [project, setProject] = useState<string | null>('Greenhouse');
  const [priority, setPriority] = useState<string | null>('Normal');
  const [text, setText] = useState('');
  const create = (): void => {
    const flag = priority === 'High' ? { flag: 'high' as const } : {};
    setTasks([{ id: `new-${tasks.length}`, state: 'todo', name: name.trim(), text, note: project ?? '', ...flag }, ...tasks]);
    setName('');
    setText('');
    setIsNew(false);
  };
  const look = (id: string): void => {
    setSeen(tasks.find((task) => task.id === id));
    setIsSeen(true);
  };
  const where = place === 'phone' ? { stage: phone } : {};
  return (
    <div className="nk-wind not-content">
      <style>{STYLES}</style>
      <NockerlSegmentedControl label="Where it opens" size="sm" segments={PLACES} value={place} onChange={setPlace} />
      <div ref={setPhone} className="nk-wind__stage" data-place={place}>
        <NockerlFacetedBackground bare />
        <div className="nk-wind__page">
          <NockerlButton text="New task" variant="tertiary" onClick={() => setIsNew(true)} />
          <NockerlTaskList label="Tasks" tasks={tasks} onOpen={look} />
        </div>
        <NockerlWindow {...where} open={isNew} title="New task" onDismiss={() => setIsNew(false)} confirmLabel="Create task" confirmDisabled={!name.trim()} onConfirm={create}>
          <NockerlTextField label="Name" value={name} placeholder="What is to do" onChange={setName} />
          <div className="nk-wind__two">
            <NockerlSelect label="Project" value={project} onChange={setProject} options={optionsOf('Greenhouse', 'House', 'Boat')} />
            <NockerlSelect label="Priority" value={priority} onChange={setPriority} options={optionsOf('High', 'Normal')} />
          </div>
          <NockerlTextArea label="What it is about" value={text} minRows={4} onChange={setText} />
        </NockerlWindow>
        <NockerlWindow {...where} open={isSeen} title={seen?.name ?? ''} onDismiss={() => setIsSeen(false)}>
          <p>{seen?.text || 'Nobody has written more about it.'}</p>
        </NockerlWindow>
      </div>
    </div>
  );
}
