/** A step of the elevation ladder, from a resting card to a dialog. */
export type ElevationRung = 'level1' | 'level2' | 'level3' | 'sheet';

/**
 * The drop shadow of one rung, for the CSS of a component. It is neutral, has a hard edge and falls
 * straight down: the rung says how far it reaches and how dark it is, and there is no blur. A panel at
 * an edge of the screen, like a drawer or a bottom sheet, has none. It would fall to the side or up.
 *
 * `up` is for one place only, the pinned foot of a sheet, while there is more to read behind it. The
 * head of the sheet has the same shadow, downwards.
 *
 * Every component takes its shadow from here, or passes a `level` to NockerlSurface, which does
 * the same. A test refuses any other one with a blur, and any that falls somewhere else.
 */
export const dropShadow = (rung: ElevationRung, toward: 'down' | 'up' = 'down'): string => {
  const offset = `var(--elevation-${rung})`;
  return `0 ${toward === 'up' ? `calc(-1 * ${offset})` : offset} var(--elevation-blur) 0 color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-${rung}) * 100%), transparent)`;
};

/**
 * The same hard drop shadow for `filter: drop-shadow(...)`, where `clip-path` removes a `box-shadow`.
 * CSS `drop-shadow()` takes no spread length, only offset-x, offset-y, blur, and color.
 */
export const filterDropShadow = (rung: ElevationRung): string =>
  `drop-shadow(0 var(--elevation-${rung}) var(--elevation-blur) color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-${rung}) * 100%), transparent))`;

/** The same on its way from one rung to another one. `part` says in CSS how far it is, from 0 to 1. */
export const risingShadow = (from: ElevationRung, to: ElevationRung, part: string): string => {
  const between = (name: string): string => `calc(var(--elevation-${name}${from}) + ${part} * (var(--elevation-${name}${to}) - var(--elevation-${name}${from})))`;
  return `0 ${between('')} var(--elevation-blur) 0 color-mix(in srgb, var(--color-shadow-tint) calc(${between('shadow-tint-alpha-')} * 100%), transparent)`;
};
