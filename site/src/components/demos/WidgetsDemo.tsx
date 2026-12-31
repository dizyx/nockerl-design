/**
 * WidgetsDemo: the small cards of an overview, with everything that a server can say in them. Another moment brings other numbers and longer lists, and one sees what a
 * card looks like before the first answer, and when none comes.
 */
import { useState } from 'react';
import { NockerlButton, NockerlSegmentedControl, NockerlWidget } from '@dizyx/nockerl-react';
import { SIGNS, widgetsAt } from './_widgets';

const STYLES = `
.nk-wgd { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-wgd__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--size-container-xs) - var(--space-4))), 1fr)); grid-auto-rows: var(--size-container-xs); grid-auto-flow: dense; gap: var(--space-4); }
.nk-wgd__cards > * { margin: 0; }
.nk-wgd__cards > .nk-wgd__tall { grid-row: span 2; }
.nk-wgd__foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-top: var(--space-4); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
`;

type Answer = 'first' | 'there' | 'none';
const ANSWERS: { value: Answer; label: string }[] = [
  { value: 'first', label: 'First look' },
  { value: 'there', label: 'Answer' },
  { value: 'none', label: 'No answer' },
];

export default function WidgetsDemo() {
  const [moment, setMoment] = useState(0);
  const [answer, setAnswer] = useState<Answer>('there');
  const [opened, setOpened] = useState<string>();
  return (
    <div className="nk-wgd not-content">
      <style>{STYLES}</style>
      <div className="nk-wgd__cards">
        {widgetsAt(moment).map(({ id, title, isTall, ...sent }) => {
          // Two of them never had an answer, so there is no old one to show.
          const isUnknown = answer === 'first' || (answer === 'none' && (id === 'services' || id === 'log'));
          return (
            <NockerlWidget
              key={id}
              className={isTall ? 'nk-wgd__tall' : undefined}
              title={title}
              {...(!isUnknown && sent)}
              isLoading={answer === 'first'}
              hasFailed={answer === 'none'}
              asOf="6:40 PM"
              onRetry={() => setAnswer('there')}
              sign={(word) => SIGNS[word]}
              onOpen={(row) => setOpened(row ? `${title}, ${row}` : title)}
            />
          );
        })}
      </div>
      <div className="nk-wgd__foot">
        <NockerlSegmentedControl size="sm" label="What the server says" segments={ANSWERS} value={answer} onChange={(next) => setAnswer(next as Answer)} />
        <NockerlButton size="sm" variant="secondary" text="Another moment" onClick={() => setMoment((now) => 1 - now)} />
        <span role="status">{opened ? `An app would open "${opened}" now.` : 'A click on a card opens it, and one on a row opens that.'}</span>
      </div>
    </div>
  );
}
