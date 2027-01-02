/**
 * scenes.tsx: what is in the pictures. One scene is one picture in each theme, and in each of its widths.
 *
 * Put many states of a part into one scene, side by side. That keeps the number of pictures small, and
 * whoever approves a new one sees at once how the states go together.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { Scene } from './scene';
import { ABOVE } from './scenes-above';
import { ALL_TASKS } from './scenes-all-tasks';
import { BOX } from './scenes-box';
import { CARD_SCENES } from './scenes-card';
import { CHANGES } from './scenes-changes';
import { CHAT } from './scenes-chat';
import { CONSOLE } from './scenes-console';
import { CUT_CARD_SCENES } from './scenes-cut-card';
import { DIFFS } from './scenes-diff';
import { FIELDS } from './scenes-fields';
import { FILES as FILE_SCENES } from './scenes-files';
import { FILTER } from './scenes-filter';
import { FORK_SCENES } from './scenes-fork';
import { INBOX } from './scenes-inbox';
import { LISTS } from './scenes-lists';
import { NAV_LINE_SCENES } from './scenes-navline';
import { GROUND_SCENES } from './scenes-grounds';
import { GRAPHS } from './scenes-graphs';
import { NOTHING } from './scenes-nothing';
import { PHOTOS } from './scenes-photos';
import { PAGE_SCENES } from './scenes-page';
import { PROJECT_SCENES } from './scenes-project';
import { PROMPT } from './scenes-prompt';
import { SEARCH_SCENES } from './scenes-search';
import { SESSION_SCENES } from './scenes-sessions';
import { SIGNS } from './scenes-signs';
import { SUBAGENTS } from './scenes-subagents';
import { TASKS } from './scenes-tasks';
import { TOOLS } from './scenes-tools';
import { TRIANGLES } from './scenes-triangles';
import { UNSEEN } from './scenes-unseen';
import { WIDGET_CARDS } from './scenes-widget-cards';
import { WIDGET_ROW_OPENS } from './scenes-widget-row-opens';
import { WIDGETS } from './scenes-widgets';
import { WINDOWS } from './scenes-window';
import {
  NockerlBadge,
  NockerlButton,
  NockerlChip,
  NockerlIcon,
  NockerlIconButton,
  NockerlLanguageBadge,
  NockerlLockup,
  NockerlLogo,
  NockerlPagination,
  NockerlProductMark,
  NockerlSegmentedControl,
  NockerlSurface,
  NockerlTabs,
} from '../packages/react/src/index';

const nothing = (): void => {};
const Column = ({ children }: { children: ReactNode }) => <div className="column">{children}</div>;
const Row = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="row" {...(style && { style })}>
    {children}
  </div>
);

const search = <NockerlIcon path="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.3-4.3" size="sm" />;
const next = <NockerlIcon name="chevronRight" size="sm" />;
const square = (
  <NockerlIcon>
    <rect x="3" y="3" width="18" height="18" rx="2" />
  </NockerlIcon>
);

const button: Scene = {
  name: 'button',
  widths: [560],
  show: () => (
    <Column>
      {(['primary', 'secondary', 'tertiary', 'ghost', 'destructive'] as const).map((variant) => (
        <Row key={variant}>
          <NockerlButton variant={variant} text="Save" />
          <NockerlButton variant={variant} text="Search" leadingIcon={search} />
          <NockerlButton variant={variant} text="Next" trailingIcon={next} disabled />
          <NockerlButton variant={variant} text="Save" loading loadingText="Saving" />
          <NockerlButton variant={variant} text="Keep" pressed />
        </Row>
      ))}
      <Row>
        <NockerlButton text="Small" size="sm" />
        <NockerlButton text="Medium" size="md" />
        <NockerlButton text="Large" size="lg" />
        <NockerlIconButton icon={search} label="Search" />
        <NockerlIconButton icon={search} label="Search" pressed />
        <NockerlIconButton icon={search} label="Search" disabled />
        <NockerlIconButton icon={search} label="Search" variant="filled-circle" />
      </Row>
      <Row>
        <NockerlButton size="xs" text="Refresh" />
        <NockerlButton size="xs" text="Stop" leadingIcon={square} />
        <NockerlButton size="xs" text="Stopping" leadingIcon={square} disabled />
        <NockerlButton size="xs" text="Next" trailingIcon={next} />
        <NockerlButton size="xs" text="Save" loading loadingText="Saving" />
        <NockerlButton size="xs" text="Wrap lines" pressed />
        <NockerlButton size="xs" text="Open the chat" href="#chat" />
      </Row>
      <NockerlButton text="As wide as its place" fullWidth />
    </Column>
  ),
};

const TONES = ['accent', 'info', 'success', 'warning', 'danger', 'neutral'] as const;
const label: Scene = {
  name: 'label',
  widths: [560],
  show: () => (
    <Column>
      {(['soft', 'solid'] as const).map((variant) => (
        <Column key={variant}>
          <Row>
            {TONES.map((tone) => (
              <NockerlBadge key={tone} tone={tone} variant={variant} label={tone} />
            ))}
          </Row>
          <Row>
            {TONES.map((tone) => (
              <NockerlBadge key={tone} tone={tone} variant={variant} count={7} ariaLabel="7" />
            ))}
            <NockerlBadge variant={variant} count={120} ariaLabel="120" />
            <NockerlBadge variant={variant} label="v2.4" mono size="sm" />
          </Row>
        </Column>
      ))}
      <Row>
        {TONES.map((tone) => (
          <NockerlBadge key={tone} tone={tone} dot ariaLabel={tone} />
        ))}
        <NockerlLanguageBadge language="kotlin" />
        <NockerlLanguageBadge language="typescript" />
      </Row>
    </Column>
  ),
};

/** The open page has the outline of whatever is chosen. */
const pagination: Scene = {
  name: 'pagination',
  widths: [560],
  show: () => (
    <Column>
      <NockerlPagination page={2} pageCount={5} onChange={nothing} />
      <NockerlPagination page={6} pageCount={24} onChange={nothing} />
      <NockerlPagination page={3} pageCount={12} onChange={nothing} variant="compact" />
      <NockerlPagination page={1} pageCount={12} onChange={nothing} variant="prev-next" />
    </Column>
  ),
};

