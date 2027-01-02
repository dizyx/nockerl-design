/**
 * scenes-fields.tsx: the parts that somebody fills in or chooses from, and the rows of a list.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  NockerlBadge,
  NockerlCheckbox,
  NockerlCopyButton,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
  NockerlLogo,
  NockerlNumberTiles,
  NockerlOpeningFields,
  NockerlRadioGroup,
  NockerlSegmentedControl,
  NockerlSelect,
  NockerlSurface,
  NockerlSwitch,
  NockerlTextArea,
  NockerlTextField,
  type NockerlOpeningField,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const Three = ({ children }: { children: ReactNode }) => (
  <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
    {children}
  </div>
);

/** 20 between two fields, as everywhere. */
const FORM = { display: 'grid', gap: 20, alignContent: 'start' };

// Three stacks beside each other. A form gives its fields the space between them.
const textField: Scene = {
  name: 'text-field',
  widths: [850],
  show: () => (
    <Three>
      <div style={FORM}>
        <NockerlTextField label="Empty" value="" placeholder="A name for it" helperText="It stands in the list" />
        <NockerlTextField label="Being written in" value="nockerl-design" autoFocus />
        <NockerlTextField label="Has to be there" value="Ada" required leadingIcon="@" />
        <NockerlTextArea label="Empty" value="" placeholder="What is it for?" helperText="For everybody" />
        <NockerlTextArea label="Has to be there" value={'One line\nand a second one'} required maxLength={80} />
      </div>
      <div style={FORM}>
        <NockerlTextField label="Wrong" value="ada@" errorText="This is no address" />
        <NockerlTextField label="A warning" value="main" status="warning" statusText="Somebody else works on it" />
        <NockerlTextField label="Fine" value="ada" status="success" statusText="The name is free" />
        <NockerlTextArea label="Wrong" value="?" errorText="Say a little more" />
        <NockerlTextArea label="A warning" value="Later" status="warning" statusText="Nobody has seen it yet" minRows={1} />
      </div>
      <div style={FORM}>
        <NockerlTextField label="Turned off" value="Large 2.0" disabled helperText="The project decides about it" />
        <NockerlTextField label="Only to read" value="ses_4711" readOnly />
        <NockerlTextField label="Too long" value="nockerl-design-docs" maxLength={12} />
        <NockerlTextArea label="Longer than it gets" value={'1\n2\n3\n4\n5\n6'} maxRows={3} />
        <NockerlTextArea label="Only to read" value="It stands there" readOnly minRows={1} />
        <NockerlTextArea label="Turned off" value="Nobody can change it" disabled minRows={1} />
      </div>
    </Three>
  ),
};

const ENGINES = [
  { value: 'cloud', label: 'In the cloud', description: 'Always there' },
  { value: 'local', label: 'On your own machines', description: 'Costs nothing' },
  { value: 'both', label: 'Both', disabled: true },
];
const SIZES = [
  { value: 's', label: 'Small' },
  { value: 'l', label: 'Large' },
];
const choices: Scene = {
  name: 'choices',
  widths: [850],
  show: () => (
    <div className="column">
      <div className="grid">
        <div className="column">
          <div className="row">
            <NockerlCheckbox checked={false} label="Off" />
            <NockerlCheckbox checked label="On" />
            <NockerlCheckbox checked="mixed" label="Some" />
            <NockerlCheckbox checked={false} disabled label="Off" />
            <NockerlCheckbox checked disabled label="On" />
          </div>
          <div className="row">
            <NockerlCheckbox checked={false} size="sm" label="Small" />
            <NockerlCheckbox checked size="sm" label="Small" />
            <NockerlCheckbox checked="mixed" size="sm" ariaLabel="All of them" />
            <NockerlCheckbox checked ariaLabel="Without words" />
          </div>
          <NockerlCheckbox checked label="Ask first" description="Before anything is deleted" />
          <NockerlCheckbox checked={false} invalid label="I have read it" />
        </div>
        <div className="column">
          <div className="row">
            <NockerlSwitch checked={false} ariaLabel="Off" />
            <NockerlSwitch checked ariaLabel="On" />
            <NockerlSwitch checked={false} loading ariaLabel="Takes a moment" />
            <NockerlSwitch checked={false} disabled ariaLabel="Off" />
            <NockerlSwitch checked disabled ariaLabel="On" />
            <NockerlSwitch checked={false} size="sm" ariaLabel="Small" />
            <NockerlSwitch checked size="sm" ariaLabel="Small" />
          </div>
          <NockerlSwitch checked label="Sound" description="When a task is done" />
          <NockerlSwitch checked={false} disabled label="Turned off" description="The project decides about it" />
        </div>
        <NockerlRadioGroup label="Where it runs" value="local" options={ENGINES} />
        <div className="column">
          <NockerlRadioGroup label="Beside each other" value="s" options={SIZES} orientation="horizontal" />
          <NockerlRadioGroup label="Small" value="l" options={SIZES} size="sm" />
          <NockerlRadioGroup label="Nothing chosen" value="" options={SIZES} orientation="horizontal" invalid />
        </div>
      </div>
      <NockerlRadioGroup label="As cards" value="cloud" options={ENGINES} variant="card" orientation="horizontal" />
    </div>
  ),
};

