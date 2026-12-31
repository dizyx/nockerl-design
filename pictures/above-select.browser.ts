// What only a browser can tell about the list of a select: it lies above everything, it finds a place, a click beside it presses nothing else,
// Escape closes only the list, and it goes back to where it came from. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { heard: () => string[]; grow: (to: number) => void; load: () => void };

beforeAll(async () => void ({ page, close } = await open('above-select.tsx', [], { viewport: { width: 1000, height: 640 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.reload();
  await page.waitForSelector('#opener');
});

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
const field = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('combobox', { name });
/** The open ones. A list that goes away is still there for a moment, and nobody can reach it any more. */
const lists = (): Promise<number> => page.evaluate(() => [...document.querySelectorAll('[role=listbox]')].filter((one) => !one.closest('[inert]')).length);
const focused = (): Promise<string | null> => page.evaluate(() => document.getElementById(document.activeElement!.getAttribute('aria-labelledby') ?? '')?.textContent ?? document.activeElement!.id);

test('a click on its label puts the focus there and opens nothing, and then the keys work', async () => {
  await page.getByText('Engine', { exact: true }).or(page.getByText('Model', { exact: true })).first().click();
  expect([await focused(), await lists()]).toEqual(['Model', 0]);
  await page.keyboard.press('Enter');
  expect(await lists()).toBe(1);
});

/** The open list, and its field with the label and the line of help. */
const where = async (): Promise<Record<'list' | 'field', { left: number; right: number; top: number; bottom: number }>> => {
  const open = await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  return open.evaluate((list) => {
    const of = (one: Element) => { const { left, right, top, bottom } = one.getBoundingClientRect(); return { left, right, top, bottom }; };
    return { list: of(list), field: of(list.closest('.nk-sel')!) };
  });
};
/** Whether somebody can see and hit an entry, or whether something lies above it. */
const seen = (name: string): Promise<boolean> => page.evaluate((text) => {
  const row = [...document.querySelectorAll('[role=option]')].find((one) => one.textContent === text)!;
  const { left, top, width, height } = row.getBoundingClientRect();
  return row.contains(document.elementFromPoint(left + width / 2, top + height / 2));
}, name);

test('it lies above everything, whatever the box around its field does, and a click in it does not reach the row', async () => {
  await field('Size').click();
  await heard();
  const { list, field: its } = await where();
  expect([list.left - its.left, list.right - its.right, list.top - its.bottom]).toEqual([0, 0, 4]);
  const box = await page.evaluate(() => document.querySelector('#row')!.getBoundingClientRect().bottom);
  expect([list.bottom > box + 100, await seen('Large')]).toEqual([true, true]);
  expect(await page.evaluate(() => { const { textTransform, whiteSpace } = getComputedStyle(document.querySelector('[role=option]')!); return [textTransform, whiteSpace]; })).toEqual(['none', 'normal']);
  await page.getByRole('option', { name: 'Large' }).click();
  expect([await heard(), await lists(), await focused()]).toEqual([['Size: Large'], 0, 'Size']);
});

test('without room below, it opens above its field, and without room anywhere, it gets lower and scrolls', async () => {
  await field('At the bottom').click();
  const { list, field: its } = await where();
  expect([its.top - list.bottom, list.left - its.left, list.right - its.right]).toEqual([4, 0, 0]);
  await page.keyboard.press('Escape');
  // More entries arrive while it is open, and then there is no room below any more.
  await field('Still loading').click();
  const few = await where();
  await page.evaluate(() => (globalThis as unknown as OnPage).load());
  await page.waitForFunction(() => document.querySelectorAll('[role=option]').length === 30);
  const many = await where();
  expect([few.list.top - few.field.bottom, many.field.top - many.list.bottom]).toEqual([4, 4]);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1000, height: 300 });
  await field('Model').click();
  const low = await where();
  expect([low.list.top - low.field.bottom, low.list.bottom]).toEqual([4, 292]);
  expect([await seen('Model 20'), await seen('Model 1')]).toEqual([true, false]);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.querySelector('[role=listbox]')!.scrollTop < 40);
  expect(await seen('Model 1')).toBe(true);
  // The window gets higher, and so does the list.
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.waitForFunction(() => document.querySelector('.nk-sel__pop')!.getBoundingClientRect().height === 250);
});

