/**
 * NockerlJumpToLatest is the round button that floats above a chat and leads back to the newest message. It has the thick
 * cyan edge of everything that floats, and the number of new messages at its corner.
 *
 * Where it stands and when it shows is up to the app: a wrapper with a place of its own, and `hidden` at the end of the chat.
 */
import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { NockerlIcon } from './Icon.js';

export interface NockerlJumpToLatestProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> {
  /** How many new messages there are. Above 99 it shows "99+", and at 0 nothing. */
  count?: number | undefined;
  /** What a screen reader says. With a `count`, it says that as well. */
  label?: string | undefined;
}

export const NOCKERL_JUMP_TO_LATEST_STYLES = `
/* An app often puts it into a layer above the chat that lets every click through. */
.nk-latest { pointer-events: auto; position: relative; box-sizing: border-box; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: var(--space-12); height: var(--space-12); padding: 0; border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: var(--radius-pill);
  background: var(--color-chrome-surface); color: var(--color-accent-primary); cursor: pointer; box-shadow: ${dropShadow('level3')}, inset 0 var(--space-px) 0 var(--color-surface-highlight);
  transition: transform .16s var(--motion-easing-standard), filter .16s, opacity .16s var(--motion-easing-standard), display .16s; transition-behavior: allow-discrete; }
.nk-latest svg { display: block; width: calc(var(--space-5) + var(--space-0-5)); height: calc(var(--space-5) + var(--space-0-5)); }
.nk-latest:hover { filter: brightness(1.08); transform: translateY(calc(-1 * var(--space-px))); }
.nk-latest:active { transform: scale(.94); }
.nk-latest:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-latest__count { position: absolute; top: calc(-1 * var(--space-0-5)); right: calc(-1 * var(--space-0-5)); box-sizing: border-box; min-width: var(--space-4); height: var(--space-4); padding: 0 var(--space-1); border: var(--space-px) solid var(--color-chrome-surface); border-radius: var(--radius-pill);
  background: var(--color-dot-unread); color: var(--color-on-accent); font: var(--font-weight-medium) var(--font-size-10)/var(--space-4) var(--font-family-sans); text-align: center; }
/* It comes up from the chat and goes back down there. A browser that does not know this shows it at once. */
.nk-latest[hidden] { display: none; opacity: 0; transform: translateY(var(--space-2)) scale(.8); pointer-events: none; }
@starting-style { .nk-latest:not([hidden]) { opacity: 0; transform: translateY(var(--space-2)) scale(.8); } }
@media (prefers-reduced-motion: reduce) { .nk-latest { transition: none; } }
`;

/**
 * The way back to the newest message.
 *
 * @example
 * <NockerlJumpToLatest hidden={isAtTheEnd} count={3} onClick={toTheEnd} />
 */
export const NockerlJumpToLatest = forwardRef<HTMLButtonElement, NockerlJumpToLatestProps>(function NockerlJumpToLatest({ count = 0, label = 'Jump to latest', className, ...rest }, ref) {
  return (
    <button
      type="button"
      aria-label={count > 0 ? `${label}, ${count} new ${count === 1 ? 'message' : 'messages'}` : label}
      {...rest}
      ref={ref}
      className={['nk-latest', className].filter(Boolean).join(' ')}
    >
      {/* Lucide: arrow-down */}
      <NockerlIcon path="M12 5v14M19 12l-7 7-7-7" />
      {count > 0 && (
        <span className="nk-latest__count" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
      <ComponentStyles name="jump-to-latest" css={NOCKERL_JUMP_TO_LATEST_STYLES} />
    </button>
  );
});

/** LEAF: an arrow and a number. OWNS button: no other button of ours floats and has a number at its corner. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlJumpToLatest;
