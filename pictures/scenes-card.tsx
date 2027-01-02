/** scenes-card.tsx: NockerlCard in its shapes, states, and stress widths. */
import {
  NockerlButton,
  NockerlCard,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const settings = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.6 14a1.65 1.65 0 0 0-1.17-1.51H2a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 3.6 7" />
  </NockerlIcon>
);
const refresh = (
  <NockerlIcon>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </NockerlIcon>
);
const more = (
  <NockerlIcon>
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="19" r="1" />
  </NockerlIcon>
);
const share = (
  <NockerlIcon>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
  </NockerlIcon>
);

export const CARD_SCENES: Scene[] = [
  {
    name: 'card-head',
    widths: [640],
    show: () => (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <NockerlCard
          title="Session settings"
          note="garden · main"
          icon={settings}
          count={3}
          actions={(
            <>
              <NockerlIconButton label="Refresh" icon={refresh} variant="plain" size={32} onClick={nothing} />
              <NockerlIconButton label="More" icon={more} variant="plain" size={32} onClick={nothing} />
            </>
          )}
          foot={(
            <>
              <span>Unsaved changes</span>
              <NockerlButton text="Reset" variant="ghost" size="sm" onClick={nothing} />
              <NockerlButton text="Save" variant="primary" size="sm" onClick={nothing} />
            </>
          )}
        >
          <p>The head holds an inset icon, title, count, note, and actions. The foot sits pinned at the lower edge.</p>
        </NockerlCard>

        <NockerlCard
          title="Irrigation schedule"
          note="Two beds"
          flush
          foot={(
            <>
              <span>Updated today</span>
              <NockerlButton text="Edit" variant="tertiary" size="sm" onClick={nothing} />
            </>
          )}
        >
          <NockerlListItem primary="Tomatoes" secondary="6:00 AM daily" onSelect={nothing} chevron />
          <NockerlListItem primary="Basil" secondary="6:30 AM every second day" onSelect={nothing} chevron />
        </NockerlCard>

        <NockerlCard title="Context window" note="Open" expandable defaultExpanded>
          <p>A click on the head closes the card and opens it again. The arrow turns with it.</p>
        </NockerlCard>

        <NockerlCard
          title="Closed details"
          note="Closed"
          icon={settings}
          count={12}
          expandable
          defaultExpanded={false}
          foot={<span>Hidden when closed</span>}
        >
          <p>Not rendered while closed.</p>
        </NockerlCard>
      </div>
    ),
  },
  {
    name: 'card-press',
    widths: [560],
    mouse: '.nk-card--press',
    show: () => (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <NockerlCard
          title="Greenhouse"
          note="3 sensors online"
          icon={settings}
          href="#greenhouse"
          actions={<NockerlIconButton label="Share" icon={share} variant="plain" size={32} onClick={nothing} />}
        >
          <p>Hover raises the card while its action button stays independent.</p>
        </NockerlCard>
        <NockerlCard level={2} flat>
          <p>Without a title, corners are 16. Flat omits the hairline border.</p>
        </NockerlCard>
      </div>
    ),
  },
  {
    name: 'card-narrow',
    widths: [320],
    show: () => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <NockerlCard
          title="SupercalifragilisticexpialidociousConfigurationManager"
          note="A long supporting line that continues for two hundred letters across the entire head without ever breaking out of the container edge or clipping the controls beside it in any way at all."
          icon={settings}
          count={128}
          actions={(
            <>
              <NockerlIconButton label="Refresh" icon={refresh} variant="plain" size={32} onClick={nothing} />
              <NockerlIconButton label="Share" icon={share} variant="plain" size={32} onClick={nothing} />
              <NockerlIconButton label="More" icon={more} variant="plain" size={32} onClick={nothing} />
            </>
          )}
        >
          <p>Overflow stays cleanly inside the card.</p>
        </NockerlCard>
      </div>
    ),
  },
];
