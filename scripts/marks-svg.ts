/**
 * marks-svg.ts: the logos as plain SVG files, for a README or a slide, where no component can stand. `marks.ts` reads the
 * official drawings and lists these files with all the others that are made from them.
 *
 * `logos/nockerl-mark.svg` is the logo alone, as it stands beside text. In `logos/lockups` are Nockerl and each product with
 * the name beside the sign, in the sizes and with the gaps of `NockerlLockup`. The words are drawings there, because nobody
 * has our font. They come from the font files of the Swift package.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse, type Font } from 'opentype.js';
import type { Art, Cut, Logo, Point, Product, Sign } from './marks';

export const LOCKUPS = 'logos/lockups';
const FONTS = 'Sources/NockerlDesign/Resources/Fonts';
/** Parts of the height of the sign, and `between` and `tracking` of the size of the words. */
export const SIZES = { gap: 0.34, words: 0.9, between: 0.14, tracking: -0.03 };
const round = (value: number): number => Math.round(value * 1000) / 1000;
const pairs = (peak: Point[]): string => peak.map((point) => point.join(',')).join(' ');

const logoShapes = ({ peaks, line, ink, cyan }: Logo, cut: Cut): string => `${peaks.map((peak, i) => `  <polygon points="${pairs(peak)}" fill="${ink[cut][i]}" />`).join('\n')}
  <path d="M${line.x1} ${line.y} L${line.x2} ${line.y}" fill="none" stroke="${cyan[cut]}" stroke-width="${line.width}" stroke-linecap="round" />`;

const signShapes = ({ outline, glyph, ink, cyan }: Sign, cut: Cut): string => `  <path d="${outline.path}" fill="none" stroke="${cyan[cut]}" stroke-width="${outline.width}" stroke-linejoin="round" />
  <g fill="none" stroke="${ink[cut]}" stroke-width="${glyph.width}" stroke-linecap="round" stroke-linejoin="round">
${glyph.paths.map((path) => `    <path d="${path}" />`).join('\n')}
  </g>`;

interface Box { x: number; y: number; width: number; height: number }

/** `high` is how many pixels high it is when nobody says anything else. */
const svg = (name: string, { x, y, width, height }: Box, high: number, cut: Cut, from: string, shapes: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, width, height].map(round).join(' ')}" width="${round((width * high) / height)}" height="${high}" role="img" aria-label="${name}">
  <title>${name}</title>
  <!-- For a ${cut === 'on-dark' ? 'DARK' : 'LIGHT'} surface. Made from ${from} by scripts/sync-marks.ts, so change that one. -->
${shapes}
</svg>
`;

/** A name beside its sign. "Nockerl" is very light, and the word of a product is regular and cyan. */
function lockup({ logo, signs }: Art, product: Product, cut: Cut, from: string, [light, regular]: Font[]): string {
  const sign = signs.find((one) => one.product === product);
  const [x, y, width, height] = sign ? (sign.viewBox.split(' ').map(Number) as [number, number, number, number]) : [logo.box.x, logo.box.y, logo.box.width, logo.box.height];
  const size = height * SIZES.words;
  const options = { kerning: true, letterSpacing: SIZES.tracking };
  // The words go from the highest to the lowest place of the font, and the sign stands in the middle of that. So they are
  // a little higher than it, and the box is as high as they are. Otherwise it would cut off a "g".
  const [above, below] = [light!.ascender, -light!.descender].map((part) => (size * part) / light!.unitsPerEm) as [number, number];
  const line = y + height / 2 + (above - below) / 2;
  let end = x + width + height * SIZES.gap;
  const word = (text: string, font: Font, ink: string): string => {
    const path = font.getPath(text, end, line, size, options).toPathData(2);
    end += font.getAdvanceWidth(text, size, options);
    return `  <path d="${path}" fill="${ink}" />`;
  };

  const { name, cyan } = sign ?? logo;
  const shapes = [sign ? signShapes(sign, cut) : logoShapes(logo, cut), word('Nockerl', light!, logo.ink[cut][1]!)];
  if (sign) {
    end += size * SIZES.between;
    shapes.push(word(name.replace('Nockerl ', ''), regular!, cyan[cut]));
  }
  // Behind the last letter there is nothing to move closer to.
  return svg(name, { x, y: line - above, width: end - SIZES.tracking * size - x, height: above + below }, 64, cut, from, shapes.join('\n'));
}

/** All of them, with what each has to contain. `fileOf` says which drawing they are made from. */
export async function svgFiles(art: Art, repo: string, products: readonly Product[], cuts: readonly Cut[], fileOf: (product: Product, cut: Cut) => string): Promise<[string, string][]> {
  const fonts = await Promise.all(['ExtraLight', 'Regular'].map(async (weight) => parse((await readFile(join(repo, FONTS, `Outfit-${weight}.ttf`))).buffer)));
  return cuts.flatMap((cut) => {
    const end = cut === 'on-dark' ? '-on-dark' : '';
    return [
      [`logos/nockerl-mark${end}.svg`, svg(art.logo.name, art.logo.box, art.logo.box.height, cut, fileOf('nockerl', cut), logoShapes(art.logo, cut))],
      ...products.map((product): [string, string] => [`${LOCKUPS}/${product}${end}.svg`, lockup(art, product, cut, fileOf(product, cut), fonts)]),
    ] as [string, string][];
  });
}
