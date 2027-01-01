/** file.ts: a file as an app gives it to the window for a file, and what stands there when it can't be shown. */
import type { ReactNode } from 'react';
import type { NockerlDiffLine } from './diffRows.js';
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

/** What has changed in a file. As long as there is nothing in it, that still loads. */
export interface NockerlFileChange {
  /** All of its text from before. A new file has none. */
  before?: string | undefined;
  /** All of its text as it is now, and what "Code" and "Copy" take. A file that is gone has none. */
  after?: string | undefined;
  /** The lines, when somebody else has compared them already, as for a `NockerlDiff`. */
  lines?: NockerlDiffLine[] | undefined;
  /** Why nobody can show the change. It is a sentence: "This file is larger than 1 MB." */
  why?: string | undefined;
}

/** A file, and what it is about. */
export interface NockerlFile extends NockerlFileName {
  /** What is in it. Without it, the file still loads, unless its `change` has the text. */
  content?: NockerlFileContent | undefined;
  /** What has changed in it. The window begins with that, and one can choose "Code" to see all of the file. */
  change?: NockerlFileChange | undefined;
}

/** How somebody can look at a file. */
export type FileView = 'change' | 'preview' | 'code';

/** What there is to see of a file. */
export interface Sights {
  /** What one can choose from, in the order in which it stands there. */
  views: readonly FileView[];
  /** What is there at first. */
  first: FileView | undefined;
  /** Its text as it is now. */
  text: string | undefined;
  /** What has changed in it, when there is anything to see of that. */
  change: Omit<NockerlFileChange, 'why'> | undefined;
  /** Why nobody can see that. */
  why: string | undefined;
  isNew: boolean;
  /** Something of it is still missing. */
  waits: boolean;
}

export function sightsOf({ content, change, line }: NockerlFile): Sights {
  const { before, after, lines, why } = change ?? {};
  const [was, is] = [before !== undefined, after !== undefined];
  const isGone = was && !is && !lines;
  const isNew = is && !was && !lines;
  const written = content?.kind === 'text' ? content : undefined;
  const text = isGone ? undefined : (after ?? written?.text);
  const isThere = Boolean(lines) || was || is;
  // Everything in a new file would be green.
  const isShown = isThere && !isNew && (Boolean(lines) || before !== after);
  // A picture, for example, says more than the reason why nobody can compare it.
  const says = !isThere && (!content || written !== undefined) ? why : undefined;
  const hasPage = written?.page !== undefined || content?.kind === 'picture';
  const ways: FileView[] = text?.trim() ? (hasPage ? ['preview', 'code'] : ['code']) : [];
  const views: FileView[] = isShown || says !== undefined ? ['change', ...ways] : ways;
  return {
    views,
    // Only the code has lines, so a name with one behind it opens with that.
    first: line !== undefined && ways.length > 0 ? 'code' : views[0],
    text,
    change: isShown ? { before, after, lines } : undefined,
    why: says,
    isNew,
    waits: change ? !isThere && why === undefined : !content,
  };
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

/** What it looks like while it loads. What has changed in it comes first, and those are lines of code, also in a page. */
export const waitsAs = (file: Pick<NockerlFile, 'path' | 'line' | 'change'>): ReturnType<typeof lookOf> => (file.change && lookOf(file) === 'page' ? 'code' : lookOf(file));

/** So many lines are there at once. A longer file waits until its window stands still. */
const SHORT = 200;
export const isShort = (text: string): boolean => text.split('\n', SHORT + 2).length <= SHORT + 1;
