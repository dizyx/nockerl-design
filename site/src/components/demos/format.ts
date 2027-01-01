/**
 * formatTokenCount writes a count as short as possible, for the examples. Below 1_000, it is the number itself.
 *
 *   - Without decimals, as the Android app does it: whole thousands and millions, cut off and not rounded. 82_000 is "82K", and 1_240_000 is "1M".
 *   - With one: a decimal below ten, and a rounded whole number from ten on. 8_400 is "8.4k", 42_000 is "42k", and 1_240_000 is "1.2M".
 */
export function formatTokenCount(n: number, decimals: 0 | 1 = 0): string {
  // decimals = 0: Android-exact integer buckets (floor, uppercase K / M).
  if (decimals === 0) {
    if (n >= 1_000_000) return `${Math.floor(n / 1_000_000)}M`;
    if (n >= 1_000) return `${Math.floor(n / 1_000)}K`;
    return `${n}`;
  }
  // decimals = 1, the "8.4k" policy: one decimal below 10 of the unit, integer above.
  const compact = (v: number, suffix: string): string =>
    (Math.abs(v) < 10 ? v.toFixed(1).replace(/\.0$/, '') : `${Math.round(v)}`) + suffix;
  if (n >= 1_000_000) return compact(n / 1_000_000, 'M');
  if (n >= 1_000) return compact(n / 1_000, 'k');
  return `${n}`;
}
