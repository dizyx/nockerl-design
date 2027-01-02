import { createContext } from 'react';
import type { ReactNode } from 'react';

/** One interactive picture registered by a `NockerlProsePicture` inside a `NockerlProse`. */
export interface ProsePictureEntry {
  id: string;
  alt: string;
  width: number;
  height: number;
  element: HTMLElement;
  content: ReactNode;
}

/** Shared list of pictures belonging to one `NockerlProse`, so the opened one shows all of them in order. */
export interface ProsePicturesStore {
  entries: Map<string, ProsePictureEntry>;
  set: (id: string, entry: ProsePictureEntry | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export const ProsePicturesContext = createContext<ProsePicturesStore | null>(null);

export function createProsePicturesStore(): ProsePicturesStore {
  const entries = new Map<string, ProsePictureEntry>();
  const listeners = new Set<() => void>();
  return {
    entries,
    set(id, entry) {
      if (entry) entries.set(id, entry);
      else entries.delete(id);
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
