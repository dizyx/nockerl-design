/**
 * pill.tsx: a page with the sessions of a project in one pill. pill.browser.ts says which ones, and asks what somebody did there.
 */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlSessionChipsBar, type NockerlSessionChipsBarProps, type NockerlSessionState } from '../packages/react/src/index';
import { fonts } from './look';
import { on, SESSIONS, TOOLS } from './scenes-sessions';

const root = createRoot(document.getElementById('picture')!);
let heard: string[] = [];
const hears = (what: string) => (id?: string) => void heard.push(id === undefined ? what : `${what} ${id}`);

/** What a test can change: how each one is doing, how much of the budget is left, whether they are links, and everything else of the pill. */
export interface Shown extends Pick<NockerlSessionChipsBarProps, 'open' | 'tool' | 'tools' | 'title'> {
  states?: Record<string, NockerlSessionState>;
  left?: number;
  only?: number;
  links?: boolean;
  bare?: boolean;
  /** Whether the plus stands behind the last session. Without it, there is none. */
  plus?: boolean;
}
let pill = 0;
/** `isNew` starts from the beginning. Otherwise only what stands in the pill changes, as in an app. */
async function show({ states = {}, left, only = SESSIONS.length, links = false, bare = false, plus = true, ...props }: Shown, isNew: boolean): Promise<void> {
  await fonts;
  if (isNew) pill += 1;
  const sessions = (left === undefined ? SESSIONS : on(left)).slice(0, only).map((one) => ({ ...one, state: states[one.id] ?? one.state, ...(links && { href: `#${one.id}` }) }));
  const all = { title: 'Greenhouse', onTitle: hears('title'), ...(plus && { onAdd: hears('new') }), onHold: hears('holds'), tools: TOOLS, onTool: hears('tool') };
  flushSync(() => root.render(<NockerlSessionChipsBar key={pill} open="main" onOpen={hears('opens')} {...(!bare && all)} {...props} sessions={sessions} />));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0) });
