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
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.evaluate((field) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true })));
  expect(await asked()).toEqual([]);
});
