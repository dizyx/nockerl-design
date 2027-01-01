/** NumberTilesDemo: the settings of a model, live. Two of them are changed at the beginning, so "All back" is there. */
import { useState } from 'react';
import { NockerlNumberTiles, type NockerlNumber } from '@dizyx/nockerl-react';

const NUMBERS: NockerlNumber[] = [
  { id: 'temperature', label: 'Temperature', own: 1, min: 0, max: 2, step: 0.05 },
  { id: 'top_p', label: 'Top P', own: 1, min: 0, max: 1, step: 0.01 },
  { id: 'top_k', label: 'Top K', own: -1, min: -1, max: 200, step: 1, off: -1 },
  { id: 'min_p', label: 'Min P', own: 0, min: 0, max: 1, step: 0.01 },
  { id: 'presence', label: 'Presence', own: 0, min: -2, max: 2, step: 0.1 },
  { id: 'frequency', label: 'Frequency', own: 0, min: -2, max: 2, step: 0.1 },
  { id: 'repetition', label: 'Repetition', own: 1, min: 0.5, max: 2, step: 0.05 },
];

export default function NumberTilesDemo() {
  const [values, setValues] = useState<Record<string, number>>({ temperature: 0.6, top_k: 40 });
  return (
    <div className="not-content">
      <NockerlNumberTiles
        label="Sampling"
        numbers={NUMBERS.map((one) => ({ ...one, value: values[one.id] }))}
        onChange={(id, value) => setValues((before) => ({ ...before, [id]: value }))}
        onReset={() => setValues({})}
      />
    </div>
  );
}
