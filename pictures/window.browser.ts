// What only a browser can tell about a window for a form: where it stands, where the keyboard begins, how somebody pulls it down, what scrolls in it, and its
// place above a keyboard on the screen. A sheet is pulled down in the same way. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('window.tsx', [], { hasTouch: true })));
afterAll(() => close());

type OnPage = { show: (what: object) => void; keyboard: (high: number, up?: number) => void; asked: () => string[] };
const asked = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).asked());
const keyboard = (high: number, up = 0): Promise<void> => page.evaluate(([one, by]) => (globalThis as unknown as OnPage).keyboard(one, by), [high, up] as const);
/** Nothing moves any more. */
const rests = (css = PANEL): Promise<void> =>
  page.evaluate(async (one) => {
    const look = (): string => {
      const box = document.querySelector(one)?.getBoundingClientRect();
      return JSON.stringify([box, document.querySelector('.nk-win__body')?.scrollTop]);
    };
    for (let still = 0, before = ''; still < 6; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  }, css);

const PANEL = '[role=dialog]';
const [GRIP, HEAD, BODY, FOOT] = ['.nk-win__grip', '.nk-win__head', '.nk-win__body', '.nk-win__foot'];
const PHONE = [443, 970] as const;

/** Closes what is open, and opens it anew. */
async function show(what: object, [width, height]: readonly [number, number]): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction((one) => !document.querySelector(one), PANEL);
  await page.setViewportSize({ width, height });
  await page.mouse.move(1, 1);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), what);
  await page.waitForSelector(`${PANEL}[data-shown=true]`);
  await rests();
  await asked();
}
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const boxOf = (css: string): Promise<Box> =>
  page.evaluate((one) => {
    const { left, right, top, bottom } = document.querySelector(one)!.getBoundingClientRect();
    return { left: Math.round(left), right: Math.round(right), top: Math.round(top), bottom: Math.round(bottom) };
  }, css);
const isThere = async (css = PANEL): Promise<boolean> => (await page.locator(css).count()) > 0;
/** Where the focus is: the name of a field, or what else has it. */
const focus = (): Promise<string | null> => page.evaluate(() => document.activeElement!.getAttribute('name') ?? document.activeElement!.getAttribute('role') ?? document.activeElement!.className);

/** Somebody takes it there, pulls it down slowly, and stops before he lets go. */
async function pull(css: string, far: number, { letsGo = true } = {}): Promise<void> {
  const { left, right, top, bottom } = await boxOf(css);
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + far, { steps: 4 });
  await page.waitForTimeout(100);
  if (letsGo) await page.mouse.up();
}
interface Throw {
  css: string;
  far: number;
  /** In so many thousandths of a second. */
  ms: number;
  /** On its way back he takes it again as soon as it has come so far, pulls it down by 20, and holds it. */
  takesItAt?: number;
}
/**
 * He pulls it down and lets go. His hand has a clock of its own, because a busy computer would slow down the one of the mouse. What comes back is where the
 * panel is in each picture after that, until it is gone or at rest.
 */
const throwDown = (what: Throw): Promise<number[]> =>
  page.evaluate(
    async ([{ css, far, ms, takesItAt }, all]) => {
      const [at, panel] = [document.querySelector(css)!, document.querySelector(all)!];
      let clock = performance.now();
      const send = (type: string, x: number, y: number): void => {
        const event = new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, button: 0, clientX: x, clientY: y });
        Object.defineProperty(event, 'timeStamp', { value: clock });
        at.dispatchEvent(event);
      };
      const { x, y, width, height } = at.getBoundingClientRect();
      const [middle, from] = [x + width / 2, y + height / 2];
      send('pointerdown', middle, from);
      for (const part of [0.25, 0.5, 0.75, 1]) {
        clock += ms / 4;
        send('pointermove', middle, from + far * part);
      }
      const tops = [panel.getBoundingClientRect().top];
      send('pointerup', middle, from + far);
      let isTaken = false;
      for (let still = 0; still < 20; ) {
        await new Promise((done) => requestAnimationFrame(done));
        if (!panel.isConnected) break;
        const { top } = panel.getBoundingClientRect();
        if (takesItAt !== undefined && !isTaken && top < tops[0]! - takesItAt) {
          isTaken = true;
          const again = at.getBoundingClientRect().top + 5;
          send('pointerdown', middle, again);
          clock += 1000;
          send('pointermove', middle, again + 20);
          tops.push(top);
          continue;
        }
        still = top === tops.at(-1) ? still + 1 : 0;
        tops.push(top);
      }
      if (isTaken) send('pointerup', middle, from);
      return tops;
    },
    [what, PANEL] as const,
  );

