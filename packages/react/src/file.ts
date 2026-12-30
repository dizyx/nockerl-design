/** file.ts: a file as an app gives it to the window for a file, and what stands there when it can't be shown. */
import type { ReactNode } from 'react';
import type { NockerlFileName } from './fileName.js';

/** What is in a file, or why it can't be shown. */
export type NockerlFileContent =
  /** A text. With a `page`, one can choose between "Preview" and "Code": the page is what a parser has made out of the text, and stands in a `NockerlProse` for reading. */
  | { kind: 'text'; text: string; page?: ReactNode }
  /** A picture. How large it is stands in the place of the folder, `bytes` too. */
  | { kind: 'picture'; src: string; width?: number | undefined; height?: number | undefined; bytes?: number | undefined }
  /** It is larger than what can be shown, and `most` is that, in bytes. */
  | { kind: 'large'; bytes: number; most: number }
  /** Nobody can read it. `what` says what it is, like "a font". */
  | { kind: 'other'; what?: string | undefined }
  /** It could not be loaded. `why` is a sentence, and with `onRetry` there is a button. */
  | { kind: 'failed'; why?: string | undefined; onRetry?: (() => void) | undefined };

/** A file, and what it is about. */
export interface NockerlFile extends NockerlFileName {
  /** What is in it. Without it, the file still loads. */
  content?: NockerlFileContent | undefined;
}

/** "214 KB" or "1.5 MB". */
export function bytesSaid(bytes: number): string {
  let [value, unit] = [bytes, 0];
  const shown = (): number => (value < 10 ? Math.round(value * 10) / 10 : Math.round(value));
  for (; shown() >= 1000 && unit < 3; unit++) value /= 1000;
  return unit === 0 ? `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}` : `${shown()} ${['', 'KB', 'MB', 'GB'][unit]}`;
}

/** "2560 × 1600 · 214 KB", as far as somebody knows it. */
export function pictureSaid({ width, height, bytes }: { width?: number | undefined; height?: number | undefined; bytes?: number | undefined }): string | undefined {
  return [width && height ? `${width} × ${height}` : '', bytes === undefined ? '' : bytesSaid(bytes)].filter(Boolean).join(' · ') || undefined;
}

/** What a file will look like, as far as its name says it. A page has no lines, so with one behind its name it opens as code. */
export function lookOf({ path, line }: NockerlFileName): 'page' | 'code' | 'picture' {
  if (/\.(?:png|jpe?g|gif|webp|avif|heic|svg|ico)$/i.test(path)) return 'picture';
  return line === undefined && /\.(?:md|mdx|markdown)$/i.test(path) ? 'page' : 'code';
}

/** So many lines are there at once. A longer file waits until its window stands still. */
const SHORT = 200;
export const isShort = (text: string): boolean => text.split('\n', SHORT + 2).length <= SHORT + 1;
