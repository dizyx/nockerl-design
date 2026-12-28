/** The lines of a text, without the empty ones at its beginning and at its end. */
const linesOf = (text: string): string[] => text.trimEnd().replace(/^\s*\n/, '').split(/\r?\n/);
/** Of a text with several lines, a row shows the first. Read as one line, two commands would look like one. */
export const firstLine = (text: string): string => {
  const [first, ...others] = linesOf(text);
  return others.length > 0 ? `${first} …` : first!;
};
/** Whether a text has more lines than the first. */
export const goesOn = (text = ''): boolean => linesOf(text).length > 1;

/**
 * Whether the words end behind their room. `scrollWidth` only knows whole pixels, and the three dots come for half of
 * one, too. With `dots` it counts as cut off when there is less room than that left.
 */
export function cutOff(box: Element, words: Node = box, dots = 0): boolean {
  const range = document.createRange();
  range.selectNodeContents(words);
  const { paddingRight, borderRightWidth } = getComputedStyle(box);
  const end = box.getBoundingClientRect().right - parseFloat(paddingRight) - parseFloat(borderRightWidth);
  return range.getBoundingClientRect().right > end - dots + 0.005;
}