test('it is as wide as its longest name needs it, and a name that still has no room goes on in a second line', async () => {
  const names = (): Promise<{ lines: number; isCut: boolean }[]> => page.evaluate(() => [...document.querySelectorAll('.nk-above:not([inert]) :is(.nk-opt__primary, .nk-opt__secondary)')].map((one) => {
    const { height } = one.getBoundingClientRect();
    return { lines: Math.round(height / Number.parseFloat(getComputedStyle(one).lineHeight)), isCut: one.scrollWidth > one.clientWidth };
  }));
  const whole = { lines: 1, isCut: false };
  await field('Long names').click();
  const { list, field: its } = await where();
  expect([list.left, list.right > its.right + 100, list.right - list.left < 360]).toEqual([its.left, true, true]);
  expect(await names()).toEqual([whole, whole]);
  await page.keyboard.press('Escape');
  // It would leave the window, so it goes to the other side.
  await field('Near the edge').click();
  const edge = await where();
  expect([edge.list.right - edge.field.right, edge.list.left - edge.field.right + list.right - list.left].map(Math.round)).toEqual([0, 0]);
  await page.keyboard.press('Escape');

  await field('In two lines').click();
  const most = await where();
  expect([most.list.left, most.list.right - most.list.left]).toEqual([most.field.left, 360]);
  expect(await names()).toEqual([whole, whole, { lines: 2, isCut: false }, { lines: 2, isCut: false }]);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 320, height: 640 });
  await field('In two lines').click();
  const phone = await where();
  expect([phone.list.left, phone.list.right]).toEqual([8, 312]);
  expect((await names()).some(({ isCut }) => isCut)).toBe(false);
});

test('a click beside it only closes it, and so does the other button of the mouse', async () => {
  const { x, y } = (await page.locator('#opener').boundingBox())!;
  for (const button of ['left', 'right'] as const) {
    await field('Size').click();
    await heard();
    await page.mouse.click(x + 5, y + 5, { button });
    expect([button, await lists(), await heard(), await focused(), await page.locator('[role=dialog]').count()]).toEqual([button, 0, [], 'Size', 0]);
  }
  await page.mouse.click(x + 5, y + 5);
  await page.waitForSelector('[role=dialog]');
});

test('the focus stays on its button, so the keys work after a click, also in Safari', async () => {
  await field('As in Safari').click();
  expect(await focused()).toBe('As in Safari');
  // The ring of the browser is only for the keyboard.
  expect(await page.evaluate(() => document.activeElement!.matches(':focus-visible'))).toBe(false);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect([await heard(), await lists()]).toEqual([['As in Safari: Small'], 0]);
  // Somebody who comes with the keyboard sees our ring, and not the one of the browser around it.
  await page.focus('#opener');
  await page.keyboard.press('Tab');
  expect([await focused(), await page.evaluate(() => [document.activeElement!.matches(':focus-visible'), getComputedStyle(document.activeElement!).outlineColor])]).toEqual(['As in Safari', [true, 'rgba(0, 0, 0, 0)']]);
  // Neither a heading nor the space between two rows takes the focus away.
  await field('Model').click();
  await page.locator('.nk-sel__group').last().click();
  expect([await focused(), await lists()]).toEqual(['Model', 1]);
});

test('letters lead to an entry, and a space belongs to a name as long as somebody types', async () => {
  await field('Model').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('model 12');
  const at = await page.evaluate(() => document.getElementById(document.activeElement!.getAttribute('aria-activedescendant')!)!.textContent);
  expect([at, await lists(), await heard()]).toEqual(['Model 12', 1, []]);
  await page.waitForTimeout(650);
  await page.keyboard.press('Space');
  expect([await lists(), await heard()]).toEqual([0, ['Model: m12']]);
});

