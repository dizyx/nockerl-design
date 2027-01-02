/**
 * cut-card.tsx: browser harness for cut-card.browser.ts.
 * Mounts NockerlCutCard in configurable container width, height, RTL, font-size, and initial open state.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlAvatar,
  NockerlButton,
  NockerlCutCard,
  NockerlGroundChoice,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
  NockerlSegmentedControl,
  NockerlSelect,
  NockerlSwitch,
  type NockerlCutPart,
  type NockerlGround,
} from '../packages/react/src/index';
import './look';

const root = createRoot(document.getElementById('picture')!);
const mountLog: string[] = [];

const sign = (path: string) => <NockerlIcon path={path} />;

function Tracked({ id, children }: { id: string; children: React.ReactNode }) {
  useState(() => {
    mountLog.push(`mount:${id}`);
    return id;
  });
  return <>{children}</>;
}

function QuietRowSelect({ label, initial, options }: { label: string; initial: string; options: string[] }) {
  const [val, setVal] = useState(initial);
  return (
    <NockerlSelect
      quiet
      label={label}
      value={val}
      onChange={setVal}
      options={options.map((o) => ({ value: o, label: o }))}
    />
  );
}

function RowSwitch({ label, initial = true }: { label: string; initial?: boolean }) {
  const [on, setOn] = useState(initial);
  return <NockerlSwitch checked={on} onChange={setOn} ariaLabel={label} />;
}

function AppearanceBody() {
  const [theme, setTheme] = useState('dark');
  const [ground, setGround] = useState<NockerlGround>('plates');
  return (
    <Tracked id="look">
      <div style={{ display: 'grid', gap: 16, padding: '2px 16px 14px' }}>
        <NockerlSegmentedControl
          label="Theme"
          fullWidth
          value={theme}
          onChange={setTheme}
          segments={[
            { value: 'dark', label: 'Dark', icon: 'moon' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'system', label: 'System', icon: 'auto' },
          ]}
        />
        <NockerlGroundChoice value={ground} onChange={setGround} />
      </div>
    </Tracked>
  );
}

const makeParts = (longNames = false, moreRows = 0): NockerlCutPart[] => [
  {
    id: 'look',
    name: longNames ? 'Appearance and background' : 'Appearance',
    sign: sign('M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5'),
    content: () => <AppearanceBody />,
  },
  {
    id: 'sounds',
    name: 'Sounds',
    sign: sign('M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0'),
    content: () => (
      <Tracked id="sounds">
        <NockerlListItem
          leadingIcon={sign('M7.9 20A9 9 0 1 0 4 16.1L2 22Z')}
          primary="A reply is done"
          trailing={
            <>
              <NockerlIconButton icon={sign('m6 3 14 9-14 9V3Z')} label="Listen to a reply is done" size={44} onClick={() => undefined} />
              <RowSwitch label="A reply is done" />
            </>
          }
        />
        <NockerlListItem
          leadingIcon={sign('M22 12h-6l-2 3h-4l-2-3H2')}
          primary="New in the inbox"
          trailing={
            <>
              <NockerlIconButton icon={sign('m6 3 14 9-14 9V3Z')} label="Listen to new in the inbox" size={44} onClick={() => undefined} />
              <RowSwitch label="New in the inbox" />
            </>
          }
        />
      </Tracked>
    ),
  },
  {
    id: 'voice',
    name: 'Voice',
    sign: sign('M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3'),
    content: () => (
      <Tracked id="voice">
        <NockerlListItem
          leadingIcon={sign('M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z')}
          primary="Backup"
          secondary="When the cluster is off"
          trailing={<QuietRowSelect label="Backup" initial="DeepInfra" options={['DeepInfra', 'Venice']} />}
        />
        <NockerlListItem
          leadingIcon={sign('M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Z')}
          primary="Flic button"
          secondary="Paired"
          chevron
          onSelect={() => undefined}
        />
        <NockerlListItem
          leadingIcon={sign('M13 2 3 14h9l-1 8 10-12h-9l1-8Z')}
          primary="Hold"
          secondary="A quick message"
          trailing={<QuietRowSelect label="Hold" initial="Main" options={['Main', 'PM', 'Builder 1']} />}
        />
        <NockerlListItem
          leadingIcon={sign('M21 6H3M15 12H3M17 18H3')}
          primary="Press twice"
          secondary="A long message"
          trailing={<QuietRowSelect label="Press twice" initial="PM" options={['Main', 'PM', 'Builder 1']} />}
        />
        <NockerlListItem
          leadingIcon={sign('M6 4h12v16H6z')}
          primary="Vibrate"
          trailing={<RowSwitch label="Vibrate" />}
        />
      </Tracked>
    ),
  },
  {
    id: 'account',
    name: 'Account',
    sign: <NockerlAvatar name="Ada Lovelace" size="lg" />,
    content: () => (
      <Tracked id="account">
        <NockerlListItem leadingIcon={sign('M12 2a5 5 0 1 0 0 10 5 5 0 1 0 0-10Z')} primary="Ada Lovelace" secondary="ada@garden.example" />
        <NockerlListItem leadingIcon={sign('M5 11h14v10H5z')} primary="Password" chevron onSelect={() => undefined} />
        <NockerlListItem leadingIcon={sign('M12 10v4')} primary="Fingerprint" secondary="Asks when the app opens" trailing={<RowSwitch label="Fingerprint" />} />
        <NockerlListItem leadingIcon={sign('M12 2v20')} primary="API tokens" trailing={<span>3</span>} chevron onSelect={() => undefined} />
        <NockerlListItem leadingIcon={sign('M9 21H5V3h4')} primary="Log out" onSelect={() => undefined} />
      </Tracked>
    ),
  },
  {
    id: 'server',
    name: 'Server',
    sign: sign('M2 4h20v6H2zM2 14h20v6H2z'),
    content: () => (
      <Tracked id="server">
        <NockerlListItem
          leadingIcon={sign('M4 4h16v16H4z')}
          primary="Stop all sessions"
          secondary="Timers and waiting messages, too"
          trailing={<NockerlButton text="Stop" size="sm" variant="secondary" />}
        />
        <NockerlListItem
          leadingIcon={sign('M21 12a9 9 0 1 1-9-9')}
          primary="Restart the gateway"
          secondary="The sessions go on by themselves"
          trailing={<NockerlButton text="Restart" size="sm" variant="secondary" />}
        />
        {Array.from({ length: moreRows }, (_, i) => (
          <NockerlListItem key={i} leadingIcon={sign('M4 4h16v16H4z')} primary={`Server ${i + 1}`} trailing={<RowSwitch label={`Server ${i + 1}`} />} />
        ))}
      </Tracked>
    ),
  },
];

interface MountOptions {
  width: number;
  pageHeight?: number;
  initial?: string | null;
  dir?: 'ltr' | 'rtl';
  fontScale?: number;
  longNames?: boolean;
  /** More rows at the end of the last part. */
  moreRows?: number;
}

