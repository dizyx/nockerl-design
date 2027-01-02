// The page of a project: what stands in the pill and what in the pane, how one gets from one to the other, and what a phone changes.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { Shown } from './project';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('project.tsx', [], { hasTouch: true })));
afterAll(() => close());
// Somebody who reads does that step by step.
setDefaultTimeout(20_000);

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

test('a name that opens what the project is: a tap on a phone, and a click in the list beside the page', async () => {
  // On a phone, a tap on the name opens the sheet with About, and Escape brings the keyboard back to it.
  await show({ hasAbout: true }, 443, 970);
  const name = page.locator('.nk-edge--upper button');
  await name.tap();
  await rests();
  expect([await sheet(page).getByRole('tab').allTextContents(), await sheet(page).locator('[role="tab"][aria-selected="true"]').textContent()]).toEqual([['Tasks', 'Files', 'About'], 'About']);
  await page.keyboard.press('Escape');
  await rests();
  expect([await sheet(page).count(), await focused()]).toEqual([0, 'Greenhouse']);
  // On a wide screen, the name stands in the list. A click on it opens the pane with About, and a second one closes it.
  await show({ hasAbout: true }, 1440, 800);
  const row = page.locator('.nk-nl__signs').getByRole('button', { name: /^Greenhouse/ });
  expect(await page.locator('.nk-pp__pane').count()).toBe(0);
  await row.click();
  await rests();
  expect(await inPane()).toEqual(['Tasks, 5 false', 'Files false', 'About true']);
  await row.click();
  await rests();
  expect(await inPane()).toEqual([]);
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

/** Whether the pill has gone up behind the line. */
const isAway = (): Promise<boolean> => page.locator('.nk-pp__pill--away').count().then((many) => many > 0);
/** The mouse is over the chat and turns its wheel, step by step. After that it rests so long that whatever follows is another go. */
const scrolls = async (by: number, rests = 260): Promise<void> => {
  const steps = Math.ceil(Math.abs(by) / 100);
  await page.mouse.move(200, 600);
  for (const _ of Array(steps)) await page.mouse.wheel(0, by / steps);
  await page.waitForTimeout(rests);
};
/** A page with a long chat, at its newest message. */
const showChat = async (width: number, more: Partial<Shown> = {}): Promise<void> => {
  await show({ long: 40, ...more }, width);
  await page.locator('[data-chat]').evaluate((chat) => chat.scrollTo({ top: getComputedStyle(chat).flexDirection === 'column-reverse' ? 0 : 99_999 }));
  await page.waitForTimeout(260);
};
/** So much of the chat is below what one sees. */
const below = (): Promise<number> => page.locator('[data-chat]').evaluate((chat) => (chat.scrollTop < 0 ? -chat.scrollTop : chat.scrollHeight - chat.clientHeight - chat.scrollTop));

for (const fromEnd of [false, true])
  test(`on a phone the pill is there at the newest message, and away while somebody reads what came before${fromEnd ? ', also in a list that begins at its end' : ''}`, async () => {
    await showChat(411, { fromEnd });
    // The first message begins below the pill. The peak of the line is 27 deep and points at its name. The two don't touch.
    expect([(await box('.nk-scb')).y, (await box('.nk-edge--upper')).y, await page.locator('[data-top]').getAttribute('data-top')]).toEqual([54 + 44, 54 + 27 + 5.5, `${44 + 65 + 16}`]);
    await scrolls(-10);
    expect([await below(), await isAway()]).toEqual([10, false]);
    await scrolls(-10);
    expect([await below(), await isAway()]).toEqual([20, true]);
    await rests();
    expect((await box('.nk-scb')).y).toBeLessThan(54 - 60);
    // He reads on, step by step. None of them is as long as half of the chat.
    await scrolls(-1500);
    for (const _ of Array(4)) {
      await scrolls(300);
      expect(await isAway()).toBe(true);
    }
    expect(await below()).toBe(320);
    await scrolls(318);
    expect([await below(), await isAway()]).toEqual([2, false]);
    // He wants to get down, and it is there before he is.
    await scrolls(-2000);
    expect(await isAway()).toBe(true);
    await scrolls(600);
    expect([await below(), await isAway()]).toEqual([1402, false]);
    // Up again is up again.
    await scrolls(-20);
    expect(await isAway()).toBe(true);
  });

test('the pill goes as one sees it come: nothing fades, and it goes up behind the line', async () => {
  await showChat(411);
  const way = async (by: number): Promise<number[]> => {
    await scrolls(by, 0);
    return page.evaluate(async () => {
      const pill = document.querySelector<HTMLElement>('.nk-pp__pill')!, seen: number[] = [];
      for (let i = 0; i < 40; i++) {
        await new Promise((done) => requestAnimationFrame(done));
        if (getComputedStyle(pill).opacity !== '1') return [-1];
        seen.push(Math.round(pill.getBoundingClientRect().bottom));
      }
      return [...new Set(seen)];
    });
  };
  const [up, down] = [await way(-400), await way(600)];
  // It is at many places on its way, and all of it is above the page then, which begins below the line.
  for (const one of [up, down]) expect(one.length).toBeGreaterThan(6);
  expect(up).toEqual([...up].sort((a, b) => b - a));
  expect(down).toEqual([...down].sort((a, b) => a - b));
  expect([up.at(-1)! < 54, down[0]! < 54 + 60]).toEqual([true, true]);
});

test('what sends the pill away is his doing, and much else brings it back', async () => {
  await showChat(411);
  const leaves = async (): Promise<void> => {
    await scrolls(-900);
    expect(await isAway()).toBe(true);
  };
  // A chat that goes on by itself is nobody's doing, in no direction.
  await page.evaluate(async () => {
    const chat = document.querySelector('[data-chat]')!;
    for (let i = 0; i < 24; i++) {
      chat.scrollTop -= 10;
      await new Promise((done) => requestAnimationFrame(done));
    }
  });
  expect([await below(), await isAway()]).toEqual([240, false]);
  await leaves();
  // Somebody begins to ask. Afterwards the chat moves by itself, and the pill stays.
  await change({ long: 40, state: 'asks' });
  expect(await isAway()).toBe(false);
  await page.waitForTimeout(260);
  await page.evaluate(() => void (document.querySelector('[data-chat]')!.scrollTop += 30));
  await page.waitForTimeout(60);
  expect(await isAway()).toBe(false);
  // It comes back in the middle of his way, and goes away only when he goes up again.
  await leaves();
  await scrolls(-20, 60);
  await change({ long: 40, state: 'works' });
  await change({ long: 40, state: 'asks' });
  await scrolls(-10);
  expect([await below(), await isAway()]).toEqual([2040, false]);
  await scrolls(-10);
  expect(await isAway()).toBe(true);
  // The app has a button that leads to the newest message.
  await leaves();
  await page.evaluate(() => document.querySelector('[data-chat]')!.scrollTo({ top: 99_999 }));
  await page.waitForTimeout(60);
  expect([await below(), await isAway()]).toEqual([0, false]);
  // Older messages come in above while his finger is still on its way up. He keeps his place, and the chat jumps for that.
  await leaves();
  await page.evaluate(async () => {
    const chat = document.querySelector<HTMLElement>('[data-chat]')!;
    chat.style.overflowAnchor = 'none'; // or the browser does the same once more
    chat.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    chat.firstElementChild!.prepend(Object.assign(document.createElement('div'), { style: 'height: 1200px' }));
    chat.scrollTop += 1200;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  expect([await below(), await isAway()]).toEqual([900, true]);
  // The chat begins anew. Nothing is left to scroll, and he could not bring it back himself.
  await page.evaluate(() => void (document.querySelector('[data-chat]')!.scrollTop = 0));
  await page.waitForTimeout(60);
  expect(await isAway()).toBe(true);
  await page.evaluate(() => void document.querySelector('[data-chat]')!.replaceChildren());
  await page.waitForTimeout(60);
  expect(await isAway()).toBe(false);
});

test('when ten messages sit directly in the scroll box and closing a card makes everything fit, the pill comes back', async () => {
  await showChat(411);
  // Put 10 messages directly inside the scroll box, one holding an open tall card so the box overflows.
  await page.evaluate(() => {
    const chat = document.querySelector<HTMLElement>('[data-chat]')!;
    chat.replaceChildren();
    for (let i = 0; i < 10; i++) {
      const row = document.createElement('div');
      row.style.height = i === 5 ? '500px' : '40px';
      row.dataset.row = `${i}`;
      chat.append(row);
    }
    chat.scrollTop = chat.scrollHeight;
  });
  await page.waitForTimeout(60);
  await scrolls(-120);
  expect(await isAway()).toBe(true);
  // Closing the card shrinks row 5 so all ten messages fit without scrolling: the pill must return.
  await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('[data-chat] > [data-row="5"]')!;
    row.style.height = '40px';
  });
  await page.waitForTimeout(100);
  expect(await isAway()).toBe(false);
});

test('with room for more than a phone has, the pill always stays', async () => {
  await showChat(850);
  await scrolls(-600);
  expect(await isAway()).toBe(false);
});

test('on a phone the pill stays as long as its panel is open, and a panel that opens brings it back', async () => {
  await show({ long: 20 }, 411);
  await scrolls(-600);
  expect(await isAway()).toBe(true);
  await change({ long: 20, about: 'main' });
  expect(await isAway()).toBe(false);
  await rests();
  expect([(await box('.nk-scb')).y, await page.locator('.nk-spn').getAttribute('aria-label')]).toEqual([54 + 44, 'North Hut']);
  await scrolls(-40);
  expect(await isAway()).toBe(false);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await heard()).toContain('closes');
  // Afterwards it goes away only when somebody goes up again.
  await change({ long: 20 });
  await rests();
  expect(await isAway()).toBe(false);
  await scrolls(-40);
  expect(await isAway()).toBe(true);
});

test('without a line around it, it goes by its own width', async () => {
  await show({ alone: true, tool: 'files' }, 1240);
  expect([await inPane(), await sides('.nk-pp__first')]).toEqual([['Tasks, 5 false', 'Files true'], [0, 808]]);
  expect(await page.locator('.nk-edge--upper button').count()).toBe(0); // there are no names that it could bring
  await show({ alone: true, tool: 'files' }, 1239);
  expect([await inPane(), await inPill()]).toEqual([[], ['tasks', 'files']]);
});
