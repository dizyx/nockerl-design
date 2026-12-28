/**
 * unseen.tsx: letters that nobody sees. A text can have some that take no room, or that turn around the direction of
 * what follows. Then somebody reads something else than what he allows. So wherever a card shows what a tool was given,
 * each of them has a small amber label with its number in its place: "U+202E".
 *
 * The letter itself is still there, inside of its label, where it has no effect on the text around it. So whoever
 * selects and copies the text gets it exactly as it came.
 */
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from './ComponentStyles.js';
import { softInk } from './softInk.js';

/** What controls or formats a text, what separates lines or paragraphs, and what Unicode says not to show. */
const HIDDEN = String.raw`[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]`;
/** Everybody sees a line break and a tab. */
const LETTER = String.raw`(?![\n\t]|\r\n)${HIDDEN}`;
/**
 * Each letter has a twin that nobody sees. With the twins of "gbeng" behind it, a black flag is the one of England. Any
 * other text could be hidden there as well, so only the three flags that exist are fine.
 */
const FLAGS = ['gbeng', 'gbsct', 'gbwls'].map((place) => `\u{1F3F4}${String.fromCodePoint(...[...place].map((letter) => 0xe0000 + letter.charCodeAt(0)))}\u{E007F}`).join('|');
/** An emoji can have some inside: they choose its look, and hold a family together. */
const LOOK = String.raw`[\u{FE0E}\u{FE0F}]?`;
const EMOJI = String.raw`${FLAGS}|[\p{Extended_Pictographic}\p{Emoji_Modifier}]${LOOK}(?:\u{200D}\p{Extended_Pictographic}${LOOK})*|[\d#*]\u{FE0F}\u{20E3}`;

const ANY = new RegExp(LETTER, 'u');
/** Goes over each emoji, so that only what stands outside of them is found. Several in a row are found at once. */
const ALL = new RegExp(`${EMOJI}|((?:${LETTER})+)`, 'gu');

/** The text in pieces: what everybody sees, then what nobody sees, and so on. It begins and ends with the first. */
function piecesOf(text: string): string[] {
  const pieces: string[] = [];
  let end = 0;
  for (const { 1: hidden, index } of text.matchAll(ALL)) {
    if (hidden === undefined) continue;
    pieces.push(text.slice(end, index), hidden);
    end = index + hidden.length;
  }
  return [...pieces, text.slice(end)];
}

/** What stands on the label, and what a screen reader says. */
function nameOf(letters: string): { label: string; said: string } {
  const all = [...letters];
  const first = `U+${all[0]!.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
  if (all.length === 1) return { label: first, said: `invisible character ${first}` };
  return { label: `${first} +${all.length - 1}`, said: `${all.length} invisible characters, the first is ${first}` };
}

export const UNSEEN_STYLES = `
/* A block of its own. Some letters turn around everything that follows in the same line, and they can even close an element with a direction of its own.
   In a box for code the size of the letters is adjusted, and Chrome would draw some of these beside their label again. */
.nk-unseen { display: inline-block; font-size: 0; font-size-adjust: none; line-height: 0; white-space: pre; }
.nk-unseen::before { content: attr(data-label); display: inline-block; margin: 0 var(--space-px); padding: var(--space-px) calc(var(--space-1) - var(--space-px)); border-radius: var(--radius-track);
  background: color-mix(in srgb, var(--color-status-warning) 14%, var(--nk-unseen-ground, transparent)); color: ${softInk('var(--color-status-warning)')}; font: var(--font-weight-regular) var(--font-size-10)/1 var(--font-family-mono); }
`;

const itself = (text: string): ReactNode => text;

/**
 * A text with a label for every letter that nobody sees. Without such letters it stays as it is. `show` is what else
 * happens to the text around them.
 */
export function unseen(text: string, show: (text: string) => ReactNode = itself): ReactNode {
  if (!ANY.test(text)) return show(text);
  const pieces = piecesOf(text);
  if (pieces.length === 1) return show(text);
  return pieces.map((piece, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{show(piece)}</Fragment>;
    const { label, said } = nameOf(piece);
    return (
      <span key={i} className="nk-unseen" data-label={label} role="img" aria-label={said}>
        {piece}
        <ComponentStyles name="unseen" css={UNSEEN_STYLES} />
      </span>
    );
  });
}

/** The same for a sentence that only a screen reader hears. */
export const unseenSaid = (text: string): string =>
  ANY.test(text)
    ? piecesOf(text)
        .map((piece, i) => (i % 2 ? ` ${nameOf(piece).said} ` : piece))
        .join('')
    : text;
