/**
 * pill.tsx: a page with the sessions of a project in one pill. pill.browser.ts says which ones, and asks what somebody did there.
 */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlSessionChipsBar, NockerlSessionPanel, type NockerlSession, type NockerlSessionChipsBarProps, type NockerlSessionState } from '../packages/react/src/index';
import { fonts } from './look';
import { HARNESS_SESSIONS, on, SESSIONS, TOOLS } from './scenes-sessions';

const root = createRoot(document.getElementById('picture')!);
let heard: string[] = [];
const hears = (what: string) => (id?: string) => void heard.push(id === undefined ? what : `${what} ${id}`);

/** What a test can change: how each one is doing, how much of the budget is left, whether they are links, and everything else of the pill. */
export interface Shown extends Pick<NockerlSessionChipsBarProps, 'open' | 'tool' | 'tools' | 'title' | 'panelAbout'> {
  sessions?: readonly NockerlSession[];
  states?: Record<string, NockerlSessionState>;
  left?: number;
  only?: number;
  links?: boolean;
  bare?: boolean;
  /** Uses sessions with harness logos across all five states. */
  withHarness?: boolean;
  /** Whether the plus stands behind the last session. Without it, there is none. */
  plus?: boolean;
  /** Whether an open panel stands below the row. */
  hasPanel?: boolean;
  /** Optional width limit of the parent around the pill, in pixels. */
  room?: number;
}
let pill = 0;
/** `isNew` starts from the beginning. Otherwise only what stands in the pill changes, as in an app. */
async function show({ sessions: custom, states = {}, left, only, links = false, bare = false, withHarness = false, plus = true, hasPanel = false, room, ...props }: Shown, isNew: boolean): Promise<void> {
  await fonts;
  if (isNew) pill += 1;
  const source = custom ?? (withHarness ? HARNESS_SESSIONS : left === undefined ? SESSIONS : on(left));
  const base = source.slice(0, only ?? source.length);
  const sessions = base.map((one) => ({ ...one, state: states[one.id] ?? one.state, ...(links && { href: `#${one.id}` }) }));
  const all = { title: 'Greenhouse', onTitle: hears('title'), ...(plus && { onAdd: hears('new') }), onHold: hears('holds'), tools: TOOLS, onTool: hears('tool') };
  const panel = hasPanel ? <NockerlSessionPanel title="Panel">Body</NockerlSessionPanel> : undefined;
  const bar = <NockerlSessionChipsBar key={pill} open={withHarness ? 'pm' : 'main'} onOpen={hears('opens')} {...(!bare && all)} {...props} sessions={sessions} panel={panel} onPanelClose={hasPanel ? hears('close') : undefined} />;
  flushSync(() => root.render(room === undefined ? bar : <div style={{ width: room, display: 'flex', justifyContent: 'center' }}>{bar}</div>));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0) });