test('Escape closes only the list, and the page never hears it', async () => {
  await field('Model').click();
  await page.keyboard.press('Escape');
  expect([await lists(), await heard(), await focused()]).toEqual([0, [], 'Model']);
  await page.keyboard.press('Escape');
  expect(await heard()).toEqual(['a library heard Escape', 'the page heard Escape']);

  await page.click('#opener');
  await page.waitForSelector('[role=dialog][data-shown=true]');
  await field('Engine').click();
  await page.keyboard.press('Escape');
  expect([await lists(), await page.locator('[role=dialog][data-shown=true]').count(), await focused()]).toEqual([0, 1, 'Engine']);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await heard()).toEqual([]);
});

test('in a dialog, it stands out over the edge, and the page behind stays asleep', async () => {
  await page.click('#opener');
  await page.waitForSelector('[role=dialog][data-shown=true]');
  const asleep = (): Promise<boolean> => page.evaluate(() => !!document.querySelector('#below')!.closest('[inert]'));
  await field('Engine').click();
  const { list } = await where();
  const dialog = await page.evaluate(() => document.querySelector('[role=dialog]')!.getBoundingClientRect().bottom);
  expect([list.bottom > dialog + 50, await seen('Model 5'), await asleep()]).toEqual([true, true, true]);
  await page.getByRole('option', { name: 'Model 5' }).click();
  expect([await heard(), await asleep(), await page.locator('[role=dialog]').count()]).toEqual([['Engine: m5'], true, 1]);
});

test('meanwhile the page holds still, and the list goes along when its field moves', async () => {
  const scrolled = (): Promise<number[]> => page.evaluate(() => [window.scrollY, document.querySelector('#row')!.scrollTop]);
  await field('Size').click();
  const before = await where();
  await page.mouse.move(700, 300);
  await page.mouse.wheel(0, 200);
  await page.mouse.move(100, 100); // over the box that scrolls
  await page.mouse.wheel(0, 200);
  for (const key of ['ArrowDown', 'End', 'Home']) await page.keyboard.press(key);
  await page.waitForTimeout(250);
  expect(await scrolled()).toEqual([0, 0]);
  await page.evaluate(() => (globalThis as unknown as OnPage).grow(100));
  await page.waitForFunction((top) => document.querySelector('.nk-sel__pop')!.getBoundingClientRect().top === top, before.list.top + 40);
  // The page scrolls again afterwards.
  await page.keyboard.press('Escape');
  await page.mouse.move(700, 300);
  await page.mouse.wheel(0, 200);
  await page.waitForFunction(() => window.scrollY === 200);
});

test('it comes out of its field and goes back into it, also when it stands above', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  /** How far the list is below its place, and how much one sees of it. */
  const now = (): Promise<number[] | undefined> => page.evaluate(() => {
    const list = document.querySelector('.nk-sel__pop');
    return list ? [new DOMMatrix(getComputedStyle(list).transform).f, Number(getComputedStyle(list).opacity)] : undefined;
  });
  const moved = (): Promise<unknown> => page.evaluate(() => Promise.all(document.querySelector('.nk-sel__pop')!.getAnimations().map(({ finished }) => finished)).then(() => undefined));
  for (const [name, away] of [['Size', -4], ['At the bottom', 4]] as const) {
    await field(name).click();
    expect(await now()).toEqual([away, 0]);
    await page.clock.runFor(50);
    await moved();
    expect(await now()).toEqual([0, 1]);
    await page.keyboard.press('Escape');
    expect(await lists()).toBe(0);
    await moved();
    expect(await now()).toEqual([away, 0]);
    await page.clock.runFor(200);
    expect(await now()).toBeUndefined();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
});
