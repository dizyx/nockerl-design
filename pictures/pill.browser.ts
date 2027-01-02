// The sessions of a project in one pill: what stays in view, what a mouse, a finger and the keyboard do, and what a narrow window changes. The tests of the
// Android package say the same about the one there. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import type { Shown } from './pill';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('pill.tsx')));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
/** Draws it from the beginning, and waits until nothing moves any more. */
async function show(what: Shown = {}, width = 443): Promise<void> {
  await page.setViewportSize({ width, height: 300 });
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
}
/** Something in the same pill is different now. */
async function change(what: Shown): Promise<void> {
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, false), what);
  await rests();
}
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const row = document.querySelector('.nk-scb__scroll')!;
    for (let still = 0, at = NaN; still < 6; at = row.scrollLeft) {
      await new Promise((done) => requestAnimationFrame(done));
      still = row.scrollLeft === at ? still + 1 : 0;
    }
  });
/** Where something is, by what a screen reader calls it. */
const placeOf = async (name: string) => (await page.getByRole('button', { name, exact: false }).first().boundingBox())!;
/** Where the chips can be. In front of the first one and behind the last one, something is free. */
const row = async () => {
  const { x, width } = (await page.locator('.nk-scb__scroll').boundingBox())!;
  return { left: x + 8, right: x + width - 4 };
};
const scrollBy = async (by: number): Promise<void> => {
  await page.evaluate((far) => document.querySelector('.nk-scb__scroll')!.scrollBy({ left: far, behavior: 'instant' }), by);
  await rests();
};
const hand = (name: string) => page.getByRole('button', { name: `${name} waits for an answer`, exact: true }).and(page.locator('.nk-scb__waits'));

test('the open one never leaves, and a click still hits it at the edge', async () => {
  await show();
  const before = await placeOf('Main');
  await scrollBy(200);
  const now = await placeOf('Main');
  expect([now.x, now.width]).toEqual([(await row()).left, before.width]);
  expect((await placeOf('PM')).x).toBeLessThan(now.x);
  await heard();
  await page.mouse.click(now.x + now.width / 2, now.y + now.height / 2);
  expect(await heard()).toEqual(['opens main']);
});

test('nothing but the pill is beside the open one, also where a pixel is covered only by half', async () => {
  const zoomed = await page.context().browser()!.newPage({ deviceScaleFactor: 1.5, viewport: { width: 852, height: 300 } });
  await zoomed.goto(page.url());
  const beside: string[] = [];
  for (const open of ['pm', 'b1', 'b2', 'review', 'night']) {
    await zoomed.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), { open });
    const { x, y, width } = (await zoomed.locator('.nk-cchip--on').boundingBox())!;
    // A strip above it, from its one side to the other, where every pixel is the same.
    const { data } = PNG.sync.read(await zoomed.screenshot({ clip: { x: x - 6, y: y - 3, width: width + 12, height: 2 } }));
    if (data.some((one, i) => one !== data[i % 4])) beside.push(open);
  }
  expect(beside).toEqual([]);
  await zoomed.close();
});

test('tools and names stay where they are while the sessions go by', async () => {
  await show();
  const [tool, title] = [await placeOf('Files'), await placeOf('Greenhouse')];
  await scrollBy(200);
  expect([await placeOf('Files'), await placeOf('Greenhouse')]).toEqual([tool, title]);
});

test('whoever gets opened comes into view, and whoever is open from the beginning is there at once', async () => {
  const isInView = async (): Promise<boolean> => {
    const [night, all] = [await placeOf('Night'), await row()];
    return night.x >= all.left && night.x + night.width <= all.right;
  };
  await show();
  expect(await isInView()).toBe(false);
  await change({ open: 'night' });
  expect(await isInView()).toBe(true);
  // From the beginning nothing glides, so nobody has to wait for it.
  await page.evaluate(() => (globalThis as unknown as OnPage).show({ open: 'night' }, true));
  expect(await isInView()).toBe(true);
});

test('a hand says that somebody waits out of view, and a click on it brings him to the middle', async () => {
  const states = { night: 'asks', b2: 'rests' } as const;
  await show({ states });
  await heard();
  const at = (await hand('Night').boundingBox())!;
  expect([at.x + at.width, at.width, at.height]).toEqual([(await row()).right + 4, 40, 40]);
  await hand('Night').focus();
  await page.keyboard.press('Enter');
  await rests();
  expect(await hand('Night').count()).toBe(0);
  // Nothing else has happened, and the keyboard has gone along: a second Enter opens him.
  expect(await heard()).toEqual([]);
  await page.keyboard.press('Enter');
  expect(await heard()).toEqual(['opens night']);
});

test('there is no hand for whoever is in view, and one for whoever is behind the open one', async () => {
  const states = { pm: 'asks', b2: 'rests' } as const;
  await show({ states });
  expect(await hand('PM').count()).toBe(0);
  await scrollBy(200);
  expect(await hand('PM').count()).toBe(1);
  // It stands beside the open one, not on it.
  const [open, at] = [await placeOf('Main'), (await hand('PM').boundingBox())!];
  expect(at.x).toBe(open.x + open.width);
  await change({ states, open: 'pm' });
  expect(await hand('PM').count()).toBe(0);
});

