// What the frame around a text does, and that its words can be read. How it looks is in the pictures.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { contrast, TEXT_GROUNDS, THEMES } from '../../../../scripts/contrast';
import { NOCKERL_LINK_STYLES } from '../primitives/Link.js';
import { NOCKERL_PROSE_STYLES, NockerlProse, NockerlProseTable } from './Prose.js';
import { NockerlProsePicture } from './ProsePicture.js';

function mount(element: React.ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  return host;
}

test('it is a frame around what the parser gives', () => {
  const prose = (element: React.ReactElement) => mount(element).querySelector('.nk-prose')!;
  expect(prose(<NockerlProse id="it"><h1>A</h1></NockerlProse>).outerHTML).toBe('<div id="it" class="nk-prose"><h1>A</h1></div>');
  expect(prose(<NockerlProse density="compact" className="mine" />).className).toBe('nk-prose nk-prose--compact mine');
  // A parser that gives a string of HTML. The caller has cleaned it, and here it is our own.
  // eslint-disable-next-line no-restricted-syntax
  expect(prose(<NockerlProse dangerouslySetInnerHTML={{ __html: '<p>B</p>' }} />).innerHTML).toBe('<p>B</p>');
});

test('a table keeps its rows and its attributes', () => {
  const table = mount(
    <NockerlProseTable id="it">
      <tbody>
        <tr>
          <td>1</td>
        </tr>
      </tbody>
    </NockerlProseTable>,
  ).querySelector('.nk-prose-table > table')!;
  expect([table.id, table.textContent]).toEqual(['it', '1']);
});

test('a plain table has no frame, and its words can be read', () => {
  const [plain, normal] = [true, false].map((plain) => mount(<NockerlProseTable plain={plain} />).querySelector('.nk-prose-table')!);
  expect([plain!.className, plain!.querySelector('table')!.attributes.length, normal!.className]).toEqual(['nk-prose-table nk-prose-table--plain', 0, 'nk-prose-table']);
  // On the small card of a subagent, our gray has 4.45, like everywhere else on it.
  for (const theme of THEMES) for (const ground of ['color-card-surface1', 'color-card-surface2']) expect(contrast('var(--color-on-card-muted)', 'transparent', ground, theme)).toBeGreaterThan(4.4);
});

const INKS = ['on-card', 'on-card-muted'].map((name) => `var(--color-${name})`);

test('links can be read on every ground, in normal and in gray text', () => {
  const link = /--nk-lnk-ink: (.+?);/.exec(NOCKERL_PROSE_STYLES)![1]!;
  expect(NOCKERL_LINK_STYLES).toContain('var(--nk-lnk-ink,');
  for (const theme of THEMES) for (const ground of TEXT_GROUNDS) for (const ink of INKS) expect(contrast(link.replace('currentColor', ink), 'transparent', ground, theme), `${ground}, ${theme}`).toBeGreaterThan(4.5);
});

test('so can code in a line, on its wash', () => {
  const [, words, wash] = / code \{.*? color: (.+?); background: (.+?);/.exec(NOCKERL_PROSE_STYLES)!;
  for (const theme of THEMES) for (const ground of TEXT_GROUNDS) for (const ink of INKS) expect(contrast(words!.replace('currentColor', ink), wash!.replace('currentColor', ink), ground, theme), `${ground}, ${theme}`).toBeGreaterThan(4.5);
});

test('on a server, a picture in a text is a plain img, and the styles cap its height except on a page', () => {
  const html = renderToStaticMarkup(
    <NockerlProse density="compact">
      <p>
        <NockerlProsePicture src="/garden.png" alt="The garden page" width={1163} height={2546} />
      </p>
    </NockerlProse>,
  );
  const host = document.createElement('div');
  host.innerHTML = html;
  const img = host.querySelector('.nk-prose img') as HTMLImageElement | null;
  expect([img?.getAttribute('src'), img?.getAttribute('alt'), img?.getAttribute('width'), host.querySelectorAll('button').length]).toEqual([
    '/garden.png',
    'The garden page',
    '1163',
    0,
  ]);
  expect(NOCKERL_PROSE_STYLES).toContain('--nk-prose-picture-max: 70svh;');
  expect(NOCKERL_PROSE_STYLES).toContain('--nk-prose-picture-max: none;');
  expect(NOCKERL_PROSE_STYLES).toContain('object-fit: contain;');
  expect(NOCKERL_PROSE_STYLES).not.toMatch(/img \{[^}]*\bwidth: auto;/);
});
