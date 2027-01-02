// Real-browser verification for NockerlCutCard:
// - switches stacked (< 980) vs side-by-side (>= 980) by its own width, never window width
// - 3-degree slanted cut everywhere (22 at 419, 39 at 752, 26 beside)
// - closed names & signs follow the slant and turn straight + cyan when opened
// - slanted :focus-visible ring matches polygon and never shifts name, sign, or rows
// - exact polygon hit-testing near slanted edges and in the 3px gap
// - quiet NockerlSelect trailing alignment matches switches, chevrons, and buttons, and opens cleanly
// - fills remaining page height when closed, page scrolls when open content overflows, and opening scrolls into view
// - a page that is scrolled to its end stays there when the app renders again, and only goes up as far as the card gets lower
// - rows that arrive while a part opens, and a window that gets narrow in the middle of it
// - RTL mirroring and 200% text scaling wrap without clipping
// - the name of an open part keeps its distance to the line above it, however wide the card is
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: (() => Promise<void>) | undefined;

beforeAll(async () => {
  ({ page, close } = await open('cut-card.tsx', ['--disable-3d-apis'], {
    viewport: { width: 1400, height: 900 },
    reducedMotion: 'reduce',
  }));
}, 30_000);

afterAll(() => close?.());

interface MountOpts {
  width: number;
  pageHeight?: number;
  initial?: string | null;
  dir?: 'ltr' | 'rtl';
  fontScale?: number;
  longNames?: boolean;
  moreRows?: number;
}

const mount = (opts: MountOpts): Promise<void> =>
  page.evaluate((o) => (globalThis as unknown as { mountCutCard: (opts: MountOpts) => void }).mountCutCard(o), opts);

test('switches stacked vs beside by its own width (980), uses 3-degree cut everywhere, and fills remaining page height', async () => {
  // 419px card inside a 1400px window MUST stack vertically with cut = 22.
  await mount({ width: 419, pageHeight: 900 });
  const stacked = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.nk-cc')!;
    const strips = [...card.querySelectorAll<HTMLElement>('.nk-cc__strip')];
    const word0 = strips[0]!.querySelector<HTMLElement>('.nk-cc__words')!;
    const sign0 = strips[0]!.querySelector<HTMLElement>('.nk-cc__sign')!;
    return {
      isBeside: card.classList.contains('nk-cc--beside'),
      cut: getComputedStyle(card).getPropertyValue('--cut').trim(),
      cardHeight: Math.round(card.getBoundingClientRect().height),
      stackedBelow: strips[1]!.getBoundingClientRect().top > strips[0]!.getBoundingClientRect().top,
      wordRotate: word0.style.rotate,
      signRotate: sign0.style.rotate,
      mountedContentCount: card.querySelectorAll('.nk-cc__rows').length,
    };
  });
  expect(stacked.isBeside).toBe(false);
  expect(stacked.cut).toBe('22px');
  // 900 - 56 head - 20 paddingBottom = 824px filled automatically.
  expect(Math.abs(stacked.cardHeight - 824)).toBeLessThanOrEqual(2);
  expect(stacked.stackedBelow).toBe(true);
  expect(parseFloat(stacked.wordRotate)).toBeCloseTo(-Math.atan(22 / 419), 3);
  expect(parseFloat(stacked.signRotate)).toBeCloseTo(-Math.atan(22 / 419), 3);
  expect(stacked.mountedContentCount).toBe(0);

  // 752px card: still stacked, cut = 39.
  await mount({ width: 752, pageHeight: 900 });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.nk-cc')!).getPropertyValue('--cut').trim())).toBe('39px');

  // 980px card: switches to side-by-side with cut = 26 and height = 500.
  await mount({ width: 980, pageHeight: 900 });
  const beside = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.nk-cc')!;
    const strips = [...card.querySelectorAll<HTMLElement>('.nk-cc__strip')];
    const word0 = strips[0]!.querySelector<HTMLElement>('.nk-cc__words')!;
    return {
      isBeside: card.classList.contains('nk-cc--beside'),
      cut: getComputedStyle(card).getPropertyValue('--cut').trim(),
      cardHeight: Math.round(card.getBoundingClientRect().height),
      sideBySide: strips[1]!.getBoundingClientRect().left > strips[0]!.getBoundingClientRect().left,
      wordRotate: parseFloat(word0.style.rotate),
    };
  });
  expect(beside.isBeside).toBe(true);
  expect(beside.cut).toBe('26px');
  expect(beside.cardHeight).toBe(500);
  expect(beside.sideBySide).toBe(true);
  expect(beside.wordRotate).toBeCloseTo(Math.atan(26 / 500) - Math.PI / 2, 2);
});