const chip: Scene = {
  name: 'chip',
  widths: [560],
  show: () => (
    <Column>
      {[false, true].map((selected) => (
        <Row key={String(selected)}>
          <NockerlChip text="All" selected={selected} />
          <NockerlChip text="Running" selected={selected} leadingIcon="dot" />
          <NockerlChip text="Requests" selected={selected} swatch="var(--color-family-agent)" />
          <NockerlChip text="Ada" selected={selected} onRemove={() => {}} />
          <NockerlChip text="Not now" selected={selected} disabled />
        </Row>
      ))}
      <Row>
        <NockerlChip text="A chip in a field" token onRemove={() => {}} />
        <NockerlChip text="Not now" token disabled onRemove={() => {}} />
      </Row>
    </Column>
  ),
};

const card: Scene = {
  name: 'card',
  widths: [560],
  show: () => (
    <div className="grid">
      {([1, 2, 3, 4] as const).map((level) => (
        <NockerlSurface key={level} level={level} style={{ padding: 16 }}>
          A card, level {level}
        </NockerlSurface>
      ))}
      <NockerlSurface variant="panel" level={1} style={{ padding: 16 }}>
        A panel
      </NockerlSurface>
      <NockerlSurface level={2} flat style={{ padding: 16 }}>
        Without a line around it
      </NockerlSurface>
    </div>
  ),
};

