/** A step of the elevation ladder, from a resting card to a sheet. */
export type ElevationRung = 'level1' | 'level2' | 'level3' | 'sheet';

const OFFSET = {
  down: (by: string) => `0 ${by}`,
  up: (by: string) => `0 calc(-1 * ${by})`,
  left: (by: string) => `calc(-1 * ${by}) 0`,
  right: (by: string) => `${by} 0`,
};

/**
 * The drop shadow of one rung, for the CSS of a component. It is neutral and has a hard edge:
 * the rung says how far it reaches and how dark it is, and there is no blur. It falls straight
 * down, except under a panel that comes in from another side.
 *
 * Every component takes its shadow from here, or passes a `level` to NockerlSurface, which does
 * the same. A test refuses any other one with a blur.
 */
export const dropShadow = (rung: ElevationRung, toward: keyof typeof OFFSET = 'down'): string =>
  `${OFFSET[toward](`var(--elevation-${rung})`)} var(--elevation-blur) 0 color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-${rung}) * 100%), transparent)`;