test('opening turns name and sign straight in cyan, renders content only while open, and aligns quiet select flush with other row ends', async () => {
  await mount({ width: 419, pageHeight: 900, initial: 'voice' });
  const voice = await page.evaluate(() => {
    const openStrip = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="voice"]')!;
    const word = openStrip.querySelector<HTMLElement>('.nk-cc__words')!;
    const sign = openStrip.querySelector<HTMLElement>('.nk-cc__sign')!;
    const selArrow = openStrip.querySelector<HTMLElement>('.nk-sel--quiet .nk-sel__chev svg')!.getBoundingClientRect();
    const navArrow = openStrip.querySelector<HTMLElement>('.nk-li__chev svg')!.getBoundingClientRect();
    const sw = openStrip.querySelector<HTMLElement>('[role="switch"]')!.getBoundingClientRect();
    return {
      wordRotate: parseFloat(word.style.rotate),
      signRotate: parseFloat(sign.style.rotate),
      mountedPanels: document.querySelectorAll('.nk-cc__rows').length,
      selRight: selArrow.right,
      navRight: navArrow.right,
      switchRight: sw.right,
    };
  });
  expect(voice.wordRotate).toBe(0);
  expect(voice.signRotate).toBe(0);
  expect(voice.mountedPanels).toBe(1);
  // Quiet select chevron right edge aligns within 4px of nav chevron and switch right edge (no 8px inset gap).
  expect(Math.abs(voice.selRight - voice.navRight)).toBeLessThanOrEqual(4);
  expect(Math.abs(voice.selRight - voice.switchRight)).toBeLessThanOrEqual(4);

  // Quiet select opens its popover cleanly above the cut card without clipping.
  await page.locator('.nk-cc__strip[data-id="voice"] .nk-sel__trigger--quiet').first().click();
  expect(await page.locator('[role="listbox"]').isVisible()).toBe(true);
  await page.keyboard.press('Escape');
});

test('polygon hit testing near a slanted edge hits the strip visually under the pointer and ignores the 3px gap', async () => {
  await mount({ width: 419, pageHeight: 900 });
  const coords = await page.evaluate(() => {
    const strips = [...document.querySelectorAll<HTMLElement>('.nk-cc__strip')];
    const r0 = strips[0]!.getBoundingClientRect();
    const r1 = strips[1]!.getBoundingClientRect();
    const cut = 22;
    return {
      // Bottom-left of strip 0 (above its slanted bottom edge, yet inside strip 1's bounding rect):
      aboveSlant: { x: r0.left + 12, y: r0.bottom - 5 },
      // Top-right of strip 1 (below strip 1's slanted top edge, yet inside strip 0's bounding rect):
      belowSlant: { x: r1.right - 12, y: r1.top + 5 },
      // Center of the 3px gap between strip 0 and strip 1 at midpoint x:
      inGap: { x: r0.left + r0.width / 2, y: r0.bottom - cut / 2 + 1.5 },
    };
  });

  await page.mouse.click(coords.inGap.x, coords.inGap.y);
  expect(await page.locator('.nk-cc__strip[data-open="true"]').count()).toBe(0);

  await page.mouse.click(coords.aboveSlant.x, coords.aboveSlant.y);
  expect(await page.locator('.nk-cc__strip[data-open="true"]').getAttribute('data-id')).toBe('look');

  await mount({ width: 419, pageHeight: 900 });
  await page.mouse.click(coords.belowSlant.x, coords.belowSlant.y);
  expect(await page.locator('.nk-cc__strip[data-open="true"]').getAttribute('data-id')).toBe('sounds');
});

