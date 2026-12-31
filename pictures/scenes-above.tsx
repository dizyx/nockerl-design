/**
 * scenes-above.tsx: what stands above the page. Each one has a scene of its own, because only one of them is open at a time. A dialog, a drawer
 * and a sheet take the whole window, so these scenes are as high as the window (`run.ts`).
 */
import { useEffect, useRef, type ReactNode } from 'react';
import {
  NockerlBottomSheet,
  NockerlButton,
  NockerlDialog,
  NockerlDrawer,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
  NockerlMenu,
  NockerlPopover,
  NockerlSelect,
  NockerlSurface,
  NockerlTextField,
  NockerlToastHost,
  NockerlTooltip,
  nockerlToast,
  type MenuItem,
  type NockerlToastOptions,
} from '../packages/react/src/index';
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

/** The page behind something that takes the whole window. */
function Page({ children }: { children: ReactNode }) {
  return (
    <div style={{ height: 768 }}>
      <NockerlSurface level={2} style={{ padding: 16 }}>
        A card of the page behind it, with <NockerlButton text="A button" size="sm" />
      </NockerlSurface>
      {children}
    </div>
  );
}
const isUp = '[role=dialog][data-shown=true]';

const dialog: Scene = {
  name: 'dialog',
  widths: [850],
  waitFor: isUp,
  show: () => (
    <Page>
      <NockerlDialog open title="Delete the session?" tone="destructive" icon="warning" confirmLabel="Delete" onConfirm={nothing} onDismiss={nothing}>
        <p>“nockerl-design · docs” will be gone for good.</p>
        <p>What it has written in the project stays there.</p>
      </NockerlDialog>
    </Page>
  ),
};

// Higher than the window: its middle scrolls, and the title and the buttons stay.
const dialogLong: Scene = {
  name: 'dialog-long',
  widths: [411],
  waitFor: isUp,
  show: () => (
    <Page>
      <NockerlDialog open title="New session" confirmLabel="Create" onConfirm={nothing} onDismiss={nothing}>
        <NockerlTextField label="Name" value="nockerl-design · docs" />
        <NockerlSelect label="Model" options={[{ value: 'large', label: 'Large' }]} value="large" onChange={nothing} helperText="For all of its replies" />
        {['Project', 'Branch', 'Folder', 'First message', 'Label', 'Reminder', 'Budget'].map((label) => (
          <NockerlTextField key={label} label={label} value="" placeholder="Nothing yet" />
        ))}
      </NockerlDialog>
    </Page>
  ),
};

const rows = (
  <>
    <NockerlListItem onSelect={nothing} primary="nockerl-design · docs" secondary="All tests pass" status="success" value="2m" selected />
    <NockerlListItem onSelect={nothing} primary="nockerl-cli · pull" secondary="Waits for an answer" status="warning" value="9m" selected={false} />
    <NockerlListItem onSelect={nothing} primary="laurin · keys" secondary="Nothing to do" status="idle" value="3h" selected={false} />
  </>
);
const drawer: Scene = {
  name: 'drawer',
  widths: [850],
  waitFor: isUp,
  show: () => (
    <Page>
      <NockerlDrawer open title="Sessions" subtitle="nockerl-design" onDismiss={nothing} footer={<NockerlButton text="New session" fullWidth />}>
        {rows}
      </NockerlDrawer>
    </Page>
  ),
};

const bottomSheet: Scene = {
  name: 'bottom-sheet',
  widths: [411, 850],
  waitFor: isUp,
  show: () => (
    <Page>
      <NockerlBottomSheet open title="nockerl-design · docs" subtitle="Two tools are running" onDismiss={nothing} footer={<NockerlButton text="Stop" variant="destructive" />}>
        <NockerlListItem onSelect={nothing} primary="Rename" leadingIcon={pencil} />
        <NockerlListItem onSelect={nothing} primary="Move" leadingIcon={pencil} disabled />
        <NockerlListItem onSelect={nothing} primary="Delete" leadingIcon={pencil} danger />
      </NockerlBottomSheet>
    </Page>
  ),
};

/** The mouse comes to every button in it. */
function Pointed({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelectorAll('button').forEach((one) => one.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))), []);
  return (
    <div ref={box} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', placeItems: 'center', height: 140 }}>
      {children}
    </div>
  );
}
const LONG = 'Somebody else is writing in this file, so nobody can delete it until he has saved it';
const tooltip: Scene = {
  name: 'tooltip',
  widths: [850],
  waitFor: 'span:last-child > .nk-above [role=tooltip][data-shown=true]',
  show: () => (
    <Pointed>
      {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
        <span key={side}>
          <NockerlTooltip text={`On the ${side}`} place={side} delayMs={0}>
            <NockerlIconButton icon={more} label={side} />
          </NockerlTooltip>
        </span>
      ))}
      <span>
        <NockerlTooltip text={LONG} delayMs={0}>
          <NockerlButton text="Delete" variant="secondary" disabled />
        </NockerlTooltip>
      </span>
    </Pointed>
  ),
};

const MESSAGES: NockerlToastOptions[] = [
  { intent: 'info', message: 'A new version is ready.' },
  { intent: 'success', message: 'Archived.', actionLabel: 'Undo' },
  { intent: 'error', title: 'Failed to archive', message: 'The gateway does not answer. Nothing has been lost, and nockerl/packages/react/src/composites/ToastHost.tsx is as it was.' },
];
function Toasts() {
  useEffect(() => {
    const away = MESSAGES.map((one) => nockerlToast({ ...one, duration: 0 }));
    return () => away.forEach((take) => take());
  }, []);
  return <NockerlToastHost />;
}
const toast: Scene = {
  name: 'toast',
  widths: [850],
  waitFor: '.nk-to >> nth=2',
  show: () => (
    <Page>
      <Toasts />
    </Page>
  ),
};

export const ABOVE: Scene[] = [menu, popover, dialog, dialogLong, drawer, bottomSheet, tooltip, toast];