const HOME_PC = <NockerlIcon path="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2" />;
const CLOUD = <NockerlIcon path="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
const AGAIN = <NockerlIcon path="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5" />;
const ACCOUNTS = [
  { value: 'home', label: 'Home', used: 0.96, description: '4% left', note: 'empty by 4 PM' },
  { value: 'studio', label: 'Studio', used: 0.62, description: '38% left', note: 'until Sun 11 PM' },
  { value: 'work', label: 'Work', disabledBecause: 'Its owner refuses the login' },
];
/** A model on a computer at home, as it is, while another one is loading, and when nobody answers. */
const PLACES = [
  { description: 'coder-small', note: '1M context, sees pictures' },
  { description: 'coder-large', note: 'loading for 4 minutes', state: 'busy' as const },
  { description: 'No answer', note: 'Try again', noteIcon: AGAIN, state: 'warning' as const },
];
const tiles: Scene = {
  name: 'radio-tiles',
  widths: [411, 860],
  show: () => (
    <div className="column">
      <NockerlRadioGroup label="Account" variant="tile" value="studio" options={ACCOUNTS} />
      {PLACES.map((says) => (
        <NockerlRadioGroup key={says.description} label="Place" showLabel={false} variant="tile" value="local" options={[
          { value: 'local', label: 'Local', icon: HOME_PC, ...says },
          { value: 'cloud', label: 'Cloud', icon: CLOUD, description: '338 models', note: 'costs money' },
        ]} />
      ))}
      <NockerlRadioGroup label="Nothing chosen" variant="tile" value="" invalid options={[{ value: 'full', label: 'Full', used: 1, description: 'Empty', note: 'until Wed 8 PM' }, { value: 'new', label: 'Nobody knows yet' }, { value: 'off', label: 'Turned off', used: 0, disabled: true }]} />
    </div>
  ),
};

const NUMBERS = [
  { id: 'temperature', label: 'Temperature', own: 1, min: 0, max: 2, step: 0.05 },
  { id: 'top_p', label: 'Top P', own: 1, min: 0, max: 1, step: 0.01 },
  { id: 'top_k', label: 'Top K', own: -1, min: -1, max: 200, step: 1, off: -1 },
  { id: 'min_p', label: 'Min P', own: 0, min: 0, max: 1, step: 0.01 },
  { id: 'presence', label: 'Presence', own: 0, min: -2, max: 2, step: 0.1 },
  { id: 'frequency', label: 'Frequency', own: 0, min: -2, max: 2, step: 0.1 },
  { id: 'repetition', label: 'Repetition', own: 1, min: 0.5, max: 2, step: 0.05 },
];
/** As the model has them, and with two that somebody has changed. */
const numbers: Scene = {
  name: 'number-tiles',
  widths: [411, 423, 860],
  show: () => (
    <div className="column">
      <NockerlNumberTiles label="Sampling" numbers={NUMBERS} onChange={nothing} onReset={nothing} />
      <NockerlNumberTiles label="Sampling" numbers={NUMBERS.map((one) => ({ ...one, value: { temperature: 0.6, presence: -0.5 }[one.id] }))} onChange={nothing} onReset={nothing} />
    </div>
  ),
};

