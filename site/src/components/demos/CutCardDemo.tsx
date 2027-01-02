/**
 * CutCardDemo: live interactive Settings showcase for NockerlCutCard using made-up names and values.
 * Every visual value comes from the design tokens.
 */
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  NockerlAvatar,
  NockerlButton,
  NockerlCutCard,
  NockerlGroundChoice,
  NockerlIconButton,
  NockerlListItem,
  NockerlSegmentedControl,
  NockerlSelect,
  NockerlSwitch,
  type NockerlCutPart,
  type NockerlGround,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-cc-demo { display: flex; flex-direction: column; gap: var(--space-3); font-family: var(--font-family-sans); }
.nk-cc-demo__look { display: grid; gap: var(--space-4); padding: var(--space-0-5) var(--space-4) var(--space-4); }
.nk-cc-demo__many { font-size: var(--font-size-14); line-height: var(--font-line-height-20); font-weight: var(--font-weight-light); color: var(--color-on-card-muted); }
`;

interface IconProps {
  d: string | readonly string[];
  size?: number;
  strokeWidth?: number;
}

function LineIcon({ d, size = 18, strokeWidth = 1.5 }: IconProps): ReactNode {
  const paths = typeof d === 'string' ? [d] : d;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths.map((path, idx) => (
        <path key={idx} d={path} />
      ))}
    </svg>
  );
}

const SIGN_PALETTE = [
  'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z',
  'M13.5 6.5h.01',
  'M17.5 10.5h.01',
  'M6.5 12.5h.01',
  'M8.5 7.5h.01',
];
const SIGN_BELL = ['M10.268 21a2 2 0 0 0 3.464 0', 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'];
const SIGN_MIC = ['M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z', 'M19 10v2a7 7 0 0 1-14 0v-2', 'M12 19v3'];
const SIGN_SERVER = ['M2 4h20v6H2z', 'M2 14h20v6H2z', 'M6 7h.01', 'M6 17h.01'];

const ROW_CHAT = 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z';
const ROW_INBOX = ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'];
const ROW_PLAY = 'M6 4l14 8-14 8V4z';
const ROW_CLOUD = 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z';
const ROW_DISC = ['M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z', 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z'];
const ROW_BOLT = 'M13 2 3 14h9l-1 8 10-12h-9l1-8z';
const ROW_LINES = ['M3 6h18', 'M3 12h14', 'M3 18h10'];
const ROW_VIBRATE = ['M8 5h8v14H8z', 'M4 8v8', 'M20 8v8'];
const ROW_USER = ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8z'];
const ROW_LOCK = ['M5 11h14v10H5z', 'M7 11V7a5 5 0 0 1 10 0v4'];
const ROW_KEY = ['M7.5 15.5a4.5 4.5 0 1 1 3.9-6.7L21 9v3h-2v2h-2v2h-3.1', 'M7.5 11h.01'];
const ROW_OUT = ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'];
const ROW_STOP = 'M5 5h14v14H5z';
const ROW_REFRESH = ['M21 12a9 9 0 1 1-2.64-6.36', 'M21 3v6h-6'];

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];
const BACKUP_OPTIONS = [
  { value: 'deepinfra', label: 'DeepInfra' },
  { value: 'venice', label: 'Venice' },
];
const SESSION_OPTIONS = [
  { value: 'main', label: 'Main' },
  { value: 'pm', label: 'PM' },
  { value: 'builder1', label: 'Builder 1' },
];

export default function CutCardDemo() {
  const [open, setOpen] = useState<string | null>('voice');
  const [theme, setTheme] = useState('dark');
  const [ground, setGround] = useState<NockerlGround>('plates');
  const [replySound, setReplySound] = useState(true);
  const [inboxSound, setInboxSound] = useState(true);
  const [backup, setBackup] = useState('deepinfra');
  const [hold, setHold] = useState('main');
  const [twice, setTwice] = useState('pm');
  const [vibrate, setVibrate] = useState(true);
  const [fingerprint, setFingerprint] = useState(true);

  const parts: NockerlCutPart[] = [
    {
      id: 'look',
      name: 'Appearance',
      sign: <LineIcon d={SIGN_PALETTE} size={48} strokeWidth={1} />,
      content: () => (
        <div className="nk-cc-demo__look not-content">
          <NockerlSegmentedControl value={theme} onChange={setTheme} segments={THEME_OPTIONS} label="Theme" />
          <NockerlGroundChoice value={ground} onChange={setGround} />
        </div>
      ),
    },
    {
      id: 'sounds',
      name: 'Sounds',
      sign: <LineIcon d={SIGN_BELL} size={48} strokeWidth={1} />,
      content: () => (
        <>
          <NockerlListItem
            primary="A reply is done"
            leadingIcon={<LineIcon d={ROW_CHAT} />}
            trailing={
              <>
                <NockerlIconButton icon={<LineIcon d={ROW_PLAY} size={16} />} label="Listen to a reply is done" onClick={() => undefined} />
                <NockerlSwitch checked={replySound} onChange={setReplySound} ariaLabel="A reply is done" />
              </>
            }
          />
          <NockerlListItem
            primary="New in the inbox"
            leadingIcon={<LineIcon d={ROW_INBOX} />}
            trailing={
              <>
                <NockerlIconButton icon={<LineIcon d={ROW_PLAY} size={16} />} label="Listen to new in the inbox" onClick={() => undefined} />
                <NockerlSwitch checked={inboxSound} onChange={setInboxSound} ariaLabel="New in the inbox" />
              </>
            }
          />
        </>
      ),
    },
    {
      id: 'voice',
      name: 'Voice',
      sign: <LineIcon d={SIGN_MIC} size={48} strokeWidth={1} />,
      content: () => (
        <>
          <NockerlListItem
            primary="Backup"
            secondary="When the cluster is off"
            leadingIcon={<LineIcon d={ROW_CLOUD} />}
            trailing={<NockerlSelect label="Backup" quiet value={backup} onChange={setBackup} options={BACKUP_OPTIONS} />}
          />
          <NockerlListItem
            primary="Flic button"
            secondary="Paired"
            leadingIcon={<LineIcon d={ROW_DISC} />}
            chevron
            onSelect={() => undefined}
          />
          <NockerlListItem
            primary="Hold"
            secondary="A quick message"
            leadingIcon={<LineIcon d={ROW_BOLT} />}
            trailing={<NockerlSelect label="Hold" quiet value={hold} onChange={setHold} options={SESSION_OPTIONS} />}
          />
          <NockerlListItem
            primary="Press twice"
            secondary="A long message"
            leadingIcon={<LineIcon d={ROW_LINES} />}
            trailing={<NockerlSelect label="Press twice" quiet value={twice} onChange={setTwice} options={SESSION_OPTIONS} />}
          />
          <NockerlListItem
            primary="Vibrate"
            leadingIcon={<LineIcon d={ROW_VIBRATE} />}
            trailing={<NockerlSwitch checked={vibrate} onChange={setVibrate} ariaLabel="Vibrate" />}
          />
        </>
      ),
    },
    {
      id: 'account',
      name: 'Account',
      sign: <NockerlAvatar name="Ada Lovelace" size="lg" />,
      content: () => (
        <>
          <NockerlListItem primary="Ada Lovelace" secondary="ada@garden.example" leadingIcon={<LineIcon d={ROW_USER} />} />
          <NockerlListItem primary="Password" leadingIcon={<LineIcon d={ROW_LOCK} />} chevron onSelect={() => undefined} />
          <NockerlListItem
            primary="Fingerprint"
            secondary="Asks when the app opens"
            leadingIcon={<LineIcon d={ROW_KEY} />}
            trailing={<NockerlSwitch checked={fingerprint} onChange={setFingerprint} ariaLabel="Fingerprint" />}
          />
          <NockerlListItem
            primary="API tokens"
            leadingIcon={<LineIcon d={ROW_KEY} />}
            trailing={<span className="nk-cc-demo__many">3</span>}
            chevron
            onSelect={() => undefined}
          />
          <NockerlListItem primary="Log out" leadingIcon={<LineIcon d={ROW_OUT} />} onSelect={() => undefined} />
        </>
      ),
    },
    {
      id: 'server',
      name: 'Server',
      sign: <LineIcon d={SIGN_SERVER} size={48} strokeWidth={1} />,
      content: () => (
        <>
          <NockerlListItem
            primary="Stop all sessions"
            secondary="Timers and waiting messages, too"
            leadingIcon={<LineIcon d={ROW_STOP} />}
            trailing={<NockerlButton text="Stop" size="sm" variant="secondary" onClick={() => undefined} />}
          />
          <NockerlListItem
            primary="Restart the gateway"
            secondary="The sessions go on by themselves"
            leadingIcon={<LineIcon d={ROW_REFRESH} />}
            trailing={<NockerlButton text="Restart" size="sm" variant="secondary" onClick={() => undefined} />}
          />
        </>
      ),
    },
  ];

  return (
    <div className="nk-cc-demo not-content">
      <style>{STYLES}</style>
      <NockerlCutCard parts={parts} open={open} onOpenChange={setOpen} />
    </div>
  );
}
