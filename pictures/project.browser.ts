// The page of a project: what stands in the pill and what in the pane, how one gets from one to the other, and what a phone changes.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Shown } from './project';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('project.tsx', [], { hasTouch: true })));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown = {}, width = 1280, height = 800): Promise<void> {
  await page.mouse.move(width - 1, height - 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
  await heard();
}
const change = (what: Shown): Promise<void> => page.evaluate((one) => (globalThis as unknown as OnPage).show(one, false), what);
/** The pane, the pill and the page stand still. */
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const look = (): string =>
      [...document.querySelectorAll('.nk-pp__place, .nk-pp__pane, .nk-pane, .nk-pp__pill, .nk-scb, .nk-edge--upper, .nk-np, .nk-np__page, .nk-bs-panel')]
        .map((one) => `${Object.values(one.getBoundingClientRect().toJSON()).join()}${getComputedStyle(one).opacity}`)
        .join('|');
    for (let still = 0, before = ''; still < 8; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });
type Box = { x: number; y: number; width: number; height: number };
const box = async (what: string): Promise<Box> => (await page.locator(what).boundingBox())!;
const sides = async (what: string): Promise<[number, number]> => {
  const { x, width } = await box(what);
  return [x, x + width];
};
/** What stands in the pill behind its sessions, and what in the head of the pane. */
const inPill = (): Promise<string[]> => page.locator('.nk-scb__tool:not([inert])').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.tool!));
const inPane = (): Promise<string[]> => page.locator('.nk-pp__pane:not([inert]) [role="tab"]').evaluateAll((all) => all.map((one) => `${one.getAttribute('aria-label')} ${one.getAttribute('aria-selected')}`));
const tool = (name: string) => page.locator('.nk-scb').getByRole('button', { name: new RegExp(`^${name}`) });
const focused = (): Promise<string | undefined> => page.evaluate(() => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').split(',')[0]);
const sheet = (on: typeof page) => on.locator('.nk-bs-panel[data-shown="true"]');

test('in a wide window the tasks stand beside the chat, and nothing of that moves in', async () => {
  await show({ tool: 'tasks' });
  expect([await inPane(), await inPill()]).toEqual([['Tasks, 5 true', 'Files false'], []]);
  // 400 wide, with 16 around it. The chat begins behind the strip of the line.
  expect([await sides('.nk-pane'), (await box('.nk-pane')).y, await sides('.nk-pp__first')]).toEqual([[864, 1264], 16, [76, 848]]);
  // It is as high as what is in it: its head, 300, and 12 below that. The edge is one around all of it.
  expect((await box('.nk-pane')).height).toBe(72 + 300 + 12 + 2);
  expect(await focused()).not.toBe('Tasks');
  await show({ tool: 'tasks' }, 1440);
  expect([await sides('.nk-pane'), await sides('.nk-pp__first')]).toEqual([[984, 1424], [400, 968]]);
});

test('what stands in the pane has its width from the first moment on', async () => {
  for (const [alone, width] of [[false, 1240], [false, 1440], [false, 1680], [true, 1240], [true, 1680]] as const) {
    await show({ tool: 'tasks', alone }, width);
    const [first, now] = await page.getByLabel('Words in tasks').evaluate((one: HTMLElement) => [one.dataset['first'], `${one.offsetWidth}`]);
    expect([alone, width, first]).toEqual([alone, width, now!]);
  }
});

test('whoever hides the page for a moment gets the same pane back, with what he has written there', async () => {
  for (const alone of [false, true]) {
    await show({ tool: 'tasks', alone });
    await page.getByLabel('Words in tasks').fill('Water the beans');
    const [before, after] = await page.evaluate(async () => {
      const whole = document.getElementById('picture')!;
      const look = () => JSON.stringify([...document.querySelectorAll('.nk-pane, .nk-pp__first, .nk-scb')].map((one) => one.getBoundingClientRect()));
      const before = look();
      whole.style.display = 'none';
      for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
      whole.style.display = '';
      return [before, look()];
    });
    expect(after).toEqual(before!);
    expect(await page.getByLabel('Words in tasks').inputValue()).toBe('Water the beans');
  }
});

test('the x puts the pane away, and what stood there is in the pill again', async () => {
  await show({ tool: 'tasks' });
  await page.locator('.nk-pane').getByRole('button', { name: 'Close' }).focus();
  await page.keyboard.press('Enter');
  const during = await page.evaluate(async () => {
    const widths: number[] = [];
    for (let i = 0; i < 6; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      widths.push(document.querySelector('.nk-pp__pane')!.getBoundingClientRect().width);
    }
    return widths;
  });
  expect(new Set(during)).toEqual(new Set([432])); // nothing in it breaks into other lines on the way
  await rests();
  expect([await heard(), await inPane(), await inPill(), await page.locator('.nk-pp__pane').count(), await sides('.nk-pp__first'), await focused()]).toEqual([['tool undefined'], [], ['tasks', 'files'], 0, [76, 1280], 'Tasks']);
  await tool('Files').focus();
  await page.keyboard.press('Enter');
  await rests();
  expect([await heard(), await inPane(), await inPill(), await focused()]).toEqual([['tool files'], ['Tasks, 5 false', 'Files true'], [], 'Files']);
});

test('the arrows go from one word to the next, and something open in there has a way back', async () => {
  await show({ tool: 'tasks' });
  await page.getByRole('tab', { name: 'Tasks' }).focus();
  await page.keyboard.press('ArrowRight');
  await rests();
  expect([await heard(), await focused(), (await box('.nk-pane')).height]).toEqual([['tool files'], 'Files', 72 + 120 + 12 + 2]);
  await page.keyboard.press('ArrowRight');
  expect(await heard()).toEqual(['tool tasks']);
  await change({ tool: 'tasks', back: 'Tasks' });
  expect(await page.getByRole('tab').count()).toBe(0);
  await page.getByRole('button', { name: 'Back to Tasks' }).click();
  expect(await heard()).toEqual(['back']);
});

test('the chat always keeps 480, so the pane gives way when the names come out', async () => {
  await show({ tool: 'tasks' });
  await page.mouse.click(44, 500);
  await rests();
  expect([await heard(), await sides('.nk-pp__first'), await sides('.nk-pane')]).toEqual([['out'], [400, 880], [896, 1264]]);
});

test('a second page beside it needs its room, so the pane goes, and its words stand in the pill', async () => {
  await show({ tool: 'tasks', beside: 'weather' }, 1680);
  expect([await inPane(), await inPill()]).toEqual([[], ['tasks', 'files', 'tasks', 'files']]);
  const both = await page.locator('.nk-pp__first').evaluateAll((all) => all.map((one) => [one.getBoundingClientRect().left, one.getBoundingClientRect().right]));
  expect(both).toEqual([[400, 1088], [1105, 1663]]);
  // On its card, the second one is as small as on a phone.
  expect(await page.locator('.nk-pp__pill').count()).toBe(2);
});

test('the name of the project brings all names, and is gone while they stand beside the page', async () => {
  const name = page.locator('.nk-edge--upper');
  const isSeen = (): Promise<boolean> => name.evaluate((one) => getComputedStyle(one).visibility === 'visible');
  await show();
  const top = (await box('.nk-scb')).y;
  expect([await isSeen(), top]).toEqual([true, 26]);
  await name.getByRole('button', { name: 'Greenhouse' }).click();
  await rests();
  expect([await heard(), await isSeen(), (await box('.nk-scb')).y]).toEqual([['out'], false, 26]);
  await page.mouse.click(44, 500);
  await rests();
  expect(await isSeen()).toBe(true);
  // In a narrower window the names lie above the page, so the name stays.
  await show({}, 850);
  await name.getByRole('button', { name: 'Greenhouse' }).click();
  await rests();
  expect([await isSeen(), await page.locator('.nk-nl--out').count()]).toEqual([true, 1]);
});

test('in a smaller window the same comes from below, but only when somebody asks for it', async () => {
  await show({ tool: 'tasks' }, 850);
  expect([await sheet(page).count(), await inPill()]).toEqual([0, ['tasks', 'files']]);
  await tool('Tasks').click();
  await rests();
  const { y, height } = await box('.nk-bs-panel');
  expect([await heard(), await page.getByRole('dialog', { name: 'Tasks' }).getByRole('tab').count(), y + height, height <= 640]).toEqual([['tool tasks'], 2, 800, true]);
  await sheet(page).getByRole('tab', { name: 'Files' }).click();
  await page.keyboard.press('Escape');
  await rests();
  expect([await heard(), await sheet(page).count()]).toEqual([['tool files', 'tool undefined'], 0]);
  // A window that gets smaller takes the pane away, and brings nothing in its place.
  await show({ tool: 'tasks' });
  await page.setViewportSize({ width: 1000, height: 800 });
  await rests();
  expect([await page.locator('.nk-pane').count(), await sheet(page).count(), await inPill()]).toEqual([0, 0, ['tasks', 'files']]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await rests();
  expect(await inPane()).toEqual(['Tasks, 5 true', 'Files false']);
});

test('another session changes the chat, and the pill stays where it is', async () => {
  await show();
  const seen = await page.evaluate(async () => {
    const pill = document.querySelector('.nk-scb')!;
    document.querySelector<HTMLElement>('.nk-scb [aria-label^="PM"]')!.click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const chats = [...document.querySelectorAll<HTMLElement>('.nk-pp [data-session]')].map((one) => `${one.dataset.session} ${Number(getComputedStyle(one.parentElement!).opacity) > 0}`);
    return { isSame: pill === document.querySelector('.nk-scb'), top: pill.getBoundingClientRect().top, chats };
  });
  expect(seen).toEqual({ isSame: true, top: 26, chats: ['main true', 'pm false'] });
  await rests();
  expect(await page.locator('.nk-pp [data-session]').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.session))).toEqual(['pm']);
});

