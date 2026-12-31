/**
 * CodeFrame is the dark, sunken box around code: the head with the name and the copy button, the part that scrolls
 * sideways, and "Show all" below. The code box and the diff are made of it. It is an inner part, and it is not
 * published.
 *
 * What stands in it comes in parts (`nk-code__part`) of some lines each. In a long file, only the parts near the
 * screen are drawn, see `useNear`.
 */
import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { nockerlLanguageLabel } from '../languageLabel.js';
import { languageSign } from '../languageSign.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlLanguageBadge } from '../primitives/LanguageBadge.js';
import { useScrollsSideways } from '../scrollsSideways.js';
import { unseenSaid } from '../unseen.js';

export interface CodeFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What a screen reader calls it. */
  said: string;
  /** Stands at the left in the head. */
  name?: ReactNode;
  /** Stands at the left when there is no name, and in a small label at the right beside one. Its sign stands before the name. */
  language?: string | undefined;
  /** The name as a text. Without a language, its ending says which sign it gets. */
  file?: string | undefined;
  /** Stands between the language and the copy button. */
  facts?: ReactNode;
  slim: boolean;
  /** A whole file: without a head and an edge, and as high as its place. */
  page?: boolean | undefined;
  error?: boolean | undefined;
  /** Only the parts near the screen are drawn. */
  long: boolean;
  /** The letters of the longest line, when it is long. */
  columns?: number | undefined;
  /** The text for the clipboard. */
  copy: () => string;
  /** The box that scrolls: sideways, and with `page` also down. */
  scroller: RefObject<HTMLPreElement | null>;
  /** The words of the button below, when not everything is shown at first. */
  more?: string | undefined;
  open: boolean;
  /** All of it is there, also while it closes. */
  there: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export const CODE_FRAME_STYLES = `
/* gutter: the room for what stands in front of the lines. start: where a line begins. bar: the small space in the bars at the top
   and at the bottom. hit: how far the copy button reaches beyond its sign. top: the ground of the head. */
.nk-code { ${IS_SOLID} --nk-code-side: var(--space-3); --nk-code-line: var(--font-line-height-20); --nk-code-ground: var(--color-canvas-alt); --nk-code-top: var(--color-card-surface3);
  --nk-code-gutter: var(--space-0); --nk-code-start: var(--nk-code-side); --nk-code-bar: 6px; --nk-code-hit: 6px;
  position: relative; box-sizing: border-box; width: 100%; min-width: 0; overflow: clip; scroll-margin: var(--space-4);
  border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-panel);
  background: var(--nk-code-ground); color: var(--color-on-card); box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-shadow-tint) 35%, transparent);
  font: var(--font-weight-regular) var(--font-size-12)/var(--nk-code-line) var(--font-family-mono); }
/* letter: how wide a letter of the font for code is. That is 1ch, the width of its zero. But Space Mono comes in several files, and only one of them has a
   zero. A browser that looks into another one takes half of the size, and then it is .612 of the size. ratio: the same without a unit, because a font
   cannot be adjusted to a length. */
@property --nk-code-letter { syntax: "<length>"; inherits: true; initial-value: 0; }
@property --nk-code-ratio { syntax: "<number>"; inherits: true; initial-value: .612; }
.nk-code { --nk-code-letter: max(1ch, min(.612em, (.51em - 1ch) * 9999)); --nk-code-ratio: tan(atan2(var(--nk-code-letter), 1em)); }
.nk-code--error { border-color: color-mix(in srgb, var(--color-status-error) 45%, var(--color-card-hairline)); }

.nk-code__head { box-sizing: border-box; display: flex; align-items: flex-start; gap: var(--space-2); padding: var(--nk-code-bar) var(--nk-code-side); line-height: var(--font-line-height-20);
  background: var(--nk-code-top); border-bottom: var(--space-px) solid var(--color-card-hairline); }
.nk-code__name { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
/* A sign before the name: the one of the language in gray, or that something went wrong. It stays beside the first line when the name breaks. */
.nk-code__name--signed { display: flex; gap: calc(var(--space-2) - var(--space-px)); }
.nk-code__name--signed > :first-child { flex: 0 0 auto; display: grid; place-items: center; height: var(--font-line-height-20); }
.nk-code__name--signed > :last-child { min-width: 0; }
.nk-code__language { width: 15px; color: var(--color-on-card-muted); }
.nk-code__language svg { display: block; width: 100%; fill: currentColor; }
/* With very little room, or very large letters, the sign alone says which language it is. */
.nk-code__head { container: nk-code-head / inline-size; }
@container nk-code-head (width < 12rem) { .nk-code__name--signed ~ .nk-code__tools > .nk-badge { display: none; } }
.nk-code__name--error { color: color-mix(in srgb, var(--color-on-card-error) 78%, var(--color-on-card)); }
.nk-code__tools { flex: 0 0 auto; display: flex; align-items: center; gap: var(--space-2); height: var(--font-line-height-20); }
/* The sign takes only its own room, and what a mouse or a finger hits is larger. */
.nk-ico.nk-code__copy { flex: 0 0 auto; margin: 0 calc(-1 * var(--nk-code-hit)); }
.nk-ico.nk-code__copy:focus-visible { outline-offset: calc(-1 * var(--space-0-5)); }
/* Without a head it stands on the code, beside the first line, and hides what runs below it. */
.nk-code__corner { position: absolute; z-index: 1; top: var(--space-1); right: calc(var(--nk-code-side) - var(--nk-code-hit)); display: flex; border-radius: var(--radius-small); background: var(--nk-code-ground); }
.nk-code__corner .nk-ico.nk-code__copy { margin: 0; }

/* Two classes, and everything set back: a page often has a look of its own for pre and code. */
.nk-code .nk-code__scroll { box-sizing: border-box; margin: 0; padding: var(--space-2) 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; tab-size: 4;
  overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: thin; }
.nk-code__scroll:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-code .nk-code__lines { display: block; min-width: max-content; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; }
.nk-code__part { display: block; min-width: max-content; }
/* Space Mono has no lines and blocks for the tables and trees of a command, so they come from another font. That one is made exactly as wide here,
   or the rows would not end below each other. It must not make a row higher. */
.nk-code__other { font-size-adjust: ch-width var(--nk-code-ratio); line-height: 0; }
/* A Chinese letter is as wide as it is high, and it gets the room of two others. An emoji has that already, but some browsers take a black sign from
   the font for code. */
.nk-code__wide { letter-spacing: calc(2 * var(--nk-code-letter) - 1em); }
.nk-code__emoji { font-variant-emoji: emoji; }
.nk-code__row, .nk-code__part--plain { display: block; box-sizing: border-box; padding: 0 var(--nk-code-side) 0 var(--nk-code-start); white-space: pre; }
/* Room for the button in the corner, so that the end of a line is not below it. */
.nk-code--bare :is(.nk-code__row, .nk-code__part--plain) { padding-right: var(--space-10); }
/* Long lines break. */
.nk-code.nk-code--wrap :is(.nk-code__lines, .nk-code__part) { min-width: 0; }
.nk-code--wrap :is(.nk-code__row, .nk-code__part--plain) { white-space: pre-wrap; overflow-wrap: anywhere; }
.nk-code__glue { white-space: nowrap; }
/* A part that is not on the screen is skipped. Its height is known, and so is the width: all letters are as wide as each other. */
.nk-code--long .nk-code__part { content-visibility: auto; contain-intrinsic-height: auto calc(var(--nk-code-part) * var(--nk-code-line)); }
.nk-code.nk-code--long:not(.nk-code--wrap) .nk-code__lines { min-width: calc(var(--nk-code-columns) * var(--nk-code-letter) + var(--nk-code-start) + var(--space-10)); }

.nk-code__more { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: var(--nk-code-bar); width: 100%; padding: var(--nk-code-bar) var(--nk-code-side);
  border-top: var(--space-px) solid var(--color-card-hairline); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-20) var(--font-family-sans);
  transition: background-color var(--motion-duration-fast); }
.nk-code__more:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-code__more:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); border-radius: 0 0 var(--radius-control) var(--radius-control); }
.nk-code__more svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--icon-sm); color: var(--color-on-card-muted); transition: transform var(--motion-duration-fast); }
.nk-code__more[aria-expanded="true"] svg { transform: rotate(180deg); }

.nk-code--slim { --nk-code-side: calc(var(--space-2) + var(--space-0-5)); --nk-code-line: var(--font-line-height-16); --nk-code-hit: 5px; --nk-code-top: var(--nk-code-ground); border-radius: var(--radius-small); }
.nk-code--slim .nk-code__head { padding: var(--space-1) var(--nk-code-side) 0; border-bottom: 0; background: none; color: var(--color-on-card-muted); }
.nk-code--slim .nk-code__name { font-family: var(--font-family-sans); font-weight: var(--font-weight-light); }
.nk-code.nk-code--slim .nk-code__head + .nk-code__scroll { padding-top: var(--space-0-5); }
.nk-code--slim .nk-code__corner { color: var(--color-on-card-muted); }
.nk-code--slim .nk-code__more { padding-block: var(--space-1); }

/* A whole file. What it stands in is its edge, and only the shadow at its top stays, above the lines that run below it. It scrolls down by itself as well, so the bar for the long
   lines is always in view, and not only at the end of the file. */
.nk-code--page { --nk-code-line: calc(var(--font-line-height-20) + var(--space-0-5)); display: flex; flex-direction: column; height: 100%; border: 0; border-radius: 0; box-shadow: none; font-size: var(--font-size-14); }
.nk-code--page::before { content: ""; position: absolute; z-index: 1; inset: 0 0 auto; height: var(--space-px); background: color-mix(in srgb, var(--color-shadow-tint) 35%, transparent); pointer-events: none; }
.nk-code.nk-code--page .nk-code__scroll { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; }

@media (prefers-reduced-motion: reduce) { .nk-code__more, .nk-code__more svg { transition: none; } }
`;

