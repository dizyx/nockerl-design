// What only a browser can tell about a dialog, a drawer and a sheet above the page: they look as in a stage, the page behind them is not
// there, Escape does one thing at a time, and the focus finds its way back. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { show: (what: string, inStage?: boolean) => void; heard: () => string[]; addField: () => void };

beforeAll(async () => void ({ page, close } = await open('above-dialog.tsx', [], { viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.reload();
  await page.waitForSelector('#opener');
});

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
const focused = (): Promise<string> => page.evaluate(() => document.activeElement!.getAttribute('name') || document.activeElement!.id || document.activeElement!.textContent);
const titles = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.nk-above:not([inert]) h2')].map((title) => title.textContent!));
const arrived = (title: string): Promise<unknown> => page.waitForFunction((one) => [...document.querySelectorAll('[role=dialog][data-shown=true] h2')].some((h) => h.textContent === one), title);
/** Shows one of the parts that are open from the beginning. */
async function show(what: string, inStage = false): Promise<void> {
  await page.evaluate(([name, staged]) => (globalThis as unknown as OnPage).show(name as string, staged as boolean), [what, inStage] as const);
  await page.waitForSelector('[role=dialog][data-shown=true]');
}
/** Every button and field that a screen reader finds. Only Chromium can be asked for that. */
async function found(): Promise<string[]> {
  const chrome = await page.context().newCDPSession(page);
  const { nodes } = await chrome.send('Accessibility.getFullAXTree');
  await chrome.detach();
  return nodes.filter((node) => !node.ignored && ['button', 'textbox'].includes(String(node.role?.value))).map((node) => String(node.name?.value));
}
/** Clicks on the button of the page that opens the dialog in the row. */
async function openRow(): Promise<void> {
  await page.click('#opener');
  await arrived('In a row');
}

test('a dialog, a drawer and a sheet look as in a stage that is as large as the window', async () => {
  const wrong: string[] = [];
  for (const theme of ['dark', 'light'])
    for (const what of ['dialog', 'left', 'right', 'sheet']) {
      const [staged, above] = await Promise.resolve().then(async () => {
        const pictures: PNG[] = [];
        for (const inStage of [true, false]) {
          await page.reload();
          await page.evaluate((one) => { document.documentElement.dataset['theme'] = one; }, theme);
          await show(what, inStage);
          pictures.push(PNG.sync.read(await page.screenshot({ animations: 'disabled' })));
        }
        return pictures as [PNG, PNG];
      });
      const { changed } = compare(staged, above);
      if (changed > 20) wrong.push(`${what} ${theme}: ${changed}`);
    }
  expect(wrong).toEqual([]);
}, 60_000);

test('it lies above everything, whatever the box around it does, and a click in it does not reach the row', async () => {
  await openRow();
  const card = await page.evaluate(() => { const { x, y, width, right, bottom } = document.querySelector('[role=dialog]')!.getBoundingClientRect(); return { x, y, width, right, bottom, transform: getComputedStyle(document.querySelector('#words')!).textTransform }; });
  expect(card).toMatchObject({ x: 320, width: 360, right: 680, transform: 'none' });
  expect(Math.abs(card.y - (700 - card.bottom))).toBeLessThanOrEqual(1);
  await page.click('#words');
  expect(await heard()).toEqual([]);
});

test('behind it, the page is not there: no click, no focus, no Tab, and nobody finds it with a screen reader', async () => {
  const isChromium = page.context().browser()!.browserType().name() === 'chromium';
  if (isChromium) expect(await found()).toEqual(['Open', 'Below', 'Copy', 'A field of the page']);
  await openRow();
  if (isChromium) expect((await found()).sort()).toEqual(['Cancel', 'Change the name', 'Close', 'Copy', 'Dismiss', 'Save']);
  expect(await page.evaluate(() => ['#opener', '#below', '[name=page-field]'].map((one) => !!document.querySelector(one)!.closest('[inert]')))).toEqual([true, true, true]);
  // The page may not take the focus either, as an app does when a reply is done.
  await page.evaluate(() => document.querySelector<HTMLElement>('[name=page-field]')!.focus());
  expect(await page.evaluate(() => !!document.activeElement!.closest('[role=dialog]'))).toBe(true);
  const reached = new Set<string>();
  for (let n = 0; n < 12; n++) { await page.keyboard.press('Tab'); reached.add(await page.evaluate(() => (document.activeElement!.closest('[role=dialog]') ? 'dialog' : document.activeElement!.id || 'page'))); }
  expect([...reached]).toEqual(['dialog']);
  // "Copied" is still read out.
  await page.locator('[role=dialog]').getByRole('button', { name: 'Copy' }).click();
  await page.waitForFunction(() => document.querySelector('#nockerl-announcements')?.textContent === 'Copied');
  expect(await page.evaluate(() => !!document.querySelector('#nockerl-announcements')!.closest('[inert]'))).toBe(false);

  await page.getByRole('button', { name: 'Save' }).click();
  expect(await page.evaluate(() => document.querySelectorAll('[inert]:not(.nk-above)').length)).toBe(0);
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  if (isChromium) expect(await found()).toEqual(['Open', 'Below', 'Copy', 'A field of the page']);
});

test('what somebody else has put into the page can be used, like the button of a password manager', async () => {
  // It stands in the <body> before the dialog opens, and comes up above it.
  await page.evaluate(() => {
    const button = Object.assign(document.createElement('button'), { id: 'password', textContent: 'Use a password', popover: 'manual', onclick: () => button.setAttribute('data-used', '') });
    document.body.append(button);
  });
  await openRow();
  await page.evaluate(() => document.querySelector<HTMLElement>('#password')!.showPopover());
  await page.click('#password');
  expect(await page.evaluate(() => [document.querySelector('#password')!.hasAttribute('data-used'), document.querySelectorAll('[role=dialog]').length])).toEqual([true, 1]);
  // The app itself is asleep as before.
  expect(await page.evaluate(() => ['#opener', '[name=page-field]'].map((one) => !!document.querySelector(one)!.closest('[inert]')))).toEqual([true, true]);
});

test('Escape does one thing at a time, first for whoever is inside, and the page never hears it', async () => {
  await openRow();
  await page.click('#edit');
  expect(await focused()).toBe('name');
  await page.keyboard.press('Escape'); // ends only the editing
  expect([await page.locator('#edit').count(), await titles()]).toEqual([1, ['In a row']]);
  await page.keyboard.press('Escape'); // the dialog asks first
  await arrived('Throw it away?');
  await page.keyboard.press('Escape'); // no
  await page.waitForFunction(() => document.querySelectorAll('[role=dialog]').length === 1);
  expect(await titles()).toEqual(['In a row']);
  // Held down, it only does the first of these.
  await page.keyboard.down('Escape');
  await arrived('Throw it away?');
  for (let n = 0; n < 5; n++) await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
  expect(await titles()).toEqual(['In a row', 'Throw it away?']);
  await page.getByRole('button', { name: 'Throw away' }).click();
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await heard()).toEqual([]);
  await page.keyboard.press('Escape');
  expect(await heard()).toEqual(['a library heard Escape', 'the page heard Escape']);
});

test('Escape also closes a dialog when the focus is nowhere', async () => {
  await show('dialog');
  expect(await focused()).not.toBe('first'); // it was open from the beginning, so it took no focus
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await heard()).toEqual([]);
});