test('on a phone the pill makes room while somebody reads on, and comes back on his way up', async () => {
  const isAway = (): Promise<boolean> => page.locator('.nk-pp__pill--away').count().then((many) => many > 0);
  const scrolls = async (by: number): Promise<void> => {
    await page.mouse.wheel(0, by);
    await page.waitForTimeout(120);
  };
  await show({ long: 20 }, 411);
  // The first message begins below the pill, and the peak of the line leads to it.
  expect([(await box('.nk-scb')).y, await page.locator('[data-top]').getAttribute('data-top')]).toEqual([54 + 38, `${38 + 65 + 16}`]);
  await page.mouse.move(200, 500);
  await scrolls(-600);
  expect(await isAway()).toBe(false);
  await scrolls(10);
  expect(await isAway()).toBe(false);
  await scrolls(10);
  expect(await isAway()).toBe(true);
  await rests();
  expect((await box('.nk-scb')).y).toBeLessThan(54 - 60); // it is behind the line now
  await scrolls(-20);
  expect(await isAway()).toBe(false);
  // The keyboard brings it back, too, and so does somebody who begins to ask.
  await scrolls(40);
  expect(await isAway()).toBe(true);
  await change({ long: 20, state: 'asks' });
  expect(await isAway()).toBe(false);
  // A chat that goes on by itself is nobody's doing.
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    const chat = document.querySelector('[data-chat]')!;
    for (let i = 0; i < 12; i++) {
      chat.scrollTop += 10;
      await new Promise((done) => requestAnimationFrame(done));
    }
  });
  expect(await isAway()).toBe(false);
  // With room for more it always stays.
  await show({ long: 20 }, 850);
  await page.mouse.move(400, 500);
  await scrolls(-600);
  await scrolls(200);
  expect(await isAway()).toBe(false);
});