test('from 600 on it stands in the middle, with an x, and below that it comes from below, with a grip', async () => {
  const at = async (width: number, height: number, what = {}): Promise<Box> => {
    await show(what, [width, height]);
    return boxOf(PANEL);
  };
  const wide = await at(1280, 800);
  expect([wide.left, wide.right, Math.abs(wide.top + wide.bottom - 800) <= 1]).toEqual([384, 896, true]);
  expect([await page.locator('.nk-win__x').isVisible(), await page.locator(GRIP).isVisible()]).toEqual([true, false]);
  expect(await at(1280, 800, { size: 'lg' })).toMatchObject({ left: 256, right: 1024 });
  expect(await at(700, 800, { size: 'lg' })).toMatchObject({ left: 24, right: 676 });
  expect(await at(600, 800)).toMatchObject({ left: 44, right: 556 });
  expect(await at(599, 970, { size: 'lg' })).toMatchObject({ left: 0, right: 599, bottom: 970 });
  expect(await at(...PHONE)).toMatchObject({ left: 0, right: 443, bottom: 970 });
  expect([await page.locator('.nk-win__x').isVisible(), await page.locator(GRIP).isVisible()]).toEqual([false, true]);
});

test('one that has too much in it keeps some room around it, and its head and buttons stay', async () => {
  for (const [size, top, bottom] of [[[1280, 800], 24, 776], [PHONE, 48, 970]] as const) {
    await show({ steps: 14 }, size);
    expect(await boxOf(PANEL)).toMatchObject({ top, bottom });
    const lines = (): Promise<boolean[]> => page.evaluate(() => ['Top', 'Bottom'].map((edge) => !/, 0\)$/.test(getComputedStyle(document.querySelector('.nk-win__body')!)[`border${edge as 'Top'}Color`])));
    const before = [await boxOf(HEAD), await boxOf(FOOT)];
    const goTo = async (to: number): Promise<boolean[]> => {
      await page.locator(BODY).evaluate((body, down) => (body.scrollTop = down), to);
      await page.waitForTimeout(250);
      return lines();
    };
    expect([await goTo(0), await goTo(100), await goTo(9999)]).toEqual([[false, true], [true, true], [true, false]]);
    expect([await boxOf(HEAD), await boxOf(FOOT)]).toEqual(before);
    // What somebody comes to with the keyboard is in view.
    await page.locator(BODY).evaluate((body) => (body.scrollTop = 0));
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    const [field, body] = [await boxOf(':focus'), await boxOf(BODY)];
    expect([field.top >= body.top, field.bottom <= body.bottom]).toEqual([true, true]);
  }
});

test('it says that something is behind its buttons as soon as more has come', async () => {
  await show({}, PHONE);
  const isBehind = (): Promise<boolean> => page.locator(BODY).evaluate((body) => body.hasAttribute('data-below'));
  expect(await isBehind()).toBe(false);
  // The window grows, and then it has no more room to grow.
  for (const steps of [14, 16]) {
    await page.locator(BODY).evaluate((body) => (body.scrollTop = 9999));
    await rests();
    expect([steps, await isBehind()]).toEqual([steps, false]);
    await page.evaluate((more) => (globalThis as unknown as OnPage).show({ steps: more }), steps);
    await rests();
    expect([steps, await isBehind()]).toEqual([steps, true]);
  }
});

test('what somebody can do with it stands beside its title, and on a phone below one that needs the room', async () => {
  const LONG = 'The tomatoes in the greenhouse need a lot of water';
  const at = async (size: readonly [number, number], title: string): Promise<[Box, Box]> => {
    await show({ title, hasActions: true }, size);
    return [await boxOf('.nk-win__title'), await boxOf('.nk-win__actions')];
  };
  for (const [size, title] of [[PHONE, 'New task'], [[1280, 800], LONG], [[1280, 800], 'New task']] as const) {
    const [its, actions] = await at(size, title);
    expect([size[0], title, actions.top - its.top, actions.left - its.right]).toEqual([size[0], title, 0, 12]);
  }
  const [its, actions] = await at(PHONE, LONG);
  expect([actions.top - its.bottom, actions.left - its.left, its.right]).toEqual([8, 0, 419]);
});

test('the keyboard begins in the first field, and on a phone at the window itself', async () => {
  await show({}, [1280, 800]);
  expect(await focus()).toBe('name');
  await show({ words: 'Only words' }, [1280, 800]);
  // From here the arrows scroll it.
  expect(await focus()).toContain('nk-win__body');
  await show({}, PHONE);
  expect(await focus()).toBe('dialog');
});

