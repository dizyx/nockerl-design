/** After such a pause, the next letter begins anew, in milliseconds. */
const PAUSE = 600;

/**
 * The letters that somebody types to get to an entry of a list, like "op" for "Open the project". The same letter again and
 * again goes from one entry to the next.
 */
export class Typed {
  private letters = '';
  private last = 0;

  /** Somebody is in the middle of a word. Then a space belongs to it, and does not choose anything. */
  get goesOn(): boolean {
    return this.letters !== '' && Date.now() - this.last <= PAUSE;
  }

  /** The next letter begins anew. */
  forget(): void {
    this.letters = '';
  }

  /**
   * One more letter. It says which of these names begins with all of them, beginning at `from`, or -1. A name that nobody
   * can choose is `undefined`.
   */
  add(letter: string, names: readonly (string | undefined)[], from: number): number {
    this.letters = this.goesOn ? this.letters + letter : letter;
    this.last = Date.now();
    const all = [...this.letters.toLowerCase()];
    const isOne = all.every((each) => each === all[0]);
    const word = isOne ? all[0]! : all.join('');
    const first = isOne ? from + 1 : Math.max(from, 0);
    for (let n = 0; n < names.length; n++) {
      const i = (first + n) % names.length;
      if (names[i]?.toLowerCase().startsWith(word)) return i;
    }
    return -1;
  }
}

/** A key that writes a letter. With Ctrl or Cmd, it is a shortcut of the app or the browser. */
export const isLetter = (e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean => e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey;