export const CodeFrame = forwardRef<HTMLDivElement, CodeFrameProps>(function CodeFrame(
  { said, name, language, file, facts, slim, page = false, error = false, long, columns = 0, copy, scroller, more, open, there, onToggle, className, children, ...rest },
  ref,
) {
  const frame = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => frame.current!, []);
  const comesBack = useBackIntoView(frame, there);
  const scrolls = useScrollsSideways(scroller);

  const known = nockerlLanguageLabel(language);
  // A command is no language. Only its colors go by it, and the head does not name it.
  const label = known === 'command' ? null : known;
  const title = name || label;
  const head = !page && (Boolean(title) || Boolean(facts));
  const path = slim || !title ? undefined : languageSign(label, file);
  const look = { slim, page, long, error, bare: !head };
  const button = <NockerlCopyButton className="nk-code__copy" size={slim ? 24 : 28} iconSize={slim ? 14 : 16} label="Copy code" onCopy={() => navigator.clipboard.writeText(copy())} />;
  return (
    <div {...rest} ref={frame} className={['nk-code', ...Object.entries(look).map(([part, on]) => (on ? `nk-code--${part}` : '')), className].filter(Boolean).join(' ')}>
      {head ? (
        <div className="nk-code__head">
          {error && title ? (
            <span className="nk-code__name nk-code__name--signed nk-code__name--error">
              {/* Lucide: circle-x */}
              <NockerlIcon className="nk-code__sign" size="sm" path="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM15 9l-6 6M9 9l6 6" />
              <span>{title}</span>
            </span>
          ) : path ? (
            <span className="nk-code__name nk-code__name--signed">
              <span className="nk-code__language" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d={path} />
                </svg>
              </span>
              <span>{title}</span>
            </span>
          ) : (
            <span className="nk-code__name">{title}</span>
          )}
          <span className="nk-code__tools">
            {name && <NockerlLanguageBadge language={label} />}
            {facts}
            {button}
          </span>
        </div>
      ) : (
        <span className="nk-code__corner">{button}</span>
      )}
      <pre ref={scroller} className="nk-code__scroll" role="group" aria-label={unseenSaid(`${said}${error ? ', error' : ''}`)} tabIndex={scrolls || page ? 0 : undefined}>
        <code className="nk-code__lines" style={{ '--nk-code-columns': columns } as CSSProperties}>
          {children}
        </code>
      </pre>
      {more && (
        <button
          type="button"
          className="nk-code__more"
          aria-expanded={open}
          onClick={() => {
            comesBack();
            onToggle();
          }}
        >
          {more}
          <NockerlIcon name="chevronDown" />
        </button>
      )}
      <ComponentStyles name="code-frame" css={CODE_FRAME_STYLES} />
    </div>
  );
});

/** CONTAINER: its lines. OWNS button: "Show all" is a row of the box, as wide as it, and no NockerlButton. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default CodeFrame;
