/**
 * names.ts: the eight grounds in display order, each with its `id` and user-facing `name`.
 * Shared by `NockerlGroundChoice` and the documentation so the names live in one place.
 */
import type { NockerlGround } from './grounds.js';

export interface NockerlGroundOption {
  /** The ground identifier passed to `NockerlFacetedBackground`, `NockerlGroundChoice`, or `data-ground`. */
  readonly id: NockerlGround;
  /** The display name shown in settings and documentation. */
  readonly name: string;
}

/** All eight grounds in the order somebody sees them, with their `id` and `name`. */
export const NOCKERL_GROUND_LIST: readonly NockerlGroundOption[] = [
  { id: 'plates', name: 'Plates' },
  { id: 'paper', name: 'Folded paper' },
  { id: 'lines', name: 'Lines' },
  { id: 'mountains', name: 'Mountains' },
  { id: 'terraces', name: 'Terraces' },
  { id: 'twist', name: 'Twist' },
  { id: 'needles', name: 'Needles' },
  { id: 'ribbons', name: 'Ribbons' },
] as const;
