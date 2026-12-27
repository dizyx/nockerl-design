/**
 * marks.ts: the logos, read from the official drawings in `logos/app-icons`, and every file that
 * is made from them.
 *
 * Those drawings are the only place where a logo is drawn. No platform keeps coordinates that
 * somebody typed: change a drawing, run `bun run build`, and it changes everywhere. `markFiles`
 * says what each file has to contain. `sync-marks.ts` writes them, `check-marks.ts` compares.
 *
 * To add a platform, write a function that turns the `Art` into its source file and add it to
 * `markFiles`. The check picks it up by itself.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KOTLIN_FILE, kotlinSource } from './marks-kotlin';

export const REPO = join(import.meta.dir, '..');
const ART = 'logos/app-icons';
export const CATALOG = 'Sources/NockerlDesign/Resources/Marks.xcassets';

/** Nockerl itself and its products. Each one has a drawing with this name. */
export const PRODUCTS = ['nockerl', 'voice', 'security', 'ctxms', 'design'] as const;
export type Product = (typeof PRODUCTS)[number];

/** Every drawing comes in two colorings, named by the surface it stands on. */
export type Cut = 'on-light' | 'on-dark';
export const CUTS: Cut[] = ['on-light', 'on-dark'];

export const fileOf = (product: Product, cut: Cut): string => `${ART}/${product}${cut === 'on-dark' ? '-on-dark' : ''}.svg`;

export type Point = [x: number, y: number];

/** The logo of Nockerl: three peaks on a cyan line, on the grid that it has beside text. */
export interface Logo {
  name: string;
  box: { x: number; y: number; width: number; height: number };
  /** The box of the app icon on the same grid. It is a square. */
  square: string;
  /** Left, center, right. They are painted in this order, so the right one lies in front. */
  peaks: Point[][];
  line: { x1: number; x2: number; y: number; width: number };
  /** The three grays of the peaks. */
  ink: Record<Cut, string[]>;
  cyan: Record<Cut, string>;
}

/** The sign of a product: a drawing in one ink, with one cyan line around it. */
export interface Sign {
  product: Exclude<Product, 'nockerl'>;
  name: string;
  viewBox: string;
  outline: { path: string; width: number };
  /** The strokes of the drawing, one path for each shape. Round ends and corners, no fill. */
  glyph: { paths: string[]; width: number };
  ink: Record<Cut, string>;
  cyan: Record<Cut, string>;
}

export interface Art {
  logo: Logo;
  signs: Sign[];
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

interface Element {
  tag: string;
  attrs: Record<string, string>;
}

/** The elements of a drawing, one after the other. The group around a glyph counts as one. */
function parse(svg: string, file: string): { viewBox: string; name: string; elements: Element[] } {
  const elements = [...svg.matchAll(/<([a-z]+)((?:\s+[\w:-]+="[^"]*")*)\s*\/?>/g)].map(([, tag, attrs]) => ({
    tag: tag!,
    attrs: Object.fromEntries([...attrs!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name!, value!])),
  }));
  const root = elements.shift();
  if (root?.tag !== 'svg' || !root.attrs.viewBox || !root.attrs['aria-label']) throw new Error(`${file}: no svg with a viewBox and a name`);
  return { viewBox: root.attrs.viewBox, name: root.attrs['aria-label'], elements: elements.filter(({ tag }) => tag !== 'title') };
}

