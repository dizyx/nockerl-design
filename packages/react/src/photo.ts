import type { ReactNode } from 'react';

/** One photo, for `NockerlPhotos` and for `NockerlPhotoViewer`. */
export interface NockerlPhoto {
  /** The same one as long as it is the same photo. */
  id: string;
  /** What it shows, for somebody who can't see it. */
  alt: string;
  /** The picture itself, usually an `<img>`. It fills the place of the photo, also when that is as large as the window. */
  content: ReactNode;
  /** How wide it is in pixels. With both, nothing moves when the photo arrives. Without them, its place is square until then. */
  width?: number | undefined;
  /** How high it is in pixels. */
  height?: number | undefined;
  /** It is no longer stored. Its place says so, and there is nothing to try again. */
  isGone?: boolean | undefined;
  /** It could not be loaded. Its place says so, and a click tries it again. An `<img>` that does not arrive says that by itself, so this is for any other `content`. */
  hasFailed?: boolean | undefined;
}
