import type { ReactNode } from 'react';

export interface Scene {
  name: string;
  /** The widths of the window, in pixels. A part that looks the same in every width needs one. */
  widths: number[];
  /** What it stands on. By default the page. */
  on?: 'chat';
  show: () => ReactNode;
}

/** A folded and an open Fold, a tablet, and a big window. For parts that change with the width. */
export const SCREENS = [411, 850, 1280, 1680];