test('the keyboard never leads behind the open one', async () => {
  await show({ open: 'main' });
  await scrollBy(400);
  await page.getByRole('button', { name: 'New session' }).focus();
  const open = await placeOf('Main');
  for (const name of ['Night', 'Review', 'Builder 2', 'Builder 1', 'PM']) {
    await page.keyboard.press('Shift+Tab');
    await rests();
    expect(await page.evaluate(() => document.activeElement!.getAttribute('aria-label')!.split(',')[0]!)).toBe(name);
    expect((await placeOf(name)).x).toBeGreaterThanOrEqual(open.x + open.width);
  }
});

test('on a phone the pill is as wide as it can be and tools are signs, and with more room it is as wide as what stands in it', async () => {
  const sizes = async () => [(await page.locator('.nk-scb').boundingBox())!.width, Math.round((await placeOf('Files')).width)];
  await show({ only: 2 });
  expect(await sizes()).toEqual([411, 40]);
  await show({ only: 2 }, 850);
  const [pill, files] = await sizes();
  expect([pill! < 500, files! > 70]).toEqual([true, true]);
  await show({}, 1600);
  expect((await sizes())[0]).toBe(680);
});

test('what the open one runs on stands in the lower edge, and the sessions are in the middle between that and the name', async () => {
  const seen = async (left: number, width: number): Promise<[string, number]> => {
    await show({ left }, width);
    const label = page.locator('.nk-edge--lower');
    const [pill, chip] = [(await page.locator('.nk-scb').boundingBox())!, (await page.locator('.nk-cchip').first().boundingBox())!];
    expect(Math.abs(chip.y - pill.y - (pill.y + pill.height - chip.y - chip.height)), `${left}, ${width}`).toBeLessThan(1);
    return [(await label.isVisible()) ? await label.innerText() : '', pill.height];
  };
  const [bare, named] = [59, 65].map((high) => high - 1); // the edge is 1.5 thick, and here the browser takes 1
  expect([bare, named]).toEqual([58, 64]);
  expect(await seen(0.8, 443)).toEqual(['Large 2.1 · Personal 2', named! + 6]);
  expect(await seen(0.8, 850)).toEqual(['Large 2.1 · Personal 2', named! + 6]);
  expect(await seen(0.12, 443)).toEqual(['Large 2.1 · Personal 2 · 12% left', named! + 6]);
  await show({ bare: true });
  expect((await page.locator('.nk-scb').boundingBox())!.height).toBe(bare!);
});

test('a pill without sessions and without a plus is as high as one with a session', async () => {
  // Nothing else stands in it, so only what it holds decides how high it is.
  const height = async (what: Shown): Promise<number> => {
    await show({ tools: [], ...what });
    return Math.round((await page.locator('.nk-scb').boundingBox())!.height);
  };
  const withOne = await height({ only: 1 });
  expect(withOne).toBe(64);
  expect(await height({ only: 0 })).toBe(withOne);
  // Without the plus it was a strip of 24, and it jumped when the sessions came.
  expect(await height({ only: 0, plus: false })).toBe(withOne);
  // Without the name in its upper edge it loses 6, and nothing else.
  const withoutName = await height({ only: 1, title: undefined });
  expect(withoutName).toBe(withOne - 6);
  expect(await height({ only: 0, plus: false, title: undefined })).toBe(withoutName);
});

test('with one short session, the pill widens to fit its widest edge label with 35 on each side and centers the chips', async () => {
  const inspect = () =>
    page.evaluate(() => {
      const pill = document.querySelector('.nk-scb')!.getBoundingClientRect();
      const rowEl = document.querySelector('.nk-scb__row')!.getBoundingClientRect();
      const edgeLabels = [...document.querySelectorAll('.nk-edge__label')].map((label) => {
        const [{ left, right, width }, words] = [label.getBoundingClientRect(), label.querySelector('.nk-edge__words')!];
        return { cut: words.scrollWidth > words.clientWidth, off: Math.abs(left + right - pill.left - pill.right) / 2, left, right, width };
      });
      return {
        pillWidth: pill.width,
        pillLeft: pill.left,
        pillRight: pill.right,
        rowWidth: rowEl.width,
        chipsOff: Math.abs(rowEl.left + rowEl.right - pill.left - pill.right) / 2,
        labels: edgeLabels,
      };
    });
  for (const width of [600, 850]) {
    await show({ only: 1, left: 0.12, title: 'The greenhouse behind the house', tools: [] }, width);
    const s = await inspect();
    const widest = Math.max(...s.labels.map((l) => l.width));
    expect(Math.abs(s.pillWidth - (widest + 70)), `${width}: pill=${s.pillWidth} widest=${widest}`).toBeLessThanOrEqual(1.5);
    expect(s.chipsOff, `${width}: chips centered`).toBeLessThanOrEqual(1);
    expect(s.labels.map(({ cut, off }) => [cut, off < 1]), `${width}`).toEqual([[false, true], [false, true]]);
  }
  // When the room is narrower than label + 70, the pill caps at the room; a label within the room stays uncut (as in A),
  // and only truncates when wider than all of the room.
  await show({ only: 1, left: 0.12, title: 'Greenhouse', tools: [], room: 260 }, 850);
  const tight = await inspect();
  expect(Math.abs(tight.pillWidth - 260)).toBeLessThanOrEqual(1);
  expect(tight.labels.every((l) => !l.cut)).toBe(true);

  await show({ only: 1, left: 0.12, title: 'The greenhouse behind the house that is right next to the old mill', tools: [] }, 320);
  const narrow = await inspect();
  const [long] = narrow.labels;
  expect([long!.cut, long!.left >= narrow.pillLeft - 1, long!.right <= narrow.pillRight + 1], 'a narrow window ends it at all of the room').toEqual([true, true, true]);
});

