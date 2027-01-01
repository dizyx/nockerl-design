// Real-browser checks for NockerlSearchField: heights, shapes, native search chrome suppression, clear focus & touch size, Escape inside a window, and phone font size.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { heard: () => string[] };

beforeAll(async () => void ({ page, close } = await open('search-field.tsx', [], { viewport: { width: 900, height: 640 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.reload();
  await page.waitForSelector('#md-wrap');
});

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());

/** How much room a finger has for a control via elementFromPoint from its center. */
const hitRoom = (selector: string): Promise<[number, number]> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel)!;
    const { left, top, width, height } = el.getBoundingClientRect();
    const isHit = (x: number, y: number): boolean => el.contains(document.elementFromPoint(x, y));
    const [cx, cy] = [Math.round(left + width / 2), Math.round(top + height / 2)];
    const count = (at: (d: number) => boolean): number => Array.from({ length: 120 }, (_, i) => i - 60).filter(at).length;
    return [count((d) => isHit(cx + d, cy)), count((d) => isHit(cx, cy + d))];
  }, selector);

test('md is 44 high, sm is 36 high, control has 12 radius, and pill is a full stadium', async () => {
  const metrics = await page.evaluate(() => {
    const of = (sel: string) => {
      const well = document.querySelector(`${sel} .nk-well`)!;
      const { height } = well.getBoundingClientRect();
      return { height: Math.round(height), radius: Number.parseFloat(getComputedStyle(well).borderTopLeftRadius) };
    };
    return { md: of('#md-wrap'), sm: of('#sm-wrap'), pill: of('#pill-wrap') };
  });
  expect(metrics.md).toEqual({ height: 44, radius: 12 });
  expect(metrics.sm).toEqual({ height: 36, radius: 12 });
  expect(metrics.pill.height).toBe(44);
  expect(metrics.pill.radius).toBeGreaterThanOrEqual(999);
});

test('browser native search appearance and cancel button never show up', async () => {
  const input = page.getByRole('searchbox', { name: 'Toolbar search' });
  await input.click();
  const styles = await page.evaluate(() => {
    const el = document.querySelector('#pill-wrap input[type=search]')!;
    const cs = getComputedStyle(el);
    const rules = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules].map((r) => r.cssText))
      .filter((t) => t.includes('webkit-search-cancel-button') || t.includes('ms-clear'));
    return { appearance: cs.appearance, borderRadius: cs.borderRadius, hasCancelRule: rules.some((r) => r.includes('display: none')) };
  });
  expect(styles).toEqual({ appearance: 'none', borderRadius: '0px', hasCancelRule: true });

  // Visually confirm no native clear glyph is painted at the right edge of the <input> itself
  // (our own NockerlIconButton sits outside the <input>, in .nk-sf__trail).
  const box = (await input.boundingBox())!;
  const clip = { x: box.x + box.width - 20, y: box.y + 4, width: 18, height: box.height - 8 };
  const shot = await page.screenshot({ clip });
  // Compare against the same strip when the input is cleared: native cancel button only appears on non-empty inputs.
  await page.locator('#pill-wrap button[aria-label="Clear search"]').click();
  await input.click();
  const emptyShot = await page.screenshot({ clip });
  expect(Buffer.compare(shot, emptyShot)).toBe(0);
});

test('clear button has at least 44px touch room, empties the field, and keeps focus inside; Enter submits', async () => {
  const input = page.getByRole('searchbox', { name: 'Search garden' });
  await input.click();
  await page.keyboard.type('rain');
  await page.keyboard.press('Enter');
  expect(await heard()).toEqual(['search:rain']);

  const [wide, high] = await hitRoom('#md-wrap button[aria-label="Clear search"]');
  expect(wide).toBeGreaterThanOrEqual(44);
  expect(high).toBeGreaterThanOrEqual(44);

  await page.locator('#md-wrap button[aria-label="Clear search"]').click();
  expect(await input.inputValue()).toBe('');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Search garden');
});

test('Escape clears text without closing an enclosing NockerlWindow, and Escape on empty closes the window', async () => {
  await page.click('#open-win');
  await page.waitForSelector('[role=dialog][data-shown=true]');
  const winInput = page.getByRole('searchbox', { name: 'Window search' });
  await winInput.click();
  await page.keyboard.type('alpine');
  expect(await winInput.inputValue()).toBe('alpine');

  // First Escape clears the field and keeps the window open.
  await page.keyboard.press('Escape');
  expect([await winInput.inputValue(), await page.locator('[role=dialog][data-shown=true]').count()]).toEqual(['', 1]);
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Window search');

  // Second Escape on empty field closes the window.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await page.locator('[role=dialog]').count()).toBe(0);
});

test('on a touch phone, letters in both md and sm search fields are at least 16px', async () => {
  const mobile = await open('search-field.tsx', [], { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const sizes = await mobile.page.evaluate(() => [
      Number.parseFloat(getComputedStyle(document.querySelector('#md-wrap input')!).fontSize),
      Number.parseFloat(getComputedStyle(document.querySelector('#sm-wrap input')!).fontSize),
    ]);
    expect(sizes[0]).toBeGreaterThanOrEqual(16);
    expect(sizes[1]).toBeGreaterThanOrEqual(16);
  } finally {
    await mobile.close();
  }
});
