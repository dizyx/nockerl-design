// What only a browser can tell about a dialog: what Enter does, depending on where the focus is. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
const asked = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as { asked: () => string[] }).asked());
beforeAll(async () => void ({ page, close } = await open('dialog.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => void (await asked()));

test('Enter on a button presses that button, once', async () => {
  for (const [name, answer] of [['Cancel', 'no'], ['Close', 'no'], ['Confirm', 'yes']] as const) {
    await page.getByRole('button', { name, exact: true }).press('Enter');
    expect([name, await asked()]).toEqual([name, [answer]]);
  }
});

test('Enter in a field says yes, and so does Enter after a click on the words', async () => {
  await page.getByRole('textbox', { name: 'Name' }).press('Enter');
  expect(await asked()).toEqual(['yes']);
  await page.getByRole('checkbox').press('Enter');
  expect(await asked()).toEqual(['yes']);
  await page.getByText('Some words.').click();
  await page.keyboard.press('Enter');
  expect(await asked()).toEqual(['yes']);
});

test('while it works, the focus stays in it, and when nothing has come of it, Enter tries once more', async () => {
  const works = (on: boolean): Promise<void> => page.evaluate((now) => (globalThis as unknown as { works: (on: boolean) => void }).works(now), on);
  const inside = (): Promise<string | null> => page.evaluate(async () => {
    // A browser takes the focus from a button that is off a moment later.
    for (let i = 0; i < 3; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
    return document.activeElement!.closest('[role=dialog]') && (document.activeElement!.getAttribute('role') ?? document.activeElement!.textContent);
  });
  await page.getByRole('button', { name: 'Confirm', exact: true }).press('Enter');
  await works(true);
  expect(await inside()).toBe('dialog');
  // Nothing in the picture says that the focus is there.
  expect(await page.getByRole('dialog').evaluate((dialog) => getComputedStyle(dialog).outlineStyle)).toBe('none');
  await page.keyboard.press('Enter');
  await works(false);
  expect(await inside()).toContain('Confirm');
  await page.keyboard.press('Enter');
  expect(await asked()).toEqual(['yes', 'yes']);
  // Whoever has gone on to another place meanwhile stays there.
  await works(true);
  await page.getByRole('textbox', { name: 'Name' }).focus();
  await works(false);
  expect(await page.evaluate(() => document.activeElement!.tagName)).toBe('INPUT');
});

test('Enter opens a list and takes an entry', async () => {
  const model = page.getByRole('combobox', { name: 'Model' });
  await model.press('Enter');
  expect(await page.getByRole('option', { name: 'Small' }).count()).toBe(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect(await model.textContent()).toContain('Small');
  expect(await asked()).toEqual([]);
});

test('Enter breaks a line in a large field, and only ends a word that is still being put together', async () => {
  const note = page.getByRole('textbox', { name: 'Note' });
  await note.press('Enter');
  await page.waitForFunction(() => document.querySelector('textarea')!.value === '\n');
  expect(await asked()).toEqual([]);
  // With a second key it says yes from there, too.
  await note.press('Control+Enter');
  expect(await asked()).toEqual(['yes']);
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.evaluate((field) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true })));
  expect(await asked()).toEqual([]);
});
