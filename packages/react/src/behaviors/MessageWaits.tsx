/**
 * MessageWaits is the choice below a message that has not been read yet, because a reply is still being written: "Now" and "When done", or
 * "Now" and "Next step", and "Take back". It is an inner part of NockerlMessage, and it is not published.
 *
 * The words and the signs come from here, so they are the same in every app.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { ONLY_SAID } from '../onlySaid.js';
import { SIGNS } from '../primitives/SignChip.js';

/** When a message is read that somebody has sent while a reply is written. */
export type NockerlMessageWaits = 'nextStep' | 'whenDone' | 'now';

/** The word, its sign, what a screen reader hears behind the word, and what it reads out after a change. */
export const WAITS: Record<NockerlMessageWaits, { word: string; sign: ReactNode; does: string; news: string }> = {
  now: { word: 'Now', sign: SIGNS.flash, does: 'stops the reply and reads it', news: 'Reads it now' },
  nextStep: { word: 'Next step', sign: SIGNS.turn, does: 'reads it and goes on', news: 'Reads it at the next step' },
  whenDone: { word: 'When done', sign: SIGNS.clock, does: 'finishes the reply first', news: 'Reads it when done' },
};
/** Without a reply that is written, there is only one way to choose, and nobody knows whether that works. */
const TRIES = 'tries it right away';
/** What else there is to choose. With "Now", that is over. */
const OTHERS: Record<NockerlMessageWaits, NockerlMessageWaits[]> = { nextStep: ['now', 'whenDone'], whenDone: ['now', 'nextStep'], now: [] };

/** After a click, another choice stands in the same place. So long, a second click does nothing, or a double click would take back what it has chosen. */
export const NOT_TWICE = 500;

export const MESSAGE_WAITS_STYLES = `
/* The two belong together. When there is no room for both beside the word, both go into the next row. */
.nk-waits { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-1) var(--space-4); }
.nk-waits__said { ${ONLY_SAID} }
`;

/** A word, and what it means for a screen reader. */
const Word = ({ word, does }: { word: string; does: string }) => (
  <span>
    {word}
    <span className="nk-waits__said">: {does}</span>
    <ComponentStyles name="message-waits" css={MESSAGE_WAITS_STYLES} />
  </span>
);
/** When it will be read, and behind that the reason of the app. */
export function Waits({ when, until, reason }: { when: NockerlMessageWaits; until?: string | undefined; reason?: string | undefined }) {
  if (!until && !reason) return <Word {...WAITS[when]} />;
  return <span>{[until ? `Waits until ${until}` : WAITS[when].word, reason].filter(Boolean).join(': ')}</span>;
}

export interface MessageWaitsProps {
  waits: NockerlMessageWaits;
  /** It waits for this moment, and not for a reply. */
  until?: string | undefined;
  onChange?: ((when: NockerlMessageWaits) => void) | undefined;
  onTakeBack?: (() => void) | undefined;
  /** Becomes true when the buttons go while the focus is on one of them. */
  focusLostRef: RefObject<boolean>;
}

export function MessageWaits({ waits, until, onChange, onTakeBack, focusLostRef }: MessageWaitsProps) {
  const since = useRef(0);
  useLayoutEffect(() => void (since.current = performance.now()), [waits, until]);
  const choose = (does: () => void): void => {
    if (performance.now() - since.current < NOT_TWICE) return;
    since.current = performance.now();
    // The second press of a double click hits whatever stands there by then, and may not take the focus from the field either.
    document.addEventListener('mousedown', (next) => next.detail > 1 && next.preventDefault(), { capture: true, once: true });
    does();
  };

  const box = useRef<HTMLSpanElement | null>(null);
  const hold = useCallback((next: HTMLSpanElement | null): void => {
    // When they go, React says so while they are still on the page.
    if (!next && box.current?.contains(document.activeElement)) focusLostRef.current = true;
    box.current = next;
  }, [focusLostRef]);

  const ways = OTHERS[waits].filter((when) => onChange && (!until || when === 'now'));
  const choices = ways.map((when) => ({ ...WAITS[when], ...(until && { does: TRIES }), press: () => onChange?.(when) }));
  if (onTakeBack && waits !== 'now') choices.push({ word: 'Take back', sign: SIGNS.back, does: 'nobody reads it', news: '', press: onTakeBack });
  if (choices.length === 0) return null;
  return (
    <span ref={hold} className="nk-waits">
      {choices.map(({ word, sign, does, press }, i) => (
        // By its place, so that the focus stays there. A second Enter takes the choice back then, and does not stop the reply.
        <button
          key={i}
          type="button"
          className="nk-msg__action"
          // Whoever writes the next message goes on writing.
          onMouseDown={(event: MouseEvent) => event.preventDefault()}
          // A key that is held down presses again and again.
          onKeyDown={(event: KeyboardEvent) => event.repeat && event.preventDefault()}
          onClick={() => choose(press)}
        >
          {sign}
          <Word word={word} does={does} />
        </button>
      ))}
    </span>
  );
}

/** LEAF: two words with a sign. OWNS button: they are the small actions in the line below a message, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default MessageWaits;
