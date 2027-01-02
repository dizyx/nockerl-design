// What only a browser can tell about pictures in a reply: the four sizes, explicit width/height attributes,
// no left-to-middle jump while streaming, native img under the pointer, block spacing in one paragraph,
// inline badges, links, broken pictures, and opening and closing by mouse, finger and keyboard. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

beforeAll(async () => {
  ({ page, close } = await open('prose-picture.tsx', [], { viewport: { width: 1280, height: 800 }, hasTouch: true }));
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => scrollTo(0, 0));
});
afterEach(async () => {
  await page.clock.resume();
  await page.mouse.move(1, 1);
});

const call = <T extends unknown[]>(name: string, ...args: T): Promise<void> =>
  page.evaluate(([fn, params]) => (globalThis as unknown as Record<string, (...a: unknown[]) => Promise<void>>)[fn!]!(...params), [name, args] as const);

const boxOf = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
const large = (): Promise<number> => page.locator('.nk-view').count();
const flying = (): Promise<{ x: number; y: number; width: number; height: number }> =>
  page.evaluate(() => {
    const one = document.querySelector<HTMLElement>('.nk-view__photo:not([aria-hidden])')!;
    const { x, y, width, height } = one.getBoundingClientRect();
    return { x, y, width, height };
  });

const touch = (type: string, [x, y]: [number, number], finger = 90): Promise<void> =>
  page.evaluate(
    ([name, left, top, id]) => {
      const target = name === 'pointerdown' ? document.elementFromPoint(left, top)! : document.querySelector('.nk-view')!;
      target.dispatchEvent(
        new PointerEvent(name, {
          pointerId: id,
          pointerType: 'touch',
          isPrimary: id === 90,
          bubbles: true,
          button: name === 'pointermove' ? -1 : 0,
          buttons: name === 'pointerup' ? 0 : 1,
          clientX: left,
          clientY: top,
        }),
      );
    },
    [type, x, y, finger] as const,
  );

