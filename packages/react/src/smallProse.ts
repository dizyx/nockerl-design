/**
 * Text from a parser has smaller letters inside of a card than in the message around it. Its links and the points of its
 * lists look like the link in the row of the card, and its code is as large as the words. The box behind the code is only
 * as high as its letters, so that two of them never lie on top of each other. Its headings are as large as the words, and
 * thicker, because there is no room for large ones. The box of a task is smaller, too, so that it begins where every other
 * point of a list does. `inside` is the class of that place.
 */
export const smallProse = (inside: string): string => `
.${inside} .nk-prose--compact { --nk-prose-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-prose-text: var(--font-size-12)/var(--nk-prose-line); --nk-prose-h1: var(--font-weight-medium) var(--font-size-14)/var(--font-line-height-20); --nk-prose-h2: var(--font-weight-medium) var(--nk-prose-text); --nk-prose-h3: var(--nk-prose-h2); --nk-prose-tight: var(--font-tracking-snug);
  --nk-prose-gap: var(--space-2); --nk-prose-chapter: var(--space-3); --nk-prose-above: var(--space-3); --nk-prose-item: var(--space-0); --nk-prose-in: var(--space-4); --nk-prose-beside: var(--space-0); --nk-prose-box: var(--space-3); --nk-prose-box-gap: var(--space-1); --nk-prose-point: disc; --nk-prose-point-ink: var(--color-accent-primary);
  --nk-lnk-ink: var(--color-on-card); --nk-prose-link: var(--font-weight-light); --nk-prose-link-line: var(--color-accent-primary); --nk-prose-link-below: calc(var(--space-0-5) + var(--space-px)); --nk-prose-code: 1em; --nk-prose-code-room: 0 var(--space-1); }`;
