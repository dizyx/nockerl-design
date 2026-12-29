/** What we need of opentype.js, which brings no types of its own. */
declare module 'opentype.js' {
  interface Options {
    kerning?: boolean;
    /** A part of the size of the letters. */
    letterSpacing?: number;
  }
  export interface Font {
    unitsPerEm: number;
    ascender: number;
    descender: number;
    names: { windows: { copyright: { en: string } } };
    /** The numbers of all letters that it has, each with the place of its drawing. */
    tables: { cmap: { glyphIndexMap: Record<string, number> } };
    getPath(text: string, x: number, y: number, size: number, options?: Options): { toPathData(decimals: number): string };
    getAdvanceWidth(text: string, size: number, options?: Options): number;
  }
  export function parse(file: ArrayBufferLike): Font;
}