async function swipe(from: [number, number], to: [number, number], steps = 6): Promise<void> {
  await touch('pointerdown', from);
  for (let i = 1; i <= steps; i++) await touch('pointermove', [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
  await touch('pointerup', to);
}

test('the four sizes: phone at 1280x800 and 443x970, small keeps its size, wide fills the text, and page has no limit', async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await call('showOne', 'phone', 'compact');
  const desktop = await boxOf('.nk-prose img');
  const prose = await boxOf('.nk-prose');
  expect([Math.round(desktop.width), Math.round(desktop.height)]).toEqual([256, 560]);
  // Centered in its line.
  expect(Math.abs(desktop.x - prose.x - (prose.x + prose.width - (desktop.x + desktop.width)))).toBeLessThan(1.5);

  // Plain img without NockerlProsePicture gets the same limit.
  await call('showOne', 'plain', 'compact');
  const plain = await boxOf('.nk-prose img');
  expect([Math.round(plain.width), Math.round(plain.height)]).toEqual([256, 560]);

  await page.setViewportSize({ width: 443, height: 970 });
  await call('showOne', 'phone', 'compact');
  const phone = await boxOf('.nk-prose img');
  expect([Math.round(phone.width), Math.round(phone.height)]).toEqual([310, 679]);

  await page.setViewportSize({ width: 1280, height: 800 });
  await call('showOne', 'small', 'compact');
  const small = await boxOf('.nk-prose img');
  expect([Math.round(small.width), Math.round(small.height)]).toEqual([300, 200]);

  await call('showOne', 'wide', 'compact');
  const wide = await boxOf('.nk-prose img');
  const textBox = await boxOf('.nk-prose');
  expect(Math.abs(wide.width - textBox.width)).toBeLessThan(1);
  expect(Math.round(wide.height)).toBe(Math.round((textBox.width * 900) / 1600));

  // Page density stays uncapped.
  await call('showOne', 'phone', 'page');
  const onPage = await boxOf('.nk-prose img');
  expect(onPage.height).toBeGreaterThan(1000);
});

test('width attribute stays respected in all densities, and button and corners match the visible image', async () => {
  // 600 x 400 logo with width="120" stays 120 x 80 in compact, comfortable and page, plain and as NockerlProsePicture.
  for (const density of ['compact', 'comfortable', 'page'] as const) {
    for (const plain of [true, false]) {
      await call('showSized', 'logo', density, plain, 120);
      const img = await boxOf('.nk-prose img');
      expect([Math.round(img.width), Math.round(img.height)], `${density} plain=${plain}`).toEqual([120, 80]);
      if (!plain) {
        const hit = await boxOf('.nk-prose-pic__hit');
        expect([Math.round(hit.width), Math.round(hit.height)], `${density} hit`).toEqual([120, 80]);
      }
    }
  }

  // Phone 1163 x 2546 with width="300": 256 x 560 at 1280x800 (height cap wins), 300 x 657 at 443x970 (width cap wins).
  await page.setViewportSize({ width: 1280, height: 800 });
  await call('showSized', 'phone', 'compact', false, 300);
  let [img, hit] = await Promise.all([boxOf('.nk-prose img'), boxOf('.nk-prose-pic__hit')]);
  expect([Math.round(img.width), Math.round(img.height), Math.round(hit.width), Math.round(hit.height)]).toEqual([256, 560, 256, 560]);

  await page.setViewportSize({ width: 443, height: 970 });
  await call('showSized', 'phone', 'compact', false, 300);
  [img, hit] = await Promise.all([boxOf('.nk-prose img'), boxOf('.nk-prose-pic__hit')]);
  expect([Math.round(img.width), Math.round(img.height), Math.round(hit.width), Math.round(hit.height)]).toEqual([300, 657, 300, 657]);

  // Phone 1163 x 2546 with width="1163" height="2546": 256 x 560 at 1280x800, 310 x 679 at 443x970.
  await page.setViewportSize({ width: 1280, height: 800 });
  await call('showSized', 'phone', 'compact', false, 1163, 2546);
  [img, hit] = await Promise.all([boxOf('.nk-prose img'), boxOf('.nk-prose-pic__hit')]);
  expect([Math.round(img.width), Math.round(img.height), Math.round(hit.width), Math.round(hit.height)]).toEqual([256, 560, 256, 560]);

  await page.setViewportSize({ width: 443, height: 970 });
  await call('showSized', 'phone', 'compact', false, 1163, 2546);
  [img, hit] = await Promise.all([boxOf('.nk-prose img'), boxOf('.nk-prose-pic__hit')]);
  expect([Math.round(img.width), Math.round(img.height), Math.round(hit.width), Math.round(hit.height)]).toEqual([310, 679, 310, 679]);
});

test('a half-sent PNG on its own line is centered from the first frame and sized before load finishes', async () => {
  const png = new PNG({ width: 1163, height: 2546 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 24;
    png.data[i + 1] = 27;
    png.data[i + 2] = 32;
    png.data[i + 3] = 255;
  }
  const bytes = PNG.sync.write(png);
  const split = Math.floor(bytes.length / 2);

  let release = (): void => {};
  const gate = new Promise<void>((done) => {
    release = done;
  });
  let halfSent = (): void => {};
  const sentHalf = new Promise<void>((done) => {
    halfSent = done;
  });

  const server = Bun.serve({
    port: 0,
    fetch() {
      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(bytes.subarray(0, split));
          halfSent();
          await gate;
          controller.enqueue(bytes.subarray(split));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { 'content-type': 'image/png', 'cache-control': 'no-store' },
      });
    },
  });

  try {
    // Watch every animation frame while loading to confirm the picture never stands at the left.
    await page.evaluate(() => {
      const w = globalThis as unknown as { leftFrames: number; stopWatch?: () => void };
      w.leftFrames = 0;
      let alive = true;
      w.stopWatch = () => {
        alive = false;
      };
      const tick = (): void => {
        const img = document.querySelector<HTMLImageElement>('.nk-prose img');
        const prose = document.querySelector<HTMLElement>('.nk-prose');
        if (img && prose) {
          const r = img.getBoundingClientRect();
          const p = prose.getBoundingClientRect();
          if (r.width > 0 && Math.abs(r.x - p.x - (p.x + p.width - (r.x + r.width))) > 2) w.leftFrames++;
        }
        if (alive) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await call('showStreaming', `${server.url.href}half.png`, false);
    await sentHalf;
    // Wait until the browser has decoded the PNG header and watchSizes has picked up the size, while still incomplete.
    await page.waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>('.nk-prose img');
      return !!img && img.naturalWidth === 1163 && img.naturalHeight === 2546 && document.querySelector('.nk-prose-pic__hit') !== null;
    });
    const mid = await page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>('.nk-prose img')!;
      const prose = document.querySelector<HTMLElement>('.nk-prose')!;
      const r = img.getBoundingClientRect();
      const p = prose.getBoundingClientRect();
      return {
        complete: img.complete,
        width: Math.round(r.width),
        height: Math.round(r.height),
        centered: Math.abs(r.x - p.x - (p.x + p.width - (r.x + r.width))) < 1.5,
      };
    });
    expect(mid).toEqual({ complete: false, width: 256, height: 560, centered: true });

    release();
    await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.nk-prose img')!.complete);
    const leftFrames = await page.evaluate(() => {
      const w = globalThis as unknown as { leftFrames: number; stopWatch?: () => void };
      w.stopWatch?.();
      return w.leftFrames;
    });
    expect(leftFrames).toBe(0);
  } finally {
    release();
    server.stop(true);
  }
});

