/**
 * useReadsOn.ts: on a phone, the pill above a chat is there at the newest message. It goes away when somebody goes up into what came before, so that he has
 * all of the room to read, and it stays away while he reads on from there. It comes back at the newest message, and already on the way there when he goes
 * down a long way in one go.
 *
 * Only what he does himself sends it away. A chat scrolls by itself, too, when something in it gets longer.
 */
import { useEffect, useRef, useState } from 'react';
import type { UIEvent } from 'react';

/** So far he has to go up. */
const FAR_ENOUGH = 14;
/** So close to the newest message he is there. */
const IS_THERE = 4;
/** A list goes on by itself when a finger has pushed it. As long as no picture is missing, that is still his doing, and the same go. */
const AT_ONCE = 160;
/** With more than so many messages, a chat is higher than any window. */
const FEW = 50;

export interface ReadsOn {
  /** Whether the pill makes room. */
  isAway: boolean;
  /** It comes back. */
  comesBack: () => void;
  /** For the element around the chat. */
  hears: {
    onScrollCapture: (event: UIEvent<HTMLElement>) => void;
    onPointerDownCapture: () => void;
    onTouchMoveCapture: () => void;
    onWheelCapture: () => void;
    onKeyDownCapture: () => void;
  };
}

/** So much of it is below what one sees. A list that begins at its end counts from there, below zero. */
const below = (box: HTMLElement, isFromEnd: boolean): number => (isFromEnd ? -box.scrollTop : box.scrollHeight - box.clientHeight - box.scrollTop);

/**
 * @param isAsked whether there is so little room that the pill makes some.
 * @param round another number brings it back. It is no call, because what a component changes while it is drawn can get lost behind what a scroll has changed.
 */
export function useReadsOn(isAsked: boolean, round: number): ReadsOn {
  /** The round in which he has gone up. */
  const [awayIn, setAwayIn] = useState<number>();
  const isAway = awayIn === round && isAsked;
  const last = useRef<{ of: HTMLElement; at: number }>(undefined);
  /** So far he has gone up since he went down the last time, in this round, and so far down in one go. */
  const up = useRef({ by: 0, round });
  const down = useRef(0);
  const his = useRef(-Infinity);
  const does = (isNew = false): void => {
    const now = performance.now();
    if (isNew || now - his.current > AT_ONCE) down.current = 0;
    his.current = now;
  };
  const comesBack = (): void => {
    up.current = { by: 0, round };
    setAwayIn(undefined);
  };

  const onScrollCapture = ({ target, currentTarget }: UIEvent<HTMLElement>): void => {
    const box = target as HTMLElement;
    // A piece of code in the chat scrolls, too.
    if (box.clientHeight < currentTarget.clientHeight / 2) return;
    const [at, half] = [box.scrollTop, box.clientHeight / 2];
    // Whatever has not moved until now stands at 0.
    const before = last.current?.of === box ? last.current.at : 0;
    last.current = { of: box, at };
    if (!isAsked) return;
    if (below(box, at < 0 || before < 0) < IS_THERE) {
      comesBack();
      return;
    }
    // When older messages come in above, the chat jumps down so that he keeps his place. No finger is that quick.
    if (performance.now() - his.current > AT_ONCE || at - before > half) return;
    does();
    up.current = { by: at < before ? (up.current.round === round ? up.current.by : 0) + before - at : 0, round };
    down.current = at > before ? down.current + at - before : 0;
    if (down.current > half) comesBack();
    else if (up.current.by > FAR_ENOUGH) setAwayIn(round);
  };

  // Nothing is left to scroll, for example because the chat begins anew or a card closes. Then he could not bring it back himself.
  useEffect(() => {
    const box = last.current?.of;
    if (!isAway || !box) return;
    const sizes = new ResizeObserver(() => {
      if (box.scrollHeight - box.clientHeight < IS_THERE) setAwayIn(undefined);
    });
    // Nobody has to watch hundreds of messages for that: only the number of them counts then.
    const watch = (): void => {
      sizes.disconnect();
      for (const one of box.children.length > FEW ? [box] : [box, ...box.children]) sizes.observe(one);
    };
    watch();
    const messages = new MutationObserver(watch);
    messages.observe(box, { childList: true });
    return () => {
      sizes.disconnect();
      messages.disconnect();
    };
  }, [isAway]);

  return {
    isAway,
    comesBack,
    hears: { onScrollCapture, onPointerDownCapture: () => does(true), onTouchMoveCapture: () => does(), onWheelCapture: () => does(), onKeyDownCapture: () => does() },
  };
}
