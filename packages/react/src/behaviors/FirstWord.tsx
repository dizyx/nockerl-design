/**
 * FirstWord is what stands in the place of a reply until its first word comes: a thin cyan line that runs to the right, and a small peak that
 * wanders along it. With the first word the peak sinks where it is, the line becomes the upper edge of the box, and the box opens down from it.
 * It is an inner part of NockerlMessage, and it is not published.
 *
 * It can stand there for minutes, so it costs nothing: while the peak wanders, no code runs, and the browser only moves one drawing to the side.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { play, rises, wantsLessMotion } from '../spring.js';

/** The peak, in pixels, and how close its middle comes to the ends of the line. */
const [WIDE, HIGH, AWAY] = [30, 11, 40];
const THICK = 1.5;
/** Free between the peak and what stands above it. */
const FREE = 2;
/** On average it goes so many pixels in a second, so it is as calm in a wide window as on a phone. */
const PACE = 220;
/** Free between the line and the words below it, more than below a box. */
export const BELOW = 3;
/** So much of the chat a message takes at most. The rest is free at the side of the other one, so that one sees who speaks. --size-chat-column-max has room for exactly that. */
export const WIDEST = 'min(92%, var(--size-chat-bubble-max))';

/** In seconds: the line runs to the right, and on its way the peak rises. */
const [RUNS, RISES, STANDS] = [0.45, 0.3, 0.7];
/** After the first word the peak sinks, and the box opens. The line fades meanwhile. */
const [OPENS, SINKS, FADES, OPEN] = [0.16, 0.18, 0.2, 0.42];
/** From this part of the way on, the words come. */
const WORDS = 0.55;

/** The line lies on the upper edge of the box, in a frame that cuts off what is beside it. */
const LINE = HIGH + THICK;
export const FIRST_WORD_STYLES = `
.nk-first { position: relative; z-index: 1; width: 100%; max-width: ${WIDEST}; height: 0; margin-bottom: calc(-1 * var(--space-1)); pointer-events: none; }
.nk-first__view { position: absolute; left: 0; right: 0; bottom: ${-THICK / 2}px; height: ${LINE + THICK / 2}px; overflow: hidden; }
.nk-first__strip { display: block; width: 100%; height: 100%; overflow: visible; animation: nk-first-wanders 2s ease-in-out infinite alternate; }
.nk-first__strip path { fill: none; stroke: var(--color-accent-primary); stroke-width: ${THICK}; stroke-linejoin: round; vector-effect: non-scaling-stroke; transform-origin: 0 ${LINE}px; }
.nk-first ~ .nk-msg__line { animation: nk-first-words .3s .1s backwards; }
@keyframes nk-first-words { from { opacity: 0; } }
@keyframes nk-first-wanders { from { transform: translateX(${AWAY - WIDE / 2}px); } to { transform: translateX(calc(100% - ${AWAY + WIDE / 2}px)); } }
@media (prefers-reduced-motion: reduce) { .nk-first__strip { animation: none; transform: translateX(calc(50% - ${WIDE / 2}px)); } .nk-first ~ .nk-msg__line { animation: none; } }
`;

/** Whether there is nothing to see in it yet: no part, and no text but spaces. A NockerlProse can be there already, with nothing in it. */
const hasNothing = (box: Node): boolean =>
  [...box.childNodes].every((one) => {
    if (one.nodeType === Node.TEXT_NODE) return !one.textContent!.trim();
    return one.nodeType !== Node.ELEMENT_NODE || ((one as Element).classList.contains('nk-prose') && hasNothing(one));
  });

/** What one sees of the line: how far it has run, how high the peak is, and how much of all that is left. */
interface Drawn {
  ran: number;
  up: number;
  seen: number;
}

/**
 * Finds out by itself whether a reply has something in it, and lets the line come and go. `isThere` says whether the line has to be on the
 * page. A reply that is on the page already has its box at once.
 */