function Harness({ width, pageHeight = 820, initial = null, dir = 'ltr', fontScale = 1, longNames = false, moreRows = 0 }: MountOptions) {
  return (
    <div
      id="cut-page"
      dir={dir}
      style={{
        width,
        height: pageHeight,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
        paddingBottom: 20,
        boxSizing: 'border-box',
        fontSize: `${fontScale * 100}%`,
      }}
    >
      <div style={{ height: 56, flex: 'none' }}>Settings</div>
      <NockerlCutCard parts={makeParts(longNames, moreRows)} defaultOpen={initial} />
    </div>
  );
}

let mountSeq = 0;
let shown: MountOptions = { width: 0 };
/** The app renders the same card again, as it does when something else on its page has changed. */
function renderCutCardAgain(): void {
  flushSync(() => root.render(<Harness key={mountSeq} {...shown} />));
}
/** What the app has loaded arrives: the last part has more rows than a moment ago. */
function giveCutCardRows(moreRows: number): void {
  shown = { ...shown, moreRows };
  renderCutCardAgain();
}
function mountCutCard(options: MountOptions): void {
  mountLog.length = 0;
  mountSeq += 1;
  shown = options;
  renderCutCardAgain();
}

Object.assign(globalThis, { mountCutCard, renderCutCardAgain, giveCutCardRows, getCutCardMounts: () => [...mountLog] });
