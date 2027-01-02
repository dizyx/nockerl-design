/**
 * scenes-cut-card.tsx: NockerlCutCard in its approved settings layouts across phone (443), Fold (852),
 * and tablet/wide (1280), closed and open (with rows and with the eight grounds), in both dark and light.
 */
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
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const icon = (path: string) => <NockerlIcon path={path} />;

const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d8894"/><stop offset="1" stop-color="#3f4954"/></linearGradient></defs><path fill="url(#g)" d="M0 0h64v64H0z"/><path fill="#55606c" d="m0 46 18-20 14 15 12-12 20 20v15H0z"/><path fill="#232a32" d="M10 64c2-13 11-19 22-19s20 6 22 19z"/><path fill="#d9b9a0" d="M26 38h12v9c0 4-12 4-12 0z"/><ellipse cx="32" cy="28" rx="11" ry="13.5" fill="#e6c8b0"/><path fill="#4a3b32" d="M20 27c-1-12 6-16 12-16s14 4 12 16c-2-6-5-8-12-8s-10 2-12 8z"/></svg>',
)}`;

const PARTS: NockerlCutPart[] = [
  {
    id: 'look',
    name: 'Appearance',
    sign: icon('M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5'),
    content: () => (
      <div style={{ display: 'grid', gap: 16, padding: '2px 16px 14px' }}>
        <NockerlSegmentedControl
          label="Theme"
          fullWidth
          value="dark"
          onChange={nothing}
          segments={[
            { value: 'dark', label: 'Dark', icon: 'moon' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'system', label: 'System', icon: 'auto' },
          ]}
        />
        <NockerlGroundChoice value="plates" onChange={nothing} />
      </div>
    ),
  },
  {
    id: 'sounds',
    name: 'Sounds',
    sign: icon('M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0'),
    content: () => (
      <>
        <NockerlListItem
          leadingIcon={icon('M7.9 20A9 9 0 1 0 4 16.1L2 22Z')}
          primary="A reply is done"
          trailing={
            <>
              <NockerlIconButton icon={icon('m6 3 14 9-14 9V3Z')} label="Listen to a reply is done" size={44} onClick={nothing} />
              <NockerlSwitch checked onChange={nothing} ariaLabel="A reply is done" />
            </>
          }
        />
        <NockerlListItem
          leadingIcon={icon('M22 12h-6l-2 3h-4l-2-3H2')}
          primary="New in the inbox"
          trailing={
            <>
              <NockerlIconButton icon={icon('m6 3 14 9-14 9V3Z')} label="Listen to new in the inbox" size={44} onClick={nothing} />
              <NockerlSwitch checked onChange={nothing} ariaLabel="New in the inbox" />
            </>
          }
        />
      </>
    ),
  },
  {
    id: 'voice',
    name: 'Voice',
    sign: icon('M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3'),
    content: () => (
      <>
        <NockerlListItem
          leadingIcon={icon('M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z')}
          primary="Backup"
          secondary="When the cluster is off"
          trailing={<NockerlSelect quiet label="Backup" value="DeepInfra" onChange={nothing} options={[{ value: 'DeepInfra', label: 'DeepInfra' }, { value: 'Venice', label: 'Venice' }]} />}
        />
        <NockerlListItem
          leadingIcon={icon('M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Z')}
          primary="Flic button"
          secondary="Paired"
          chevron
          onSelect={nothing}
        />
        <NockerlListItem
          leadingIcon={icon('M13 2 3 14h9l-1 8 10-12h-9l1-8Z')}
          primary="Hold"
          secondary="A quick message"
          trailing={<NockerlSelect quiet label="Hold" value="Main" onChange={nothing} options={[{ value: 'Main', label: 'Main' }, { value: 'PM', label: 'PM' }]} />}
        />
        <NockerlListItem
          leadingIcon={icon('M21 6H3M15 12H3M17 18H3')}
          primary="Press twice"
          secondary="A long message"
          trailing={<NockerlSelect quiet label="Press twice" value="PM" onChange={nothing} options={[{ value: 'Main', label: 'Main' }, { value: 'PM', label: 'PM' }]} />}
        />
        <NockerlListItem
          leadingIcon={icon('M6 4h12v16H6z')}
          primary="Vibrate"
          trailing={<NockerlSwitch checked onChange={nothing} ariaLabel="Vibrate" />}
        />
      </>
    ),
  },
  {
    id: 'account',
    name: 'Account',
    sign: <NockerlAvatar src={PHOTO} name="Ada Lovelace" size="lg" />,
    content: () => (
      <>
        <NockerlListItem leadingIcon={icon('M12 2a5 5 0 1 0 0 10 5 5 0 1 0 0-10Z')} primary="Ada Lovelace" secondary="ada@garden.example" />
        <NockerlListItem leadingIcon={icon('M5 11h14v10H5z')} primary="Password" chevron onSelect={nothing} />
        <NockerlListItem leadingIcon={icon('M12 10v4')} primary="Fingerprint" secondary="Asks when the app opens" trailing={<NockerlSwitch checked onChange={nothing} ariaLabel="Fingerprint" />} />
        <NockerlListItem leadingIcon={icon('M12 2v20')} primary="API tokens" trailing={<span>3</span>} chevron onSelect={nothing} />
        <NockerlListItem leadingIcon={icon('M9 21H5V3h4')} primary="Log out" onSelect={nothing} />
      </>
    ),
  },
  {
    id: 'server',
    name: 'Server',
    sign: icon('M2 4h20v6H2zM2 14h20v6H2z'),
    content: () => (
      <>
        <NockerlListItem
          leadingIcon={icon('M4 4h16v16H4z')}
          primary="Stop all sessions"
          secondary="Timers and waiting messages, too"
          trailing={<NockerlButton text="Stop" size="sm" variant="secondary" />}
        />
        <NockerlListItem
          leadingIcon={icon('M21 12a9 9 0 1 1-9-9')}
          primary="Restart the gateway"
          secondary="The sessions go on by themselves"
          trailing={<NockerlButton text="Restart" size="sm" variant="secondary" />}
        />
      </>
    ),
  },
];

const frame = (height: number, open: string | null) => (
  <div style={{ display: 'flex', flexDirection: 'column', height }}>
    <NockerlCutCard parts={PARTS} defaultOpen={open} />
  </div>
);

/** Closed on a phone (443) and side-by-side on a tablet (1280). */
const cutCardClosed: Scene = {
  name: 'cut-card-closed',
  widths: [443, 1280],
  show: () => frame(820, null),
};

/** Open with rows on a phone (443) and side-by-side on a tablet (1280). */
const cutCardRows: Scene = {
  name: 'cut-card-rows',
  widths: [443, 1280],
  show: () => frame(820, 'voice'),
};

/** Open with the eight grounds on an open Fold (852). */
const cutCardGrounds: Scene = {
  name: 'cut-card-grounds',
  widths: [852],
  show: () => frame(820, 'look'),
};

export const CUT_CARD_SCENES: Scene[] = [cutCardClosed, cutCardRows, cutCardGrounds];