export function useFirstWord(bubble: RefObject<HTMLElement | null>, isReply: boolean, isWorking: boolean): { isThere: boolean; line: RefObject<HTMLSpanElement | null> } {
  const [isThere, setThere] = useState(false);
  // Only replies that are working or still empty need to watch the DOM for asynchronous children.
  const [needsWatch, setNeedsWatch] = useState(isReply && isWorking);
  const line = useRef<HTMLSpanElement>(null);
  /** `box`: it has something in it. `waits`: it has not, and the line stands there. `nothing`: it has ended without a word. */
  const state = useRef<'box' | 'waits' | 'nothing'>('box');
  const drawn = useRef<Drawn>({ ran: 0, up: 0, seen: 1 });
  const stop = useRef<(() => void) | undefined>(undefined);

  /** Goes on for so many seconds, and calls `show` for each picture. In a tab that nobody sees, it is at its end at once. */
  const goOn = useCallback((seconds: number, show: (time: number) => void, end?: () => void): void => {
    stop.current?.();
    const last = (): void => {
      stop.current = undefined;
      show(seconds);
      end?.();
    };
    if (wantsLessMotion() || document.hidden) return last();
    let time = 0;
    show(time);
    stop.current = play(() => (time += 0.001) >= seconds, () => show(time), last);
  }, []);

  /** Does what the state says, from where everything is in this moment. */
  const move = useCallback((): void => {
    const [box, view] = [bubble.current!, line.current!.firstElementChild as HTMLElement];
    const [message, strip] = [box.parentElement!, view.firstElementChild as SVGSVGElement];
    // In a run of messages there is less room above it.
    const room = (parseFloat(getComputedStyle(message).paddingTop) || 0) - FREE;
    const tall = Math.min(1, Math.max(0, room / HIGH));
    const draw = (next: Drawn): void => {
      drawn.current = next;
      view.style.clipPath = next.ran < 1 ? `inset(0 ${100 * (1 - next.ran)}% 0 0)` : '';
      view.style.opacity = `${next.seen}`;
      // With 0, a browser draws nothing at all, not even the line.
      (strip.firstElementChild as SVGPathElement).style.transform = `scaleY(${Math.max(0.001, next.up * tall)})`;
    };
    /** How far the box reaches down from the line, how much one sees of the curtain, and how far the words below it are away. */
    const values = (high: string, curtain: string, below: string): void => {
      box.toggleAttribute('data-opens', high !== '');
      for (const [name, value] of Object.entries({ high, curtain, below })) message.style.setProperty(`--nk-first-${name}`, value);
      if (!message.getAttribute('style')) message.removeAttribute('style');
    };
    values('', '', '');
    strip.style.animationPlayState = state.current === 'waits' ? '' : 'paused';
    if (state.current === 'waits') return goOn(STANDS, (time) => draw({ ran: rises(time, 0, RUNS), up: rises(time, RISES, STANDS), seen: 1 }));

    const from = drawn.current;
    const sinks = (time: number): void => draw({ ran: from.ran + (1 - from.ran) * rises(time, 0, OPENS), up: from.up * (1 - rises(time, 0, SINKS)), seen: from.seen * (1 - rises(time, FADES, OPEN)) });
    if (state.current === 'nothing') return goOn(OPEN, sinks, () => setThere(false));
    const opens = (time: number): void => {
      sinks(time);
      // It opens as high as it is by now, because more words have come meanwhile.
      box.removeAttribute('data-opens');
      const [high, way] = [box.offsetHeight, rises(time, OPENS, OPEN)];
      // Lower than 2, it would be nothing but its own two edges.
      const part = high * way < 2 ? 0 : way;
      values(`${high * part}px`, `${1 - rises(part, WORDS, 1)}`, `${BELOW * (1 - part)}px`);
    };
    goOn(OPEN, opens, () => {
      values('', '', '');
      setThere(false);
    });
  }, [bubble, goOn]);

  const look = (): void => {
    const isEmpty = isReply && hasNothing(bubble.current!);
    const next = !isEmpty ? 'box' : isWorking ? 'waits' : 'nothing';
    if (isReply) {
      const watch = isWorking || isEmpty;
      setNeedsWatch((was) => (was === watch ? was : watch));
    }
    if (next === state.current) return;
    state.current = next;
    bubble.current!.toggleAttribute('data-empty', isEmpty);
    if (next === 'waits') setThere(true);
    // Without a line, there is nothing to move, and the box is there at once.
    if (line.current) move();
  };
  // Something comes into it with the message itself, or a part in it draws something later by itself.
  const latest = useRef(look);
  useLayoutEffect(() => {
    latest.current = look;
    look();
  });
  useLayoutEffect(() => {
    if (!isReply || !needsWatch) return;
    const changes = new MutationObserver(() => latest.current());
    changes.observe(bubble.current!, { childList: true, subtree: true, characterData: true });
    return () => changes.disconnect();
  }, [bubble, isReply, needsWatch]);

  useLayoutEffect(() => {
    if (!isThere) return;
    // On both sides of the peak, the line is as long as the box will be. So it always reaches to both ends.
    const measure = (): void => {
      const [strip, { offsetWidth: width }] = [line.current!.querySelector('svg')!, line.current!];
      strip.firstElementChild!.setAttribute('d', `M${-width} ${LINE}H0L${WIDE / 2} ${LINE - HIGH} ${WIDE} ${LINE}H${width + WIDE}`);
      strip.style.animationDuration = `${(width - 2 * AWAY) / PACE}s`;
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(line.current!);
    move();
    return () => {
      sizes.disconnect();
      stop.current?.();
    };
  }, [isThere, move]);

  return { isThere, line };
}

/** The line with its peak. */
export const FirstLine = ({ lineRef }: { lineRef: RefObject<HTMLSpanElement | null> }) => (
  <span ref={lineRef} className="nk-first" aria-hidden="true">
    <span className="nk-first__view">
      <svg className="nk-first__strip">
        <path />
      </svg>
    </span>
    <ComponentStyles name="first-word" css={FIRST_WORD_STYLES} />
  </span>
);

/** LEAF: a drawing. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default FirstLine;
