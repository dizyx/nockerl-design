/**
 * StopButton stops something, and asks back first. It is small, because it stands in the first row of a card, and it
 * is not published.
 *
 * Whoever clicks twice by accident has not stopped anything. A "Yes" in the first moment after the question does not
 * count, and the keyboard is on "No" then.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS } from '../primitives/SignChip.js';

export interface StopButtonProps {
  /** What it stops, for a screen reader. */
  about: string;
  onStop: () => void;
  /** It is stopping already, and there is nothing to press. */
  stopping: boolean;
}

/** So many milliseconds after the question, a click still belongs to the one before. */
const TOO_SOON = 400;

export const STOP_BUTTON_STYLES = `
.nk-stop { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); white-space: nowrap; }
.nk-stop:focus { outline: none; }
.nk-stop__button { all: unset; position: relative; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-px)); height: calc(var(--space-5) + var(--space-0-5)); padding: 0 var(--space-2);
  border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--space-2); font-weight: var(--font-weight-regular); transition: background-color var(--motion-duration-fast); }
/* A finger or a mouse needs 24. */
.nk-stop__button::after { content: ""; position: absolute; inset: calc(-1 * var(--space-0-5)); }
.nk-stop__button:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-stop__button:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); }
.nk-stop__button svg { flex: 0 0 auto; width: calc(var(--space-3) - var(--space-px)); aspect-ratio: 1; }
.nk-stop--stopping { color: var(--color-on-card-muted); }
@media (prefers-reduced-motion: reduce) { .nk-stop__button { transition: none; } }
`;

export function StopButton({ about, onStop, stopping }: StopButtonProps) {
  const [asks, setAsks] = useState(false);
  const here = useRef<HTMLElement | null>(null);
  const isHere = (element: HTMLElement | null): void => void (here.current = element);
  // Only after a click the keyboard moves along, from the button that is gone to the one that took its place.
  const moves = useRef(false);
  const asked = useRef(0);
  useLayoutEffect(() => {
    if (moves.current) here.current?.focus();
    moves.current = false;
  }, [asks, stopping]);
  const change = (next: boolean): void => {
    moves.current = true;
    asked.current = performance.now();
    setAsks(next);
  };

  const button = (text: string, onClick: () => void, more?: { sign?: ReactNode; label?: string; first?: boolean }) => (
    <button type="button" className="nk-stop__button" aria-label={more?.label} onClick={onClick} {...(more?.first && { ref: isHere })}>
      {more?.sign}
      {text}
    </button>
  );
  let content: ReactNode;
  if (stopping) {
    content = (
      <span ref={isHere} className="nk-stop nk-stop--stopping" role="status" tabIndex={-1}>
        Stopping
      </span>
    );
  } else if (asks) {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') change(false);
    };
    content = (
      <span className="nk-stop" role="group" aria-label={`Stop ${about}?`} onKeyDown={onKeyDown}>
        <span aria-hidden="true">Stop?</span>
        {button('Yes', () => {
          if (performance.now() - asked.current < TOO_SOON) return;
          change(false);
          onStop();
        })}
        {button('No', () => change(false), { first: true })}
      </span>
    );
  } else {
    content = <span className="nk-stop">{button('Stop', () => change(true), { sign: SIGNS.square, label: `Stop ${about}`, first: true })}</span>;
  }
  return (
    <>
      {content}
      <ComponentStyles name="stop-button" css={STOP_BUTTON_STYLES} />
    </>
  );
}

/** LEAF: it asks one question. OWNS button: these are smaller than a NockerlButton can be. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default StopButton;
