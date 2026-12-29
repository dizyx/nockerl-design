/** above-menu.tsx: the page for above-menu.browser.ts. It has menus and popovers in awkward places, and writes down what the page hears. */
import './page';
import { StrictMode, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlDialog, NockerlIcon, NockerlIconButton, NockerlMenu, NockerlPopover, NockerlSelect, NockerlTextField, NockerlTooltip, type MenuItem } from '../packages/react/src/index';

const heard: string[] = [];
const hear = (what: string) => (): void => void heard.push(what);
const nothing = (): void => {};
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) heard.push('the page heard Escape'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') heard.push('a library heard Escape'); }, true);

const more = <NockerlIcon path="M5 12h.01M12 12h.01M19 12h.01" />;
const pencil = <NockerlIcon path="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />;
const ITEMS: MenuItem[] = [
  { id: 'rename', label: 'Rename', icon: pencil, shortcut: '⌘R' },
  { id: 'open', label: 'Open the project', icon: pencil, href: '#project' },
  { id: 'share', label: 'Share', icon: pencil, disabled: true },
  { id: 'wrap', label: 'Wrap lines', kind: 'checkbox', sectionAbove: 'View' },
  { id: 'export', label: 'Export as', submenu: [{ id: 'md', label: 'Markdown' }, { id: 'json', label: 'JSON' }, { id: 'txt', label: 'Text' }, { id: 'html', label: 'Website' }] },
  { id: 'delete', label: 'Delete', danger: true, dividerAbove: true },
];
const MANY: MenuItem[] = Array.from({ length: 30 }, (_, n) => ({ id: `m${n + 1}`, label: `Model ${n + 1}` }));

/** A row that can be clicked, in a box that scrolls, cuts off and is turned a little. */
const AWKWARD: CSSProperties = { width: 200, height: 44, overflow: 'auto', transform: 'translateX(40px)', filter: 'brightness(1)', textTransform: 'uppercase', whiteSpace: 'nowrap' };
const at = (left: number, top: number): CSSProperties => ({ position: 'absolute', left, top });

function Page() {
  const [high, setHigh] = useState(60);
  const [wrap, setWrap] = useState(true);
  const [edits, setEdits] = useState(false);
  const [asks, setAsks] = useState(false);
  Object.assign(globalThis, { heard: () => heard.splice(0), grow: (to: number) => setHigh(to) });
  const run = (item: MenuItem): void => {
    hear(item.id)();
    if (item.id === 'wrap') setWrap(!wrap);
    if (item.id === 'rename') setEdits(true);
    if (item.id === 'delete') setAsks(true);
  };
  const actions = (label: string, items = ITEMS): ReactNode => (
    <NockerlMenu items={items} checks={{ wrap }} onActivate={run}>
      <NockerlIconButton icon={more} label={label} />
    </NockerlMenu>
  );
  return (
    <div style={{ height: 3000, position: 'relative' }}>
      <div style={{ height: high }} />
      <div id="row" style={AWKWARD} onClick={hear('the row')} onPointerDown={hear('the row, down')}>
        <span onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>{actions('Actions')}</span> A session
      </div>
      <div style={at(300, 60)}>
        <NockerlButton id="below" text="Below" onClick={hear('below')} />
        {edits && <NockerlTextField name="new-name" label="New name" value="" onChange={nothing} autoFocus />}
      </div>
      <div style={at(930, 588)}>{actions('In the corner')}</div>
      <div style={at(560, 320)}>{actions('Many', MANY)}</div>
      {/* A row that gives a margin to all of its children but the last one. */}
      <style>{'#both > :not(:last-child) { margin-right: 20px; }'}</style>
      <div id="both" style={{ ...at(700, 60), display: 'flex', justifyContent: 'flex-end', width: 268 }}>
        <NockerlMenu items={ITEMS.slice(0, 1)} onActivate={run}>
          <NockerlTooltip text="Everything about this session" delayMs={0}><NockerlIconButton icon={more} label="With a tooltip" /></NockerlTooltip>
        </NockerlMenu>
        <NockerlPopover content="Only words" place="right"><NockerlIconButton icon={more} label="The last one" /></NockerlPopover>
      </div>
      <div style={at(300, 200)}>
        <NockerlPopover label="Rename the session" content={(close) => (
          <>
            <NockerlTextField name="first" label="Name" value="api-server" onChange={nothing} />
            <NockerlSelect label="Model" value="a" onChange={nothing} options={[{ value: 'a', label: 'Large' }, { value: 'b', label: 'Small' }]} />
            <div className="nk-pp-actions"><NockerlButton id="save" text="Save" size="sm" onClick={() => { hear('saved')(); close(); }} /></div>
          </>
        )}>
          <NockerlButton id="popover" text="Popover" />
        </NockerlPopover>
      </div>
      <div style={at(16, 580)}><NockerlPopover content="Only words" place="top"><NockerlIconButton icon={more} label="At the edge" /></NockerlPopover></div>
      <div style={at(300, 580)}>
        <NockerlPopover content={<div style={{ height: 900, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}><b>The first line</b><b>The last line</b></div>}><NockerlButton text="A long one" /></NockerlPopover>
      </div>
      <div style={{ ...at(20, 400), display: 'flex', gap: 8 }}>
        <NockerlMenu onActivate={run}>
          {(menu) => (
            <>
              <NockerlButton text="One" aria-expanded={menu.openTrigger === 'one'} onClick={(e) => menu.toggle('one', ITEMS, e)} onKeyDown={menu.triggerKey('one', ITEMS)} />
              <div id="ground" style={{ width: 160, height: 60, border: '1px solid' }} tabIndex={0} onContextMenu={(e) => { e.preventDefault(); menu.openAt(e.clientX, e.clientY, ITEMS, e.currentTarget, false); }}>The other button of the mouse</div>
            </>
          )}
        </NockerlMenu>
      </div>
      <NockerlDialog open={asks} title="Delete it?" confirmLabel="Delete" onDismiss={() => setAsks(false)} onConfirm={() => setAsks(false)}>It is gone then.</NockerlDialog>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<StrictMode><Page /></StrictMode>);
