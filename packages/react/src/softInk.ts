/**
 * The ink for words on a wash of their own color, like a soft badge, a chip or a count: half the color, half
 * the ink of the surface. In the pure color, words are too close to the wash. Red reached a contrast
 * of 2.9 that way, and text needs 4.5.
 */
export const softInk = (color: string, ink = 'var(--color-on-card)'): string => `color-mix(in srgb, ${color} 50%, ${ink})`;
