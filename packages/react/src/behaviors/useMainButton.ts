/**
 * useMainButton.ts: the main button of a dialog or a window. Enter in a field presses it, and while it works, the focus waits beside it.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { endsAWord } from '../composing.js';
import { awake } from '../layers.js';

/** The fields in which Enter has no meaning of its own. */
const SMALL = 'input:not([type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"])';
/** In these it breaks the line. So there it needs a second key. */
const LARGE = 'textarea, [contenteditable]:not([contenteditable="false"])';

export interface MainButtonOptions {
  button: RefObject<HTMLButtonElement | null>;
  onConfirm: () => void;
  /** Nobody can press it now, or it is not there. */
  isOff: boolean;
  loading: boolean;
  /** Enter presses it, too, when nothing in the dialog has the focus. */
  takesEnterAlone?: boolean | undefined;
}

/** What it returns hears the keys. On anything that is no field Enter does what it always does: "Cancel" cancels, and a list opens. */
export function useMainButton({ button, onConfirm, isOff, loading, takesEnterAlone = false }: MainButtonOptions): (event: KeyboardEvent) => void {
  // A button that is off has no focus. So the focus waits at the dialog while the main button works, and when nothing has come
  // of it, the button gets it back, and Enter tries once more.
  const waits = useRef(false);
  useLayoutEffect(() => {
    const its = button.current;
    if (!its) return;
    const panel = its.closest<HTMLElement>('[role="dialog"]');
    if (loading && document.activeElement === its) {
      waits.current = true;
      panel?.focus({ preventScroll: true });
    } else if (!loading && waits.current) {
      waits.current = false;
      if (document.activeElement === panel) its.focus({ preventScroll: true });
    }
  }, [button, loading]);

  return useCallback(
    (event) => {
      if (event.key !== 'Enter' || event.shiftKey || event.defaultPrevented || endsAWord(event.nativeEvent) || isOff) return;
      const at = event.target as HTMLElement;
      const isMeant = at === event.currentTarget ? takesEnterAlone : at.matches(SMALL) || ((event.ctrlKey || event.metaKey) && at.matches(LARGE));
      if (!isMeant) return;
      event.preventDefault();
      awake(onConfirm);
    },
    [onConfirm, isOff, takesEnterAlone],
  );
}