const STAR = <NockerlIcon path="M12 5v14M18.065 8.496l-12.125 7M5.94 8.504l12.125 7" />;
const SLIDERS = <NockerlIcon path="M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3" />;
const KNOBS = <NockerlIcon path="M10 8h4M12 21v-9M12 8V3M17 16h4M19 12V3M19 21v-5M3 14h4M5 10V3M5 21v-7" />;
/** Two logos in their own colors, the one drawn in the page and the other one a picture of its own. */
const LOGO = <NockerlLogo ariaLabel={null} />;
const DROP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 16 16"><path fill="#5b9bd5" d="M8 1.5 13 9a5.6 5.6 0 1 1-10 0Z"/></svg>')}`;
const MODEL: NockerlOpeningField = {
  id: 'model', label: 'Model', value: 'coder-large', icon: STAR,
  content: <NockerlRadioGroup label="Model" showLabel={false} value="large" options={[{ value: 'large', label: 'coder-large' }, { value: 'small', label: 'coder-small' }]} />,
};
const WORK: NockerlOpeningField = {
  id: 'work', label: 'How it works', value: 'Max · Auto', icon: SLIDERS,
  content: <NockerlSegmentedControl label="Tools" fullWidth value="auto" onChange={nothing} segments={[{ value: 'auto', label: 'Auto' }, { value: 'asks', label: 'Asks first' }, { value: 'none', label: 'None' }]} />,
};
const SAMPLING: NockerlOpeningField = { id: 'sampling', label: 'Sampling', icon: KNOBS, content: <NockerlNumberTiles label="Sampling" numbers={NUMBERS} onChange={nothing} onReset={nothing} /> };
/** Closed, and with each of them open. Three have no room beside each other on a phone. The last two have a logo for a sign. */
const openings: Scene = {
  name: 'opening-fields',
  widths: [411, 860],
  show: () => (
    <div className="column">
      {([[[MODEL, WORK], null], [[MODEL, WORK], 'model'], [[MODEL, WORK], 'work'], [[WORK, SAMPLING], 'sampling'], [[MODEL, WORK, SAMPLING], 'model'], [[{ ...MODEL, icon: LOGO }, { ...WORK, icon: <img src={DROP} alt="" /> }], null]] as const).map(([fields, open], i) => (
        <NockerlOpeningFields key={i} fields={[...fields]} open={open} onOpenChange={nothing} />
      ))}
    </div>
  ),
};

const MODELS = [
  { value: 'large', label: 'Large', group: 'In the cloud', secondary: 'For long tasks' },
  { value: 'small', label: 'Small', group: 'In the cloud' },
  { value: 'coder', label: 'Coder', group: 'On your own machines', status: 'success' as const },
  { value: 'old', label: 'Old', group: 'On your own machines', status: 'error' as const, disabled: true },
];
/** A list only opens on a click, and only one at a time. */
function Open({ children, style }: { children: ReactNode; style: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelector('button')!.click(), []);
  return (
    <div ref={box} style={style}>
      {children}
    </div>
  );
}
const select: Scene = {
  name: 'select',
  widths: [850],
  show: () => (
    <Three>
      <Open style={{ height: 330 }}>
        <NockerlSelect label="In groups" options={MODELS} value="large" onChange={nothing} grouped />
      </Open>
      <div style={FORM}>
        <NockerlSelect label="Small" options={MODELS} value={null} onChange={nothing} size="sm" />
        <NockerlSelect label="Small, with its state" options={MODELS} value="coder" onChange={nothing} size="sm" />
      </div>
      <div style={FORM}>
        <NockerlSelect label="Nothing chosen" options={MODELS} value={null} onChange={nothing} placeholder="Choose a model" helperText="For all new sessions" />
        <NockerlSelect label="With its state" options={MODELS} value="coder" onChange={nothing} />
        <NockerlSelect label="Wrong" options={MODELS} value="old" onChange={nothing} errorText="It is not there any more" />
        <NockerlSelect label="Turned off" options={MODELS} value="small" onChange={nothing} disabled />
      </div>
    </Three>
  ),
};

