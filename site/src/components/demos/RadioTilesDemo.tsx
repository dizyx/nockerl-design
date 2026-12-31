/** RadioTilesDemo: the third form of the radio group, live. Accounts with what is left of each, and the places that a model can run on. */
import { useState } from 'react';
import { NockerlIcon, NockerlRadioGroup, type RadioOption } from '@dizyx/nockerl-react';

const ACCOUNTS: RadioOption[] = [
  { value: 'home', label: 'Home', used: 0.96, description: '4% left', note: 'empty by 4 PM' },
  { value: 'studio', label: 'Studio', used: 0.62, description: '38% left', note: 'until Sun 11 PM' },
  { value: 'work', label: 'Work', disabledBecause: 'Its owner refuses the login' },
];
const CLOUD: RadioOption = {
  value: 'cloud', label: 'Cloud', description: '338 models', note: 'costs money',
  icon: <NockerlIcon path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
};
const LOCAL: RadioOption = {
  value: 'local', label: 'Local',
  icon: <NockerlIcon path="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2" />,
};
const AGAIN = <NockerlIcon path="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5" />;

/** A press on the chosen tile asks once more: first nobody answers, then the model loads, and then it is there. */
const ANSWERS: Partial<RadioOption>[] = [
  { description: 'No answer', note: 'Try again', noteIcon: AGAIN, state: 'warning' },
  { description: 'coder-large', note: 'loading for 4 minutes', state: 'busy' },
  { description: 'coder-large', note: '1M context, sees pictures' },
];

export default function RadioTilesDemo() {
  const [account, setAccount] = useState('studio');
  const [place, setPlace] = useState('local');
  const [asked, setAsked] = useState(0);
  const choose = (next: string): void => {
    if (next === 'local' && place === 'local') setAsked((before) => (before + 1) % ANSWERS.length);
    setPlace(next);
  };
  return (
    <div className="not-content" style={{ display: 'grid', gap: 'var(--space-6)' }}>
      <NockerlRadioGroup label="Account" variant="tile" value={account} onChange={setAccount} options={ACCOUNTS} />
      <NockerlRadioGroup label="Where the model runs" variant="tile" value={place} onChange={choose} options={[{ ...LOCAL, ...ANSWERS[asked] }, CLOUD]} />
    </div>
  );
}
