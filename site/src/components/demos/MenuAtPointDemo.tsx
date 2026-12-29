/**
 * MenuAtPointDemo: a menu for a whole card. It opens where somebody presses the right button of the mouse, and the button with three dots
 * has the same entries.
 */
import { useState } from 'react';
import { NockerlIcon, NockerlIconButton, NockerlMenu, NockerlSurface, type ComposeContract, type MenuItem } from '@dizyx/nockerl-react';

const STYLES = `
.nk-mpd { font-family: var(--font-family-sans); }
.nk-mpd__card { display: flex; align-items: center; gap: var(--space-4); max-width: 480px; min-height: calc(var(--space-12) * 2); padding: var(--space-4) var(--space-5); color: var(--color-on-card); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-mpd__words { flex: 1; margin: 0; }
.nk-mpd__said { margin: var(--space-4) 0 0; font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
`;

const More = (
  <NockerlIcon>
    <circle cx="12" cy="5" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
  </NockerlIcon>
);
const ACTIONS: MenuItem[] = [
  { id: 'copy', label: 'Copy' },
  { id: 'share', label: 'Share' },
  { id: 'delete', label: 'Delete', danger: true, dividerAbove: true },
];

/** LEAF: it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function MenuAtPointDemo() {
  const [chosen, setChosen] = useState('nothing yet');
  return (
    <div className="nk-mpd">
      <style>{STYLES}</style>
      <NockerlMenu onActivate={(item) => setChosen(item.label)}>
        {(menu) => (
          <NockerlSurface
            level={2}
            className="nk-mpd__card"
            onContextMenu={(event) => {
              event.preventDefault();
              menu.openAt(event.clientX, event.clientY, ACTIONS, null, false);
            }}
          >
            <p className="nk-mpd__words">Press the right button of the mouse anywhere on this card, or hold a finger on it.</p>
            <NockerlIconButton
              icon={More}
              label="Actions"
              size={32}
              aria-haspopup="menu"
              aria-expanded={menu.openTrigger === 'more'}
              onClick={(event) => menu.toggle('more', ACTIONS, event)}
              onKeyDown={menu.triggerKey('more', ACTIONS)}
            />
          </NockerlSurface>
        )}
      </NockerlMenu>
      <p className="nk-mpd__said">Chosen: {chosen}</p>
    </div>
  );
}