test('a dialog that stays open keeps the page asleep', async () => {
  await show('stays');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Close' }).click();
  // The page was awake for a moment each time, because the app could have put the focus there.
  expect([await titles(), await page.evaluate(() => !!document.querySelector('#below')!.closest('[inert]'))]).toEqual([['It stays'], true]);
});

test('a click beside it closes it and presses nothing else, and the page can be used at once', async () => {
  const { x, y } = (await page.locator('#below').boundingBox())!;
  await page.evaluate(() => (globalThis as unknown as OnPage).show('high'));
  await arrived('New task');
  await page.mouse.click(x + 5, y + 5);
  expect([await heard(), await titles()]).toEqual([[], []]);
  // It is still on its way out, and does not catch clicks any more.
  await page.mouse.click(x + 5, y + 5);
  expect([await page.locator('[role=dialog]').count(), await heard()]).toEqual([1, ['below']]);
});

test('the focus goes in, and back to where it was, or stays where the app has put it', async () => {
  await page.focus('#opener');
  await page.keyboard.press('Enter');
  await arrived('In a row');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Save');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await focused()).toBe('opener');

  await page.evaluate(() => (globalThis as unknown as OnPage).show('high'));
  await arrived('New task');
  expect(await focused()).toBe('field-1');
  // The app puts the focus somewhere by itself, whichever way it closes.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await focused()).toBe('page-field');
  await page.focus('#opener');
  await page.evaluate(() => (globalThis as unknown as OnPage).show('high'));
  await arrived('New task');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await focused()).toBe('page-field');
});

