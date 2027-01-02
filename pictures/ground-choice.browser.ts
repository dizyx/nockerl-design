// Real-browser verification for NockerlGroundChoice:
// - @container switches stacked vs side-by-side layout based on its own width, not the window width
// - chosen strip opens wider / taller and turns its name cyan
// - keyboard navigation (Tab, Arrow keys, Home, End) moves selection and focus
// - :focus-visible renders a visible ring on an unselected strip inside clip-path
// - that ring moves neither the name nor the ground
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: (() => Promise<void>) | undefined;

beforeAll(async () => {
  ({ page, close } = await open('ground-choice.tsx', ['--disable-3d-apis'], {
    viewport: { width: 1000, height: 900 },
    reducedMotion: 'reduce',
  }));
}, 30_000);

afterAll(() => close?.());

const mountInBrowser = (boxWidth: number, controlled = true): Promise<void> =>
  page.evaluate(
    ([w, c]) => (globalThis as unknown as { mountChoice: (boxWidth: number, controlled: boolean) => void }).mountChoice(w, c),
    [boxWidth, controlled] as const,
  );

test('switches between stacked and row layouts by its own width (@container), even in a 1000px window', async () => {
  // 420px outer box (388px inner < 560px) inside a 1000px window must stack vertically.
  await mountInBrowser(420, true);
  const narrow = await page.evaluate(() => {
    const strips = document.querySelector<HTMLElement>('.nk-gc__strips')!;
    const items = [...document.querySelectorAll<HTMLElement>('.nk-gc__strip')];
    const r0 = items[0]!.getBoundingClientRect();
    const r1 = items[1]!.getBoundingClientRect();
    const name0 = getComputedStyle(items[0]!.querySelector('.nk-gc__name')!).transform;
    const name1 = getComputedStyle(items[1]!.querySelector('.nk-gc__name')!).transform;
    return {
      direction: getComputedStyle(strips).flexDirection,
      chosenHeight: r0.height,
      otherHeight: r1.height,
      stackedBelow: r1.top > r0.top,
      chosenTransform: name0,
      otherTransform: name1,
    };
  });
  expect(narrow.direction).toBe('column');
  expect(narrow.stackedBelow).toBe(true);
  expect(narrow.chosenHeight).toBeGreaterThan(narrow.otherHeight + 80);
  expect(narrow.chosenTransform).toBe('none');
  expect(narrow.otherTransform).not.toBe('none');

  // 740px outer box (708px inner >= 560px) switches to horizontal strips with rotated unchosen labels.
  await mountInBrowser(740, true);
  const wide = await page.evaluate(() => {
    const strips = document.querySelector<HTMLElement>('.nk-gc__strips')!;
    const items = [...document.querySelectorAll<HTMLElement>('.nk-gc__strip')];
    const r0 = items[0]!.getBoundingClientRect();
    const r1 = items[1]!.getBoundingClientRect();
    const name0 = getComputedStyle(items[0]!.querySelector('.nk-gc__name')!).transform;
    const name1 = getComputedStyle(items[1]!.querySelector('.nk-gc__name')!).transform;
    return {
      direction: getComputedStyle(strips).flexDirection,
      chosenWidth: r0.width,
      otherWidth: r1.width,
      sideBySide: r1.left > r0.left,
      chosenTransform: name0,
      otherTransform: name1,
    };
  });
  expect(wide.direction).toBe('row');
  expect(wide.sideBySide).toBe(true);
  expect(wide.chosenWidth).toBeGreaterThan(wide.otherWidth * 1.8);
  expect(wide.chosenTransform).toBe('none');
  expect(wide.otherTransform).not.toBe('none');
});

