/**
 * scenes-page.tsx: a page that belongs to no project and has a few pages of its own. Its head stands on the triangles, and below it are rows in cards.
 */
import type { ReactNode } from 'react';
import {
  NockerlFacetedBackground,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
  NockerlNavLine,
  NockerlPageHead,
  NockerlSurface,
  type NockerlPageWord,
} from '../packages/react/src/index';
import type { Scene } from './scene';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';

const nothing = (): void => undefined;
const thin = (path: string, size = 18): ReactNode => <NockerlIcon size={size} strokeWidth={1.5} path={path} />;
const pump = thin('M5 3h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM5 13h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM7 7h.01M7 17h.01');
const box = thin('M3 4h18a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4');
const drop = 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5 12 2.5c-.5 2.5-2 5.4-4 7S5 13 5 15a7 7 0 0 0 7 7Z';
const clock = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2';
const gauge = 'm12 14 4-4M3.3 19a10 10 0 1 1 17.4 0';
const plus = <NockerlIconButton icon={<NockerlIcon name="plus" strokeWidth={1.5} size={22} />} label="New machine" size={44} onClick={nothing} />;

export const WORDS: NockerlPageWord[] = [{ id: 'heating', label: 'Heating' }, { id: 'pumps', label: 'Pumps', count: 3 }, { id: 'light', label: 'Light' }, { id: 'doors', label: 'Doors' }];

/** A few facts in one line, each with its sign. */
const facts = (...all: [string, string][]): ReactNode =>
  all.map(([path, words]) => (
    <span key={words} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginInlineEnd: 16 }}>
      {thin(path, 14)}
      {words}
    </span>
  ));
const runs = (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--font-size-14)', color: 'var(--color-on-card)' }}>
    <NockerlIcon name="check" size={16} style={{ color: 'var(--color-on-card-muted)' }} />
    Runs
  </span>
);
const row = (name: string, secondary: ReactNode, end: { value?: string; trailing?: ReactNode }, sign = pump) => (
  <NockerlListItem key={name} leadingIcon={sign} primary={name} secondary={secondary} {...end} expandable expanded={false} onToggle={nothing} />
);

const WIDE = 948;
/** What stands below the head. The app says how far from it, and from the edges. */
const Machines = () => {
  const isPhone = innerWidth < 600;
  return (
    <div id="heating-pumps" role="tabpanel" aria-labelledby="heating-pumps-pumps" style={{ boxSizing: 'border-box', maxWidth: WIDE, padding: isPhone ? 12 : '20px 32px 32px 24px' }}>
      <NockerlSurface level={2} style={{ overflow: 'hidden' }}>
        {[
          row('north', facts([drop, '40 l a minute'], [gauge, '2.1 bar']), { trailing: runs }),
          row('south', facts([drop, '25 l a minute'], [gauge, '1.8 bar']), { trailing: runs }),
          row('pond', facts([drop, '120 l a minute'], [gauge, '0.9 bar']), { trailing: runs }),
        ]}
      </NockerlSurface>
      <h2 style={{ margin: '30px 12px 12px', font: 'var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-28) var(--font-family-sans)' }}>Tanks</h2>
      <NockerlSurface level={2} style={{ overflow: 'hidden' }}>
        {[row('rain', facts([clock, 'Filled in the night']), { value: '900 l' }, box), row('well', facts([clock, 'Every day at 3:00 AM']), { value: '2,700 l' }, box)]}
      </NockerlSurface>
    </div>
  );
};

const page: Scene = {
  name: 'page-head',
  widths: [443, 1440],
  show: () => (
    <div style={{ height: 760, margin: -16 }}>
      <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open="cluster" onOpen={nothing} onAdd={nothing} animateBackground={false}>
        {() => (
          <>
            <NockerlPageHead pages={WORDS} open="pumps" onOpen={nothing} bodyId="heating-pumps" actions={plus} style={{ maxWidth: WIDE }} />
            <Machines />
          </>
        )}
      </NockerlNavLine>
    </div>
  ),
};

/** Without a line, and with more words than there is room for. */
const MORE = [...WORDS, { id: 'windows', label: 'Windows' }, { id: 'power', label: 'Power' }];
const more: Scene = {
  name: 'page-head-alone',
  widths: [443],
  show: () => (
    <NockerlFacetedBackground style={{ margin: -16 }}>
      <NockerlPageHead pages={[{ id: 'tasks', label: 'Tasks', count: 24 }]} open="tasks" actions={plus} />
      <NockerlPageHead pages={WORDS} open="pumps" back="Pumps" onBack={nothing} actions={plus} />
      <NockerlPageHead pages={MORE} open="heating" onOpen={nothing} />
      <NockerlPageHead pages={MORE} open="windows" onOpen={nothing} />
      <NockerlPageHead pages={MORE} open="power" onOpen={nothing} actions={plus} />
    </NockerlFacetedBackground>
  ),
};

/** A search: the magnifier before the buttons, and the field in the place of everything else. */
const TASKS = [{ id: 'tasks', label: 'Tasks', count: 24 }];
const search: Scene = {
  name: 'page-head-search',
  widths: [443, 1440],
  show: () => (
    <NockerlFacetedBackground style={{ margin: -16, aspectRatio: 'auto' }}>
      <NockerlPageHead pages={TASKS} open="tasks" actions={plus} onSearch={nothing} />
      <NockerlPageHead pages={TASKS} open="tasks" actions={plus} search="tomato" onSearch={nothing} />
      <NockerlPageHead pages={MORE} open="heating" onOpen={nothing} actions={plus} onSearch={nothing} />
      <NockerlPageHead pages={WORDS} open="pumps" back="Pumps" onBack={nothing} onSearch={nothing} />
    </NockerlFacetedBackground>
  ),
};

/** A page inside of another one: the way back stands above, and the name of the page on a line of its own below it. */
const subpage: Scene = {
  name: 'page-head-subpage',
  widths: [443, 1440],
  show: () => (
    <div style={{ height: 520, margin: -16 }}>
      <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open="settings" onOpen={nothing} onAdd={nothing} animateBackground={false}>
        {() => {
          const isPhone = innerWidth < 600;
          return (
            <>
              <NockerlPageHead pages={[{ id: 'settings', label: 'Settings' }]} open="settings" back="Settings" onBack={nothing} title="Projects" actions={plus} onSearch={nothing} style={{ maxWidth: WIDE }} />
              <div style={{ boxSizing: 'border-box', maxWidth: WIDE, padding: isPhone ? 12 : '20px 32px 32px 24px' }}>
                <NockerlSurface level={2} style={{ overflow: 'hidden' }}>
                  {[
                    <NockerlListItem key="gh" leadingIcon={<span style={{ fontSize: 16, fontWeight: 300, color: 'var(--color-on-card-muted)' }}>Gr</span>} primary="Greenhouse" secondary="Garden, 4 sessions" chevron onSelect={nothing} />,
                    <NockerlListItem key="po" leadingIcon={<span style={{ fontSize: 16, fontWeight: 300, color: 'var(--color-on-card-muted)' }}>Po</span>} primary="Pond" secondary="Garden, 1 session" chevron onSelect={nothing} />,
                    <NockerlListItem key="ki" leadingIcon={<span style={{ fontSize: 16, fontWeight: 300, color: 'var(--color-on-card-muted)' }}>Ki</span>} primary="Kitchen" secondary="House, 2 sessions" chevron onSelect={nothing} />,
                  ]}
                </NockerlSurface>
              </div>
            </>
          );
        }}
      </NockerlNavLine>
    </div>
  ),
};

export const PAGE_SCENES: Scene[] = [page, more, search, subpage];
