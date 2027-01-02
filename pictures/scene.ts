import type { ReactNode } from 'react';

export interface Scene {
  name: string;
  /** The widths of the window, in pixels. A part that looks the same in every width needs one. */
  widths: number[];
  /**
   * How high the window is, in pixels, for a part that takes as much of it as it may. By default the window is as high as the picture, and at least 800. When the
   * picture is higher than that, the browser makes the window tiny for a moment while it takes it. A part that measures its window then moves in the picture.
   */
  high?: number;
  /** What it stands on. By default the page. */
  on?: 'chat';
  /** What comes a moment later than the rest, a selector. The picture waits for it. */
  waitFor?: string;
  /** The mouse stands on this, a selector, for something that only comes out under it. */
  mouse?: string;
  /** The keyboard focus stands on this, a selector, for a `:focus-visible` picture. */
  focus?: string;
  show: () => ReactNode;
}

/** A narrow phone, an open Fold, a tablet, and a big window. For parts that change with the width. */
export const SCREENS = [411, 850, 1280, 1680];
