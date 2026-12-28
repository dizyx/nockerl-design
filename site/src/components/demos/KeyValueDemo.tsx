/**
 * KeyValueDemo: NockerlKeyValue in the card of a tool, and on a surface of its own. Every list on the page is
 * the published part.
 */
import { useState } from 'react';
import { NockerlAvatar, NockerlBadge, NockerlKeyValue, NockerlLink, NockerlSegmentedControl, NockerlSurface, NockerlToolCard } from '@dizyx/nockerl-react';
import { PencilIcon } from './_toolIcons';

const STYLES = `
.nk-kvd { display: flex; flex-direction: column; gap: var(--space-6); font-family: var(--font-family-sans); font-size: var(--font-size-14); color: var(--color-on-canvas); }
.nk-kvd__sec { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); min-width: 0; }
.nk-kvd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-semibold); margin: 0; }
.nk-kvd__stage { align-self: stretch; min-width: 0; }
.nk-kvd__own { width: 100%; max-width: 480px; }
`;

const OLD = 'const wait = 1000;\nawait sleep(wait);';
const NEW = 'const wait = Math.min(\n  30_000,\n  1000 * 2 ** attempt,\n);\nawait sleep(wait);\nattempt += 1;';
const QUESTION =
  'Find every place in the web app that reads or writes localStorage. Say for each one which key it uses, whether a full storage is caught, and what happens in a private window. Do not change anything. When you are done, give me a list with the file and the line, and say which of them you would repair first.';
const WIDTHS = { fold: '360px', all: 'none' };

export default function KeyValueDemo() {
  const [width, setWidth] = useState<keyof typeof WIDTHS>('all');
  return (
    <div className="nk-kvd">
      <style>{STYLES}</style>

      <section className="nk-kvd__sec">
        <p className="nk-kvd__lbl">In a card: what a tool was given</p>
        <NockerlSegmentedControl
          label="How wide the card is"
          size="sm"
          segments={[
            { value: 'fold', label: 'As on a phone' },
            { value: 'all', label: 'As wide as here' },
          ]}
          value={width}
          onChange={(next) => setWidth(next as keyof typeof WIDTHS)}
        />
        <div className="nk-kvd__stage" style={{ maxWidth: WIDTHS[width] }}>
          <NockerlToolCard family="shellFs" icon={PencilIcon} name="Edit" line="reconnect.ts" status="done" time="0.1s" defaultExpanded>
            <NockerlKeyValue
              size="compact"
              items={[
                { label: 'file_path', value: 'packages/web/src/net/reconnect.ts', mono: true },
                { label: 'old_string', value: OLD },
                { label: 'new_string', value: NEW },
                { label: 'replace_all', value: false },
              ]}
            />
          </NockerlToolCard>
        </div>
      </section>

      <section className="nk-kvd__sec">
        <p className="nk-kvd__lbl">On a surface of its own: what is known about a session</p>
        <NockerlSurface level={2} className="nk-kvd__own">
          <NockerlKeyValue
            items={[
              { label: 'Status', value: <NockerlBadge label="Running" tone="success" size="sm" /> },
              { label: 'Model', value: 'Large 2.1' },
              { label: 'Session', value: 'sess_3kPq9veL2mZ', mono: true },
              { label: 'Tokens', value: '128,420 in · 9,310 out', mono: true },
              {
                label: 'Owner',
                value: (
                  <>
                    <NockerlAvatar name="Ada Lovelace" size="xs" /> Ada Lovelace
                  </>
                ),
              },
              { label: 'Repository', value: <NockerlLink href="https://github.com/dizyx/nockerl-design">dizyx/nockerl-design</NockerlLink> },
              { label: 'Last question', value: QUESTION },
              { label: 'Ended' },
            ]}
          />
        </NockerlSurface>
      </section>
    </div>
  );
}
