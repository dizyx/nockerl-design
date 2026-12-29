import { useEffect, useMemo, useState } from 'react';
import { codeColors, type CodeColors } from './codeColors.js';

/** So long after its last letter, a line that nobody has finished gets its colors as well. */
const PAUSE = 500;

/**
 * The colors of a code that can still be growing, because it is being written right now. With its next letter a word is often another one, and its
 * color would jump. So a line gets its colors when it is finished, and what has a color keeps it. Without a `language` there are none.
 */
export function useCodeColors(text: string, language: string | undefined): CodeColors | undefined {
  // `still` is how much of it was there when nothing had come for a while. A text that is not the old one with more behind it stands still at once.
  const [seen, setSeen] = useState({ text, still: text.length });
  let { still } = seen;
  if (text !== seen.text) {
    if (!seen.text || !text.startsWith(seen.text)) still = text.length;
    setSeen({ text, still });
  }
  const ready = text.slice(0, Math.max(still, text.lastIndexOf('\n') + 1));
  const grows = ready !== text;
  useEffect(() => {
    if (!grows) return;
    const rest = setTimeout(() => setSeen({ text, still: text.length }), PAUSE);
    return () => clearTimeout(rest);
  }, [grows, text]);
  return useMemo(() => (language ? codeColors(ready, language) : undefined), [ready, language]);
}
