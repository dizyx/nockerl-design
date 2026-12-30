/** firstLines.ts: where the first lines of anything end, also of text with lists, tables and code in it. */

export interface FirstLines {
  /** Where the last one of them ends, in pixels below the top of the box. */
  end: number;
  /** All of them are lines of plain text, one below the other. Only there a browser can put three dots behind the last one (`line-clamp`), and not in a table or in code. */
  plain: boolean;
}

/** A line of text in a box that scrolls, or beside another one, is none for `line-clamp`. */
function isPlain(around: Element, box: Element): boolean {
  for (let at: Element | null = around; at && at !== box; at = at.parentElement) {
    const { display, overflowX, overflowY } = getComputedStyle(at);
    if (!['inline', 'block', 'list-item'].includes(display)) return false;
    if (display !== 'inline' && (overflowX !== 'visible' || overflowY !== 'visible')) return false;
  }
  return true;
}

/** The first lines of a box, or nothing when it has no more than that. */
export function firstLines(box: Element, most: number): FirstLines | undefined {
  const { top } = box.getBoundingClientRect();
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines: FirstLines = { end: 0, plain: true };
  let [count, below] = [0, -Infinity];
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    const around = text.parentElement!;
    // Nobody sees words that are only said.
    if (around.getBoundingClientRect().width < 2) continue;
    range.selectNodeContents(text);
    for (const one of range.getClientRects()) {
      const middle = (one.top + one.bottom) / 2;
      // What is not lower than the line before belongs to it: words in bold, or the next cell of a table.
      if (one.width === 0 || middle < below) continue;
      count += 1;
      if (count > most) return lines;
      below = one.bottom;
      lines.end = middle + (parseFloat(getComputedStyle(around).lineHeight) || one.height) / 2 - top;
      lines.plain &&= isPlain(around, box);
    }
  }
  return undefined;
}
