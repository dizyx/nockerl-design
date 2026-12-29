/** copied.tsx: the page for copied.browser.ts. It has all scenes, as page.tsx does, and a sentence with a link. */
import './page';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlLink } from '../packages/react/src/index';

const place = document.body.appendChild(Object.assign(document.createElement('p'), { id: 'sentence' }));
flushSync(() =>
  createRoot(place).render(
    <>
      All of it stands{' '}
      <NockerlLink href="#notes" external>
        in the notes
      </NockerlLink>
      , and nowhere else.
    </>,
  ),
);