// At the lower edge of the window, where the list has no room below its field.
const selectAbove: Scene = {
  name: 'select-above',
  widths: [411],
  show: () => (
    <Open style={{ height: 768, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <NockerlSelect label="Model" options={MODELS} value={null} onChange={nothing} size="sm" helperText="For all new sessions" />
    </Open>
  ),
};

const pencil = <NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />;
const Card = ({ children }: { children: ReactNode }) => (
  <NockerlSurface level={2} style={{ overflow: 'hidden' }}>
    {children}
  </NockerlSurface>
);
const listItem: Scene = {
  name: 'list-item',
  widths: [850],
  show: () => (
    <div className="grid">
      <Card>
        <NockerlListItem onSelect={nothing} primary="nockerl-cli" secondary="All tests pass" status="success" value="2m" />
        <NockerlListItem onSelect={nothing} primary="nockerl-ai" secondary="Waits for an answer" status="warning" value="5m" />
        <NockerlListItem onSelect={nothing} primary="laurin" secondary="The build has failed" status="error" value="1h" />
        <NockerlListItem onSelect={nothing} primary="dueydo" secondary="Is being written" status="info" trailing={<NockerlBadge label="new" tone="accent" />} />
        <NockerlListItem onSelect={nothing} primary="nockerl-voice" secondary="Nothing to do" status="idle" chevron />
      </Card>
      <Card>
        <NockerlListItem onSelect={nothing} primary="Rename" leadingIcon={pencil} />
        <NockerlListItem onSelect={nothing} primary="Delete" leadingIcon={pencil} danger />
        <NockerlListItem onSelect={nothing} primary="Move" leadingIcon={pencil} disabled />
        <NockerlListItem onSelect={nothing} primary="A name that is much too long for the one row that it has here" value="12" chevron />
      </Card>
      <Card>
        <NockerlListItem onSelect={nothing} primary="Today" selected={false} />
        <NockerlListItem onSelect={nothing} primary="Yesterday" selected />
        <NockerlListItem onSelect={nothing} primary="Last week" secondary="Two rows that touch" selected />
        <NockerlListItem onSelect={nothing} primary="Older" selected={false} />
      </Card>
      <Card>
        <NockerlListItem primary="Closed" secondary="A click opens it" expandable details="Nobody sees this" />
        <NockerlListItem primary="Open" secondary="A click closes it" expandable expanded details="What is in it stands right below, on a ground of its own." />
        <NockerlListItem primary="The heating of the greenhouse in winter, with a second sensor at its door" expandable expanded details="Every day at 6 AM. Next time tomorrow." />
      </Card>
    </div>
  ),
};

const X = <NockerlIcon name="x" />;
const sprout = <NockerlIcon path="M7 20h10M10 20c5.5-2.5.8-6.4 3-10M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8ZM14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />;
const away = (name: string): ReactNode => <NockerlIconButton icon={X} label={`Take away ${name}`} />;
/** A usual row, and three that do something else: one only shows something, one has a button of its own, and one is a link. All of them are as high and have the same room. */
const Kinds = ({ value }: { value?: string }) => (
  <Card>
    <NockerlListItem primary="Tomatoes" secondary="A click opens them" leadingIcon={sprout} value={value} chevron onSelect={nothing} />
    <NockerlListItem primary="Rain" secondary="Only shows something" leadingIcon={sprout} value={value} />
    <NockerlListItem primary="Roses" secondary="Has a button of its own" leadingIcon={sprout} value={value} trailing={away('Roses')} onSelect={nothing} />
    <NockerlListItem primary="Pond" secondary="Leads to a page" leadingIcon={sprout} value={value} chevron href="#pond" />
  </Card>
);
const kinds: Scene = {
  name: 'list-item-kinds',
  widths: [850],
  show: () => (
    <div className="grid">
      <Kinds />
      <Kinds value="2m" />
      <Card>
        <NockerlListItem primary="Beans" chevron onSelect={nothing} />
        <NockerlListItem primary="Peas" trailing={away('Peas')} onSelect={nothing} />
        <NockerlListItem primary="Beets" trailing={<><NockerlBadge label="new" tone="accent" />{away('Beets')}</>} onSelect={nothing} />
        <NockerlListItem primary="Leeks" secondary="The row is off, its button is not" trailing={away('Leeks')} onSelect={nothing} disabled />
        <NockerlListItem primary="Kale" secondary="Is chosen" selected trailing={away('Kale')} onSelect={nothing} />
      </Card>
      <Card>
        <NockerlListItem primary="A name that is much too long for the one row that it has here" secondary="Nothing to press, and a second line that is just as long as the first" />
        <NockerlListItem primary="A name that is much too long for the one row that it has here" trailing={away('it')} onSelect={nothing} />
        <NockerlListItem primary="Lamps" secondary="Come on at dusk" trailing={<NockerlSwitch checked size="sm" ariaLabel="Lamps" />} />
        <NockerlListItem primary="Address" secondary="10.0.4.12" status="success" trailing={<NockerlCopyButton size={32} label="Copy the address" onCopy={nothing} />} />
      </Card>
    </div>
  ),
};
/** Under the mouse, only what a click there does lights up: the whole row, or the button at its end. */
const onRow: Scene = { ...kinds, name: 'list-item-mouse-row', mouse: '.nk-li:nth-child(3) .nk-li__main', show: () => <Kinds /> };
const onButton: Scene = { ...onRow, name: 'list-item-mouse-button', mouse: '.nk-li .nk-ico' };

export const FIELDS: Scene[] = [textField, choices, tiles, numbers, openings, select, selectAbove, listItem, kinds, onRow, onButton];
