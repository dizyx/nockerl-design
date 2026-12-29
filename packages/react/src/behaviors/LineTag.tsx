/**
 * LineTag is a small label on the cyan line of the message box, and a button: "2 running" opens the list, and "Stop" stops
 * the reply. It is an inner part, and it is not published.
 *
 * It lies on the line and covers the piece behind it. While the line moves, lineMoment.ts gives it its place and its size.
 */
import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { unseen, unseenSaid } from '../unseen.js';

export interface LineTagProps {
  /** Which one it is, for whoever moves it. */
  id: string;
  /** In front of the words: a dot for something that runs, or a sign. */
  sign?: 'dot' | ReactNode;
  words?: string | undefined;
  /** Behind the words, or alone. */
  time?: string | undefined;
  /** What a screen reader hears. */
  said: string;
  /** Whether the box is open for it. Leave it out for a tag that opens nothing. */
  open?: boolean | undefined;
  /** The id of what it opens. */
  controls?: string | undefined;
  /** It says something, and there is nothing to press right now. */
  off?: boolean | undefined;
  /** It goes back into the line, and nobody can reach it any more. */
  gone: boolean;
  onClick: () => void;
}

export const LINE_TAG_STYLES = `
.nk-ci-tag { all: unset; box-sizing: border-box; position: relative; flex: 0 0 auto; display: flex; align-items: center; height: calc(var(--space-5) + var(--space-0-5)); padding: 0 calc(var(--space-3) - var(--space-px)); border-radius: var(--radius-pill); background: var(--color-chrome-surface); color: var(--color-on-chrome);
  font: var(--font-weight-regular) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); white-space: nowrap; cursor: pointer; }
/* A finger needs 48. When the box is open, something else begins right below the tag, so it reaches further up. */
.nk-ci-tag::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-1)) calc(-1 * var(--space-2) - var(--space-0-5)); }
.nk-ci-line--open .nk-ci-tag::before { top: calc(-1 * var(--space-6) - var(--space-0-5)); bottom: 0; }
.nk-ci-tag::after { content: ""; box-sizing: border-box; position: absolute; inset: 0; border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: inherit; pointer-events: none; }
.nk-ci-tag:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(var(--space-0-5) + var(--space-px)); }
.nk-ci-tag:disabled { cursor: default; color: var(--color-on-chrome-muted); }
.nk-ci-tag__words { box-sizing: border-box; display: flex; align-items: center; min-width: 0; max-width: var(--nk-ci-most, none); }
.nk-ci-tag__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* Only the number of the words, for very little room. */
.nk-ci-line[data-tight="number"] .nk-ci-tag__words[data-number] > .nk-ci-tag__text { display: none; }
.nk-ci-line[data-tight="number"] .nk-ci-tag__words[data-number]::after { content: attr(data-number); }
.nk-ci-tag__dot { flex: 0 0 auto; width: calc(var(--space-2) - var(--space-px)); height: calc(var(--space-2) - var(--space-px)); margin-right: var(--space-2); border-radius: var(--radius-pill); background: var(--color-accent-primary); }
.nk-ci-tag__sign { flex: 0 0 auto; margin-right: calc(var(--space-1) + var(--space-0-5)); }
.nk-ci-tag__sign svg, .nk-ci-tag__arrow svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
.nk-ci-tag__time { flex: 0 0 auto; color: var(--color-on-chrome-muted); font-family: var(--font-family-mono); }
.nk-ci-tag__words + .nk-ci-tag__time { margin-left: calc(var(--space-2) + var(--space-px)); }
.nk-ci-line:is([data-tight="no-time"], [data-tight="number"]) .nk-ci-tag.nk-ci-tag .nk-ci-tag__words + .nk-ci-tag__time { display: none; }
.nk-ci-tag__arrow { display: none; flex: 0 0 auto; color: var(--color-on-chrome-muted); }
/* Open, an arrow stands in the place of the time. */
.nk-ci-tag[aria-expanded="true"] { padding-right: calc(var(--space-2) + var(--space-px)); }
.nk-ci-tag[aria-expanded="true"] .nk-ci-tag__arrow { display: block; margin-left: calc(var(--space-3) + var(--space-px)); }
.nk-ci-tag[aria-expanded="true"] .nk-ci-tag__words + .nk-ci-tag__time { display: none; }
/* While it moves both are there, and hang on its right end. */
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag { position: absolute; padding: 0; overflow: hidden; }
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag > :first-child { position: absolute; left: calc(var(--space-3) - var(--space-px)); }
.nk-ci-line[data-moves][data-tight=""] .nk-ci-tag.nk-ci-tag .nk-ci-tag__words + .nk-ci-tag__time { display: block; position: absolute; right: calc(var(--space-3) - var(--space-px)); margin: 0; }
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag .nk-ci-tag__arrow { display: block; position: absolute; right: calc(var(--space-2) + var(--space-px)); margin: 0; }
`;

export const LineTag = forwardRef<HTMLButtonElement, LineTagProps>(function LineTag({ id, sign, words, time, said, open, controls, off = false, gone, onClick }, ref) {
  const number = sign === 'dot' && words ? /\d+/.exec(words)?.[0] : undefined;
  return (
    // Whoever writes goes on writing: a click takes no focus away from the field, and the keyboard of a phone stays.
    <button ref={ref} type="button" className="nk-ci-tag" data-tag={id} aria-expanded={open} aria-controls={controls} aria-label={unseenSaid(said)} disabled={off} inert={gone} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
      {words && (
        <span className="nk-ci-tag__words" data-number={number}>
          {sign === 'dot' ? <span className="nk-ci-tag__dot" /> : sign && <span className="nk-ci-tag__sign">{sign}</span>}
          <span className="nk-ci-tag__text">{unseen(words)}</span>
        </span>
      )}
      {time && <span className="nk-ci-tag__time">{time}</span>}
      {open !== undefined && (
        <span className="nk-ci-tag__arrow">
          <NockerlIcon name="chevronDown" />
        </span>
      )}
      <ComponentStyles name="line-tag" css={LINE_TAG_STYLES} />
    </button>
  );
});

/** LEAF: a few words on a line. OWNS button: it has the edge of the box that it lies on, and is no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default LineTag;
