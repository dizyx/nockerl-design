/** window.tsx: the page for window.browser.ts, a window with a form in it, or a sheet. It writes down what it was asked to do. */
import './page';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlBottomSheet, NockerlButton, NockerlIcon, NockerlIconButton, NockerlListItem, NockerlSurface, NockerlWindow, type NockerlWindowProps } from '../packages/react/src/index';
import { keyboard, TaskForm } from './window-form';

const asked: string[] = [];
/** The app says nothing when somebody wants to close it. */
let stays = false;

const drop = <NockerlIcon path="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" />;
const bolt = <NockerlIcon path="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />;

/** The rows of a list in a window: with a sign, without one, one that opens below, and a card with rows of its own. */
function Rows() {
  const plus = <NockerlIconButton icon={<NockerlIcon name="plus" />} label="Add a widget" onClick={() => asked.push('plus')} />;
  return (
    <>
      <NockerlListItem className="with-sign" leadingIcon={drop} primary="Water in the tank" secondary="How full it is, and when it will be empty" trailing={plus} onSelect={() => asked.push('tank')} />
      <NockerlListItem className="no-sign" primary="Power" secondary="What the pumps have used today" onSelect={() => asked.push('power')} />
      <NockerlListItem className="opens" leadingIcon={bolt} primary="New pictures" secondary="A click opens it" expandable expanded details="The last six from the greenhouse." onToggle={() => asked.push('pictures')} />
      <NockerlSurface level={2} className="a-card">
        <NockerlListItem className="in-card" leadingIcon={bolt} primary="The pump" secondary="Sixteen from the edge of the card" onSelect={() => asked.push('pump')} />
        <NockerlListItem className="card-opens" leadingIcon={bolt} primary="The tank" secondary="A click opens it" expandable expanded details="A card keeps its rows as everywhere." onToggle={() => asked.push('tank2')} />
      </NockerlSurface>
    </>
  );
}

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
  /** A list in the window instead of the form. */
  rows?: boolean;
}

function Page() {
  const [{ steps = 0, isSheet = false, inStage = false, hasActions = false, words, rows = false, ...props }, setShows] = useState<Shows>({});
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
            open={isOpen} title="New task" onDismiss={dismiss} onConfirm={() => asked.push('yes')} confirmLabel={rows ? undefined : 'Create task'}
            loadingText="Creating…" actions={hasActions ? edit : undefined} {...(inStage && { stage })} {...props}
          >
            {words ?? (rows ? <Rows /> : <TaskForm steps={steps} />)}
          </NockerlWindow>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
