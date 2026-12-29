/**
 * scenes-fields.tsx: the parts that somebody fills in or chooses from, and the rows of a list.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  NockerlBadge,
  NockerlCheckbox,
  NockerlIcon,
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
        <NockerlListItem primary="nockerl-cli" secondary="All tests pass" status="success" value="2m" />
        <NockerlListItem primary="nockerl-ai" secondary="Waits for an answer" status="warning" value="5m" />
        <NockerlListItem primary="laurin" secondary="The build has failed" status="error" value="1h" />
        <NockerlListItem primary="dueydo" secondary="Is being written" status="info" trailing={<NockerlBadge label="new" tone="accent" />} />
        <NockerlListItem primary="nockerl-voice" secondary="Nothing to do" status="idle" chevron />
      </Card>
      <Card>
        <NockerlListItem primary="Rename" leadingIcon={pencil} />
        <NockerlListItem primary="Delete" leadingIcon={pencil} danger />
        <NockerlListItem primary="Move" leadingIcon={pencil} disabled />
        <NockerlListItem primary="A name that is much too long for the one row that it has here" value="12" chevron />
      </Card>
      <Card>
        <NockerlListItem primary="Today" selected={false} />
        <NockerlListItem primary="Yesterday" selected />
        <NockerlListItem primary="Last week" secondary="Two rows that touch" selected />
        <NockerlListItem primary="Older" selected={false} />
      </Card>
      <Card>
        <NockerlListItem primary="Closed" secondary="A click opens it" expandable details="Nobody sees this" />
        <NockerlListItem primary="Open" secondary="A click closes it" expandable expanded details="What is in it stands right below, on a ground of its own." />
      </Card>
    </div>
  ),
};

export const FIELDS: Scene[] = [textField, choices, select, selectAbove, listItem];
