/** moreRows.tsx: the last line of a list in a card, for the rows that have no room there. */
export const MORE_STYLES = `
.nk-more { align-content: center; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); }
.nk-more > span { padding-block: var(--space-0-5); }
[data-few]:not([data-measured]) > .nk-more > span { padding-block: calc(var(--space-3) - var(--space-px)); }`;

export const moreWords = (more: number): string => `and ${more.toLocaleString('en')} more`;

/** Nothing, when all of them have room. */
export const moreSaid = (more: number) =>
  more > 0 && (
    <li className="nk-more" data-more="">
      <span>{moreWords(more)}</span>
    </li>
  );
