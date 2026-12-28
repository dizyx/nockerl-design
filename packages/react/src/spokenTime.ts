const UNITS = { ms: 'millisecond', s: 'second', m: 'minute', h: 'hour' } as const;

/** A short time as somebody says it: "2m 5s" is "2 minutes 5 seconds". A screen reader would spell the letters. */
export const spokenTime = (time: string): string =>
  time.replace(/(\d+(?:[.,]\d+)?)\s?(ms|s|m|h)\b/g, (_, count: string, unit: keyof typeof UNITS) => `${count} ${UNITS[unit]}${count === '1' ? '' : 's'}`);
