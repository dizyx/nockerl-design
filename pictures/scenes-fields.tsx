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
  NockerlRadioGroup,
  NockerlSelect,
  NockerlSurface,
  NockerlSwitch,
  NockerlTextArea,
  NockerlTextField,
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

export const FIELDS: Scene[] = [textField, choices, select, selectAbove, listItem, kinds, onRow, onButton];
