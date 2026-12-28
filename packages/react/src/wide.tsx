import { Fragment } from 'react';
import type { ReactNode } from 'react';

/** Chinese, Japanese and Korean letters with their punctuation, and Latin letters that are made as wide. */
const LETTERS = String.raw`[\u{1100}-\u{115F}\u{2329}\u{232A}\u{2E80}-\u{303E}\u{3041}-\u{A4CF}\u{A960}-\u{A97F}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE10}-\u{FE19}\u{FE30}-\u{FE6F}\u{FF01}-\u{FF60}\u{FFE0}-\u{FFE6}\u{16FE0}-\u{1B2FF}\u{1F200}-\u{1F2FF}\u{20000}-\u{3FFFD}]+`;
/** What can follow an emoji and belongs to it: its look, a color of skin, and the letters behind the flag of England. */
const MORE = String.raw`[\u{FE0F}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*`;
/** A flag, a number on a key, or any other emoji, also one that is made of several. Some signs are one only because of what follows. */
const EMOJI = String.raw`\p{Regional_Indicator}{2}|[\d#*]\u{FE0F}\u{20E3}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}(?=[\u{FE0F}\u{200D}\p{Emoji_Modifier}]))${MORE}(?:\u{200D}\p{Extended_Pictographic}${MORE})*`;
const WIDE = new RegExp(`(${LETTERS})|((?:${EMOJI})+)`, 'u');

const itself = (text: string): ReactNode => text;

/**
 * For code and for what a command prints. A terminal gives the room of two letters to a Chinese one and to an emoji, and
 * a command draws its tables for that. So they have as much here, and what stands behind them is in its column. `show` is
 * what else happens to the text around them. `.nk-code__wide` and `.nk-code__emoji` belong to CodeFrame.
 */
export function wide(text: string, show: (text: string) => ReactNode = itself): ReactNode {
  if (!WIDE.test(text)) return show(text);
  return text.split(WIDE).map((part, i) => {
    if (!part) return null;
    if (i % 3 === 0) return <Fragment key={i}>{show(part)}</Fragment>;
    return (
      <span key={i} className={i % 3 === 1 ? 'nk-code__wide' : 'nk-code__emoji'}>
        {part}
      </span>
    );
  });
}
