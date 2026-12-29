/**
 * The short messages that are waiting or shown. This is not a part of React, so `nockerlToast` can be called from
 * anywhere: from a component, or from a file that only talks to a server. `NockerlToastHost` shows them.
 */
import { staysForGood, type NockerlToastOptions, type NockerlToastPlace } from './Toast.js';

/** One message on the screen. */
export interface Shown {
  key: number;
  /** Counts how often it was replaced. */
  version: number;
  options: NockerlToastOptions;
  /** It is on its way out. */
  leaves: boolean;
}

/** The same as on Android and the Mac. */
const STAYS = 5000;
const AT_MOST = 3;
/** The page takes this long to close the gap. */
const GOES = 280;

let all: readonly Shown[] = [];
let count = 0;
/** Where the host puts a message that does not say it. Only for counting. */
let usual: NockerlToastPlace = 'bottom';
const listeners = new Set<() => void>();

function change(next: readonly Shown[]): void {
  all = next;
  for (const listener of listeners) listener();
}

export const read = (): readonly Shown[] => all;
const NONE: readonly Shown[] = [];
/** A server shows none. */
export const readOnServer = (): readonly Shown[] => NONE;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setUsual(place: NockerlToastPlace): void {
  usual = place;
}

export function close(key: number): void {
  if (!all.some((one) => one.key === key && !one.leaves)) return;
  change(all.map((one) => (one.key === key ? { ...one, leaves: true } : one)));
  setTimeout(() => change(all.filter((one) => one.key !== key)), GOES);
}

/** The oldest one makes room. One that stays until somebody closes it does so only when there is no other. */
function makeRoom(place: NockerlToastPlace): void {
  const there = all.filter((one) => !one.leaves && (one.options.place ?? usual) === place);
  if (there.length <= AT_MOST) return;
  const older = there.slice(0, -1);
  close((older.find((one) => !staysForGood(one.options.duration)) ?? older[0]!).key);
}

/**
 * Shows a short message, from anywhere:
 *
 * nockerlToast({ intent: 'error', title: 'Failed to create task', message: reason });
 *
 * It needs one `<NockerlToastHost />` in the app. What it returns takes the message away again.
 */
export function nockerlToast(options: NockerlToastOptions): () => void {
  // What a server says would be shown to everybody.
  if (typeof window === 'undefined') return () => {};
  const message = { ...options, duration: options.duration ?? STAYS };
  const same = options.id === undefined ? undefined : all.find((one) => one.options.id === options.id && !one.leaves);
  const key = same?.key ?? ++count;
  if (same) change(all.map((one) => (one.key === key ? { ...one, options: message, version: one.version + 1 } : one)));
  else {
    change([...all, { key, version: 0, options: message, leaves: false }]);
    makeRoom(message.place ?? usual);
  }
  if (process.env.NODE_ENV !== 'production' && listeners.size === 0)
    console.warn('[nockerl-design] nockerlToast() waits for a <NockerlToastHost />. One belongs at the end of the app.');
  return () => close(key);
}