test('Tab goes round in it, also without the x, which is not there on a phone', async () => {
  for (const inStage of [false, true]) {
    await show({ inStage }, PHONE);
    await page.locator('[name=name]').focus();
    await page.keyboard.press('Shift+Tab');
    expect([inStage, await page.evaluate(() => document.activeElement!.textContent)]).toEqual([inStage, expect.stringContaining('Create task')]);
    await page.keyboard.press('Tab');
    expect([inStage, await focus()]).toEqual([inStage, 'name']);
  }
});

test('every way out says so once, and it stays until the app closes it', async () => {
  const click = (name: string) => (): Promise<void> => page.getByRole('button', { name, exact: true }).click();
  const beside = (): Promise<void> => page.mouse.click(20, 20);
  const escape = (): Promise<void> => page.keyboard.press('Escape');
  const ways: [string, readonly [number, number], () => Promise<void>][] = [
    ['x', [1280, 800], click('Close')],
    ['Cancel', [1280, 800], click('Cancel')],
    ['Escape', [1280, 800], escape],
    ['beside it', [1280, 800], beside],
    ['Cancel', PHONE, click('Cancel')],
    ['Escape', PHONE, escape],
    ['beside it', PHONE, beside],
  ];
  for (const [name, size, leaves] of ways) {
    await show({ stays: true }, size);
    const before = await boxOf(PANEL);
    await leaves();
    await rests();
    expect([name, size[0], await asked(), await boxOf(PANEL)]).toEqual([name, size[0], ['no'], before]);
    await page.evaluate(() => (globalThis as unknown as OnPage).show({}));
    await leaves();
    await page.waitForFunction((one) => !document.querySelector(one), PANEL);
    expect([name, size[0], await asked()]).toEqual([name, size[0], ['no']]);
  }
});

test('when it becomes narrow while somebody types, it takes the other place, and every word stays', async () => {
  await show({}, [852, 883]);
  await page.keyboard.press('End');
  await page.keyboard.type(' at noon');
  await page.setViewportSize({ width: 443, height: 970 });
  await rests();
  expect(await boxOf(PANEL)).toMatchObject({ left: 0, right: 443, bottom: 970 });
  await page.keyboard.type(', twice');
  expect(await page.locator('[name=name]').inputValue()).toBe('Water the tomatoes at noon, twice');
  await page.setViewportSize({ width: 852, height: 883 });
  await rests();
  expect(await boxOf(PANEL)).toMatchObject({ left: 170, right: 682 });
  expect([await focus(), await asked()]).toEqual(['name', []]);
});

test('Enter says yes in a small field, and in a large one with a second key', async () => {
  await show({}, PHONE);
  // Nobody is in a field yet.
  await page.keyboard.press('Enter');
  expect(await asked()).toEqual([]);
  await page.locator('[name=name]').press('Enter');
  expect(await asked()).toEqual(['yes']);
  const text = page.locator(`${BODY} textarea`);
  const before = await text.inputValue();
  await text.press('Enter');
  expect([await asked(), (await text.inputValue()).length]).toEqual([[], before.length + 1]);
  for (const keys of ['Control+Enter', 'Meta+Enter']) {
    await text.press(keys);
    expect([keys, await asked()]).toEqual([keys, ['yes']]);
  }
  expect((await text.inputValue()).length).toBe(before.length + 1);
});

for (const [name, what, places] of [['window', {}, [GRIP, HEAD]], ['sheet', { isSheet: true }, ['.nk-bs-grip', '.nk-bs-head']]] as const) {
  test(`a ${name} from below goes down with the hand that pulls it, and back up when it was not far enough`, async () => {
    for (const place of places) {
      await show(what, PHONE);
      const { top } = await boxOf(PANEL);
      await pull(place, 60, { letsGo: false });
      // It has only begun to move when the hand had gone a little way.
      expect([place, (await boxOf(PANEL)).top - top]).toEqual([place, 52]);
      const { x, y } = await page.evaluate((one) => document.querySelector(one)!.getBoundingClientRect().toJSON() as { x: number; y: number }, place);
      await page.mouse.move(x + 200, y - 300, { steps: 3 });
      expect([place, (await boxOf(PANEL)).top - top]).toEqual([place, 0]);
      await page.mouse.up();
      await pull(place, 60);
      await rests();
      expect([place, await asked(), (await boxOf(PANEL)).top]).toEqual([place, [], top]);
    }
  });

  test(`pulled down far enough, or thrown, a ${name} closes, and goes on from where it is`, async () => {
    for (const place of places) {
      for (const [far, ms] of [[100, 2000], [40, 40]] as const) {
        await show(what, PHONE);
        const { top } = await boxOf(PANEL);
        const tops = await throwDown({ css: place, far, ms });
        expect([place, far, await asked(), Math.round(tops[0]! - top), tops.every((at, i) => at >= (tops[i - 1] ?? 0)), tops.at(-1)! > 900]).toEqual([place, far, ['no'], far - 8, true, true]);
        expect(await isThere()).toBe(false);
      }
      await show(what, PHONE);
      const { top } = await boxOf(PANEL);
      // Neither far nor quick.
      const tops = await throwDown({ css: place, far: 60, ms: 600 });
      expect([place, await asked(), Math.round(tops[0]! - top), tops.at(-1), tops.every((at, i) => at <= (tops[i - 1] ?? 9999))]).toEqual([place, [], 52, top, true]);
    }
  });

  test(`when the app says nothing, a ${name} goes back to its place`, async () => {
    await show({ ...what, stays: true }, PHONE);
    const { top } = await boxOf(PANEL);
    await pull(places[1], 200);
    await rests();
    expect([await asked(), (await boxOf(PANEL)).top]).toEqual([['no'], top]);
    // On its way back he takes it again. It goes on from there, and stays in his hand until he lets go.
    const tops = await throwDown({ css: places[1], far: 200, ms: 2000, takesItAt: 40 });
    const taken = Math.min(...tops);
    expect([taken > top, Math.round(tops.at(-1)! - taken)]).toEqual([true, 12]);
    await rests();
    expect([await asked(), (await boxOf(PANEL)).top]).toEqual([['no'], top]);
    await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), what);
  });
}

