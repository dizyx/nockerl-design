import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { unseen } from './unseen.js';

/** A path breaks after a slash. */
export const AFTER_SLASHES = /(?<=[/\\])/;
/** A name like `run_in_background` or `newString` breaks between its words. */
export const BETWEEN_WORDS = /(?<=[/\\_.-])|(?<=[a-z\d])(?=[A-Z])/;

/** The text, with places where a browser may break it when it has no room. `at` finds them. It shows letters that nobody sees, too. */
export const breakable = (text: string, at: RegExp): ReactNode =>
  unseen(text, (seen) =>
    seen.split(at).map((part, i) => (
      <Fragment key={i}>
        {/* Not at its beginning. A browser would break there first, and leave an empty line above a word that has no room. */}
        {i > 0 && <wbr />}
        {part}
      </Fragment>
    )),
  );
