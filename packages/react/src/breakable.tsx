import { Fragment } from 'react';
import type { ReactNode } from 'react';

/** A path breaks after a slash. */
export const AFTER_SLASHES = /(?<=[/\\])/;
/** A name like `run_in_background` or `newString` breaks between its words. */
export const BETWEEN_WORDS = /(?<=[/\\_.-])|(?<=[a-z\d])(?=[A-Z])/;

/** The text, with places where a browser may break it when it has no room. `at` finds them. */
export const breakable = (text: string, at: RegExp): ReactNode =>
  text.split(at).map((part, i) => (
    <Fragment key={i}>
      <wbr />
      {part}
    </Fragment>
  ));
