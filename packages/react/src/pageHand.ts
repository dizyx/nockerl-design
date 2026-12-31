/**
 * pageHand.ts: whether somebody scrolls a page himself. An app can move it, too, and so can the browser and a new focus, but that says nothing about what he
 * wants to see. So only what comes from a wheel, a finger, a key or the scroll bar is his.
 */

/** So long a page still moves because of him: a finger throws it, and after a wheel it glides on. Each time that it moves, it counts anew. */
const GOES_ON = 300;

export interface PageHand {
  /** He moves the page. A finger and the scroll bar hold it until they let go. */
  moves: (now: number, holds?: boolean) => void;
  letsGo: (now: number) => void;
  /** He presses something else. What moves the page after that is the answer of the app. */
  presses: () => void;
  /** The page has moved. */
  isHis: (now: number) => boolean;
}

/** Only the times of it. All of them are in thousandths of a second. */
export function pageHand(): PageHand {
  let [until, isHeld] = [-Infinity, false];
  return {
    moves(now, holds = false) {
      [until, isHeld] = [now + GOES_ON, holds];
    },
    letsGo(now) {
      if (isHeld) [until, isHeld] = [now + GOES_ON, false];
    },
    presses() {
      [until, isHeld] = [-Infinity, false];
    },
    isHis(now) {
      if (!isHeld && now > until) return false;
      until = now + GOES_ON;
      return true;
    },
  };
}

const SCROLLS = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/;
/** What the space bar presses, or writes into. */
const TAKES_SPACE = 'button, input, textarea, select, summary, [role], [contenteditable]';
/** A scroll bar that lies on the page is at most as wide as this. */
const BAR = 16;

export interface HearsHand {
  /** What he does there does not move the page. */
  isElsewhere: (event: Event) => boolean;
  /** He moves it now. Whatever else moves it stops. */
  onMoves: () => void;
  signal: AbortSignal;
}

/** Hears what he does on a page. Whoever hears that it has moved asks what comes back whether he was it. */
export function hearHand(page: Element, { isElsewhere, onMoves, signal }: HearsHand): () => boolean {
  const hand = pageHand();
  const isWindow = page === document.scrollingElement;
  const hears: EventTarget = isWindow ? window : page;
  const how = { passive: true, signal };
  const moves = (event: Event, holds: boolean): void => {
    // Somebody may be moving something on the page with it.
    if (event.defaultPrevented || isElsewhere(event)) return;
    hand.moves(performance.now(), holds);
    onMoves();
  };
  const letsGo = (): void => hand.letsGo(performance.now());
  /** On the scroll bar, a browser says that he has pressed the page itself. */
  const isOnBar = ({ target, pointerType, clientX }: PointerEvent): boolean => {
    if (target !== page || pointerType !== 'mouse') return false;
    const from = isWindow ? 0 : page.getBoundingClientRect().left + page.clientLeft;
    return Math.min(clientX - from, from + page.clientWidth - clientX) < BAR;
  };

  hears.addEventListener('wheel', (event) => moves(event, false), how);
  hears.addEventListener('touchmove', (event) => moves(event, true), how);
  for (const what of ['touchend', 'touchcancel', 'pointerup']) window.addEventListener(what, letsGo, { ...how, capture: true });
  window.addEventListener('pointerdown', (event) => (isOnBar(event) ? moves(event, true) : hand.presses()), { ...how, capture: true });
  // The browser scrolls whatever somebody was in last, and the key only comes to the window.
  window.addEventListener(
    'keydown',
    (event) => {
      const isPress = event.key === ' ' && event.target instanceof Element && event.target.matches(TAKES_SPACE);
      if (SCROLLS.test(event.key) && !isPress && !event.defaultPrevented) moves(event, false);
      else hand.presses();
    },
    how,
  );
  return () => hand.isHis(performance.now());
}
