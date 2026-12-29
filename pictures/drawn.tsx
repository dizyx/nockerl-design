/** drawn.tsx: the page for drawn.browser.ts, with the parts that draw a value. */
import './page';
import { createRoot } from 'react-dom/client';
import { NockerlBarChart, NockerlContextChip, NockerlIcon, NockerlNavItem, NockerlRangeSlider, NockerlSessionChip, NockerlTaskRange, NockerlTaskSign } from '../packages/react/src/index';

const nothing = (): void => undefined;
const sign = <NockerlIcon path="M4 11l8-7 8 7v9h-5v-6H9v6H4Z" />;
const BARS = [42, 31, 24, 18, 9].map((value) => ({ label: `At ${value}`, value, color: 'var(--color-accent-primary)' }));
// Only some of them need two lines for the label, and a figure can have a unit.
const LONG = BARS.map((bar, at) => (at % 2 === 0 ? { ...bar, label: `Every ${bar.value} minutes and a little more` } : bar));

createRoot(document.getElementById('picture')!).render(
  <div className="column" style={{ width: 500 }}>
    <NockerlBarChart bars={BARS} />
    <NockerlBarChart bars={BARS} height={320} max={50} />
    <div style={{ width: 200, lineHeight: 2 }}>
      <NockerlBarChart bars={LONG} height={240} valueFormat={(value) => (value > 20 ? `${value} m` : String(value))} />
    </div>
    <NockerlBarChart bars={[{ label: 'More than it goes', value: 9, color: 'red' }, { label: 'Nothing', value: 0, color: 'red' }, { label: 'Half', value: 2, color: 'red' }]} max={4} />
    <NockerlRangeSlider label="Price" low={20} high={70} onChange={nothing} />
    <NockerlRangeSlider label="Price" low={10} high={30} onChange={nothing} />
    <NockerlSessionChip name="nockerl-design" active dot="idle" ratio={0.4} engineGlyph={sign} onSelect={nothing} />
    <NockerlContextChip name="Large" ratio={0.93} engineGlyph={sign} />
    <NockerlNavItem label="Inbox" icon={sign} layout="stack" count={{ value: 3 }} />
    <NockerlNavItem label="Inbox" icon={sign} layout="stack" count={{ value: 1204, tone: 'attention' }} />
    {([[0, 'sm'], [4, 'sm'], [8, 'md'], [2, 'lg']] as const).map(([done, size]) => (
      <NockerlTaskSign key={done} size={size} state="inProgress" steps={{ done, of: 8 }} data-share={done / 8} />
    ))}
    <NockerlTaskRange tasks={[0, 4, 8].map((done) => ({ id: `${done}`, name: 'A task', state: 'inProgress', steps: { done, of: 8 } }))} more={{ done: 5, todo: 4 }} />
  </div>,
);
