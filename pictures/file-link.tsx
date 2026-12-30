/** file-link.tsx: the page for file-link.browser.ts. Names of files in texts of every size, and as wide as a test wants it. */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlFileLink, NockerlProse, type NockerlFileName, type NockerlProseDensity } from '../packages/react/src/index';

const NAMES: NockerlFileName[] = [
  { path: 'notes/pump.md' },
  { path: 'src/pumps/the-one-in-the-garden/pump.test.ts', line: 31, lastLine: 40 },
  { path: 'Dockerfile' },
  // There is no place in it where it could break by itself.
  { path: 'ALongNameWithoutAnyPlaceWhereItCouldBreakByItself.kt' },
];
const DENSITIES: NockerlProseDensity[] = ['compact', 'comfortable', 'page'];

const opened: string[] = [];
const link = (name: NockerlFileName): ReactNode => <NockerlFileLink {...name} onOpen={() => void opened.push(name.path)} />;
const root = createRoot(document.getElementById('picture')!);

/** Texts with names in them, so wide. */
async function texts(width: number): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      <div style={{ width }}>
        {DENSITIES.map((density) => (
          <NockerlProse key={density} density={density} className="one">
            {NAMES.map((name) => (
              <p key={name.path}>
                It stands in {link(name)}, and it has been there for a while. Then there is {link(name)}.
              </p>
            ))}
          </NockerlProse>
        ))}
      </div>,
    ),
  );
}

/** The same line with a name, with code, and with nothing but words. */
async function lines(): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      DENSITIES.map((density) => (
        <NockerlProse key={density} density={density}>
          <p>It stands in {link(NAMES[0]!)} now.</p>
          <p>
            It stands in <code>notes/pump.md</code> now.
          </p>
          <p>It stands in the notes now.</p>
        </NockerlProse>
      )),
    ),
  );
}

Object.assign(globalThis, { texts, lines, opened });
