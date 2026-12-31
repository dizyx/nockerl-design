/**
 * WidgetGridDemo: a page with widgets, in all four shapes. A tap makes one larger. Each one can be pulled to another place, or taken away and brought back. The plus
 * brings one more as long as there is one, and the row above shows only a part of them.
 */
import { useState } from 'react';
import { NockerlSegmentedControl, NockerlToastHost, NockerlWidget, NockerlWidgetGrid, nockerlToast, type NockerlWidgetShape } from '@dizyx/nockerl-react';
import { SIGNS, widgetsAt } from './_widgets';

const STYLES = `
.nk-wgg { display: grid; gap: var(--space-4); font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-wgg__says { margin: 0; color: var(--color-on-canvas-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
`;

const WIDGETS = widgetsAt(0);
/** All others are squares. */
const SHAPES: Record<string, NockerlWidgetShape> = { changes: 'tall', projects: 'tall', visitors: 'wide', log: 'large' };
const FIRST = ['errors', 'changes', 'services', 'visitors', 'servers', 'projects', 'log'];
const PARTS = [
  { value: 'all', label: 'All' },
  { value: 'servers', label: 'Servers' },
  { value: 'projects', label: 'Projects' },
];
const SHOWN: Record<string, string[]> = { servers: ['errors', 'services', 'servers', 'log', 'left', 'newest'], projects: ['changes', 'visitors', 'projects'] };

export default function WidgetGridDemo() {
  const [order, setOrder] = useState(FIRST);
  const [part, setPart] = useState('all');
  const oneOf = (id: string) => WIDGETS.find((one) => one.id === id)!;
  const next = WIDGETS.find(({ id }) => !order.includes(id));

  const takeAway = (id: string): void => {
    const at = order.indexOf(id);
    setOrder(order.filter((one) => one !== id));
    nockerlToast({
      message: `"${oneOf(id).title}" is no longer on the page.`,
      actionLabel: 'Undo',
      onAction: () => setOrder((now) => (now.includes(id) ? now : [...now.slice(0, at), id, ...now.slice(at)])),
    });
  };

  return (
    <div className="nk-wgg not-content">
      <style>{STYLES}</style>
      <NockerlSegmentedControl size="sm" label="Which ones" segments={PARTS} value={part} onChange={setPart} />
      <NockerlWidgetGrid
        widgets={order.map((id) => ({ id, name: oneOf(id).title, shape: SHAPES[id] ?? 'square', grows: oneOf(id).grows }))}
        shown={SHOWN[part]}
        onOrder={setOrder}
        onRemove={takeAway}
        onAdd={next && (() => setOrder([...order, next.id]))}
      >
        {(id) => {
          const { title, value, says, about, state, body, largeBody } = oneOf(id);
          return <NockerlWidget title={title} value={value} says={says} about={about} state={state} body={body} largeBody={largeBody} sign={(word) => SIGNS[word]} />;
        }}
      </NockerlWidgetGrid>
      <p className="nk-wgg__says">A click makes a card larger, and one on its title makes it small again. Whoever pulls a card moves it. Whoever holds it with a finger and lets go gets its menu, and so does the right button.</p>
      <NockerlToastHost />
    </div>
  );
}
