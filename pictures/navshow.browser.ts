// The line of an app only looks at its signs and names when something of it has changed. So after each change it has to look like a new line that has been like
// that from the beginning. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { StepState } from './navshow';
import { open } from './serve';

interface Stop {
  id: string;
  name: string;
}
interface Given {
  PROJECTS: Stop[];
  PLACES: Stop[];
  GROUPS: { name: string; projects: unknown[] }[];
  iconLeaf: unknown;
}
interface OnPage {
  mount: (state: StepState) => Promise<void>;
  update: (state: StepState) => void;
  snapshot: () => unknown;
  presets: Given;
}

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('navshow.tsx'));
  // The clock of the page only goes on when somebody says so. So nobody waits for a spring.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());
setDefaultTimeout(30_000);

/** What it has drawn, as soon as nothing moves any more. */
async function drawn(): Promise<unknown> {
  // A new size reaches the page with its next picture.
  await page.waitForTimeout(40);
  await page.clock.runFor(1500);
  return page.evaluate(() => (globalThis as unknown as OnPage).snapshot());
}

/** Each of them changes one thing. */
const CHANGES: Record<string, (given: Given) => object> = {
  'another name': ({ PROJECTS }) => ({ projects: PROJECTS.map((one) => (one.id === 'greenhouse' ? { ...one, name: 'The greenhouse in the south' } : one)) }),
  'another name of a group': ({ GROUPS }) => ({ groups: GROUPS.map((one, i) => (i === 0 ? { ...one, name: 'Everything that grows' } : one)) }),
  'another sign': ({ PROJECTS, iconLeaf }) => ({ projects: PROJECTS.map((one) => (one.id === 'watering' ? { ...one, icon: iconLeaf } : one)) }),
  'one that works and asks': ({ PROJECTS }) => ({ projects: PROJECTS.map((one) => (one.id === 'weather' ? { ...one, works: true, mark: 'asks' } : one)) }),
  'a number': ({ PROJECTS }) => ({ projects: PROJECTS.map((one) => (one.id === 'watering' ? { ...one, count: 14 } : one)) }),
  'one project less': ({ PROJECTS }) => ({ projects: PROJECTS.filter((one) => one.id !== 'watering') }),
  'one place more': ({ PLACES }) => ({ places: [...PLACES, { id: 'shed', name: 'The shed' }] }),
  'one place less': ({ PLACES }) => ({ places: PLACES.slice(0, 2) }),
  'another open one': () => ({ open: 'weather' }),
  'a page beside it': () => ({ beside: 'inbox' }),
  'no page beside it any more': () => ({}),
};

const WIDE = { width: 1440, height: 800 };
test.each([
  ['with all names', WIDE, true, 'ltr'],
  ['without them', WIDE, false, 'ltr'],
  ['from right to left', WIDE, true, 'rtl'],
  ['across the top of a phone', { width: 443, height: 800 }, false, 'ltr'],
] as const)('the line notices whatever changes, %s', async (_, size, defaultOut, dir) => {
  await page.setViewportSize(size);
  await page.evaluate((direction) => void (document.documentElement.dir = direction), dir);
  /** Changes the line that is there, or makes a new one. */
  const shows = async (how: 'mount' | 'update', change: (given: Given) => object): Promise<unknown> => {
    await page.evaluate(
      async ([which, make, out]) => {
        const on = globalThis as unknown as OnPage;
        const state = (new Function('given', `return (${make})(given)`) as (given: Given) => object)(on.presets);
        await on[which]({ defaultOut: out, ...state });
      },
      [how, change.toString(), defaultOut] as const,
    );
    return drawn();
  };
  await shows('mount', () => ({}));
  for (const [name, change] of Object.entries(CHANGES)) {
    const changed = await shows('update', change);
    expect({ [name]: changed }).toEqual({ [name]: await shows('mount', change) });
  }
});
