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
import { isEscape, spendEscape } from '../layers.js';
import { NockerlButton } from '../primitives/Button.js';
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
.nk-stop--stopping { color: var(--color-on-card-muted); }
`;

export function StopButton({ about, onStop, stopping }: StopButtonProps) {
  const [asks, setAsks] = useState(false);
  const here = useRef<HTMLButtonElement & HTMLSpanElement>(null);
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

  let content: ReactNode;
  if (stopping) {
    content = (
      <span ref={here} className="nk-stop nk-stop--stopping" role="status" tabIndex={-1}>
        Stopping
      </span>
    );
  } else if (asks) {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!isEscape(event.nativeEvent)) return;
      spendEscape(event);
      change(false);
    };
    content = (
      <span className="nk-stop" role="group" aria-label={`Stop ${about}?`} onKeyDown={onKeyDown}>
        <span aria-hidden="true">Stop?</span>
        <NockerlButton
          size="xs"
          text="Yes"
          onClick={() => {
            if (performance.now() - asked.current < TOO_SOON) return;
            change(false);
            onStop();
          }}
        />
        <NockerlButton size="xs" ref={here} text="No" onClick={() => change(false)} />
      </span>
    );
  } else {
    content = <NockerlButton size="xs" ref={here} text="Stop" leadingIcon={SIGNS.stop} ariaLabel={`Stop ${about}`} onClick={() => change(true)} />;
  }
  return (
    <>
      {content}
      <ComponentStyles name="stop-button" css={STOP_BUTTON_STYLES} />
    </>
  );
}

/** LEAF: it asks one question. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default StopButton;
