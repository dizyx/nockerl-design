import { expect, test } from 'bun:test';
import { dropdown, place, type Box, type Dropdown, type Side, type Size, type Wish } from './place';

const SIDES: Side[] = ['top', 'bottom', 'left', 'right'];
const tooltip = (side: Side, inStage = false): Wish => ({ side, gap: 8, edge: 8, corner: 10, inStage });

/** How the tooltip did it by itself up to 2.6.1. */
function before(button: Box, part: Size, room: Size, wished: Side): ReturnType<typeof place> {
  const { left: ax, top: ay, width: aw, height: ah } = button;
  const { width: w, height: h } = part;
  const fits = { top: ay - 8 - h >= 8, bottom: ay + ah + 8 + h <= room.height - 8, left: ax - 8 - w >= 8, right: ax + aw + 8 + w <= room.width - 8 };
  const opposite = ({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const)[wished];
  const side = !fits[wished] && fits[opposite] ? opposite : wished;
  const across = side === 'top' || side === 'bottom';
  let left = across ? ax + aw / 2 - w / 2 : side === 'right' ? ax + aw + 8 : ax - 8 - w;
  let top = across ? (side === 'bottom' ? ay + ah + 8 : ay - 8 - h) : ay + ah / 2 - h / 2;
  left = Math.min(Math.max(8, left), room.width - w - 8);
  top = Math.min(Math.max(8, top), room.height - h - 8);
  const beak = across ? Math.min(Math.max(10, ax + aw / 2 - left), w - 10) : Math.min(Math.max(10, ay + ah / 2 - top), h - 10);
  return { side, left, top, beak };
}

test('in a stage, a tooltip stands to the pixel where it stood in 2.6.1', () => {
  const room = { width: 640, height: 300 };
  let compared = 0;
  for (const side of SIDES)
    for (const part of [{ width: 61, height: 24 }, { width: 220, height: 56.5 }, { width: 700, height: 330 }])
      for (const [width, height] of [[40, 40], [97.25, 20], [600, 280]] as const)
        for (let left = -30; left < 660; left += 16.5)
          for (let top = -30; top < 320; top += 9.75) {
            const button = { left, top, width, height };
            expect(place(button, part, room, tooltip(side, true))).toEqual(before(button, part, room, side));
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
  expect(at).toEqual({ side: 'top', left: 90, top: 8, beak: 60 });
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
