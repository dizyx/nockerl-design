/** Text from a parser has smaller letters inside of a card than in the message around it. `inside` is the class of that place. */
export const smallProse = (inside: string): string => `
.${inside} .nk-prose--compact { --nk-prose-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-prose-text: var(--font-size-12)/var(--nk-prose-line); --nk-prose-h1: var(--font-size-14)/var(--font-line-height-20);
  --nk-prose-gap: var(--space-2); --nk-prose-above: var(--space-3); }`;
