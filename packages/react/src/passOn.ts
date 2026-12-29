import { cloneElement, createElement, Fragment } from 'react';
import type { ReactElement, ReactNode } from 'react';

type Props = Record<string, unknown>;
type Handler = (...args: unknown[]) => void;

/**
 * Gives a button some more props, for a part that stands around it. What the button does by itself stays: its own
 * handlers run first, a screen reader hears its own description before the other one, and it keeps its `id`.
 */
export function passOn(button: ReactElement, ours: Props): ReactElement {
  const its = button.props as Props;
  const both: Props = {};
  for (const [name, value] of Object.entries(ours)) {
    const own = its[name];
    if (value === undefined || (name === 'id' && own)) continue;
    if (typeof own === 'function' && typeof value === 'function')
      both[name] = (...args: unknown[]): void => {
        (own as Handler)(...args);
        (value as Handler)(...args);
      };
    else if ((name === 'aria-describedby' || name === 'aria-description') && own) both[name] = `${String(own)} ${String(value)}`;
    else both[name] = value;
  }
  return cloneElement(button as ReactElement<Props>, both);
}

/**
 * A button with something beside it, like a layer. A row often gives each of its children a margin, except the last
 * one. So nothing may come behind the last one. The button is always the second of three, or it would be a new one whenever
 * the other thing comes or goes.
 */
export function beside(button: ReactElement, ours: ReactNode, isLast: boolean): ReactElement {
  return createElement(Fragment, null, isLast && ours, button, !isLast && ours);
}
