import { cloneElement } from 'react';
import type { ReactElement } from 'react';

type Props = Record<string, unknown>;
type Handler = (...args: unknown[]) => void;

/**
 * Gives a button some props of ours, for a part that stands around it. What the button does by itself stays: its own
 * handlers run first, and a screen reader hears its own description before ours.
 */
export function passOn(button: ReactElement, ours: Props): ReactElement {
  const its = button.props as Props;
  const both: Props = {};
  for (const [name, value] of Object.entries(ours)) {
    const own = its[name];
    if (value === undefined) continue;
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
