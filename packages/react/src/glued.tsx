import type { ReactNode } from 'react';

/**
 * For code that breaks when it has no room. A browser breaks after a hyphen, so `--tests` could end one row as `--` and
 * begin the next as `tests`. This keeps each hyphen with what follows. `.nk-code__glue` belongs to CodeFrame.
 */
export const glued = (text: string): ReactNode =>
  text.includes('-')
    ? text.split(/(-{1,3}[^\s-])/u).map((part, i) =>
        i % 2 ? (
          <span key={i} className="nk-code__glue">
            {part}
          </span>
        ) : (
          part
        ),
      )
    : text;
