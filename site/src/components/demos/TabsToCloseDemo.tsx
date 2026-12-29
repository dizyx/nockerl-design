/**
 * TabsToCloseDemo: files that are open at the same time, as tabs that somebody can close. It is the published `NockerlTabs`, and this
 * file only says which one is open after another one was closed.
 */
import { useState } from 'react';
import { NockerlButton, NockerlIcon, NockerlTabs, type TabItemDef } from '@dizyx/nockerl-react';

const STYLES = `
.nk-ttc-demo { font-family: var(--font-family-sans); }
.nk-ttc-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-2); }
.nk-ttc-demo__bar { margin-bottom: var(--space-4); }
.nk-ttc-demo__code { margin: 0; font-family: var(--font-family-mono); font-size: var(--font-size-12);
  line-height: var(--font-line-height-20); color: var(--color-on-card-muted); white-space: pre; }
.nk-ttc-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-4); }
.nk-ttc-demo__count b { color: var(--color-accent-primary); }
`;

const IconFile = (
  <NockerlIcon>
    <path d="M14 3v5h5" />
    <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
  </NockerlIcon>
);

interface FileTab {
  value: string;
  label: string;
  dirty: boolean;
  body: string;
}

const FILES: FileTab[] = [
  { value: 'chat-input', label: 'ChatInput.tsx', dirty: true, body: 'export function NockerlChatInput() {\n  // the floating pill\n}' },
  { value: 'tabs', label: 'Tabs.tsx', dirty: false, body: 'export function NockerlTabs() {\n  // closable + dirty\n}' },
  { value: 'tokens', label: 'tokens.css', dirty: true, body: ':root {\n  --color-accent-primary: #0cc0df;\n}' },
  { value: 'catalog', label: 'component-catalog.md', dirty: false, body: '# Nockerl Component Catalog' },
  { value: 'gateway', label: 'gateway.ts', dirty: false, body: 'export const gateway = createGateway();' },
  { value: 'agents', label: 'AGENTS.md', dirty: false, body: '# Nockerl Platform' },
];

export default function TabsToCloseDemo() {
  const [open, setOpen] = useState<FileTab[]>(FILES);
  const [active, setActive] = useState('chat-input');

  const close = (value: string) => {
    setOpen((prev) => {
      const idx = prev.findIndex((f) => f.value === value);
      const next = prev.filter((f) => f.value !== value);
      // The next one is open then, or the last one that is left.
      if (value === active && next.length > 0) {
        setActive(next[Math.min(idx, next.length - 1)]!.value);
      }
      return next;
    });
  };

  const tabs: TabItemDef[] = open.map((f) => ({
    value: f.value,
    label: f.label,
    icon: IconFile,
    dirty: f.dirty,
    panel: <pre className="nk-ttc-demo__code">{f.body}</pre>,
  }));

  return (
    <div className="nk-ttc-demo">
      <style>{STYLES}</style>
      <p className="nk-ttc-demo__lbl">
        A dot: not saved yet. Under the mouse it becomes an X
      </p>
      <div className="nk-ttc-demo__bar">
        {open.length > 0 ? (
          <NockerlTabs label="Open files" size="sm" tabs={tabs} value={active} onChange={setActive} onClose={close} />
        ) : (
          <NockerlButton text="Open them again" variant="secondary" size="sm" onClick={() => { setOpen(FILES); setActive(FILES[0]!.value); }} />
        )}
      </div>
      <p className="nk-ttc-demo__count">
        Open: <b>{open.length}</b>
      </p>
    </div>
  );
}
