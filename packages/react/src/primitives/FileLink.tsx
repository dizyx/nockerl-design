/**
 * NockerlFileLink is the name of a file in a text, like a reply in a chat. A click opens the file. It has the letters of code on their small ground, is as
 * cyan as every link, and the sign of its language stands in front. The window that grows out of it is NockerlFileViewer.
 *
 * It says that it is a button, and is none for the browser: that never breaks a button over two lines, and a path is often longer than its line.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, KeyboardEvent, MouseEvent } from 'react';
import { AFTER_SLASHES, breakable } from '../breakable.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlFileName } from '../fileName.js';
import { unseenSaid } from '../unseen.js';
import { FileSign } from './FileSign.js';

export interface NockerlFileLinkProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'>, NockerlFileName {
  /** Called with a click, with Enter and with Space. `from` is the name itself, so a `NockerlFileViewer` can grow out of it. */
  onOpen: (from: HTMLElement) => void;
}

// Its letters and the height of its ground are the ones that the code in a NockerlProse has at this place.
export const NOCKERL_FILE_LINK_STYLES = `
.nk-fl { box-sizing: border-box; padding: var(--nk-prose-code-room, .12em .38em); padding-inline: .45em .5em; border-radius: var(--radius-track); background: color-mix(in srgb, currentColor 10%, transparent);
  color: color-mix(in srgb, var(--color-accent-primary) 85%, var(--color-on-card)); font-family: var(--font-family-mono); font-size: var(--nk-prose-code, .86em); font-weight: var(--font-weight-regular); line-height: 1; overflow-wrap: anywhere;
  cursor: pointer; -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: color .12s var(--motion-easing-standard), background-color .12s; }
.nk-fl:hover { background: color-mix(in srgb, currentColor 16%, transparent); color: color-mix(in srgb, var(--color-accent-primary) 65%, var(--color-on-card)); }
.nk-fl:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* 14 in a chat, and it grows with the letters. */
.nk-fl__sign { display: inline-block; width: 1.163em; height: 1.163em; margin-right: .5em; vertical-align: -.2em; }
/* A letter without any width holds it to the words behind it. Without that, the sign would often stand alone at the end of a line. */
.nk-fl__front { white-space: nowrap; }
.nk-fl__front::after { content: "\\2060"; }
@media (prefers-reduced-motion: reduce) { .nk-fl { transition: none; } }
`;

/**
 * The name of a file in a text.
 *
 * @example
 * <NockerlFileLink path="research/wide-screens.md" onOpen={(from) => setOpen({ path: 'research/wide-screens.md', from })} />
 */
export const NockerlFileLink = forwardRef<HTMLSpanElement, NockerlFileLinkProps>(function NockerlFileLink({ path, line, lastLine, onOpen, onClick, onKeyDown, className, ...rest }, ref) {
  const lines = line === undefined ? '' : `:${line}${lastLine === undefined ? '' : `-${lastLine}`}`;
  const click = (event: MouseEvent<HTMLSpanElement>): void => {
    onClick?.(event);
    // Whoever draws the mouse over it wants to copy it.
    const marked = window.getSelection();
    if (event.defaultPrevented || (marked && !marked.isCollapsed && marked.containsNode(event.currentTarget, true))) return;
    onOpen(event.currentTarget);
  };
  const press = (event: KeyboardEvent<HTMLSpanElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault(); // with Space, the page would scroll
    onOpen(event.currentTarget);
  };
  return (
    <span role="button" tabIndex={0} aria-label={`${unseenSaid(path)}${lines}, open the file`} {...rest} ref={ref} className={['nk-fl', className].filter(Boolean).join(' ')} onClick={click} onKeyDown={press}>
      <span className="nk-fl__front">
        <FileSign path={path} className="nk-fl__sign" />
      </span>
      {breakable(path, AFTER_SLASHES)}
      {lines}
      <ComponentStyles name="file-link" css={NOCKERL_FILE_LINK_STYLES} />
    </span>
  );
});

/** LEAF: a name. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlFileLink;
