/**
 * The CSS of words that only a screen reader finds, like "(opens in a new tab)" behind a link. Whoever selects the text around
 * them and copies it does not get them along.
 */
export const ONLY_SAID =
  'position: absolute; width: var(--space-px); height: var(--space-px); overflow: hidden; clip-path: inset(50%); white-space: nowrap; -webkit-user-select: none; user-select: none;';