test('switching sessions or lengthening a label widens and narrows the pill smoothly, and snaps with reduced motion', async () => {
  const two = [
    { id: 'short', name: 'PM', state: 'rests' as const, runsOn: { model: 'Fast 1' } },
    { id: 'long', name: 'Local', state: 'works' as const, runsOn: { model: 'Mountain-Weather-Station-4.1', account: 'Personal 1' } },
  ];
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await show({ sessions: two, open: 'short', title: undefined, tools: [] }, 850);
  const before = await page.evaluate(() => {
    const pill = document.querySelector('.nk-scb')!.getBoundingClientRect();
    const label = document.querySelector('.nk-edge--lower .nk-edge__label')!.getBoundingClientRect();
    return { pillW: pill.width, labelW: label.width };
  });
  const sampleMove = (next: Shown) =>
    page.evaluate(async (props) => {
      const samples: { w: number; off: number }[] = [];
      const sample = () => {
        const p = document.querySelector('.nk-scb')!.getBoundingClientRect();
        const r = document.querySelector('.nk-scb__row')!.getBoundingClientRect();
        return { w: p.width, off: Math.abs(r.left + r.right - p.left - p.right) / 2 };
      };
      await (globalThis as unknown as OnPage).show(props, false);
      for (let i = 0; i < 40; i++) {
        samples.push(sample());
        await new Promise((done) => requestAnimationFrame(done));
      }
      return samples;
    }, next);

  // Switch to the session with the wider label: widens smoothly with chips centered on every frame.
  const widenFrames = await sampleMove({ sessions: two, open: 'long', title: undefined, tools: [] });
  const after = await page.evaluate(() => {
    const pill = document.querySelector('.nk-scb')!.getBoundingClientRect();
    const label = document.querySelector('.nk-edge--lower .nk-edge__label')!.getBoundingClientRect();
    return { pillW: pill.width, labelW: label.width };
  });
  expect(after.pillW).toBeGreaterThan(before.pillW + 60);
  expect(Math.abs(after.pillW - (after.labelW + 70))).toBeLessThanOrEqual(1.5);
  expect(widenFrames.filter(({ w }) => w > before.pillW + 5 && w < after.pillW - 5).length).toBeGreaterThanOrEqual(3);
  expect(widenFrames.every(({ off }) => off <= 1.5)).toBe(true);

  // Switch back to the short session: narrows smoothly back to chips width without jumping.
  const narrowFrames = await sampleMove({ sessions: two, open: 'short', title: undefined, tools: [] });
  const backW = await page.evaluate(() => document.querySelector('.nk-scb')!.getBoundingClientRect().width);
  expect(Math.abs(backW - before.pillW)).toBeLessThanOrEqual(1.5);
  expect(narrowFrames.filter(({ w }) => w > before.pillW + 5 && w < after.pillW - 5).length).toBeGreaterThanOrEqual(3);
  expect(narrowFrames.every(({ off }) => off <= 1.5)).toBe(true);

  // With reduced motion it is there at once.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ sessions: two, open: 'short', title: undefined, tools: [] }, 850);
  const snapW = await page.evaluate(async (sessions) => {
    await (globalThis as unknown as OnPage).show({ sessions, open: 'long', title: undefined, tools: [] }, false);
    return document.querySelector('.nk-scb')!.getBoundingClientRect().width;
  }, two);
  expect(Math.abs(snapW - (after.labelW + 70))).toBeLessThanOrEqual(1.5);

  // Opening and closing a panel on a label-widened pill returns to label + 70 with chips centered.
  const single = [two[1]!];
  await show({ sessions: single, open: 'long', title: 'Greenhouse', tools: [] }, 850);
  const closedBefore = await page.evaluate(() => document.querySelector('.nk-scb')!.getBoundingClientRect().width);
  expect(Math.abs(closedBefore - (after.labelW + 70))).toBeLessThanOrEqual(1.5);
  await change({ sessions: single, open: 'long', title: 'Greenhouse', tools: [], hasPanel: true, panelAbout: 'long' });
  const openW = await page.evaluate(() => document.querySelector('.nk-scb')!.getBoundingClientRect().width);
  expect(openW).toBeGreaterThan(closedBefore + 100);
  await change({ sessions: single, open: 'long', title: 'Greenhouse', tools: [], hasPanel: false });
  const closedAfter = await page.evaluate(() => {
    const p = document.querySelector('.nk-scb')!.getBoundingClientRect();
    const r = document.querySelector('.nk-scb__row')!.getBoundingClientRect();
    return { w: p.width, off: Math.abs(r.left + r.right - p.left - p.right) / 2 };
  });
  expect(Math.abs(closedAfter.w - closedBefore)).toBeLessThanOrEqual(1.5);
  expect(closedAfter.off).toBeLessThanOrEqual(1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('the right button of the mouse and the menu key ask what can be done with a session, and do not open it', async () => {
  await show();
  await heard();
  await page.getByRole('button', { name: 'PM' }).click({ button: 'right' });
  expect(await heard()).toEqual(['holds pm']);
  await page.getByRole('button', { name: 'Builder 1' }).focus();
  await page.keyboard.press('ContextMenu');
  expect(await heard()).toEqual(['holds b1']);
});

test('as links, a plain click is for the app, and a new tab for the browser', async () => {
  await show({ links: true });
  await heard();
  const link = page.getByRole('link', { name: 'PM' });
  await link.click();
  expect([await heard(), new URL(page.url()).hash]).toEqual([['opens pm'], '']);
  const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click({ modifiers: ['ControlOrMeta'] })]);
  expect([await heard(), new URL(tab.url()).hash]).toEqual([[], '#pm']);
  await tab.close();
});

test('from right to left everything is mirrored', async () => {
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  await show({ states: { night: 'asks', b2: 'rests' } });
  const all = (await page.locator('.nk-scb__scroll').boundingBox())!;
  const before = await placeOf('Main');
  expect(before.x + before.width).toBe(all.x + all.width - 8);
  expect((await hand('Night').boundingBox())!.x).toBe(all.x);
  await scrollBy(-200);
  expect(await placeOf('Main')).toEqual(before);
  await page.evaluate(() => (document.documentElement.dir = ''));
});

const LONG_SESSIONS = [
  { id: 's1', name: 'North Hut', state: 'rests', context: 0.2 },
  { id: 's2', name: 'East Shed', state: 'new', context: 0.4 },
  { id: 'lake', name: 'The long way around the lake', state: 'works', context: 0.65, subagents: 2 },
  { id: 's4', name: 'West Mill', state: 'rests', context: 0.3 },
  { id: 's5', name: 'South Pond', state: 'asks', context: 0.5 },
] as const;

test('a long open session narrows smoothly at both edges in steps of 10, moves no sibling, keeps signs whole, and gives freed room to clicks behind it', async () => {
  await show({ sessions: [...LONG_SESSIONS], open: 'lake' }, 411);
  // Capture natural positions of every chip relative to the row and the open chip's full dimensions.
  const baseline = await page.evaluate(() => {
    const rowEl = document.querySelector<HTMLElement>('.nk-scb__row')!;
    const scrollEl = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
    const style = getComputedStyle(rowEl);
    const padStart = parseFloat(style.paddingInlineStart) || 0;
    const padEnd = parseFloat(style.paddingInlineEnd) || 0;
    const viewWide = scrollEl.clientWidth - padStart - padEnd;
    const most = Math.max(72, Math.round(viewWide * 0.4));
    const chips = [...rowEl.querySelectorAll<HTMLElement>('.nk-cchip')];
    const rowLeft = rowEl.getBoundingClientRect().left;
    const places = chips.map((el) => {
      const r = el.getBoundingClientRect();
      return { from: r.left - rowLeft - padStart, to: r.right - rowLeft - padStart, width: r.width };
    });
    const openEl = rowEl.querySelector<HTMLElement>('.nk-cchip--on')!;
    const doesW = openEl.querySelector('.nk-cchip__does')!.getBoundingClientRect().width;
    const subW = openEl.querySelector('.nk-cchip__subagents')!.getBoundingClientRect().width;
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    return { padStart, padEnd, viewWide, most, places, doesW, subW, maxScroll };
  });

  const lakePlace = baseline.places[2]!;
  expect(lakePlace.width).toBeGreaterThan(baseline.most + 20);
  expect(baseline.maxScroll).toBeGreaterThan(100);

  // Scroll from 0 to maxScroll in steps of 10 (covering held-at-end, middle, and held-at-start), then back to 0.
  const steps: number[] = [];
  for (let s = 0; s <= baseline.maxScroll; s += 10) steps.push(s);
  if (steps.at(-1) !== baseline.maxScroll) steps.push(baseline.maxScroll);
  for (let s = baseline.maxScroll - 10; s >= 0; s -= 10) steps.push(s);
  if (steps.at(-1) !== 0) steps.push(0);

  const faults: string[] = [];
  for (const target of steps) {
    await page.evaluate(async (left) => {
      const scroller = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
      scroller.scrollTo({ left, behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, target);
    const snap = await page.evaluate(
      ({ padStart, padEnd, most, lake }) => {
        const scrollEl = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
        const rowEl = document.querySelector<HTMLElement>('.nk-scb__row')!;
        const sr = scrollEl.getBoundingClientRect();
        const rowLeft = rowEl.getBoundingClientRect().left;
        const from = scrollEl.scrollLeft;
        const to = from + scrollEl.clientWidth - padStart - padEnd;
        const openEl = rowEl.querySelector<HTMLElement>('.nk-cchip--on')!;
        const body = openEl.querySelector<HTMLElement>('.nk-cchip__body')!;
        const br = body.getBoundingClientRect();
        const doesR = openEl.querySelector<HTMLElement>('.nk-cchip__does')!.getBoundingClientRect();
        const subR = openEl.querySelector<HTMLElement>('.nk-cchip__subagents')!.getBoundingClientRect();
        const nameEl = openEl.querySelector<HTMLElement>('.nk-cchip__name')!;
        const lineR = openEl.querySelector<HTMLElement>('.nk-cchip__line')!.getBoundingClientRect();
        const siblings = [...rowEl.querySelectorAll<HTMLElement>('.nk-cchip')].map((el, i) => {
          if (i === 2) return null;
          const r = el.getBoundingClientRect();
          return r.left - rowLeft - padStart;
        });
        const heldStart = from - lake.from >= 1;
        const heldEnd = !heldStart && lake.to - to >= 1 && lake.width <= to - from;
        const expectedW = heldStart
          ? Math.min(lake.width, Math.max(most, lake.to - from))
          : heldEnd
            ? Math.min(lake.width, Math.max(most, to - lake.from))
            : lake.width;
        const pinnedEdgeOk = heldStart
          ? Math.abs(br.left - (sr.left + padStart)) <= 1.5
          : heldEnd
            ? Math.abs(br.right - (sr.right - padEnd)) <= 1.5
            : true;
        return {
          from,
          expectedW,
          actualW: br.width,
          pinnedEdgeOk,
          doesW: doesR.width,
          subW: subR.width,
          insideBody: doesR.left >= br.left && subR.right <= br.right + 0.5,
          ellipsized: expectedW < lake.width ? nameEl.scrollWidth > nameEl.clientWidth : true,
          lineMatches: Math.abs(lineR.width - (br.width - parseFloat(getComputedStyle(body).paddingLeft) - parseFloat(getComputedStyle(body).paddingRight) - parseFloat(getComputedStyle(body).borderLeftWidth) - parseFloat(getComputedStyle(body).borderRightWidth))) <= 1.5,
          siblings,
        };
      },
      { padStart: baseline.padStart, padEnd: baseline.padEnd, most: baseline.most, lake: lakePlace },
    );

    if (Math.abs(snap.actualW - snap.expectedW) > 1.5) faults.push(`scroll=${target}: width ${snap.actualW} != ${snap.expectedW}`);
    if (!snap.pinnedEdgeOk) faults.push(`scroll=${target}: edge not pinned`);
    if (Math.abs(snap.doesW - baseline.doesW) > 0.5 || Math.abs(snap.subW - baseline.subW) > 0.5 || !snap.insideBody) {
      faults.push(`scroll=${target}: sign/subagents squeezed (${snap.doesW}, ${snap.subW})`);
    }
    if (!snap.ellipsized) faults.push(`scroll=${target}: name did not ellipsize`);
    if (!snap.lineMatches) faults.push(`scroll=${target}: context line width mismatch`);
    snap.siblings.forEach((pos, idx) => {
      if (pos !== null && Math.abs(pos - baseline.places[idx]!.from) > 1) {
        faults.push(`scroll=${target}: sibling ${idx} moved (${pos} != ${baseline.places[idx]!.from})`);
      }
    });
  }
  expect(faults).toEqual([]);

  // Held at start (scrolled all the way to the end): freed space to the right of the narrowed body clicks the chip behind it.
  await page.evaluate((left) => document.querySelector<HTMLElement>('.nk-scb__scroll')!.scrollTo({ left, behavior: 'instant' }), baseline.maxScroll);
  await rests();
  const atStart = await page.evaluate(() => {
    const openEl = document.querySelector<HTMLElement>('.nk-cchip--on')!;
    const body = openEl.querySelector<HTMLElement>('.nk-cchip__body')!;
    const or = openEl.getBoundingClientRect();
    const br = body.getBoundingClientRect();
    return { bodyX: br.left + br.width / 2, bodyY: br.top + br.height / 2, freedX: br.right + (or.right - br.right) / 2, freedY: br.top + br.height / 2, freedWide: or.right - br.right };
  });
  expect(atStart.freedWide).toBeGreaterThan(30);
  await heard();
  await page.mouse.click(atStart.bodyX, atStart.bodyY);
  expect(await heard()).toEqual(['opens lake']);
  await page.mouse.click(atStart.freedX, atStart.freedY);
  const behindStart = await heard();
  expect(behindStart.length).toBe(1);
  expect(behindStart[0]).not.toBe('opens lake');

  // Held at end (scrolled to 0): freed space to the left of the narrowed body clicks the chip behind it.
  await page.evaluate(() => document.querySelector<HTMLElement>('.nk-scb__scroll')!.scrollTo({ left: 0, behavior: 'instant' }));
  await rests();
  const atEnd = await page.evaluate(() => {
    const openEl = document.querySelector<HTMLElement>('.nk-cchip--on')!;
    const body = openEl.querySelector<HTMLElement>('.nk-cchip__body')!;
    const or = openEl.getBoundingClientRect();
    const br = body.getBoundingClientRect();
    return { bodyX: br.left + br.width / 2, bodyY: br.top + br.height / 2, freedX: or.left + (br.left - or.left) / 2, freedY: br.top + br.height / 2, freedWide: br.left - or.left };
  });
  expect(atEnd.freedWide).toBeGreaterThan(30);
  await heard();
  await page.mouse.click(atEnd.bodyX, atEnd.bodyY);
  expect(await heard()).toEqual(['opens lake']);
  await page.mouse.click(atEnd.freedX, atEnd.freedY);
  const behindEnd = await heard();
  expect(behindEnd.length).toBe(1);
  expect(behindEnd[0]).not.toBe('opens lake');
});

test('fades, waiting hand, panel peak, and RTL all use the narrowed visible width of the open chip', async () => {
  // Open chip is narrowed at the start edge; waiting hand and fade begin right beside its visible body, and panel peak points at the body middle.
  await show({ sessions: [...LONG_SESSIONS], open: 'lake', hasPanel: true, panelAbout: 'lake', states: { s1: 'asks', s5: 'rests' } }, 411);
  await scrollBy(400);
  const metrics = await page.evaluate(() => {
    const scroll = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
    const body = document.querySelector<HTMLElement>('.nk-cchip--on .nk-cchip__body')!;
    const sessions = document.querySelector<HTMLElement>('.nk-scb__sessions')!;
    const handEl = document.querySelector<HTMLElement>('.nk-scb__waits--start')!;
    const svg = document.querySelector<SVGSVGElement>('.nk-scb__line')!;
    const d = svg.querySelector('path')!.getAttribute('d') ?? '';
    const match = /L(-?[\d.]+) 0\.5/.exec(d);
    const tipX = svg.getBoundingClientRect().left + Number(match![1]);
    const br = body.getBoundingClientRect();
    const sr = scroll.getBoundingClientRect();
    const hr = handEl.getBoundingClientRect();
    return {
      heldStartVar: parseFloat(sessions.style.getPropertyValue('--nk-scb-held-start')),
      expectedHeldStart: br.right - sr.left,
      handLeft: hr.left,
      bodyRight: br.right,
      tipX,
      bodyCenter: br.left + br.width / 2,
    };
  });
  expect(Math.abs(metrics.heldStartVar - metrics.expectedHeldStart)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(metrics.handLeft - metrics.bodyRight)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(metrics.tipX - metrics.bodyCenter)).toBeLessThanOrEqual(1.5);

  // Keyboard Shift+Tab from a chip after the narrowed open chip brings the focused chip clear of the narrowed body.
  await show({ sessions: [...LONG_SESSIONS], open: 'lake' }, 411);
  await scrollBy(400);
  await page.getByRole('button', { name: 'South Pond' }).focus();
  await page.keyboard.press('Shift+Tab');
  await rests();
  const keyCheck = await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>('.nk-cchip--on .nk-cchip__body')!.getBoundingClientRect();
    const active = document.activeElement!.getBoundingClientRect();
    return { name: document.activeElement!.getAttribute('aria-label')!.split(',')[0]!, activeLeft: active.left, bodyRight: body.right };
  });
  expect(keyCheck.name).toBe('West Mill');
  expect(keyCheck.activeLeft).toBeGreaterThanOrEqual(keyCheck.bodyRight - 1);

  // RTL: narrowed at start (right edge) and end (left edge), freed space clicks chip behind it.
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  try {
    await show({ sessions: [...LONG_SESSIONS], open: 'lake' }, 411);
    await scrollBy(-400);
    const rtlStart = await page.evaluate(() => {
      const scroll = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
      const openEl = document.querySelector<HTMLElement>('.nk-cchip--on')!;
      const body = openEl.querySelector<HTMLElement>('.nk-cchip__body')!;
      const sr = scroll.getBoundingClientRect();
      const or = openEl.getBoundingClientRect();
      const br = body.getBoundingClientRect();
      return {
        pinnedRight: Math.abs(br.right - (sr.right - 8)) <= 1.5,
        narrower: br.width < or.width - 20,
        freedX: or.left + (br.left - or.left) / 2,
        freedY: br.top + br.height / 2,
      };
    });
    expect([rtlStart.pinnedRight, rtlStart.narrower]).toEqual([true, true]);
    await heard();
    await page.mouse.click(rtlStart.freedX, rtlStart.freedY);
    const behindRtl = await heard();
    expect(behindRtl.length).toBe(1);
    expect(behindRtl[0]).not.toBe('opens lake');
  } finally {
    await page.evaluate(() => (document.documentElement.dir = ''));
  }
});

test('with a harness, the box is 20x20, row height stays 40, every state matches the spec, and the name never moves', async () => {
  await show({ withHarness: true, tools: [] }, 850);

  // Measure every chip's sign box, logo/ring/dot/icon geometry, and chip height across all 5 states.
  const all = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.nk-cchip')].map((chip) => {
      const cr = chip.getBoundingClientRect();
      const does = chip.querySelector<HTMLElement>('.nk-cchip__does')!;
      const dr = does.getBoundingClientRect();
      const name = chip.querySelector<HTMLElement>('.nk-cchip__name')!;
      const nr = name.getBoundingClientRect();
      const logo = does.querySelector<HTMLElement>('.nk-cchip__logo');
      const lr = logo?.getBoundingClientRect();
      const spin = does.querySelector<HTMLElement>('.nk-spin');
      const sr = spin?.getBoundingClientRect();
      const spinSvg = does.querySelector<SVGSVGElement>('.nk-spin svg');
      const spinSvgCs = spinSvg ? getComputedStyle(spinSvg) : null;
      const dot = does.querySelector<HTMLElement>('.nk-cchip__dot--new');
      const dotR = dot?.getBoundingClientRect();
      const stateIcon = does.querySelector<SVGSVGElement>('.nk-cchip__asks svg, .nk-cchip__failed svg');
      const ir = stateIcon?.getBoundingClientRect();
      return {
        name: name.textContent!,
        chipH: cr.height,
        doesW: dr.width,
        doesH: dr.height,
        doesCx: dr.left + dr.width / 2,
        doesCy: dr.top + dr.height / 2,
        nameOffset: nr.left - cr.left,
        logoW: lr?.width ?? null,
        logoH: lr?.height ?? null,
        logoCx: lr ? lr.left + lr.width / 2 : null,
        logoCy: lr ? lr.top + lr.height / 2 : null,
        spinW: sr?.width ?? null,
        spinH: sr?.height ?? null,
        spinSvgW: spinSvgCs ? parseFloat(spinSvgCs.width) : null,
        spinSvgH: spinSvgCs ? parseFloat(spinSvgCs.height) : null,
        dotW: dotR?.width ?? null,
        dotH: dotR?.height ?? null,
        dotOverRight: dotR ? dotR.right - dr.right : null,
        dotTopDelta: dotR ? dotR.top - dr.top : null,
        iconW: ir?.width ?? null,
        iconH: ir?.height ?? null,
        iconCx: ir ? ir.left + ir.width / 2 : null,
        iconCy: ir ? ir.top + ir.height / 2 : null,
      };
    }),
  );

  for (const one of all) {
    expect(Math.round(one.chipH), `${one.name} chip height`).toBe(40);
    expect([Math.round(one.doesW), Math.round(one.doesH)], `${one.name} box`).toEqual([20, 20]);
  }
  const byName = Object.fromEntries(all.map((one) => [one.name, one]));
  // works: 20x20 ring around 11x11 centered logo
  for (const n of ['PM', 'Builder 1']) {
    const w = byName[n]!;
    expect([w.spinW, w.spinH, w.spinSvgW, w.spinSvgH], n).toEqual([20, 20, 20, 20]);
    expect([w.logoW, w.logoH], n).toEqual([11, 11]);
    expect(Math.abs(w.logoCx! - w.doesCx), `${n} logo cx`).toBeLessThan(0.5);
    expect(Math.abs(w.logoCy! - w.doesCy), `${n} logo cy`).toBeLessThan(0.5);
  }
  // rests: 14x14 centered logo, no dot
  const rests = byName['Review']!;
  expect([rests.logoW, rests.logoH, rests.dotW]).toEqual([14, 14, null]);
  expect(Math.abs(rests.logoCx! - rests.doesCx)).toBeLessThan(0.5);
  expect(Math.abs(rests.logoCy! - rests.doesCy)).toBeLessThan(0.5);
  // new: 14x14 centered logo, 8x8 cyan dot 2px beyond right edge at top
  const unread = byName['Local']!;
  expect([unread.logoW, unread.logoH, unread.dotW, unread.dotH]).toEqual([14, 14, 8, 8]);
  expect(Math.abs(unread.dotOverRight! - 2)).toBeLessThan(0.5);
  expect(Math.abs(unread.dotTopDelta!)).toBeLessThan(0.5);
  // asks & failed: 14x14 icon centered in 20x20 box, no logo
  for (const n of ['Builder 2', 'Night']) {
    const s = byName[n]!;
    expect([s.logoW, s.iconW, s.iconH], n).toEqual([null, 14, 14]);
    expect(Math.abs(s.iconCx! - s.doesCx), `${n} icon cx`).toBeLessThan(0.5);
    expect(Math.abs(s.iconCy! - s.doesCy), `${n} icon cy`).toBeLessThan(0.5);
  }

  // Name position stays identical on the same session through all five states.
  const nameXs: number[] = [];
  const chipHeights: number[] = [];
  for (const state of ['works', 'rests', 'new', 'asks', 'failed'] as const) {
    await change({ withHarness: true, tools: [], states: { review: state } });
    const pos = await page.evaluate(() => {
      const chip = [...document.querySelectorAll<HTMLElement>('.nk-cchip')].find((el) => el.querySelector('.nk-cchip__name')?.textContent === 'Review')!;
      const cr = chip.getBoundingClientRect();
      const nr = chip.querySelector<HTMLElement>('.nk-cchip__name')!.getBoundingClientRect();
      return { nameOffset: nr.left - cr.left, chipH: cr.height };
    });
    nameXs.push(pos.nameOffset);
    chipHeights.push(pos.chipH);
  }
  for (let i = 1; i < nameXs.length; i++) {
    expect(Math.abs(nameXs[i]! - nameXs[0]!), `state index ${i}`).toBeLessThan(0.1);
    expect(Math.abs(chipHeights[i]! - 40), `height index ${i}`).toBeLessThan(0.1);
  }

  // RTL: cyan dot mirrors to 2px beyond the left (inline-end) edge of the 20x20 box.
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  try {
    await show({ withHarness: true, tools: [] }, 850);
    const rtlDot = await page.evaluate(() => {
      const chip = [...document.querySelectorAll<HTMLElement>('.nk-cchip')].find((el) => el.querySelector('.nk-cchip__name')?.textContent === 'Local')!;
      const dr = chip.querySelector<HTMLElement>('.nk-cchip__does')!.getBoundingClientRect();
      const dotR = chip.querySelector<HTMLElement>('.nk-cchip__dot--new')!.getBoundingClientRect();
      return { overLeft: dr.left - dotR.left, topDelta: dotR.top - dr.top };
    });
    expect(Math.abs(rtlDot.overLeft - 2)).toBeLessThan(0.5);
    expect(Math.abs(rtlDot.topDelta)).toBeLessThan(0.5);
  } finally {
    await page.evaluate(() => (document.documentElement.dir = ''));
  }

  // Reduced motion: the turning ring stops just as it does without a harness.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await show({ withHarness: true, tools: [] }, 850);
    const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.nk-cchip__does--works .nk-spin__svg')!).animationName);
    expect(anim).toBe('none');
  } finally {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});

