/** link.tsx: the page for link.browser.ts. Each of our buttons and a row, or the same ones as links, in a text that would get into a link. And a link in a sentence. */
import './page';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { CSSProperties, ReactNode } from 'react';
import { NockerlButton, NockerlIcon, NockerlIconButton, NockerlLink, NockerlListItem } from '../packages/react/src/index';

const plus = <NockerlIcon path="M12 5v14M5 12h14" />;
/** A button resets all of this by itself. */
const LOUD: CSSProperties = { textTransform: 'uppercase', fontStyle: 'italic', textAlign: 'right', textIndent: 12, textShadow: '0 0 4px red', wordSpacing: 9, textDecoration: 'underline', padding: 8 };

type As = { href?: string };
const BUTTONS: ((as: As) => ReactNode)[] = [
  ...(['primary', 'secondary', 'tertiary', 'ghost', 'destructive'] as const).flatMap((variant) =>
    (['sm', 'md', 'lg'] as const).map((size) => (as: As) => <NockerlButton {...as} text="Create a session" variant={variant} size={size} leadingIcon={plus} />),
  ),
  (as) => <NockerlButton {...as} text="As wide as there is room, also in two lines" fullWidth style={{ width: 180 }} />,
  (as) => <NockerlIconButton {...as} label="New" icon={plus} />,
  (as) => <NockerlIconButton {...as} label="New" icon={plus} variant="filled-circle" size={48} />,
  (as) => <NockerlListItem {...as} primary="Pond" secondary="Two pumps are running" leadingIcon={plus} value="2m" chevron onSelect={() => {}} />,
];

const root = createRoot(document.getElementById('picture')!);
const show = (as: As): void =>
  flushSync(() =>
    root.render(
      BUTTONS.map((button, at) => (
        <div key={at} data-one style={LOUD}>
          {button(as)}
        </div>
      )),
    ),
  );
show({});
const inSentence = (width: number): void =>
  flushSync(() =>
    root.render(
      <p data-sentence style={{ width, font: '16px/24px var(--font-family-sans)' }}>
        The pond was full by noon (
        <NockerlLink external leadingIcon={plus} href="#there">
          the book of the pump
        </NockerlLink>
        ).
      </p>,
    ),
  );
Object.assign(globalThis, { asLinks: () => show({ href: '#there' }), inSentence });