test('slanted :focus-visible ring paints along the polygon without shifting the name, sign, or rows', async () => {
  await mount({ width: 419, pageHeight: 900, initial: 'sounds' });
  const snapshot = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.nk-cc__strip')].slice(0, 2).map((strip) =>
        [...strip.querySelectorAll<HTMLElement>('.nk-cc__words, .nk-cc__sign')].map((el) => {
          const r = el.getBoundingClientRect();
          return [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10];
        }),
      ),
    );
  const before = await snapshot();
  await page.keyboard.press('Tab');
  const focusInfo = await page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="look"]')!;
    const inner = strip.querySelector<HTMLElement>('.nk-cc__in')!;
    const sr = strip.getBoundingClientRect();
    const ir = inner.getBoundingClientRect();
    return {
      ringInset: Math.round(ir.left - sr.left),
      beforeContent: getComputedStyle(strip.querySelector('.nk-cc__cut')!, '::before').content,
    };
  });
  expect(focusInfo.ringInset).toBe(4);
  expect(focusInfo.beforeContent).not.toBe('none');
  expect(await snapshot()).toEqual(before);
});

test('the name of an open part keeps its distance to the line above it, however wide the card is', async () => {
  const openAt = async (width: number, id: string): Promise<Record<'air' | 'rows' | 'sign', number>> => {
    await mount({ width, pageHeight: 900, initial: id });
    return page.evaluate((part) => {
      const strip = document.querySelector<HTMLElement>(`.nk-cc__strip[data-id="${part}"]`)!;
      const [all, name, sign, rows] = [strip, ...['.nk-cc__words', '.nk-cc__sign', '.nk-cc__rows'].map((one) => strip.querySelector(one)!)].map((one) => one!.getBoundingClientRect());
      const cut = parseFloat(getComputedStyle(strip).getPropertyValue('--cut'));
      const line = part === 'look' ? 0 : cut * (1 - (name!.left - all!.left) / all!.width);
      return { air: name!.top - all!.top - line, rows: rows!.top - name!.bottom, sign: (sign!.top + sign!.bottom - name!.top - name!.bottom) / 2 };
    }, id);
  };
  for (const id of ['look', 'voice', 'server']) {
    const phone = await openAt(419, id);
    expect(phone.air).toBeGreaterThan(12);
    for (const width of [717, 829, 979]) {
      const wide = await openAt(width, id);
      for (const what of ['air', 'rows', 'sign'] as const) expect(Math.abs(wide[what] - phone[what])).toBeLessThan(1);
    }
  }
});

test('opening a tall part lets the page scroll and keeps its head in view with as much content as fits', async () => {
  await mount({ width: 419, pageHeight: 540 });
  // Open Account (4th strip, near bottom of the 540px viewport).
  await page.locator('.nk-cc__strip[data-id="account"] .nk-cc__head').click();
  const view = await page.evaluate(() => {
    const scroller = document.getElementById('cut-page')!;
    const strip = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="account"]')!;
    const head = strip.querySelector<HTMLElement>('.nk-cc__head')!;
    const sr = scroller.getBoundingClientRect();
    const hr = head.getBoundingClientRect();
    return {
      scrollTop: scroller.scrollTop,
      headVisibleTop: hr.top >= sr.top - 1,
      headVisibleBottom: hr.bottom <= sr.bottom + 1,
      pageScrolls: scroller.scrollHeight > scroller.clientHeight,
    };
  });
  expect(view.pageScrolls).toBe(true);
  expect(view.scrollTop).toBeGreaterThan(0);
  expect(view.headVisibleTop).toBe(true);
  expect(view.headVisibleBottom).toBe(true);
});

test('a page that is scrolled to its end stays there when the app renders again, below and beside each other', async () => {
  for (const width of [419, 1160]) {
    await mount({ width, pageHeight: 600, initial: 'server', moreRows: 16 });
    const [before, after] = await page.evaluate(async () => {
      const scroller = document.getElementById('cut-page')!;
      scroller.scrollTop = scroller.scrollHeight;
      const was = scroller.scrollTop;
      (globalThis as unknown as { renderCutCardAgain: () => void }).renderCutCardAgain();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return [was, scroller.scrollTop];
    });
    expect(before).toBeGreaterThan(200);
    expect(after).toBe(before);
  }
});

