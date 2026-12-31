/**
 * DiffName is the path in the head of a NockerlDiff: its folder in gray, and the name of the file. A tap on the name opens the file, and holding it copies
 * the whole path. With a mouse the right button does that, and with a keyboard the menu key. A check behind the name says that it has worked. So there is
 * only one sign in the head that copies, the one for the new text. It is an inner part, and it is not published.
 */
import { useLayoutEffect, useRef } from 'react';
import { AFTER_SLASHES, breakable } from '../breakable.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NAME_INK, NAME_INK_HOVER, nameOpens } from '../nameOpens.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { unseen, unseenSaid } from '../unseen.js';
import { useCopied } from '../useCopied.js';
import { useHold } from '../useHold.js';

export interface DiffNameProps {
  path: string;
  /** Opens the file. Without it, the name is no link. */
  onOpen?: ((from: HTMLElement) => void) | undefined;
}

/** A phone gives a short tick when somebody has held something. */
const TICK = 16;

export const DIFF_NAME_STYLES = `
/* On the bar, the plain gray would be hard to read in the dark theme. */
.nk-diff__folder { color: color-mix(in srgb, var(--color-on-card) 25%, var(--color-on-card-muted)); }
.nk-diff__file { position: relative; color: var(--color-on-card); -webkit-touch-callout: none; }
.nk-diff__file--opens { color: ${NAME_INK}; cursor: pointer; transition: color .12s var(--motion-easing-standard); }
@media (hover: hover) { .nk-diff__file--opens:hover { color: ${NAME_INK_HOVER}; } }
.nk-diff__file:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); border-radius: var(--radius-track); }
/* The check takes no room, so nothing moves for it. Where the name fills its line it lies on the end of it, and the last letters go below the ground of the head.
   Without a place of its own it stands behind the last letter, but only as a part of the line. A block would stand below it. */
.nk-diff__check { position: absolute; box-sizing: border-box; display: inline-flex; align-items: center; height: var(--font-line-height-20); padding-left: var(--nk-code-bar); pointer-events: none;
  background: linear-gradient(to right, transparent, var(--nk-code-top) var(--nk-code-bar)); color: var(--color-accent-primary); opacity: 0; transition: opacity .2s var(--motion-easing-standard); }
.nk-diff__check.is-there { opacity: 1; transition: none; }
.nk-diff__check svg { display: block; width: var(--icon-md); height: var(--icon-md); }
.nk-code--slim .nk-diff__check svg { width: var(--icon-sm); height: var(--icon-sm); }
/* A finger hits 44 of height, and the head gets no higher for it. Above the name is only the edge of the box, so the rest reaches down over the first line. */
@media (pointer: coarse) {
  .nk-diff__file { -webkit-user-select: none; user-select: none; }
  .nk-diff__file::after { content: ""; position: absolute; z-index: 1; inset: calc(-1 * var(--space-3)) 0 calc(-1 * var(--space-6)) calc(-1 * var(--space-2)); }
}
@media (prefers-reduced-motion: reduce) { .nk-diff__file--opens, .nk-diff__check { transition: none; } }
`;

export function DiffName({ path, onOpen }: DiffNameProps) {
  const at = path.search(/[^/\\]*$/);
  const [folder, file] = [path.slice(0, at), path.slice(at)];
  const { copied, copy } = useCopied(() => navigator.clipboard.writeText(path));
  const hold = useHold(async ({ byKey }) => {
    if ((await copy()) && !byKey) navigator.vibrate?.(TICK);
  });
  // Without a file to open, the keyboard and a screen reader copy the path with the same press. A mouse has its right button for that.
  const presses = nameOpens(onOpen ?? (() => void copy()));

  const check = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!copied) return;
    const sign = check.current!;
    sign.style.translate = 'none';
    const over = sign.getBoundingClientRect().right - sign.closest('.nk-code__name')!.getBoundingClientRect().right;
    sign.style.translate = `${Math.min(0, -over)}px`;
  }, [copied]);

  return (
    <>
      <span className="nk-diff__folder">{breakable(folder, AFTER_SLASHES)}</span>
      <wbr />
      {file && (
        <span
          {...hold}
          role="button"
          tabIndex={0}
          aria-label={`${unseenSaid(file)}, ${onOpen ? 'open the file' : 'copy the path'}`}
          aria-description={onOpen && 'Hold it, or press the menu key, to copy the path'}
          className={onOpen ? 'nk-diff__file nk-diff__file--opens' : 'nk-diff__file'}
          onClick={(event) => {
            if (onOpen || event.detail === 0) presses.onClick(event);
          }}
          onKeyDown={(event) => {
            hold.onKeyDown?.(event);
            presses.onKeyDown(event);
          }}
        >
          {unseen(file)}
          <span ref={check} className={copied ? 'nk-diff__check is-there' : 'nk-diff__check'}>
            <NockerlIcon name="check" />
          </span>
        </span>
      )}
      <ComponentStyles name="diff-name" css={DIFF_NAME_STYLES} />
    </>
  );
}

/** LEAF: a path. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default DiffName;
