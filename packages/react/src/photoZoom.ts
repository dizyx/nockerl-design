/**
 * photoZoom.ts: the numbers behind one photo that is as large as the window. How large it is there, how it gets there from its place on the
 * page, and what somebody sees who goes closer. Nothing here knows of the page.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Room {
  width: number;
  height: number;
}

/** A box on the way from one to the other. 0 is the first and 1 the second. */
export const between = (a: Box, b: Box, part: number): Box => {
  const at = (side: keyof Box): number => a[side] + (b[side] - a[side]) * part;
  return { x: at('x'), y: at('y'), width: at('width'), height: at('height') };
};

/** A small picture is not blown up more than that. */
const BLOWN_UP = 2;
/** As large as the window allows, in the middle of it. `size` is how large the photo is in pixels. */
export function fitted(size: Room, room: Room): Box {
  const part = Math.min(room.width / size.width, room.height / size.height, BLOWN_UP);
  const [width, height] = [size.width * part, size.height * part];
  return { x: (room.width - width) / 2, y: (room.height - height) / 2, width, height };
}

/** How much closer somebody has gone, and how far the photo is moved for that, from the middle of the window. */
export interface Zoom {
  scale: number;
  x: number;
  y: number;
}
export const FAR: Zoom = { scale: 1, x: 0, y: 0 };
const CLOSEST = 8;

/** No edge of the photo comes further in than the edge of the window. A side that has room there stands in the middle. */
export function held({ scale, x, y }: Zoom, photo: Room, room: Room): Zoom {
  const hold = (at: number, side: keyof Room): number => {
    const most = Math.max(0, (photo[side] * scale - room[side]) / 2);
    return Math.min(most, Math.max(-most, at)) + 0;
  };
  return { scale, x: hold(x, 'width'), y: hold(y, 'height') };
}

/** Goes closer, or further away. What lies at `point` stays there. */
export function zoomed(from: Zoom, scale: number, point: { x: number; y: number }, photo: Room, room: Room): Zoom {
  const next = Math.min(CLOSEST, Math.max(1, scale));
  const [x, y] = [point.x - room.width / 2, point.y - room.height / 2];
  const part = next / from.scale;
  return held({ scale: next, x: x - (x - from.x) * part, y: y - (y - from.y) * part }, photo, room);
}

/** What a double click does: as close as the photo has pixels, but at least twice as close. And from there back. */
export function closer(from: Zoom, point: { x: number; y: number }, size: Room, photo: Room, room: Room): Zoom {
  return from.scale > 1.01 ? FAR : zoomed(from, Math.min(4, Math.max(2, size.width / photo.width)), point, photo, room);
}
