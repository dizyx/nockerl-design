/**
 * watchSizes.ts: looks at once, and again as soon as one of these boxes gets another size. An app can hide a part for a moment, with everything around it, and
 * then none of them has a size any more. That says nothing about the part: nobody looks, and it comes back as it was.
 */
export function watchSizes(look: () => void, ...boxes: (Element | null | undefined)[]): () => void {
  const there = boxes.filter((one) => one != null);
  const lookAtWhatIsShown = (): void => {
    if (there.some((one) => one.getClientRects().length > 0)) look();
  };
  lookAtWhatIsShown();
  if (typeof ResizeObserver !== 'function') return () => {};
  const sizes = new ResizeObserver(lookAtWhatIsShown);
  for (const one of there) sizes.observe(one);
  return () => sizes.disconnect();
}
