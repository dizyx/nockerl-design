/**
 * CardWithHeadDemo: a card with a head and a foot, for an area of the page that has a heading of its own, and one whose head
 * closes it. The ground of both is `NockerlSurface`. The head and the foot are only drawn here.
 */
import { useState } from 'react';
import { NockerlButton, NockerlIcon, NockerlIconButton, NockerlSurface, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-chd-demo { font-family: var(--font-family-sans); }

/* NockerlSurface brings the color, the line around it, the corners of 12, the shadow and the light at the top. */
.nk-chd {
  display: flex;
  flex-direction: column;
  color: var(--color-on-card);
  overflow: hidden;
  min-width: 0;
}

/* The head: a sunken sign, the title with a line below it, and the buttons. */
.nk-chd__head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  min-height: calc(var(--space-12) + var(--space-2));
  border-bottom: var(--space-px) solid var(--color-card-hairline);
}
/* The sign only says what this is, so it is sunken. */
.nk-chd__tile {
  flex: 0 0 auto;
  display: inline-flex; align-items: center; justify-content: center;
  width: var(--space-8); height: var(--space-8);
  border-radius: var(--radius-pill);
  background: var(--color-canvas-alt);
  border: var(--space-px) solid var(--color-card-hairline);
  box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent), inset 0 calc(-1 * var(--space-px)) 0 var(--color-surface-highlight);
  color: var(--color-on-card-muted);
}
.nk-chd__tile svg { display: block; width: 16px; height: 16px; }
.nk-chd__titles { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-chd__title {
  font-size: var(--font-size-14); font-weight: var(--font-weight-label);
  line-height: var(--font-line-height-20); color: var(--color-on-card);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0;
}
.nk-chd__sub {
  font-size: var(--font-size-12); line-height: var(--font-line-height-16);
  color: var(--color-on-card-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0;
}
.nk-chd__actions { flex: 0 0 auto; display: inline-flex; align-items: center; gap: var(--space-1); }

/* The whole head is the button that closes it. */
.nk-chd__head--toggle { cursor: pointer; -webkit-appearance: none; appearance: none; border: 0; width: 100%; text-align: left;
  background: transparent; font: inherit; color: inherit; border-bottom: var(--space-px) solid var(--color-card-hairline); }
.nk-chd__head--toggle:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(var(--space-px) * -2); }
.nk-chd__chev { transition: transform .2s var(--motion-easing-standard), color .12s; color: var(--color-on-card-muted); display: inline-flex; }
.nk-chd__chev svg { display: block; width: 18px; height: 18px; }
.nk-chd__chev--open { transform: rotate(180deg); color: var(--color-on-card); }

.nk-chd__body { padding: var(--space-4); font-size: var(--font-size-12);
  line-height: var(--font-line-height-20); color: var(--color-on-card-muted); }
.nk-chd__body p { margin: 0; }
.nk-chd__body p + p { margin-top: var(--space-3); }

.nk-chd__collapse { display: grid; grid-template-rows: 1fr; opacity: 1; transition: grid-template-rows .24s var(--motion-easing-standard), opacity .18s; }
.nk-chd__collapse--closed { grid-template-rows: 0fr; opacity: 0; }
.nk-chd__collapse > div { overflow: hidden; min-height: 0; }

/* The foot, one step lighter. */
.nk-chd__foot {
  display: flex; align-items: center; gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-top: var(--space-px) solid var(--color-card-hairline);
  background: var(--color-card-surface2);
}
.nk-chd__foot-note { flex: 1 1 auto; min-width: 0; font-size: var(--font-size-12); color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

@media (prefers-reduced-motion: reduce) {
  .nk-chd__chev, .nk-chd__collapse { transition: none; }
}

.nk-chd-demo__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--space-5); align-items: start; }
.nk-chd-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-6); }
.nk-chd-demo__count b { color: var(--color-accent-primary); }
`;

const IconSettings = (<NockerlIcon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.6 14a1.65 1.65 0 0 0-1.17-1.51H2a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 3.6 7" /></NockerlIcon>);
const IconRefresh = (<NockerlIcon><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></NockerlIcon>);
const IconMore = (<NockerlIcon><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></NockerlIcon>);

/** CONTAINER: a card around any content. OWNS button: the head that closes it is one button over its whole width. */
export const compose = {
  slots: { default: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default function CardWithHeadDemo() {
  const [open, setOpen] = useState(true);
  const [saves, setSaves] = useState(0);

  return (
    <div className="nk-chd-demo">
      <style>{STYLES}</style>

      <div className="nk-chd-demo__grid">
        <NockerlSurface variant="panel" level={2} className="nk-chd">
          <div className="nk-chd__head">
            <span className="nk-chd__tile">{IconSettings}</span>
            <span className="nk-chd__titles">
              <p className="nk-chd__title">Session settings</p>
              <p className="nk-chd__sub">nockerl-cli · primary</p>
            </span>
            <span className="nk-chd__actions">
              <NockerlIconButton label="Refresh" icon={IconRefresh} variant="plain" size={32} />
              <NockerlIconButton label="More actions" icon={IconMore} variant="plain" size={32} />
            </span>
          </div>
          <div className="nk-chd__body">
            <p>The head says what this is, sometimes with buttons beside it. Then comes the content, and sometimes a row of buttons below.</p>
          </div>
          <div className="nk-chd__foot">
            <span className="nk-chd__foot-note">Unsaved changes</span>
            <NockerlButton text="Reset" variant="ghost" size="sm" />
            <NockerlButton text="Save" variant="primary" size="sm" onClick={() => setSaves((s) => s + 1)} />
          </div>
        </NockerlSurface>

        <NockerlSurface variant="panel" level={2} className="nk-chd">
          <button type="button" className="nk-chd__head nk-chd__head--toggle" aria-expanded={open} aria-controls="nk-chd-collapse" onClick={() => setOpen((v) => !v)}>
            <span className={`nk-chd__chev${open ? ' nk-chd__chev--open' : ''}`} aria-hidden="true"><NockerlIcon name="chevronDown" /></span>
            <span className="nk-chd__titles">
              <span className="nk-chd__title">Context window</span>
              <span className="nk-chd__sub">{open ? 'Open' : 'Closed'}</span>
            </span>
          </button>
          <div id="nk-chd-collapse" className={`nk-chd__collapse${open ? '' : ' nk-chd__collapse--closed'}`}>
            <div>
              <div className="nk-chd__body">
                <p>A click on the head closes the card and opens it again. The arrow turns with it.</p>
              </div>
            </div>
          </div>
        </NockerlSurface>
      </div>

      <p className="nk-chd-demo__count">
        Saved <b>{saves}</b> {saves === 1 ? 'time' : 'times'}
      </p>
    </div>
  );
}
