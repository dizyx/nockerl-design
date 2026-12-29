import { expect, test } from 'bun:test';
import { alongside, besideMenu, dropdown, isOnTheWay, place, type Box, type Dropdown, type Place, type Side, type Size, type Wish } from './place';

const SIDES: Side[] = ['top', 'bottom', 'left', 'right'];
const tooltip = (side: Side, inStage = false): Wish => ({ side, gap: 8, edge: 8, corner: 10, inStage });

/** How the tooltip and the popover did it by themselves up to 2.6.1. */
function before(button: Box, part: Size, room: Size, wished: Side, { gap, edge, corner }: Pick<Wish, 'gap' | 'edge' | 'corner'>): Omit<Place, 'high'> {
  const { left: ax, top: ay, width: aw, height: ah } = button;
  const { width: w, height: h } = part;
  const fits = { top: ay - gap - h >= edge, bottom: ay + ah + gap + h <= room.height - edge, left: ax - gap - w >= edge, right: ax + aw + gap + w <= room.width - edge };
  const opposite = ({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const)[wished];
  const side = !fits[wished] && fits[opposite] ? opposite : wished;
  const across = side === 'top' || side === 'bottom';
  let left = across ? ax + aw / 2 - w / 2 : side === 'right' ? ax + aw + gap : ax - gap - w;
  let top = across ? (side === 'bottom' ? ay + ah + gap : ay - gap - h) : ay + ah / 2 - h / 2;
  left = Math.min(Math.max(edge, left), room.width - w - edge);
  top = Math.min(Math.max(edge, top), room.height - h - edge);
  const beak = across ? Math.min(Math.max(corner, ax + aw / 2 - left), w - corner) : Math.min(Math.max(corner, ay + ah / 2 - top), h - corner);
  return { side, left, top, beak };
}

test('in a stage, a tooltip and a popover stand to the pixel where they stood in 2.6.1', () => {
  const room = { width: 640, height: 300 };
  let compared = 0;
  for (const side of SIDES)
    for (const part of [{ width: 61, height: 24 }, { width: 220, height: 56.5 }, { width: 700, height: 330 }])
      for (const [width, height] of [[40, 40], [97.25, 20], [600, 280]] as const)
        for (let left = -30; left < 660; left += 16.5)
          for (let top = -30; top < 320; top += 9.75) {
            const button = { left, top, width, height };
            const { high: _, ...at } = place(button, part, room, tooltip(side, true));
            expect(at).toEqual(before(button, part, room, side, { gap: 8, edge: 8, corner: 10 }));
            const popover = { gap: 12, edge: 10, corner: 14 };
            const { high: __, ...its } = place(button, part, room, { side, inStage: true, ...popover });
            expect(its).toEqual(before(button, part, room, side, popover));
            compared += 1;
          }
  expect(compared).toBeGreaterThan(50_000);
});

test('in the window, it takes every side that has room, first the opposite one', () => {
  const part = { width: 120, height: 24 };
  const wide = { width: 1000, height: 700 };
  const side = (button: Box, wished: Side, room = wide): Side => place(button, part, room, tooltip(wished)).side;
  expect(side({ left: 480, top: 330, width: 40, height: 40 }, 'bottom')).toBe('bottom');
  expect(side({ left: 480, top: 650, width: 40, height: 40 }, 'bottom')).toBe('top');
  expect(side({ left: 950, top: 330, width: 40, height: 40 }, 'right')).toBe('left');
  // As wide as the window: neither at its left nor at its right, so below. And as high as the window: at its right.
  expect(side({ left: 10, top: 330, width: 980, height: 40 }, 'right')).toBe('bottom');
  expect(side({ left: 10, top: 650, width: 980, height: 40 }, 'left')).toBe('top');
  expect(side({ left: 10, top: 10, width: 40, height: 680 }, 'bottom')).toBe('right');
});

test('without room anywhere, it goes where there is the most and stays inside', () => {
  const room = { width: 300, height: 100 };
  const at = place({ left: 0, top: 30, width: 300, height: 60 }, { width: 120, height: 24 }, room, tooltip('bottom'));
  expect(at).toEqual({ side: 'top', left: 90, top: 8, beak: 60, high: 14 });
});

test('the beak points at the button also when the tooltip had to slide, and never stands in a round corner', () => {
  const at = (left: number): number => place({ left, top: 100, width: 40, height: 40 }, { width: 200, height: 24 }, { width: 800, height: 600 }, tooltip('bottom')).beak;
  expect([at(380), at(60), at(0), at(-60), at(760)]).toEqual([100, 72, 12, 10, 188]);
});

test('a list opens below its button, else above it, else where there is more room, and never leaves the window', () => {
  const at = (top: number, list: number, room = 700): Dropdown => dropdown({ top, height: 60 }, list, room, { gap: 4, edge: 8 });
  expect(at(100, 250)).toEqual({ side: 'bottom', from: 164, high: 528 });
  // One pixel decides.
  expect([at(378, 250).side, at(379, 250).side]).toEqual(['bottom', 'top']);
  expect(at(600, 250)).toEqual({ side: 'top', from: 596, high: 588 });
  // No room on either side.
  expect([at(100, 250, 300), at(150, 250, 300)]).toEqual([{ side: 'bottom', from: 164, high: 128 }, { side: 'top', from: 146, high: 138 }]);
  // The button is outside of the window: something above it has grown, or the page was scrolled.
  expect([at(900, 250), at(-200, 250)]).toEqual([{ side: 'top', from: 692, high: 684 }, { side: 'bottom', from: 8, high: 684 }]);
});

test('a part that is too high for its side says how high it may be, and never higher than the window', () => {
  const high = (top: number, side: Side, height = 900): number => place({ left: 0, top, width: 300, height: 40 }, { width: 200, height }, { width: 300, height: 700 }, { side, gap: 12, edge: 10, corner: 14, inStage: false }).high;
  // Below, above although it should be below, and with the button outside of the window.
  expect([high(100, 'bottom'), high(500, 'bottom'), high(2000, 'bottom')]).toEqual([538, 478, 680]);
});

test('a menu begins with its button, ends with it when there is no room, and never leaves the window', () => {
  const at = (left: number, inStage = false): number => alongside({ left, width: 40 }, 200, 800, 8, inStage);
  expect([at(100), at(592), at(593), at(755), at(790), at(-90)]).toEqual([100, 592, 433, 592, 592, 8]);
  expect(at(755, true)).toBe(595); // as in 2.6.1
  expect(alongside({ left: 40, width: 40 }, 200, 210, 8, false)).toBe(8); // a window that is too narrow for it
});

test('the list of an entry stands 10 beside its menu and 5 below the entry, on the side that has room', () => {
  const at = (left: number, entry: number, room = 800): number[] => Object.values(besideMenu({ left, width: 200 }, entry, { width: 180, height: 120 }, { width: room, height: 600 }, 8));
  expect([at(100, 200), at(402, 200), at(403, 200)]).toEqual([[310, 205], [612, 205], [213, 205]]);
  // In a corner it slides up. And on a phone it lies over its menu, on the side that has more room.
  expect([at(590, 560), at(20, 100, 411), at(180, 100, 411)]).toEqual([[400, 472], [223, 105], [8, 105]]);
});

test('the mouse is on its way to a list as long as it goes there, and not when it goes down, past it or back', () => {
  const list = { left: 210, right: 400, top: 105, bottom: 245 };
  const from = { x: 60, y: 118 };
  const to = (x: number, y: number, before = from): boolean => isOnTheWay(from, before, { x, y }, list);
  // Straight to its lower corner, and with a hand that trembles.
  expect([to(135, 181), to(135, 185), to(135, 190)]).toEqual([true, true, false]);
  expect([to(62, 122), to(62, 140), to(90, 90)]).toEqual([true, false, false]);
  // Back again, a little and all the way.
  expect([to(130, 160, { x: 135, y: 165 }), to(40, 118)]).toEqual([false, false]);
  // The list stands at the left.
  const other = { left: -200, right: -10, top: 105, bottom: 245 };
  expect([isOnTheWay(from, from, { x: 25, y: 170 }, other), isOnTheWay(from, from, { x: 95, y: 170 }, other)]).toEqual([true, false]);
  // On a phone it lies over its menu, and then there is no way.
  expect(isOnTheWay({ x: 250, y: 118 }, { x: 250, y: 118 }, { x: 251, y: 122 }, list)).toBe(false);
});
