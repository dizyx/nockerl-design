#!/usr/bin/env bun
/**
 * registry.ts: what our two checks of the components know about them, for check-deps.ts and compose-graph.ts.
 *
 * Which files there are, what the component in a file is called, and its tier: how large it is. A component may only
 * be made of others that are as large or smaller.
 */
import { Glob } from 'bun';
import { basename, join } from 'node:path';

/** The web package, and the website with its live examples. */
export const SCAN_DIRS = [
  join(import.meta.dir, '..', 'packages/react/src'),
  join(import.meta.dir, '..', 'site/src/components'),
];

/** True if an (absolute) component file lives in the published @dizyx/nockerl-react package. */
export const isPackageFile = (abs: string): boolean => abs.includes('/packages/react/src/');

/** What only the website has. The tiers are 1 primitive, 2 behavior, 3 composite, 4 pattern, and 5 for the pages. */
const WEBSITE: Record<string, number> = {
  // docs infrastructure
  Example: 5, PropsTable: 5, StatusBadge: 5, PlatformTabs: 5, SiteTitle: 5, TypeSpecimen: 5, ComposeGraph: 5, ComponentIndex: 5,
  // tier 1: primitives
  ProgressBar: 1, Card: 1, TextField: 1, TextArea: 1, Skeleton: 1,
  // tier 3: composites
  SplitButton: 3, Combobox: 3, MultiSelect: 3, DatePicker: 3, TimePicker: 3, SearchField: 3, Breadcrumbs: 3, Accordion: 3, StatCard: 3,
  ContextGauge: 3, FileUpload: 3, EmptyState: 3, RecordingHud: 3, OtpInput: 3, FieldValidation: 3, List: 3, Fab: 3, Chart: 3, Timeline: 3,
  // tier 4: patterns / shells
  AppShell: 4, TopBar: 4, Sidebar: 4, Panel: 4, CommandPalette: 4, Wizard: 4, LongPressPop: 4, FormLayout: 4, Toolbar: 4,
};

export const TIER_NAME = ['', 'primitive', 'behavior', 'composite', 'pattern', 'docs-infra'];

/** The component in a file: `ButtonDemo.tsx` is about `Button`. */
export const nameOf = (p: string): string => basename(p).replace(/\.(tsx|astro)$/, '').replace(/Demo$/, '');

/** `NockerlButton` is `Button` here. */
export const plainName = (tag: string): string => tag.replace(/^Nockerl(?=[A-Z])/, '');

/** All component source files across both roots, as ABSOLUTE paths, sorted. */
export const listComponentFiles = (): string[] => {
  const out: string[] = [];
  for (const root of SCAN_DIRS) for (const rel of new Glob('**/*.{tsx,astro}').scanSync(root)) out.push(join(root, rel));
  return out.sort();
};

/** In the web package, the folder of a component is its tier. */
const FOLDERS: Record<string, number> = { primitives: 1, behaviors: 2, composites: 3 };

/**
 * The tier of a file in the web package: 0 for what lies directly in `src`, because every component can use it, and 4
 * for `index.ts`, which has all of them. `undefined` for a file that is not in the package.
 */
export function packageTier(file: string): number | undefined {
  const [, folder, name] = /(?:^|\/)packages\/react\/src\/(?:([^/]+)\/)?([^/]+)\.tsx?$/.exec(file) ?? [];
  if (!name) return undefined;
  if (!folder) return name === 'index' ? 4 : 0;
  const tier = FOLDERS[folder];
  if (!tier) throw new Error(`registry.ts: which tier is the folder packages/react/src/${folder}? Add it to FOLDERS.`);
  return tier;
}

/** Every component and its tier. Nobody has to write one of the package into a list. */
export const TIER: Record<string, number> = {
  ...WEBSITE,
  ...Object.fromEntries(
    listComponentFiles()
      .filter((file) => isPackageFile(file) && !file.endsWith('.test.tsx') && packageTier(file))
      .map((file) => [nameOf(file), packageTier(file)!]),
  ),
};
