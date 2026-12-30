/**
 * FileSign is the sign in front of the name of a file: the one of its language, or a sheet of paper when that has none. It has the color of the words beside
 * it. It is an inner part of the name of a file and of the window for a file, and it is not published.
 */
import { NockerlIcon } from './Icon.js';
import type { ComposeContract } from '../compose-contract.js';
import { languageSign } from '../languageSign.js';

/** An empty sheet. What stands on it says which file it is. */
export const SHEET = 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z';
/** Lucide: file-text */
const WITH_LINES = `${SHEET}M14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8`;

export function FileSign({ path, className }: { path: string; className: string }) {
  const sign = languageSign(undefined, path);
  if (!sign) return <NockerlIcon className={className} path={WITH_LINES} strokeWidth={1.5} />;
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={sign} />
    </svg>
  );
}

/** LEAF: one sign. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default FileSign;