test('on a phone the pill stays as long as its panel is open, and a panel that opens brings it back', async () => {
  const isAway = (): Promise<boolean> => page.locator('.nk-pp__pill--away').count().then((many) => many > 0);
  const scrolls = async (by: number): Promise<void> => {
    await page.mouse.move(200, 600);
    await page.mouse.wheel(0, by);
    await page.waitForTimeout(120);
  };
  await show({ long: 20 }, 411);
  await scrolls(-600);
  await scrolls(40);
  expect(await isAway()).toBe(true);
  await change({ long: 20, about: 'main' });
  expect(await isAway()).toBe(false);
  await rests();
  expect([(await box('.nk-scb')).y, await page.locator('.nk-spn').getAttribute('aria-label')]).toEqual([54 + 38, 'North Hut']);
  await scrolls(40);
  expect(await isAway()).toBe(false);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await heard()).toContain('closes');
  // Afterwards it goes away only when somebody reads on again.
  await change({ long: 20 });
  await rests();
  expect(await isAway()).toBe(false);
  await scrolls(-60);
  await scrolls(40);
  expect(await isAway()).toBe(true);
});

test('without a line around it, it goes by its own width', async () => {
  await show({ alone: true, tool: 'files' }, 1240);
  expect([await inPane(), await sides('.nk-pp__first')]).toEqual([['Tasks, 5 false', 'Files true'], [0, 808]]);
  expect(await page.locator('.nk-edge--upper button').count()).toBe(0); // there are no names that it could bring
  await show({ alone: true, tool: 'files' }, 1239);
  expect([await inPane(), await inPill()]).toEqual([[], ['tasks', 'files']]);
});
