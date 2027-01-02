/** rows.tsx: the page for rows.browser.ts. The kinds of a row on one card, and what has been pressed. */
import './page';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState, type ReactNode } from 'react';
import { NockerlBadge, NockerlIcon, NockerlIconButton, NockerlListItem, NockerlMenu, NockerlSurface, NockerlSwitch, type NockerlMenuProps } from '../packages/react/src/index';

const heard: string[] = [];
const says = (what: string) => (): void => void heard.push(what);
const X = <NockerlIcon name="x" />;
const LONG = 'A name that is much too long for the one row that it has on this card';
const Menu = ({ children }: { children: NockerlMenuProps['children'] }) => (
  <NockerlMenu items={[{ id: 'rename', label: 'Rename' }, { id: 'move', label: 'Move' }]} onActivate={({ id }) => heard.push(id)}>
    {children}
  </NockerlMenu>
);

const OPENED = 'The heating of the greenhouse in winter, with a second sensor at its door and the water of the whole pond';
/** A row that opens, in a window that is 343 wide, with a name that has no room on one line. */
function Folds(): ReactNode {
  const [open, setOpen] = useState(true);
  return (
    <NockerlSurface level={2} style={{ overflow: 'hidden', width: 343, margin: 16 }}>
      <NockerlListItem className="folds" primary={OPENED} expandable expanded={open} onToggle={() => setOpen(!open)} details={<span>Every day at 6 AM. Next time tomorrow.</span>} />
    </NockerlSurface>
  );
}

const root = createRoot(document.getElementById('picture')!);
/** Their classes are their names here. */
const show = (dir: 'ltr' | 'rtl'): void =>
  flushSync(() =>
    root.render(
      <>
        <NockerlSurface key={dir} level={2} dir={dir} style={{ overflow: 'hidden', width: 420, margin: 16 }}>
          <NockerlListItem className="titled" primary="Short" secondary="Short" title="Since Monday" />
          <NockerlListItem className="opens" primary="Tomatoes" secondary="A click opens them" trailing={<NockerlBadge label="new" />} chevron onSelect={says('opens')} />
          <NockerlListItem className="shows" primary="Rain" secondary="Only shows something" leadingIcon={X} />
          <NockerlListItem className="button" primary="Roses" secondary="Has a button of its own" trailing={<NockerlIconButton icon={X} label="Take away Roses" onClick={says('away')} />} onSelect={says('button')} />
          <NockerlListItem className="link" primary="Pond" secondary="Leads to a page" chevron href="#pond" />
          <NockerlListItem className="router" primary="Shed" secondary="Leads there without a new page" chevron href="#shed" onSelect={says('router')} />
          <NockerlListItem className="menu" primary="Beds" secondary="Has a menu of its own" trailing={<Menu><NockerlIconButton icon={X} label="More" /></Menu>} onSelect={says('menu')} />
          <NockerlListItem className="switch" primary="Lamps" secondary="Come on at dusk" trailing={<NockerlSwitch checked size="sm" ariaLabel="Lamps" onChange={says('switch')} />} />
          <NockerlListItem className="long" primary={LONG} secondary={LONG} onSelect={says('long')} />
          <NockerlListItem className="both" primary={LONG} secondary="Short" title="Since Monday" onSelect={says('both')} />
          <Menu><NockerlListItem className="chooses" primary="Theme" secondary="Opens a menu" value="System" /></Menu>
        </NockerlSurface>
        <Folds />
      </>,
    ),
  );
show('ltr');
Object.assign(globalThis, { show, heard });
