/**
 * taskRange.ts: a whole project as one line. What is done stands at the left as mountains, then comes a peak for each task that somebody
 * works on, and what nobody has begun lies ahead. Where everything stands is worked out here, and `NockerlTaskRange` draws it. The part on
 * Android has the same numbers, and the same table in its tests.
 */

/** A task that somebody works on. */
export interface Running {
  id: string;
  /** From 0 to 1, as high as its sign. */
  rise: number;
  review?: boolean | undefined;
  waits?: boolean | undefined;
}

export interface Peak {
  /** The one that it shows. With very many it stands for the ones behind it, too. */
  id: string;
  x: number;
  high: number;
  review: boolean;
  waits: boolean;
}

export interface Range {
  mountains: { x: number; high: number }[];
  peaks: Peak[];
  /** How small the peaks are, 1 when all of them have enough room. */
  small: number;
  /** Where the work ends, and where what is to do ends. After that comes the backlog. */
  worked: number;
  todo: number;
}

const PARTS = ['done', 'runs', 'todo', 'backlog'] as const;
type Rooms = Record<(typeof PARTS)[number], number>;
const sumOf = (rooms: Rooms): number => PARTS.reduce((sum, part) => sum + rooms[part], 0);

/** How high the drawing is. */
export const HIGH = 62;
/** How wide a mountain and a peak are to each side of their top, for a height of 1. */
export const MOUNTAIN = 0.57;
export const PEAK = 0.45;

/** How much of the width each part gets. */
function roomsOf(running: number, { done, todo, backlog }: Omit<Rooms, 'runs'>, width: number): Rooms {
  const least: Rooms = { done: Math.min(30 * done, width * 0.25), runs: Math.min(24 * running, width * 0.45), todo: todo ? 24 : 0, backlog: backlog ? 24 : 0 };
  const wants: Rooms = { done: 30 * done, runs: 44 * running, todo: Math.max(least.todo, 18 * todo), backlog: Math.max(least.backlog, 18 * backlog) };
  const free = width - sumOf(wants);
  // Everybody has room, and the rest lies ahead. When nothing lies ahead, the work goes from edge to edge.
  if (free >= 0) {
    const ahead = todo + backlog;
    if (ahead) return { ...wants, todo: wants.todo + (free * todo) / ahead, backlog: wants.backlog + (free * backlog) / ahead };
    const larger = width / (sumOf(wants) || 1);
    return { ...wants, done: wants.done * larger, runs: wants.runs * larger };
  }
  // Too narrow for that. Each one keeps what it needs at least, and whoever still wants more gets more of the rest.
  const rest = width - sumOf(least);
  const part = (one: keyof Rooms): number => (rest < 0 ? (least[one] * width) / sumOf(least) : least[one] + (rest * (wants[one] - least[one])) / (sumOf(wants) - sumOf(least)));
  return { done: part('done'), runs: part('runs'), todo: part('todo'), backlog: part('backlog') };
}

export function rangeOf(running: readonly Running[], counts: Omit<Rooms, 'runs'>, width: number): Range {
  const rooms = roomsOf(running.length, counts, width);

  // Mountains that have no room get closer and smaller. From 12 on, one of them stands for several.
  const n = Math.min(counts.done, Math.max(1, Math.floor(rooms.done / 12)));
  const size = Math.min(1, Math.max(0.72, rooms.done / (n || 1) / 30));
  // The heights say nothing. They are the same each time, and no two beside each other are alike.
  const drawn = Array.from({ length: n }, (_, i) => size * (24 + 24 * ((i * 0.618034 + 0.21) % 1)));
  const fits = Math.min(1, rooms.done / (2 * MOUNTAIN * Math.max(1, ...drawn)));
  const highs = drawn.map((high) => high * fits);
  const from = MOUNTAIN * (highs[0] ?? 0);
  const to = rooms.done - MOUNTAIN * (highs[n - 1] ?? 0);
  const mountains = highs.map((high, i) => ({ x: n === 1 ? rooms.done / 2 : from + ((to - from) * i) / (n - 1), high }));

  // Peaks get smaller, all of them in the same measure, so that one can still compare them.
  const m = Math.min(running.length, Math.max(1, Math.floor(rooms.runs / 16)));
  const slot = rooms.runs / (m || 1);
  const small = m ? Math.min(1, slot / 46) : 1;
  const peaks = Array.from({ length: m }, (_, i): Peak => {
    const mine = running.slice(Math.floor((i * running.length) / m), Math.floor(((i + 1) * running.length) / m));
    const rise = mine.reduce((sum, one) => sum + one.rise, 0) / mine.length;
    return { id: mine[0]!.id, x: rooms.done + slot * (i + 0.5), high: 49 * small * rise, review: mine.some((one) => one.review), waits: mine.some((one) => one.waits) };
  });

  const worked = rooms.done + rooms.runs;
  return { mountains, peaks, small, worked, todo: worked + rooms.todo };
}
