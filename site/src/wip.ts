/**
 * wip.ts: the parts that are not finished yet. Each has a small "WIP" behind its name: in the menu, in the overviews, and
 * at the top of its page.
 *
 * A part is not finished when no package has it, or when one of our apps needs it on a platform where it is missing. A
 * platform that never needs a part does not count. Nockerl Voice has no chat, for example, so nobody misses a message on
 * the Mac. And an early version is in a package already, but not as it will stay.
 *
 * Is a part there? Then take out its line. scripts/wip.test.ts says so, too, as soon as the package has it.
 */
import { componentOf } from '../../scripts/docs-pages';

/** An app of ours needs them on the web, and the web package does not have them. */
const WEB = [
  'accordion',
  'app-shell',
  'card',
  'code-panel',
  'combobox',
  'date-picker',
  'form-layout',
  'list',
  'panel',
  'search-field',
  'sidebar',
  'stat-card',
  'top-bar',
];

/** Our app for Android needs them, and the Kotlin package does not have them. */
const ANDROID = [
  'floating-pills',
  'tree',
];

/** They are only drawn, and in no package. */
const NOWHERE = [
  'breadcrumbs',
  'command-palette',
  'file-upload',
  'multi-select',
  'otp-input',
  'split-button',
  'timeline',
  'wizard',
];

/** They are there to try, and will still change. */
const EARLY = ['nav-line'];

/** The page is about several parts, and this is the one that is missing. */
const NAMES: Record<string, string> = { 'floating-pills': 'NockerlSessionChip' };

export interface Unfinished {
  /** The name that the package does not have yet, or only early. */
  name: string;
  on: 'web' | 'kotlin' | 'nowhere' | 'early';
  /** In words. */
  missing: string;
}

const all = (pages: string[], on: Unfinished['on'], missing: string): [string, Unfinished][] => pages.map((page) => [`components/${page}`, { name: NAMES[page] ?? componentOf(page), on, missing }]);

/** By its page, like "components/card". */
export const wip = new Map([
  ...all(WEB, 'web', 'Not in the web package yet'),
  ...all(ANDROID, 'kotlin', 'Not in the Kotlin package yet'),
  ...all(NOWHERE, 'nowhere', 'Not in our packages yet'),
  ...all(EARLY, 'early', 'An early version, and it will still change'),
]);
