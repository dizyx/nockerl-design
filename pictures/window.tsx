/** window.tsx: the page for window.browser.ts, a window with a form in it, or a sheet. It writes down what it was asked to do. */
import './page';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlBottomSheet, NockerlButton, NockerlIcon, NockerlIconButton, NockerlWindow, type NockerlWindowProps } from '../packages/react/src/index';
import { keyboard, TaskForm } from './window-form';

const asked: string[] = [];
/** The app says nothing when somebody wants to close it. */
let stays = false;

interface Shows extends Partial<NockerlWindowProps> {
  /** So many more fields. */
  steps?: number;
  stays?: boolean;
  isSheet?: boolean;
  /** It stays inside of an element, and the rest of the page is awake. */
  inStage?: boolean;
  hasActions?: boolean;
  /** Only these, and no field. */
  words?: string;
}

function Page() {
  const [{ steps = 0, isSheet = false, inStage = false, hasActions = false, words, ...props }, setShows] = useState<Shows>({});
  const [isOpen, setIsOpen] = useState(false);
  const [stage, setStage] = useState<HTMLElement | null>(null);
  Object.assign(globalThis, {
    show: ({ stays: remains = false, ...next }: Shows) => {
      stays = remains;
      setShows(next);
      setIsOpen(true);
    },
    keyboard,
    asked: () => asked.splice(0),
  });
  const dismiss = (): void => {
    asked.push('no');
    if (!stays) setIsOpen(false);
  };
  const edit = <NockerlIconButton icon={<NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />} label="Edit" size={32} variant="plain" onClick={() => asked.push('edit')} />;
  return (
    <div style={{ height: 3000 }}>
      <NockerlButton text="New task" onClick={() => setIsOpen(true)} />
      <div ref={setStage} style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}>
        {isSheet ? (
          <NockerlBottomSheet open={isOpen} title="Settings" onDismiss={dismiss} onBack={() => asked.push('back')}>
            <div style={{ height: 300 }}>A list</div>
          </NockerlBottomSheet>
        ) : (
          <NockerlWindow
            open={isOpen} title="New task" onDismiss={dismiss} onConfirm={() => asked.push('yes')} confirmLabel="Create task" loadingText="Creating…"
            actions={hasActions ? edit : undefined} {...(inStage && { stage })} {...props}
          >
            {words ?? <TaskForm steps={steps} />}
          </NockerlWindow>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