test('keyboard arrows, Home, and End navigate strips, and :focus-visible paints a clear ring on an unselected strip', async () => {
  await mountInBrowser(740, true);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  const afterKeys = await page.evaluate(() => ({
    checked: document.querySelector('.nk-gc__strip[aria-checked="true"] .nk-gc__name')?.textContent,
    focused: document.activeElement?.textContent,
    focusVisible: document.activeElement?.matches(':focus-visible') ?? false,
  }));
  expect(afterKeys).toEqual({ checked: 'Ribbons', focused: 'Ribbons', focusVisible: true });

  // With a fixed value, moving focus to an unselected strip triggers :focus-visible and paints the inset cyan ring.
  await mountInBrowser(740, false);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  const unselectedFocus = await page.evaluate(() => {
    const strip = document.activeElement as HTMLElement;
    const inner = strip.querySelector<HTMLElement>('.nk-gc__in')!;
    const stripRect = strip.getBoundingClientRect();
    const innerRect = inner.getBoundingClientRect();
    return {
      text: strip.textContent,
      checked: strip.getAttribute('aria-checked'),
      focusVisible: strip.matches(':focus-visible'),
      ringTop: innerRect.top - stripRect.top,
      ringLeft: innerRect.left - stripRect.left,
      bg: getComputedStyle(strip).backgroundColor,
      beforeContent: getComputedStyle(strip, '::before').content,
    };
  });
  expect(unselectedFocus.text).toBe('Folded paper');
  expect(unselectedFocus.checked).toBe('false');
  expect(unselectedFocus.focusVisible).toBe(true);
  expect(unselectedFocus.ringTop).toBeGreaterThanOrEqual(3);
  expect(unselectedFocus.ringLeft).toBeGreaterThanOrEqual(3);
  expect(unselectedFocus.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(unselectedFocus.beforeContent).not.toBe('none');
});

test.each([420, 740])('the focus ring moves neither the name nor the ground, in a box of %d', async (width) => {
  await mountInBrowser(width, false);
  const places = (): Promise<number[][]> =>
    page.evaluate(() =>
      [...document.querySelectorAll('.nk-gc__strip')].slice(0, 2).map((strip) =>
        [...strip.querySelectorAll('.nk-gc__name, .nk-gc__behind')].flatMap((one) => {
          const { left, top } = one.getBoundingClientRect();
          return [left, top].map((n) => Math.round(n * 10) / 10);
        }),
      ),
    );
  const before = await places();
  // First the chosen one has the focus, and then the one beside it. A key comes first, because only a focus from the keyboard gets the ring.
  await page.keyboard.press('Tab');
  await page.locator('.nk-gc__strip[aria-checked="true"]').focus();
  for (const key of ['Shift', 'ArrowRight']) {
    await page.keyboard.press(key);
    expect(await page.evaluate(() => document.activeElement?.matches('.nk-gc__strip:focus-visible') ?? false)).toBe(true);
    expect(await places()).toEqual(before);
  }
});

test('from 560 to 637 the open strip stays at least 230 wide so Folded paper clears the slanted cut, and from 640 on keeps the 2.7 share', async () => {
  const measureAt = async (boxWidth: number) => {
    // GroundChoice is inside a surface with 16px padding + 1px border on each side (34px total).
    await mountInBrowser(boxWidth + 34, true);
    // Select Folded paper (second strip).
    await page.locator('.nk-gc__strip').nth(1).click();
    return page.evaluate(() => {
      const strip = document.querySelector<HTMLElement>('.nk-gc__strip[aria-checked="true"]')!;
      const closed = document.querySelector<HTMLElement>('.nk-gc__strip:not([aria-checked="true"])')!;
      const name = strip.querySelector<HTMLElement>('.nk-gc__name')!;
      const r = strip.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(name);
      const t = range.getBoundingClientRect();
      const cut = 30;
      const base = r.bottom - t.bottom + 9;
      const rightEdge = r.right - cut * (1 - base / r.height);
      return {
        openWidth: r.width,
        closedWidth: closed.getBoundingClientRect().width,
        rightClearance: rightEdge - t.right,
      };
    });
  };

  for (const w of [560, 568, 600]) {
    const m = await measureAt(w);
    expect(m.openWidth).toBeGreaterThanOrEqual(229.5);
    expect(m.openWidth).toBeLessThanOrEqual(230.5);
    expect(m.rightClearance).toBeGreaterThan(10);
  }

  for (const w of [640, 720]) {
    const m = await measureAt(w);
    const expected = ((w + 7 * 27) * 2.7) / 9.7;
    expect(Math.abs(m.openWidth - expected)).toBeLessThan(0.6);
    expect(m.rightClearance).toBeGreaterThan(15);
  }
});

test('in row mode with :focus-visible, the ground canvas still reaches the bottom of the inner clip on both chosen and unchosen strips', async () => {
  await mountInBrowser(560 + 34, false);
  await page.keyboard.press('Tab');
  await page.locator('.nk-gc__strip[aria-checked="true"]').focus();

  for (const key of ['Shift', 'ArrowRight']) {
    await page.keyboard.press(key);
    const gap = await page.evaluate(() => {
      const strip = document.activeElement as HTMLElement;
      const inner = strip.querySelector<HTMLElement>('.nk-gc__in')!;
      const behind = strip.querySelector<HTMLElement>('.nk-gc__behind')!;
      return inner.getBoundingClientRect().bottom - behind.getBoundingClientRect().bottom;
    });
    expect(gap).toBeLessThanOrEqual(0.5);
  }
});