test('a page that is scrolled to its end goes up with the card that closes, and does not jump', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    for (const width of [419, 1160]) {
      await mount({ width, pageHeight: 600, initial: 'server', moreRows: 16 });
      const way = await page.evaluate(async () => {
        const scroller = document.getElementById('cut-page')!;
        scroller.scrollTop = scroller.scrollHeight;
        const places = [scroller.scrollTop];
        const highs = [scroller.scrollHeight];
        document.querySelector<HTMLElement>('.nk-cc__strip[data-id="server"] .nk-cc__head')!.click();
        for (let i = 0; i < 70; i++) {
          await new Promise((done) => requestAnimationFrame(done));
          places.push(scroller.scrollTop);
          highs.push(scroller.scrollHeight);
        }
        return { places, highs, room: scroller.clientHeight };
      });
      // It is always as far down as the page is high, from the first picture to the last one.
      const ahead = way.places.map((place, i) => way.highs[i]! - way.room - place);
      expect(way.places[0]).toBeGreaterThan(200);
      expect(Math.max(...ahead)).toBeLessThanOrEqual(2);
      expect(way.places.at(-1)).toBeLessThan(way.places[0]! - 200);
    }
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
});

test('supports RTL mirroring and 200% text scaling with wrapped headings and zero clipping', async () => {
  await mount({ width: 419, pageHeight: 900, dir: 'rtl', initial: 'voice' });
  const rtl = await page.evaluate(() => {
    const closed = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="look"]')!;
    const open = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="voice"]')!;
    const cw = closed.querySelector<HTMLElement>('.nk-cc__words')!.getBoundingClientRect();
    const cs = closed.querySelector<HTMLElement>('.nk-cc__sign')!.getBoundingClientRect();
    const ow = open.querySelector<HTMLElement>('.nk-cc__words')!.getBoundingClientRect();
    const os = open.querySelector<HTMLElement>('.nk-cc__sign')!.getBoundingClientRect();
    return {
      closedWordRightOfSign: cw.left > cs.right,
      openWordRightOfSign: ow.left > os.right,
      closedRotate: parseFloat(closed.querySelector<HTMLElement>('.nk-cc__words')!.style.rotate),
    };
  });
  expect(rtl.closedWordRightOfSign).toBe(true);
  expect(rtl.openWordRightOfSign).toBe(true);
  expect(rtl.closedRotate).toBeGreaterThan(0);

  // 200% text size with a long heading wraps cleanly without overlapping sign or clipping.
  await mount({ width: 419, pageHeight: 900, fontScale: 2, longNames: true, initial: 'look' });
  const scaled = await page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="look"]')!;
    const word = strip.querySelector<HTMLElement>('.nk-cc__words')!.getBoundingClientRect();
    const sign = strip.querySelector<HTMLElement>('.nk-cc__sign')!.getBoundingClientRect();
    const sr = strip.getBoundingClientRect();
    return {
      noOverlap: word.right <= sign.left + 1,
      insideLeft: word.left >= sr.left,
      insideTop: word.top >= sr.top,
    };
  });
  expect(scaled.noOverlap).toBe(true);
  expect(scaled.insideLeft).toBe(true);
  expect(scaled.insideTop).toBe(true);
});

