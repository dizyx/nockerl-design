/**
 * useReadsOn.ts: on a phone, the pill above a chat goes away while somebody reads on, and comes back on his way up. Only what he does himself counts. A
 * chat that follows an answer by itself scrolls, too, and then nobody has asked for more room.
 */
import { useRef, useState } from 'react';
import type { UIEvent } from 'react';

/** So far he has to go in one direction. */
const FAR_ENOUGH = 14;
/** A list goes on by itself when a finger has pushed it. As long as no picture is missing, that is still his doing. */
const AT_ONCE = 160;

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

export function useReadsOn(isAsked: boolean): ReadsOn {
  const [isAway, setIsAway] = useState(false);
  const last = useRef<{ of: EventTarget; at: number }>(undefined);
  const way = useRef(0);
  const his = useRef(-Infinity);
  const does = (): void => void (his.current = performance.now());

  const onScrollCapture = ({ target, currentTarget }: UIEvent<HTMLElement>): void => {
    const box = target as HTMLElement;
    // A piece of code in the chat scrolls, too.
    if (!isAsked || box.clientHeight < currentTarget.clientHeight / 2) return;
    const [at, now] = [box.scrollTop, performance.now()];
    const by = last.current?.of === box ? at - last.current.at : 0;
    last.current = { of: box, at };
    // A list that begins at its end counts from there.
    const isAtBeginning = (at < 0 ? at + box.scrollHeight - box.clientHeight : at) < 4;
    if (now - his.current > AT_ONCE) way.current = 0;
    else {
      his.current = now;
      way.current = Math.sign(by) === Math.sign(way.current) ? way.current + by : by;
    }
    if (way.current > FAR_ENOUGH) setIsAway(true);
    else if (way.current < -FAR_ENOUGH || (isAtBeginning && at >= 0 && by < 0)) setIsAway(false);
  };
  return {
    isAway: isAway && isAsked,
    comesBack: () => setIsAway(false),
    hears: { onScrollCapture, onPointerDownCapture: does, onTouchMoveCapture: does, onWheelCapture: does, onKeyDownCapture: does },
  };
}
