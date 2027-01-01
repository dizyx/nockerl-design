/** OpeningFieldsDemo: what is set for a session, in two fields. The first one closes by itself as soon as somebody has chosen a model. */
import { useState } from 'react';
import { NockerlIcon, NockerlNumberTiles, NockerlOpeningFields, NockerlRadioGroup, type NockerlNumber } from '@dizyx/nockerl-react';

const MODELS = [
  { value: 'coder-large', label: 'coder-large', description: 'For long tasks' },
  { value: 'coder-small', label: 'coder-small', description: 'Answers at once' },
];
const NUMBERS: NockerlNumber[] = [
  { id: 'temperature', label: 'Temperature', own: 1, min: 0, max: 2, step: 0.05 },
  { id: 'top_p', label: 'Top P', own: 1, min: 0, max: 1, step: 0.01 },
  { id: 'top_k', label: 'Top K', own: -1, min: -1, max: 200, step: 1, off: -1 },
];

export default function OpeningFieldsDemo() {
  const [open, setOpen] = useState<string | null>(null);
  const [model, setModel] = useState('coder-large');
  const [values, setValues] = useState<Record<string, number>>({});
  const choose = (next: string): void => {
    setModel(next);
    setOpen(null);
  };
  return (
    <div className="not-content">
      <NockerlOpeningFields
        open={open}
        onOpenChange={setOpen}
        fields={[
          {
            id: 'model', label: 'Model', value: model,
            icon: <NockerlIcon path="M12 5v14M18.065 8.496l-12.125 7M5.94 8.504l12.125 7" />,
            content: <NockerlRadioGroup label="Model" showLabel={false} value={model} onChange={choose} options={MODELS} />,
          },
          {
            id: 'sampling', label: 'Sampling',
            icon: <NockerlIcon path="M10 8h4M12 21v-9M12 8V3M17 16h4M19 12V3M19 21v-5M3 14h4M5 10V3M5 21v-7" />,
            content: (
              <NockerlNumberTiles
                label="Sampling"
                numbers={NUMBERS.map((one) => ({ ...one, value: values[one.id] }))}
                onChange={(id, value) => setValues((before) => ({ ...before, [id]: value }))}
                onReset={() => setValues({})}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
