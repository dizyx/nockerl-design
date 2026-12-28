// GitHub and npm only call a license MIT when its file has nothing else in it. And whoever gets a font from us gets
// the license of that font with it.
import { expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse } from 'opentype.js';

const ROOT = join(import.meta.dir, '..');
const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');

test('every LICENSE has only the text of the MIT license', () => {
  const own = read('LICENSE');
  expect(own).toStartWith('MIT License\n\nCopyright (c) 2026 Dizyx\n\nPermission is hereby granted, free of charge');
  expect(own).toEndWith('OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n');
  expect(own.split('\n')).toHaveLength(22);
  // A package on npm cannot take a file from the folder above it, so each has a copy.
  for (const name of ['tokens', 'react']) expect(read(`packages/${name}/LICENSE`)).toBe(own);
});

test('every font brings its license into the package', () => {
  const fonts = execSync('git ls-files "*.ttf"', { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
  expect(fonts.length).toBeGreaterThan(8);
  for (const file of fonts) {
    const bytes = readFileSync(join(ROOT, file));
    const { copyright } = parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)).names.windows;
    // Swift copies the whole folder. Android packs `res` and `resources`, and nothing else beside them.
    const folder = file.includes('/src/main/res/') ? file.replace(/\/res\/.*/, '/resources/META-INF/nockerl-design') : dirname(file);
    const licenses = readdirSync(join(ROOT, folder)).filter((name) => name.startsWith('OFL-'));
    const own = licenses.filter((name) => read(join(folder, name)).startsWith(copyright.en));
    expect(own, `the license of ${file} in ${folder}`).toHaveLength(1);
    expect(read(join(folder, own[0]!))).toContain('SIL OPEN FONT LICENSE Version 1.1');
  }
});
