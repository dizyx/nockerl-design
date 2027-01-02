/**
 * CardWithHeadDemo: NockerlCard with a head, sunken icon, actions, and foot, alongside an expandable card.
 */
import { useState } from 'react';
import { NockerlButton, NockerlCard, NockerlIcon, NockerlIconButton } from '@dizyx/nockerl-react';

const STYLES = `
.nk-chd-demo { font-family: var(--font-family-sans); }
.nk-chd-demo__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--space-5); align-items: start; }
.nk-chd-demo__copy { font-size: var(--font-size-12); line-height: var(--font-line-height-20); color: var(--color-on-card-muted); }
.nk-chd-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-6); }
.nk-chd-demo__count b { color: var(--color-accent-primary); }
`;

const IconSettings = (<NockerlIcon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.6 14a1.65 1.65 0 0 0-1.17-1.51H2a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 3.6 7" /></NockerlIcon>);
const IconRefresh = (<NockerlIcon><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></NockerlIcon>);
const IconMore = (<NockerlIcon><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></NockerlIcon>);

export default function CardWithHeadDemo() {
  const [open, setOpen] = useState(true);
  const [saves, setSaves] = useState(0);

  return (
    <div className="nk-chd-demo">
      <style>{STYLES}</style>

      <div className="nk-chd-demo__grid">
        <NockerlCard
          title="Session settings"
          note="nockerl-cli · primary"
          icon={IconSettings}
          actions={(
            <>
              <NockerlIconButton label="Refresh" icon={IconRefresh} variant="plain" size={32} />
              <NockerlIconButton label="More actions" icon={IconMore} variant="plain" size={32} />
            </>
          )}
          foot={(
            <>
              <span>Unsaved changes</span>
              <NockerlButton text="Reset" variant="ghost" size="sm" />
              <NockerlButton text="Save" variant="primary" size="sm" onClick={() => setSaves((s) => s + 1)} />
            </>
          )}
        >
          <p className="nk-chd-demo__copy">
            The head says what this is, sometimes with buttons beside it. Then comes the content, and sometimes a row of buttons below.
          </p>
        </NockerlCard>

        <NockerlCard
          title="Context window"
          note={open ? 'Open' : 'Closed'}
          expandable
          expanded={open}
          onExpandedChange={setOpen}
        >
          <p className="nk-chd-demo__copy">
            A click on the head closes the card and opens it again. The arrow turns with it.
          </p>
        </NockerlCard>
      </div>

      <p className="nk-chd-demo__count">
        Saved <b>{saves}</b> {saves === 1 ? 'time' : 'times'}
      </p>
    </div>
  );
}