test('a field that arrives on the page while a dialog is open sleeps, and the focus stays in the dialog', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).show('high'));
  await arrived('New task');
  expect(await focused()).toBe('field-1');
  // A field of the page, with `autoFocus`, written there while the dialog is open.
  await page.evaluate(() => (globalThis as unknown as OnPage).addField());
  await page.waitForSelector('[name=late-field]');
  expect(await focused()).toBe('field-1');
  await page.keyboard.type('a');
  expect(await heard()).toEqual(['typed in field-1']);
  await page.waitForFunction(() => !!document.querySelector('[name=late-field]')?.closest('[inert]'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  await page.evaluate(() => document.querySelector<HTMLElement>('[name=late-field]')!.focus());
  expect(await focused()).toBe('late-field');
});

test('one that is open from its first moment on takes the focus as well, but not when the page has just begun with it', async () => {
  await show('dialog');
  expect(await focused()).not.toBe('first');
  await page.reload();
  // From here on, the browser itself says whether somebody has clicked.
  await page.evaluate(() => Reflect.deleteProperty(navigator, 'userActivation'));
  await page.click('#below');
  await show('dialog');
  expect(await focused()).toBe('first');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await focused()).toBe('below');
});

test('one with twelve fields stays in the window: its middle scrolls, its head and its buttons stay', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).show('high'));
  await arrived('New task');
  const look = (): Promise<{ card: number[]; close: boolean; confirm: boolean; last: boolean; page: number }> => page.evaluate(() => {
    const seen = (one: Element): boolean => { const { x, y, width, height } = one.getBoundingClientRect(); const at = document.elementFromPoint(x + width / 2, y + height / 2); return !!at && one.contains(at); };
    const card = document.querySelector('[role=dialog]')!, { top, bottom } = card.getBoundingClientRect();
    return { card: [top, bottom], close: seen(card.querySelector('[aria-label=Close]')!), confirm: seen(card.querySelector('.nk-dlg-actions button:last-of-type')!), last: seen(document.querySelector('[name=field-12]')!), page: window.scrollY };
  });
  expect(await look()).toEqual({ card: [20, 680], close: true, confirm: true, last: false, page: 0 });
  await page.mouse.move(500, 400);
  for (let n = 0; n < 6; n++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(60); }
  expect(await look()).toEqual({ card: [20, 680], close: true, confirm: true, last: true, page: 0 });
});

test('the page holds still meanwhile, and does not move to the side', async () => {
  const at = (): Promise<number[]> => page.evaluate(() => [window.scrollY, document.getElementById('below')!.getBoundingClientRect().x, document.documentElement.clientWidth]);
  await page.mouse.move(700, 600);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(() => window.scrollY === 120);
  const before = await at();
  await show('dialog');
  await page.mouse.wheel(0, 300);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(250);
  expect(await at()).toEqual(before);
  await page.keyboard.press('Escape');
  await page.mouse.wheel(0, 80);
  await page.waitForFunction(() => window.scrollY === 200);
  expect(await page.evaluate(() => [document.body.style.overflow, document.documentElement.style.overflow, document.documentElement.style.scrollbarGutter])).toEqual(['', '', '']);
});
