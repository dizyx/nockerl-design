import { Fragment } from 'react';
import type { ReactNode } from 'react';

/** Chinese, Japanese and Korean letters with their punctuation, and Latin letters that are made as wide. */
const LETTERS = String.raw`[\u{1100}-\u{115F}\u{2329}\u{232A}\u{2E80}-\u{303E}\u{3041}-\u{A4CF}\u{A960}-\u{A97F}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE10}-\u{FE19}\u{FE30}-\u{FE6F}\u{FF01}-\u{FF60}\u{FFE0}-\u{FFE6}\u{16FE0}-\u{1B2FF}\u{1F200}-\u{1F2FF}\u{20000}-\u{3FFFD}]`;
/** What can follow an emoji and belongs to it: its look, a color of skin, and the letters behind the flag of England. */
const MORE = String.raw`[\u{FE0F}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*`;
/** A flag, a number on a key, or any other emoji, also one that is made of several. Some signs are one only because of what follows. */
const EMOJI = String.raw`\p{Regional_Indicator}{2}|[\d#*]\u{FE0F}\u{20E3}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}(?=[\u{FE0F}\u{200D}\p{Emoji_Modifier}]))${MORE}(?:\u{200D}\p{Extended_Pictographic}${MORE})*`;
/** The blocks of Unicode from which Space Mono has letters. It does not have all of them, but what it lacks there hardly ever stands in a row. */
const OURS = String.raw`\u{0}-\u{2FF}\u{3C0}\u{1E00}-\u{1EFF}\u{2000}-\u{2199}\u{2200}-\u{22FF}\u{25CA}\u{FB00}-\u{FB06}`;
/** Everything else. An accent belongs to the letter before it. */
const OTHER = String.raw`(?![${OURS}\p{M}]|${LETTERS}|${EMOJI})[^](?:(?![${OURS}]|${LETTERS}|${EMOJI})[^])*`;
/** Hyphens go along, up to three as in `glued`, so that each can stay with what follows. */
const OTHERS = `-{0,3}${OTHER}(?:-{1,3}${OTHER})*`;
const PIECES = new RegExp(`(${LETTERS}+)|((?:${EMOJI})+)|(${OTHERS})`, 'u');
/** Most code has nothing else than this. */
const PLAIN = /^[\0-\u{2FF}]*$/u;
const KINDS = ['', 'wide', 'emoji', 'other'];

const itself = (text: string): ReactNode => text;

/**
 * For code and for what a command prints. A terminal gives every letter the same room, and to a Chinese one and to an
 * emoji the room of two. A command draws its tables for that. So they have as much here, and what stands behind them is
 * in its column. `show` is what else happens to a text that can break.
 *
 * Space Mono has no lines, no Greek and no Russian. They come from another font and are made as wide as one of its
 * letters. Nothing that Space Mono has may be in such an element: it comes in several files, and in most of them a browser
 * does not find out how wide a letter is. `.nk-code__wide`, `.nk-code__emoji` and `.nk-code__other` belong to CodeFrame.
 */
export function wide(text: string, show: (text: string) => ReactNode = itself): ReactNode {
  if (PLAIN.test(text) || !PIECES.test(text)) return show(text);
  return text.split(PIECES).map((part, i) => {
    if (!part) return null;
    const kind = KINDS[i % KINDS.length];
    if (!kind) return <Fragment key={i}>{show(part)}</Fragment>;
    return (
      <span key={i} className={`nk-code__${kind}`}>
        {kind === 'other' ? show(part) : part}
      </span>
    );
  });
}
