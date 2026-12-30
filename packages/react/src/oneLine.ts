/** The lines of a text, without the empty ones at its beginning and at its end. Only spaces, tabs and line breaks are nothing: a letter that nobody sees has to be shown. */
function linesOf(text: string): string[] {
  let end = text.length;
  while (end > 0 && ' \t\r\n'.includes(text[end - 1]!)) end--;
  return text.slice(0, end).replace(/^[ \t\r\n]*\n/, '').split(/\r?\n/);
}
/** Of a text with several lines, a row shows the first. Read as one line, two commands would look like one. */
export const firstLine = (text: string): string => {
  const [first, ...others] = linesOf(text);
  return others.length > 0 ? `${first} …` : first!;
};
/** Whether a text has more lines than the first. */
export const goesOn = (text = ''): boolean => linesOf(text).length > 1;

/**
 * Whether the words end behind their room. `scrollWidth` only knows whole pixels, and the three dots come for half of
 * one, too. With `dots` it counts as cut off when there is less room than that left. `until` is where to stop looking.
 */
export function cutOff(box: Element, { dots = 0, until }: { dots?: number | undefined; until?: Node | null | undefined } = {}): boolean {
  const range = document.createRange();
  range.selectNodeContents(box);
  if (until) range.setEndBefore(until);
  const { paddingRight, borderRightWidth } = getComputedStyle(box);
  const end = box.getBoundingClientRect().right - parseFloat(paddingRight) - parseFloat(borderRightWidth);
  return range.getBoundingClientRect().right > end - dots + 0.005;
}

/**
 * Whether the first words of a box are cut off themselves, and not only what stands behind them. The three dots take the place of the last letters, so they
 * need room as well. And they have the color of their box, so that one takes the color of the words that they cut.
 */
export const cutsTheFirst = (box: Element, first: Element | null): boolean =>
  first !== null && cutOff(box) && (!first.nextSibling || cutOff(box, { dots: parseFloat(getComputedStyle(box).fontSize), until: first.nextSibling }));