const PRODUCTS = ['Voice', 'CtxMS', 'Security', 'Design'];
const logo: Scene = {
  name: 'logo',
  widths: [560],
  show: () => (
    <Column>
      <Row>
        <NockerlLockup />
        {PRODUCTS.map((product) => (
          <NockerlLockup key={product} product={product} />
        ))}
      </Row>
      <Row>
        <NockerlLogo size={16} />
        <NockerlLogo size={40} />
        <NockerlLogo size={40} mono />
        {(['nockerl', 'voice', 'ctxms', 'security', 'design'] as const).map((product) => (
          <NockerlProductMark key={product} product={product} size={40} />
        ))}
        <NockerlLockup product="Voice" size={32} stacked />
      </Row>
      <Row style={{ gap: 0 }}>
        <span style={{ background: '#000', padding: 16 }}>
          <NockerlLockup product="Security" tone="on-dark" />
        </span>
        <span style={{ background: '#fff', padding: 16 }}>
          <NockerlLockup product="Security" tone="on-light" />
        </span>
      </Row>
    </Column>
  ),
};

const FILES = [
  { value: 'chat', label: 'Chat', icon: search },
  { value: 'tasks', label: 'Tasks', count: 3 },
  { value: 'files', label: 'Files', dirty: true },
  { value: 'cluster', label: 'Cluster', disabled: true },
];
const VIEWS = [
  { value: 'changes', label: 'Changes' },
  { value: 'file', label: 'File' },
  { value: 'blame', label: 'Blame', disabled: true },
];
/** A sign in the color of its words, and a logo that keeps its own colors. */
const HARNESSES = [
  { value: 'cloud', label: 'Cloud agent', icon: <NockerlIcon path="M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6" /> },
  { value: 'nockerl', label: 'Nockerl AI', icon: <NockerlLogo size={13} ariaLabel={null} /> },
];
const tabs: Scene = {
  name: 'tabs',
  widths: [560],
  show: () => (
    <Column>
      <NockerlTabs tabs={FILES} value="chat" label="Underlined" />
      <NockerlTabs tabs={FILES} value="tasks" label="Underlined, small" size="sm" />
      <NockerlTabs tabs={FILES} value="tasks" label="In a box" variant="enclosed" />
      <Row>
        <NockerlSegmentedControl segments={VIEWS} value="changes" label="View" />
        <NockerlSegmentedControl segments={VIEWS} value="file" label="View, small" size="sm" />
      </Row>
      <NockerlSegmentedControl segments={HARNESSES} value="cloud" label="Harness" fullWidth />
      <Row>
        <NockerlSegmentedControl segments={HARNESSES} value="nockerl" label="Harness, small" size="sm" />
      </Row>
    </Column>
  ),
};

/** One line for each, so that two pull requests with a new one don't meet here. */
export const SCENES: Scene[] = [
  button,
  label,
  pagination,
  chip,
  card,
  ...CARD_SCENES,
  logo,
  tabs,
  ...FIELDS,
  ...SEARCH_SCENES,
  ...PROMPT,
  ...SIGNS,
  ...LISTS,
  ...INBOX,
  ...TASKS,
  ...ALL_TASKS,
  ...NOTHING,
  ...GRAPHS,
  ...ABOVE,
  ...WINDOWS,
  ...CHANGES,
  ...CONSOLE,
  ...SESSION_SCENES,
  ...FORK_SCENES,
  ...NAV_LINE_SCENES,
  ...PROJECT_SCENES,
  ...CHAT,
  ...PHOTOS,
  ...FILE_SCENES,
  ...FILTER,
  ...BOX,
  ...TOOLS,
  ...DIFFS,
  ...SUBAGENTS,
  ...UNSEEN,
  ...WIDGETS,
  ...WIDGET_CARDS,
  ...WIDGET_ROW_OPENS,
  ...TRIANGLES,
  ...GROUND_SCENES,
  ...CUT_CARD_SCENES,
  ...PAGE_SCENES,
];
