/** Whether a key only ends a word that is still being put together, like one in Japanese, or leaves it. Safari says so with a number, because for it the word has ended a moment before. */
export const endsAWord = ({ isComposing, keyCode }: KeyboardEvent): boolean => isComposing || keyCode === 229;