/** Both colorings of a drawing. Apart from the colors they have to be the same. */
async function read(product: Product): Promise<{ viewBox: string; name: string; elements: Record<Cut, Element[]> }> {
  const [light, dark] = await Promise.all(CUTS.map(async (cut) => parse(await readFile(join(REPO, fileOf(product, cut)), 'utf8'), fileOf(product, cut))));
  const shape = (art: typeof light): string => JSON.stringify(art).replace(/#[0-9a-f]{6}/gi, '#');
  if (shape(light) !== shape(dark)) throw new Error(`${product}: the two colorings are not the same drawing`);
  return { viewBox: light!.viewBox, name: light!.name, elements: { 'on-light': light!.elements, 'on-dark': dark!.elements } };
}

const byCut = <T>(pick: (cut: Cut) => T): Record<Cut, T> => ({ 'on-light': pick('on-light'), 'on-dark': pick('on-dark') });

async function readLogo(): Promise<Logo> {
  const { name, viewBox, elements } = await read('nockerl');
  const shapes = elements['on-light'];
  const points = (d: string): Point[] => [...d.matchAll(/([\d.]+) ([\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
  const drawn = shapes.slice(0, 3).map(({ attrs }) => points(attrs.d ?? ''));
  const ground = shapes[3];
  if (shapes.length !== 4 || drawn.some((peak) => peak.length !== 3) || !ground?.attrs.stroke || ground.attrs['stroke-linecap'] !== 'round') {
    throw new Error('nockerl: the logo is no longer three peaks on one line, so scripts/marks.ts has to learn the new drawing');
  }

  // The app icon is a square, and beside text the logo keeps the grid it always had: the peaks reach
  // from x = 20 to 76 and stand on y = 72. So they keep their size wherever the logo is used.
  const xs = drawn.flat().map(([x]) => x);
  const scale = (Math.max(...xs) - Math.min(...xs)) / (76 - 20);
  const [dx, dy] = [Math.min(...xs) - 20 * scale, Math.max(...drawn.flat().map(([, y]) => y)) - 72 * scale];
  const at = ([x, y]: Point): Point => [round((x - dx) / scale), round((y - dy) / scale)];
  const [from, to] = points(ground.attrs.d ?? '').map(at) as [Point, Point];
  const line = { x1: from[0], x2: to[0], y: from[1], width: round(Number(ground.attrs['stroke-width']) / scale) };

  const box = { x: 12, y: 20, width: 72, height: 56 };
  const [left, right, bottom] = [line.x1 - line.width / 2, line.x2 + line.width / 2, line.y + line.width / 2];
  if (left < box.x || right > box.x + box.width || bottom > box.y + box.height) throw new Error('nockerl: the drawing does not fit into its box beside text any more');

  const [vx, vy, vw, vh] = viewBox.split(' ').map(Number) as [number, number, number, number];
  return {
    name,
    box,
    square: [...at([vx, vy]), round(vw / scale), round(vh / scale)].join(' '),
    peaks: drawn.map((peak) => peak.map(at)),
    line,
    ink: byCut((cut) => elements[cut].slice(0, 3).map(({ attrs }) => attrs.fill!)),
    cyan: byCut((cut) => elements[cut][3]!.attrs.stroke!),
  };
}

/** Any shape as a path, so that no platform has to know what a rounded rectangle is. */
function toPath({ tag, attrs }: Element, product: Product): string {
  const n = (name: string): number => Number(attrs[name]);
  const known = (...names: string[]): boolean => Object.keys(attrs).every((name) => names.includes(name)) && names.every((name) => name in attrs);
  if (tag === 'path' && known('d')) return attrs.d!;
  if (tag === 'line' && known('x1', 'y1', 'x2', 'y2')) return `M${n('x1')} ${n('y1')} L${n('x2')} ${n('y2')}`;
  if (tag === 'circle' && known('cx', 'cy', 'r')) {
    const [cx, cy, r] = [n('cx'), n('cy'), n('r')];
    return `M${round(cx - r)} ${cy} A${r} ${r} 0 0 1 ${round(cx + r)} ${cy} A${r} ${r} 0 0 1 ${round(cx - r)} ${cy} Z`;
  }
  if (tag === 'rect' && known('x', 'y', 'width', 'height', 'rx')) {
    const [x, y, r] = [n('x'), n('y'), n('rx')];
    const [right, bottom] = [x + n('width'), y + n('height')];
    const corner = (cx: number, cy: number): string => `A${r} ${r} 0 0 1 ${cx} ${cy}`;
    // A pill has no straight piece at its ends, and a line of no length would be left there.
    const side = (from: number, to: number, line: string): string => (from === to ? '' : ` ${line}`);
    return (
      `M${x + r} ${y}${side(x + r, right - r, `L${right - r} ${y}`)} ${corner(right, y + r)}${side(y + r, bottom - r, `L${right} ${bottom - r}`)} ${corner(right - r, bottom)}` +
      `${side(right - r, x + r, `L${x + r} ${bottom}`)} ${corner(x, bottom - r)}${side(bottom - r, y + r, `L${x} ${y + r}`)} ${corner(x + r, y)} Z`
    );
  }
  throw new Error(`${product}: scripts/marks.ts does not know <${tag} ${Object.keys(attrs).join(' ')}>`);
}

async function readSign(product: Sign['product']): Promise<Sign> {
  const { name, viewBox, elements } = await read(product);
  const [outline, glyph, ...shapes] = elements['on-light'];
  const round_ = glyph?.attrs['stroke-linecap'] === 'round' && glyph.attrs['stroke-linejoin'] === 'round';
  if (outline?.tag !== 'path' || !outline.attrs.stroke || glyph?.tag !== 'g' || !round_ || shapes.length === 0) {
    throw new Error(`${product}: the sign is no longer one line around a drawing, so scripts/marks.ts has to learn the new one`);
  }
  return {
    product,
    name,
    viewBox,
    outline: { path: outline.attrs.d!, width: Number(outline.attrs['stroke-width']) },
    glyph: { paths: shapes.map((shape) => toPath(shape, product)), width: Number(glyph.attrs['stroke-width']) },
    ink: byCut((cut) => elements[cut][1]!.attrs.stroke!),
    cyan: byCut((cut) => elements[cut][0]!.attrs.stroke!),
  };
}

export async function readArt(): Promise<Art> {
  const signs = PRODUCTS.filter((product): product is Sign['product'] => product !== 'nockerl');
  return { logo: await readLogo(), signs: await Promise.all(signs.map(readSign)) };
}

// ── what is made from them ───────────────────────────────────────────────────

const pairs = (peak: Point[]): string => peak.map((point) => point.join(',')).join(' ');

/** `logos/nockerl-mark.svg` and its counterpart for dark surfaces: the logo as it stands beside text. */
function logoSvg({ name, box, peaks, line, ink, cyan }: Logo, cut: Cut): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" width="${box.width}" height="${box.height}" role="img" aria-label="${name}">
  <title>${name}</title>
  <!-- For a ${cut === 'on-dark' ? 'DARK' : 'LIGHT'} surface. Made from ${fileOf('nockerl', cut)} by scripts/sync-marks.ts, so change that one. -->
${peaks.map((peak, i) => `  <polygon points="${pairs(peak)}" fill="${ink[cut][i]}" />`).join('\n')}
  <path d="M${line.x1} ${line.y} L${line.x2} ${line.y}" fill="none" stroke="${cyan[cut]}" stroke-width="${line.width}" stroke-linecap="round" />
</svg>
`;
}

/** The drawings for the React components. */
function reactSource({ logo, signs }: Art): string {
  const { box, line } = logo;
  return `// GENERATED by scripts/sync-marks.ts from ${ART}: do not edit by hand.

/** The logo of Nockerl. It is ${box.width} wide and ${box.height} high, and \`square\` is the box of the app icon. */
export const LOGO = {
  name: '${logo.name}',
  width: ${box.width},
  height: ${box.height},
  viewBox: '${box.x} ${box.y} ${box.width} ${box.height}',
  square: '${logo.square}',
  peaks: [${logo.peaks.map((peak) => `'${pairs(peak)}'`).join(', ')}],
  line: { path: 'M${line.x1} ${line.y} L${line.x2} ${line.y}', width: ${line.width} },
} as const;

/** The cyan of the lines on a surface that does not follow the theme. */
export const CYAN = { 'on-dark': '${logo.cyan['on-dark']}', 'on-light': '${logo.cyan['on-light']}' } as const;

/** The signs of the products. Each is a square: a drawing in one ink, and a cyan line around it. */
export const SIGNS = {
${signs
  .map(
    ({ product, name, viewBox, outline, glyph }) => `  ${product}: {
    name: '${name}',
    viewBox: '${viewBox}',
    outline: { path: '${outline.path}', width: ${outline.width} },
    glyph: { paths: [${glyph.paths.map((path) => `'${path}'`).join(', ')}], width: ${glyph.width} },
  },`,
  )
  .join('\n')}
} as const;
`;
}

/** The logo for \`NockerlLogo\` in Swift. The signs of the products are in the asset catalog. */
function swiftSource({ logo: { box, peaks, line, ink } }: Art): string {
  const point = ([x, y]: Point): string => `CGPoint(x: ${x}, y: ${y})`;
  const strength = (gray: string): number => round(parseInt(gray.slice(1, 3), 16) / 255);
  return `// GENERATED by scripts/sync-marks.ts from ${ART}/nockerl.svg: do not edit by hand.

import CoreGraphics

/// The logo of Nockerl: three peaks on a cyan line. \`\`NockerlLogo\`\` paints it.
enum NockerlLogoDrawing {
    static let box = CGRect(x: ${box.x}, y: ${box.y}, width: ${box.width}, height: ${box.height})

    /// Left, center, right. They are painted in this order, so the right one lies in front.
    static let peaks: [[CGPoint]] = [
${peaks.map((peak) => `        [${peak.map(point).join(', ')}],`).join('\n')}
    ]

    /// How strong each peak is where there is only one ink, as in a menu bar.
    static let strengths: [CGFloat] = [${ink['on-dark'].map(strength).join(', ')}]

    /// The line the peaks stand on. Its ends are round.
    static let line = (from: ${point([line.x1, line.y])}, to: ${point([line.x2, line.y])})
    static let lineWidth: CGFloat = ${line.width}
}
`;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** One image of the catalog: the light coloring, and the dark one for a dark appearance. */
const imageset = (product: Product): string =>
  json({
    images: [
      { filename: `${product}.svg`, idiom: 'universal' },
      { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: `${product}-on-dark.svg`, idiom: 'universal' },
    ],
    info: { author: 'nockerl-design', version: 1 },
    properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'original' },
  });

/** Every file that is made from the drawings, with what it has to contain. */
export async function markFiles(): Promise<Map<string, string>> {
  const art = await readArt();
  const files = new Map<string, string>([
    ['logos/nockerl-mark.svg', logoSvg(art.logo, 'on-light')],
    ['logos/nockerl-mark-on-dark.svg', logoSvg(art.logo, 'on-dark')],
    ['packages/react/src/marks.ts', reactSource(art)],
    ['Sources/NockerlDesign/NockerlLogoDrawing.swift', swiftSource(art)],
    [KOTLIN_FILE, kotlinSource(art)],
    // SwiftUI cannot show an SVG from a bundle, but a compiled asset catalog can hold one.
    [`${CATALOG}/Contents.json`, json({ info: { author: 'nockerl-design', version: 1 } })],
  ]);
  for (const product of PRODUCTS) {
    files.set(`${CATALOG}/${product}.imageset/Contents.json`, imageset(product));
    for (const cut of CUTS) {
      files.set(`${CATALOG}/${product}.imageset/${fileOf(product, cut).split('/').pop()}`, await readFile(join(REPO, fileOf(product, cut)), 'utf8'));
    }
  }
  return files;
}
