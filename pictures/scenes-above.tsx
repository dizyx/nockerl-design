/**
 * scenes-above.tsx: what opens above the page, a menu and a popover. A real browser has to open them, and each one has a scene of its own,
 * because only one of them is open at a time.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { NockerlButton, NockerlIcon, NockerlIconButton, NockerlMenu, NockerlPopover, NockerlTextField, type MenuItem } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const more = <NockerlIcon path="M5 12h.01M12 12h.01M19 12h.01" />;
const pencil = <NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />;

/** Presses the button in it. The picture is as high as the box, and what opens has to fit into it. */
function Open({ height, children }: { height: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelector('button')!.click(), []);
  return (
    <div ref={box} style={{ height }}>
      {children}
    </div>
  );
}

const ITEMS: MenuItem[] = [
  { id: 'rename', label: 'Rename', icon: pencil, shortcut: '⌘R' },
  { id: 'project', label: 'Open the project', icon: pencil, href: '#' },
  { id: 'share', label: 'Turned off', icon: pencil, shortcut: '⌘S', disabled: true },
  { id: 'wrap', label: 'Wrap lines', kind: 'checkbox', sectionAbove: 'View' },
  { id: 'numbers', label: 'Line numbers', kind: 'checkbox' },
  { id: 'recent', label: 'Recent first', kind: 'radio', group: 'sort', sectionAbove: 'Sort by', dividerAbove: true },
  { id: 'export', label: 'Export with a name that is much too long for it', submenu: [{ id: 'md', label: 'Markdown (.md)' }, { id: 'json', label: 'JSON (.json)' }, { id: 'delete', label: 'Delete', danger: true }] },
  { id: 'remove', label: 'Delete', icon: pencil, danger: true, dividerAbove: true },
];
const menu: Scene = {
  name: 'menu',
  widths: [850],
  // The mouse opens the list beside it.
  mouse: '.nk-mn-item[aria-haspopup]',
  show: () => (
    <Open height={480}>
      <NockerlMenu items={ITEMS} checks={{ wrap: true }} radio="recent" onActivate={nothing}>
        <NockerlIconButton icon={more} label="Actions" />
      </NockerlMenu>
    </Open>
  ),
};

const popover: Scene = {
  name: 'popover',
  widths: [411],
  show: () => (
    <Open height={320}>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <NockerlPopover
          label="Rename the session"
          content={
            <>
              <h3 className="nk-pp-title">Rename the session</h3>
              <p className="nk-pp-body">Everybody in the project sees the new name.</p>
              <NockerlTextField label="Name" value="api-server" />
              <div className="nk-pp-actions">
                <NockerlButton text="Cancel" variant="ghost" size="sm" />
                <NockerlButton text="Save" size="sm" />
              </div>
            </>
          }
        >
          <NockerlButton text="Rename" variant="secondary" />
        </NockerlPopover>
      </div>
    </Open>
  ),
};

export const ABOVE: Scene[] = [menu, popover];