test('the fade at each end only grows as wide as what stands behind it', async () => {
  await show({ only: 2, title: undefined, tools: [] }, 850);
  const full = await page.evaluate(() => {
    const pill = document.querySelector<HTMLElement>('.nk-scb')!;
    const sessions = document.querySelector<HTMLElement>('.nk-scb__sessions')!;
    return {
      pillW: Math.round(pill.getBoundingClientRect().width),
      start: parseFloat(sessions.style.getPropertyValue('--nk-scb-fades-start')),
      end: parseFloat(sessions.style.getPropertyValue('--nk-scb-fades-end')),
    };
  });
  expect([full.start, full.end]).toEqual([0, 0]);

  const readFades = () =>
    page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
      const sessions = document.querySelector<HTMLElement>('.nk-scb__sessions')!;
      const moreStart = scroller.scrollLeft;
      const moreEnd = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft;
      return {
        moreStart,
        moreEnd,
        start: parseFloat(sessions.style.getPropertyValue('--nk-scb-fades-start')),
        end: parseFloat(sessions.style.getPropertyValue('--nk-scb-fades-end')),
      };
    });

  // Only 8px wider than its room: end fade stays around 8px instead of 30px, leaving the plus clear.
  await show({ only: 2, title: undefined, tools: [], room: full.pillW - 8 }, 850);
  const slight = await readFades();
  expect(slight.moreEnd).toBeGreaterThanOrEqual(6);
  expect(slight.moreEnd).toBeLessThanOrEqual(10);
  expect(slight.start).toBe(0);
  expect(Math.abs(slight.end - slight.moreEnd)).toBeLessThanOrEqual(1.5);

  // Scrolled 3px in: both ends fade only by how much stands behind each edge.
  await scrollBy(3);
  const mid = await readFades();
  expect(Math.abs(mid.start - mid.moreStart)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(mid.end - mid.moreEnd)).toBeLessThanOrEqual(1.5);

  // Scrolled to the end: end fade disappears and start fade matches total overflow.
  await scrollBy(20);
  const atEnd = await readFades();
  expect(atEnd.end).toBe(0);
  expect(Math.abs(atEnd.start - atEnd.moreStart)).toBeLessThanOrEqual(1.5);

  // With plenty of overflow (> 30px), the fade reaches its full 30px width.
  await show({ sessions: [...LONG_SESSIONS], open: 's1', states: { s5: 'rests' }, title: undefined, tools: [] }, 411);
  const wide = await readFades();
  expect(wide.moreEnd).toBeGreaterThan(35);
  expect(wide.end).toBe(30);
});
