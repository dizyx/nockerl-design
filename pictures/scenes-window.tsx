/** scenes-window.tsx: a window for a form, on each screen, above a keyboard, and with too much in it. */
import { useEffect, useRef, type ReactNode } from 'react';
import { NockerlFacetedBackground, NockerlIcon, NockerlIconButton, NockerlListItem, NockerlWindow } from '../packages/react/src/index';
import type { Scene } from './scene';
import { keyboard, TaskForm } from './window-form';

const nothing = (): void => undefined;
const isUp = '[role=dialog][data-shown=true]';
const edit = <NockerlIconButton icon={<NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />} label="Edit" size={32} variant="plain" onClick={nothing} />;

const Page = ({ high, children }: { high: number; children: ReactNode }) => (
  <div style={{ position: 'relative', height: high, margin: -16, overflow: 'hidden', isolation: 'isolate' }}>
    <NockerlFacetedBackground bare reduced />
    <h1 style={{ position: 'relative', margin: '24px 20px', font: '200 32px/40px var(--font-family-sans)' }}>Tasks</h1>
    {children}
  </div>
);
const Form = ({ steps, title = 'New task' }: { steps?: number; title?: string }) => (
  <NockerlWindow open title={title} onDismiss={nothing} confirmLabel="Create task" onConfirm={nothing} actions={steps ? edit : undefined}>
    <TaskForm steps={steps ?? 0} />
  </NockerlWindow>
);

/** The place of a keyboard on the screen, which lies above everything. */
function Keyboard({ high }: { high: number }) {
  const its = useRef<HTMLDivElement>(null);
  useEffect(() => {
    its.current!.showPopover();
    keyboard(high);
    return () => keyboard(0);
  }, [high]);
  return (
    <div ref={its} popover="manual" style={{ position: 'fixed', inset: 'auto 0 0', boxSizing: 'border-box', width: '100%', height: high, margin: 0, border: 0, padding: 16, background: '#1b1c1f', color: '#e0e0e0', textAlign: 'center' }}>
      The keyboard of a phone
    </div>
  );
}

/** Somebody has scrolled a little. */
function Scrolled({ children }: { children: ReactNode }) {
  useEffect(() => {
    const ends = requestAnimationFrame(() => void (document.querySelector('.nk-win__body')!.scrollTop = 90));
    return () => cancelAnimationFrame(ends);
  }, []);
  return children;
}

const scene = (name: string, widths: number[], high: number, show: () => ReactNode, waitFor = isUp): Scene => ({ name, widths, high, waitFor, show: () => <Page high={high}>{show()}</Page> });

const drop = <NockerlIcon path="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" />;
const bolt = <NockerlIcon path="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />;
const frames = <NockerlIcon path="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6" />;
/** A list in a window. Its rows begin where the title begins, and the one under the mouse reaches a little further. */
const Widgets = () => {
  const plus = <NockerlIconButton icon={<NockerlIcon name="plus" />} label="Add" size={32} onClick={nothing} />;
  return (
    <NockerlWindow open title="Add a widget" onDismiss={nothing}>
      <NockerlListItem leadingIcon={drop} primary="Water in the tank" secondary="How full it is, and when it will be empty" trailing={plus} onSelect={nothing} />
      <NockerlListItem leadingIcon={bolt} primary="Power" secondary="What the pumps have used today" trailing={plus} onSelect={nothing} />
      <NockerlListItem leadingIcon={frames} primary="New pictures" secondary="The last six from the greenhouse" trailing={plus} onSelect={nothing} />
    </NockerlWindow>
  );
};

export const WINDOWS: Scene[] = [
  scene('window', [443], 970, () => <Form />),
  scene('window-keyboard', [443], 970, () => (
    <>
      <Form />
      <Keyboard high={306} />
    </>
  )),
  scene('window-open', [852], 883, () => <Form />),
  scene('window-wide', [1280, 1440], 800, () => <Form />),
  // Its middle scrolls, and a line says that something is behind the head and the buttons.
  scene('window-long', [443, 1280], 800, () => <Scrolled><Form steps={8} title="The tomatoes in the greenhouse need water" /></Scrolled>, '.nk-win__body[data-above][data-below]'),
  scene('window-look', [443, 1280], 600, () => (
    <NockerlWindow open size="lg" title="Water the tomatoes" onDismiss={nothing} actions={edit}>
      <p>Every morning before it gets hot. The large ones at the door need more than the others, and the small ones in the pots only every second day.</p>
      <p>When it has rained in the night, it is enough to look after the ones in the greenhouse.</p>
    </NockerlWindow>
  )),
  // The rows of a list begin where the title begins, and the ground under the mouse reaches a little further.
  { ...scene('window-rows', [443, 1280], 600, () => <Widgets />), mouse: '.nk-li:nth-child(2) .nk-li__main' },
];
