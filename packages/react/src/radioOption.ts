/** radioOption.ts: one option of a `NockerlRadioGroup`. The group and its tiles both know it. */
import type { ReactNode } from 'react';

export interface RadioOption {
  /** Names the option. `onChange` is called with it. */
  value: string;
  /** The words of the option. */
  label: string;
  /** A smaller line below it that explains it. */
  description?: string | undefined;
  /** Shows the option, but nobody can choose it. */
  disabled?: boolean | undefined;
  /** For a tile: a sign before the name, 18 large. */
  icon?: ReactNode;
  /** For a tile: how much of it is gone, from 0 to 1. The line below the name is cyan, yellow from 0.85 on and red at 1. Say it in the `description`, too. */
  used?: number | undefined;
  /** For a tile: a second short line in gray. It stands below the description, and beside it when the group has a width of 560. */
  note?: string | undefined;
  /** For a tile: a sign before the note, 13 large. */
  noteIcon?: ReactNode;
  /** For a tile: `busy` has a ring before the description, for something that takes a moment, and `warning` a yellow triangle. */
  state?: 'ready' | 'busy' | 'warning' | undefined;
  /** For a tile: nobody can choose it, and these words say why. They stand there in the place of the line, the description and the note. */
  disabledBecause?: string | undefined;
}
