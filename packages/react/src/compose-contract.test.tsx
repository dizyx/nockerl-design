// What our parts say in the console while somebody develops an app. A finished app hears nothing.
import { afterEach, expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlTextArea } from './composites/TextArea.js';
import { NockerlTextField } from './primitives/Field.js';
import { NockerlWell } from './primitives/Well.js';

const warned = spyOn(console, 'warn').mockImplementation(() => undefined);
afterEach(() => void warned.mockClear());
const said = (): string[] => warned.mock.calls.map(([message]) => String(message));

test('a text field and a text area put their own input into the well, and nobody is told off for it', () => {
  renderToStaticMarkup(
    <>
      <NockerlTextField label="Name" value="Nockerl" />
      <NockerlTextArea label="What it is for" value="Everything" />
    </>,
  );
  expect(said()).toEqual([]);
});

test('a button that somebody has made by hand is still named', () => {
  // Without JSX, because our own check of the sources would name them as well.
  const [search, clear] = [createElement('input', { type: 'search' }), createElement('button', null, 'Clear')];
  renderToStaticMarkup(<NockerlWell layout="field">{search}{clear}</NockerlWell>);
  expect(said()).toHaveLength(1);
  expect(said()[0]).toContain('<NockerlWell> "default" slot rendered a raw <button>');
});
