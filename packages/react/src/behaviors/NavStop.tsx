/**
 * NavStop is what somebody clicks to get to a page on the line of an app: a link for a page with an address, and otherwise a button. A click that opens a
 * new tab stays with the browser. It is an inner part, and it is not published.
 */
import type { HTMLAttributes, MouseEvent } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { saidOfSign, type NavSign } from '../navLine.js';

export interface NavStopProps extends HTMLAttributes<HTMLElement> {
  sign: NavSign;
  isOpen: boolean;
  /** Somebody goes there. Also to the open one. */
  onGo: (sign: NavSign) => void;
}

/** A click that opens a new tab or a new window belongs to the browser. */
export const staysHere = (event: MouseEvent): boolean => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** What a tooltip or a menu gives to a button comes along in `rest`, so `onClick` can be theirs. */
export function NavStop({ sign, isOpen, onGo, onClick, className = '', children, ...rest }: NavStopProps) {
  const { href, disabled } = sign.stop;
  const props = { 'aria-label': saidOfSign(sign), 'aria-current': isOpen ? ('page' as const) : undefined, ...rest, className: `nk-nl-stop ${className}`, draggable: false };
  if (href === undefined || disabled) {
    const goes = (event: MouseEvent<HTMLElement>): void => {
      onClick?.(event);
      onGo(sign);
    };
    return (
      <button type="button" {...props} disabled={disabled} onClick={goes}>
        {children}
      </button>
    );
  }
  const goes = (event: MouseEvent<HTMLElement>): void => {
    onClick?.(event);
    if (!staysHere(event)) return;
    event.preventDefault();
    onGo(sign);
  };
  return (
    <a {...props} href={href} onClick={goes}>
      {children}
    </a>
  );
}

/** LEAF. OWNS button and a: a sign with a name beside it that can be somewhere else, which no other button has. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default NavStop;