test('animates with springs on open and keeps closing content mounted until fade finishes', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await mount({ width: 419, pageHeight: 900, initial: 'sounds' });
    const startH = await page.evaluate(
      () => document.querySelector<HTMLElement>('.nk-cc__strip[data-id="voice"]')!.getBoundingClientRect().height,
    );
    await page.locator('.nk-cc__strip[data-id="voice"] .nk-cc__head').click();
    await page.waitForTimeout(90);
    const mid = await page.evaluate(() => {
      const voice = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="voice"]')!;
      const soundsRows = document.querySelector<HTMLElement>('.nk-cc__strip[data-id="sounds"] .nk-cc__rows');
      return {
        voiceH: voice.getBoundingClientRect().height,
        voiceRot: parseFloat(voice.querySelector<HTMLElement>('.nk-cc__words')!.style.rotate),
        soundsStillMounted: soundsRows !== null,
        soundsOpacity: soundsRows ? parseFloat(soundsRows.style.opacity || '1') : 0,
      };
    });
    expect(mid.voiceH).toBeGreaterThan(startH + 20);
    expect(mid.soundsStillMounted).toBe(true);
    expect(mid.soundsOpacity).toBeLessThan(0.95);
    expect(mid.soundsOpacity).toBeGreaterThan(0);

    // Mid-flight tap on another part switches smoothly without throwing or losing state.
    await page.locator('.nk-cc__strip[data-id="account"] .nk-cc__head').click();
    await page.waitForTimeout(950);
    const end = await page.evaluate(() => ({
      accountOpen: document.querySelector('.nk-cc__strip[data-id="account"]')?.getAttribute('data-open'),
      soundsRows: document.querySelector('.nk-cc__strip[data-id="sounds"] .nk-cc__rows') !== null,
      voiceRows: document.querySelector('.nk-cc__strip[data-id="voice"] .nk-cc__rows') !== null,
      accountRows: document.querySelector('.nk-cc__strip[data-id="account"] .nk-cc__rows') !== null,
    }));
    expect(end.accountOpen).toBe('true');
    expect(end.soundsRows).toBe(false);
    expect(end.voiceRows).toBe(false);
    expect(end.accountRows).toBe(true);
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
});

test('rows that arrive while a part opens make it higher on its way, and the page goes along', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await mount({ width: 419, pageHeight: 620 });
    const seen = await page.evaluate(async () => {
      const box = document.querySelector<HTMLElement>('#cut-page')!;
      const strip = box.querySelector<HTMLElement>('.nk-cc__strip[data-id="server"]')!;
      const highs: { at: number; high: number }[] = [];
      strip.querySelector<HTMLElement>('.nk-cc__head')!.click();
      const begin = performance.now();
      let areHere = false;
      await new Promise<void>((done) => {
        const next = (now: number): void => {
          highs.push({ at: now, high: strip.getBoundingClientRect().height });
          if (!areHere && now - begin > 120) {
            areHere = true;
            (globalThis as unknown as { giveCutCardRows: (rows: number) => void }).giveCutCardRows(5);
          }
          if (now - begin > 1600) done();
          else requestAnimationFrame(next);
        };
        requestAnimationFrame(next);
      });
      const [around, name] = [box.getBoundingClientRect(), strip.querySelector('.nk-cc__words')!.getBoundingClientRect()];
      const rows = strip.querySelectorAll('.nk-li');
      return {
        fastest: Math.max(...highs.slice(1).map(({ at, high }, i) => (high - highs[i]!.high - 2) / (at - highs[i]!.at))),
        grown: highs.at(-1)!.high - highs[0]!.high,
        nameIsIn: name.top >= around.top && name.bottom <= around.bottom,
        lastRowIsIn: rows[rows.length - 1]!.getBoundingClientRect().bottom <= around.bottom,
      };
    });
    expect(seen.grown).toBeGreaterThan(250);
    // Its spring never makes more than three pixels in a thousandth of a second. All at once is seven times that.
    expect(seen.fastest).toBeLessThan(4);
    expect(seen.nameIsIn).toBe(true);
    expect(seen.lastRowIsIn).toBe(true);
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
});

test('a window that gets narrow while a part closes has everything below each other at once, and nothing left of that part', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await mount({ width: 1200, pageHeight: 820, initial: 'voice' });
    await page.locator('.nk-cc__strip[data-id="voice"] .nk-cc__head').click();
    await page.waitForTimeout(60);
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#cut-page')!.style.width = '419px';
    });
    const look = (): Promise<unknown> =>
      page.evaluate(() => {
        const strips = [...document.querySelectorAll<HTMLElement>('.nk-cc__strip')].map((el) => el.getBoundingClientRect());
        return {
          left: [...new Set(strips.map(({ left }) => Math.round(left)))].length,
          wide: [...new Set(strips.map(({ width }) => Math.round(width)))],
          high: Math.round(document.querySelector('.nk-cc')!.getBoundingClientRect().height),
          contents: document.querySelectorAll('.nk-cc__rows').length,
        };
      });
    await page.waitForTimeout(100);
    const now = await look();
    expect(now).toEqual({ left: 1, wide: [419], high: 744, contents: 0 });
    await page.waitForTimeout(900);
    expect(await look()).toEqual(now);
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
});