test('a pull presses nothing that it has begun on, and a click after it does', async () => {
  for (const [what, button, says] of [[{ hasActions: true }, '.nk-win__actions button', 'edit'], [{ isSheet: true }, '.nk-bs-back', 'back']] as const) {
    await show(what, PHONE);
    await pull(button, 40);
    expect([says, await asked()]).toEqual([says, []]);
    await page.locator(button).click();
    expect([says, await asked()]).toEqual([says, [says]]);
    // And its title is not marked.
    expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
  }
});

test('a finger pulls it at its head, and scrolls in its middle', async () => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  const slides = async ([x, y]: [number, number], by: number): Promise<void> => {
    await touch('touchStart', [x, y]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [x, y + (by * i) / 10]);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
  };
  await show({ steps: 14 }, PHONE);
  await slides([120, 500], -200);
  await rests();
  expect([await page.locator(BODY).evaluate((body) => body.scrollTop > 100), await asked()]).toEqual([true, []]);
  // Back up, and further: that scrolls, and closes nothing.
  await slides([120, 300], 400);
  await rests();
  expect([await page.locator(BODY).evaluate((body) => body.scrollTop), await isThere(), await asked()]).toEqual([0, true, []]);
  await slides([120, 90], 200);
  await page.waitForFunction((one) => !document.querySelector(one), PANEL);
  expect(await asked()).toEqual(['no']);
});

test('in the middle of a wide screen, nobody can pull it', async () => {
  await show({}, [1280, 800]);
  const before = await boxOf(PANEL);
  expect((await throwDown({ css: HEAD, far: 200, ms: 100 })).every((top) => Math.round(top) === before.top)).toBe(true);
  expect([await boxOf(PANEL), await asked()]).toEqual([before, []]);
});

test('it stands right above a keyboard on the screen, with its buttons and the field in use', async () => {
  await show({ steps: 6 }, PHONE);
  await page.locator('[name=step-3]').focus();
  await keyboard(306);
  expect(await boxOf(PANEL)).toMatchObject({ top: 48, bottom: 664 });
  expect((await boxOf(FOOT)).bottom).toBe(664);
  const isSeen = async (): Promise<boolean> => {
    const [field, body] = [await boxOf(':focus'), await boxOf(BODY)];
    return field.top >= body.top && field.bottom <= body.bottom;
  };
  expect(await isSeen()).toBe(true);
  // Some browsers push the page up for the field in use, and its upper edge is out of sight then.
  await keyboard(306, 100);
  expect(await boxOf(PANEL)).toMatchObject({ top: 148, bottom: 764 });
  await keyboard(0);
  expect(await boxOf(PANEL)).toMatchObject({ top: 48, bottom: 970 });
  // In the middle it goes up, too.
  await show({}, [852, 883]);
  await keyboard(300);
  const { top, bottom } = await boxOf(PANEL);
  expect([Math.abs(top + bottom - 583) <= 1, top >= 24]).toEqual([true, true]);
  // On its side, a phone has no room for a head and buttons that stay. There the field in use counts.
  await show({}, [970, 443]);
  await page.locator('[name=until]').focus();
  await keyboard(230);
  const [panel, field] = [await boxOf(PANEL), await boxOf(':focus')];
  expect([panel.top >= 0, panel.bottom, field.top >= panel.top, field.bottom <= panel.bottom]).toEqual([true, 213, true, true]);
  await keyboard(0);
});
