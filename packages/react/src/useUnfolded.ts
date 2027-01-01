/**
 * useUnfolded.ts: which tasks of a list show the ones below them. The list keeps that by itself and tells the app, which gives it back the next time.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface Unfolded {
  /** The `id`s of the tasks that show theirs. */
  shown: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

export function useUnfolded(first: readonly string[] | undefined, onChange: ((ids: string[]) => void) | undefined): Unfolded {
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(first));
  const now = useRef({ shown, onChange });
  useLayoutEffect(() => void (now.current = { shown, onChange }));
  const onToggle = useCallback((id: string) => {
    const next = new Set(now.current.shown);
    if (!next.delete(id)) next.add(id);
    now.current.shown = next;
    setShown(next);
    now.current.onChange?.([...next]);
  }, []);
  return { shown, onToggle };
}
