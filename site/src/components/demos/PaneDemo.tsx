/**
 * PaneDemo: a pane alone, with the tasks and the files of a greenhouse. A click on a task opens it in there, and the word at the top leads back.
 */
import { useState } from 'react';
import { NockerlPane } from '@dizyx/nockerl-react';
import { FILES, TASKS, TOOLS, toolPage } from './_greenhouse';

const STYLES = `
.nk-pd__place { max-width: 400px; min-height: 460px; margin-inline: auto; }
.nk-pd__task { padding: 0 var(--space-3) var(--space-3); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
.nk-pd__task h3 { margin: 0 0 var(--space-3); color: inherit; font: var(--font-weight-extralight) var(--font-size-32)/var(--font-line-height-36) var(--font-family-sans); }
.nk-pd__task p { margin: 0; }
`;

const SAYS: Record<string, string> = {
  heating: 'One wrong value is enough to turn it on. It has to wait for three in a row.',
  water: 'Before it rains, the garden gets nothing. The weather comes from the roof.',
  door: 'The old one says -40 when it rains. It has to be there before the first frost.',
  beans: 'The wall gets sun until four. Whatever climbs has room there.',
  glass: 'Only when the price goes down again.',
};

export default function PaneDemo() {
  const [page, setPage] = useState('tasks');
  const [task, setTask] = useState<string>();
  const one = page === 'tasks' ? TASKS.find(({ id }) => id === task) : undefined;
  return (
    <div className="nk-pd__place">
      <NockerlPane pages={TOOLS} open={page} onOpen={setPage} back={one && 'Tasks'} onBack={() => setTask(undefined)}>
        {(id) =>
          one ? (
            <div className="nk-pd__task">
              <h3>{one.name}</h3>
              <p>{SAYS[one.id]}</p>
            </div>
          ) : (
            toolPage(id, { tasks: TASKS, files: FILES, onTask: setTask })
          )
        }
      </NockerlPane>
      <style>{STYLES}</style>
    </div>
  );
}