test('words and a picture in one paragraph put the picture on its own centered line with the block gap', async () => {
  for (const [density, gap] of [['compact', 12], ['comfortable', 16]] as const) {
    for (const withBreaks of [false, true]) {
      await call('showOneParagraph', withBreaks, density);
      const [before, pic, after, prose] = await Promise.all([
        boxOf('[data-before]'),
        boxOf('.nk-prose img'),
        boxOf('[data-after]'),
        boxOf('.nk-prose'),
      ]);
      // On a line of its own, in the middle.
      expect(pic.y, `${density} breaks=${withBreaks}`).toBeGreaterThan(before.y + before.height);
      expect(after.y, `${density} breaks=${withBreaks}`).toBeGreaterThan(pic.y + pic.height);
      expect(Math.abs(pic.x - prose.x - (prose.x + prose.width - (pic.x + pic.width))), `${density}`).toBeLessThan(1.5);
      // Distance above and below matches block gap (spans sit inside the 20/26px line boxes).
      const { line } = await page.evaluate(() => ({ line: parseFloat(getComputedStyle(document.querySelector('.nk-prose p')!).lineHeight) }));
      const above = Math.round(pic.y - (before.y - (line - before.height) / 2 + line));
      const below = Math.round(after.y - (line - after.height) / 2 - (pic.y + pic.height));
      expect([above, below], `${density} breaks=${withBreaks}`).toEqual([gap, gap]);
    }
  }
});

test('a badge not higher than 32 stays inline in its sentence and is not a button', async () => {
  await call('showBadge');
  const { height, buttons } = await page.evaluate(() => ({
    height: Math.round(document.querySelector('.nk-prose p')!.getBoundingClientRect().height),
    buttons: document.querySelectorAll('.nk-prose button').length,
  }));
  // 32px sign makes the single line 32px high, not three separate lines.
  expect([height <= 36, buttons]).toEqual([true, 0]);
});

test('a picture in a table cell stays at the left', async () => {
  await call('showTableCell');
  const [cell, pic] = await Promise.all([boxOf('.nk-prose td'), boxOf('.nk-prose td img')]);
  // 12px left cell padding.
  expect(Math.round(pic.x - cell.x)).toBe(12);
});

test('in a link it stays a link, and one that does not arrive opens nothing', async () => {
  await page.route('**/broken-prose.png', (route) => route.abort());
  await call('showLinkAndBroken', '/broken-prose.png');
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll<HTMLImageElement>('.nk-prose img')];
    return imgs.length === 2 && imgs.every((one) => one.complete);
  });
  expect(await page.locator('.nk-prose button').count()).toBe(0);
  await page.locator('#pic-link img').click();
  expect([await large(), await page.evaluate(() => location.hash)]).toEqual([0, '#linked']);
  await page.locator('img[alt="Missing picture"]').click();
  expect(await large()).toBe(0);
});

test('the img lies under the pointer for native menus, and mouse, finger and keyboard open and close it', async () => {
  await call('showOne', 'phone', 'compact');
  const btn = page.getByRole('button', { name: 'Garden screen' });
  const place = await boxOf('.nk-prose img');
  const midX = place.x + place.width / 2;
  const midY = place.y + place.height / 2;

  // What lies under the mouse in the middle is the img itself, not the button.
  const tagUnderMouse = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [midX, midY] as const);
  expect(tagUnderMouse).toBe('IMG');

  // Animated growth out of its place and back to its place, opened by clicking the img middle.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await page.mouse.click(midX, midY);
  const first = await flying();
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(first[side] - place[side]), side).toBeLessThan(1);
  // Original place is hidden while large.
  expect(await page.locator('.nk-prose-pic img').evaluate((one) => getComputedStyle(one).visibility)).toBe('hidden');
  await page.clock.runFor(1500);
  expect(Math.round((await flying()).height)).toBe(800);
  // Close by cross button.
  await page.getByRole('button', { name: 'Close' }).click();
  const goes: Awaited<ReturnType<typeof flying>>[] = [];
  for (let i = 0; i < 60 && (await large()) > 0; i++) {
    goes.push(await flying());
    await page.clock.runFor(16);
  }
  const last = goes.at(-1)!;
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(last[side] - place[side]), side).toBeLessThan(3);
  expect([await large(), await page.locator('.nk-prose-pic img').evaluate((one) => getComputedStyle(one).visibility)]).toEqual([0, 'visible']);
  await page.clock.resume();
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // Keyboard Enter and Space open it; Escape closes and returns focus.
  for (const key of ['Enter', 'Space'] as const) {
    await btn.focus();
    await page.keyboard.press(key);
    expect(await large(), key).toBe(1);
    await page.keyboard.press('Escape');
    expect([await large(), await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))], key).toEqual([0, 'Garden screen']);
  }

  // Finger tap opens it; pull down closes it.
  await page.touchscreen.tap(midX, midY);
  expect(await large()).toBe(1);
  await swipe([640, 300], [650, 560]);
  expect(await large()).toBe(0);
});

test('two pictures in one text belong together in order, skipping badges, links and broken ones', async () => {
  await page.route('**/broken-two.png', (route) => route.abort());
  await call('showTwo', '/broken-two.png');
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.nk-prose img')].every((one) => one.complete));
  await page.locator('.nk-prose img[alt="First phone"]').click();
  expect(await page.locator('.nk-view__place span').innerText()).toBe('1 of 2');
  await page.keyboard.press('ArrowRight');
  expect(await page.locator('.nk-view__place span').innerText()).toBe('2 of 2');
  await page.keyboard.press('Escape');
  expect([await large(), await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))]).toEqual([0, 'Second wide']);
});
