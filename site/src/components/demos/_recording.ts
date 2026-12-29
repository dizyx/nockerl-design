/**
 * _recording.ts: a recording that is none, for the demos. Its seconds go on, and how loud it is comes out of two waves, never from a microphone.
 */
import { useEffect, useState } from 'react';

/** Five bars in the middle of a word. They stand still for somebody who wants less motion. */
const WORD = [0.02, 0.2, 0.06, 0.5, 0.03];
/** A moment of talking. A voice gets ten times as strong when it sounds twice as loud, so the waves are the power of ten. */
const heardAt = (time: number): number[] => WORD.map((_, i) => 10 ** (-1.4 + 0.9 * Math.sin(time * 0.0021 + i * 1.7) + 0.5 * Math.sin(time * 0.0053 + i * 0.9)));

/** What a recording HUD wants to know while `isOn`, and `again` begins from 0:00. */
export function useRecording(isOn: boolean, from = 0) {
  const [seconds, setSeconds] = useState(from);
  const [amplitudes, setAmplitudes] = useState(WORD);
  useEffect(() => {
    if (!isOn) return;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers = [window.setInterval(() => setSeconds((all) => all + 1), 1000), ...(isStill ? [] : [window.setInterval(() => setAmplitudes(heardAt(performance.now())), 100)])];
    return () => timers.forEach((one) => window.clearInterval(one));
  }, [isOn]);
  return { sound: { elapsedLabel: `${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, '0')}`, amplitudes }, again: () => setSeconds(0) };
}
