/**
 * ComboboxDemo: live showcase for the published NockerlCombobox composite.
 * Demonstrates single selection with status dots and disabled rows, grouped options,
 * multi-select chips, loading, error, and disabled states.
 */
import { useState } from 'react';
import { NockerlCombobox, type NockerlComboboxOption } from '@dizyx/nockerl-react';

// Demo chrome only: wrapper width, section headings, and spacing between fields.
// The combobox itself comes from NockerlCombobox.
const STYLES = `
.nk-cmb-demo { font-family: var(--font-family-sans); max-width: 460px; }
.nk-cmb-demo__stack { display: flex; flex-direction: column; gap: var(--space-5); }
.nk-cmb-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-cmb-demo__group + .nk-cmb-demo__group { margin-top: var(--space-8); }
.nk-cmb-demo__count { font-size: var(--font-size-12); color: var(--color-on-card-muted); margin-top: var(--space-8); }
.nk-cmb-demo__count b { color: var(--color-accent-primary); }
`;

const STATIONS: NockerlComboboxOption[] = [
  { value: 'north-ridge', label: 'North ridge', secondary: 'Wind mast · 1,840 m', status: 'info' },
  { value: 'south-garden', label: 'South garden', secondary: 'Soil and sun bed', status: 'success' },
  { value: 'ubersee', label: 'Übersee hut', secondary: 'East slope barometer', status: 'success' },
  { value: 'alpine-pass', label: 'Alpine pass', secondary: 'Battery low · solar panel', status: 'warning' },
  { value: 'meadow-shed', label: 'Meadow shed', secondary: 'Frost sensor · sheltered', status: 'idle' },
  { value: 'valley-creek', label: 'Valley creek', secondary: 'Offline · sensor fault', status: 'error', disabled: true },
];

const PLANTS: NockerlComboboxOption[] = [
  { value: 'pine-cone', label: 'Mountain pine', secondary: 'Dry ridge conifer', group: 'Trees' },
  { value: 'larch', label: 'Alpine larch', secondary: 'High slope deciduous', group: 'Trees' },
  { value: 'uberwinterung', label: 'Überwinterung', secondary: 'Winter mulch cover', group: 'Care' },
  { value: 'cafe-mint', label: 'Café mint', secondary: 'South garden bed', group: 'Herbs' },
  { value: 'sage', label: 'Garden sage', secondary: 'Pine companion herb', group: 'Herbs' },
];

const TAGS: NockerlComboboxOption[] = [
  { value: 'frost', label: 'Frost hardy' },
  { value: 'sun', label: 'Full sun' },
  { value: 'loam', label: 'Sandy loam' },
  { value: 'alpine', label: 'Alpine hut' },
  { value: 'shade', label: 'Partial shade' },
  { value: 'perennial', label: 'Perennial' },
];

export default function ComboboxDemo() {
  const [station, setStation] = useState<string | null>('south-garden');
  const [plant, setPlant] = useState<string | null>('pine-cone');
  const [tags, setTags] = useState<string[]>(['frost', 'sun']);
  const [required, setRequired] = useState<string | null>(null);
  const [picks, setPicks] = useState(0);

  const choose = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPicks((c) => c + 1);
  };

  return (
    <div className="nk-cmb-demo">
      <style>{STYLES}</style>

      <div className="nk-cmb-demo__group">
        <p className="nk-cmb-demo__lbl">One thing. Type, ↑↓ moves, Enter chooses</p>
        <NockerlCombobox
          label="Weather station"
          options={STATIONS}
          value={station}
          onChange={choose(setStation)}
          placeholder="Search stations…"
          helperText="The dot says how it is doing. What is chosen has a check."
        />
      </div>

      <div className="nk-cmb-demo__group">
        <p className="nk-cmb-demo__lbl">In groups</p>
        <NockerlCombobox
          label="Plant"
          options={PLANTS}
          value={plant}
          onChange={choose(setPlant)}
          grouped
          placeholder="Search plants…"
          helperText="Finds accents too, so uber finds Überwinterung."
        />
      </div>

      <div className="nk-cmb-demo__group">
        <p className="nk-cmb-demo__lbl">Several things. Backspace takes away the last one</p>
        <NockerlCombobox
          label="Garden tags"
          options={TAGS}
          multiple
          value={tags}
          onChange={(next) => {
            setTags(next);
            setPicks((c) => c + 1);
          }}
          placeholder="Search tags…"
          helperText="What is chosen stands in the field."
        />
      </div>

      <div className="nk-cmb-demo__group">
        <p className="nk-cmb-demo__lbl">Wrong, while it loads, and turned off</p>
        <div className="nk-cmb-demo__stack">
          <NockerlCombobox
            label="Mountain hut"
            options={STATIONS}
            value={required}
            onChange={choose(setRequired)}
            required
            placeholder="Pick a hut…"
            errorText={required ? undefined : 'Pick a station before saving.'}
            helperText="The red words go away with a choice."
          />
          <NockerlCombobox
            label="Stations"
            options={[]}
            value={null}
            onChange={() => {}}
            loading
            placeholder="Loading…"
            helperText="The list is still on its way."
          />
          <NockerlCombobox
            label="Locked station"
            options={STATIONS}
            value="south-garden"
            onChange={() => {}}
            disabled
            helperText="Nobody can change it."
          />
        </div>
      </div>

      <p className="nk-cmb-demo__count">
        Chosen <b>{picks}</b> {picks === 1 ? 'time' : 'times'}
      </p>
    </div>
  );
}
