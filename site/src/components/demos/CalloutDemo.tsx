/**
 * CalloutDemo: the live island for the shipped NockerlCallout.
 *
 * The component itself now lives in the published package
 * (packages/react/src/composites/Callout.tsx) and is consumed here exactly as a client
 * would consume it. This file is demo scaffolding only: the tone gallery, the faux body
 * copy the callouts sit inside, and a counter proving the in-callout links stay
 * keyboard-operable.
 *
 * TOKEN-REACTIVE demo chrome; the callout anatomy is the package's.
 */
import { useState } from 'react';
import { NockerlCallout, NockerlLink } from '@dizyx/nockerl-react';

const STYLES = `
.nk-co-demo { font-family: var(--font-family-sans); display: flex; flex-direction: column; gap: var(--space-6); max-width: 620px; }
.nk-co-demo__group { display: flex; flex-direction: column; gap: var(--space-4); }
.nk-co-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-semibold); margin: 0; }
/* faux body copy around a callout, proving the embedded-in-content feel */
.nk-co-demo__prose { color: var(--color-on-canvas-muted); font-size: var(--font-size-14);
  line-height: var(--font-line-height-20); margin: 0; }
`;

/**
 * The interactive showcase mounted on the Callout page: every tone (note / tip /
 * important / warning / caution / notice / quote). NORMAL tones lead with the filled disc;
 * `important` shows the nested-hairline-frame emphasis. Each carries a focusable
 * link + inline code, set INSIDE faux body copy so the recessed, part-of-the-prose
 * treatment is visible against real text. A live counter proves the in-callout
 * links are keyboard-operable.
 */
export default function CalloutDemo() {
  const [linkClicks, setLinkClicks] = useState(0);

  return (
    <div className="nk-co-demo">
      <style>{STYLES}</style>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">In the middle of a text</p>
        <p className="nk-co-demo__prose">
          A session goes on when the connection is lost for a moment. The callout below stands in the text
          like any other paragraph.
        </p>
        <NockerlCallout tone="note">
          Take colors from the tokens, like <code>--color-accent-primary</code>. All of them are on the page about{' '}
          <NockerlLink href="#">color</NockerlLink>.
        </NockerlCallout>
        <p className="nk-co-demo__prose">
          It belongs to the text, so nobody can close it.
        </p>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">A tip, a warning and a caution</p>
        <NockerlCallout tone="tip">
          <code>⌘K</code> goes to any session. One that you pin in the{' '}
          <NockerlLink href="#">list</NockerlLink> stays at the top.
        </NockerlCallout>
        <NockerlCallout tone="warning">
          <code>nockerl git push</code> makes one commit out of all of yours. With{' '}
          <NockerlLink href="#"><code>--preserve-commits</code></NockerlLink>, each of them stays.
        </NockerlCallout>
        <NockerlCallout tone="caution">
          <code>DELETE</code> takes the project away for everybody, and it <strong>doesn't come back</strong>.
        </NockerlCallout>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">For news, in orange</p>
        <NockerlCallout tone="notice">
          <strong>Subagents</strong> are here. How they work is on{' '}
          <NockerlLink href="#">their page</NockerlLink>.
        </NockerlCallout>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">For what nobody may miss</p>
        <NockerlCallout tone="important">
          Save your key <strong>now</strong>. Nobody can show it to you again, and <code>nockerl login</code> asks for it. See{' '}
          <NockerlLink href="#">keys</NockerlLink>.
        </NockerlCallout>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">A quote</p>
        <NockerlCallout tone="quote">
          <p>
            Simple things should be simple, complex things should be possible.
          </p>
          <p className="nk-co__cite">Alan Kay</p>
        </NockerlCallout>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">With a heading of its own, and without an icon</p>
        <NockerlCallout tone="tip" title="Faster" icon={false}>
          One change in <NockerlLink href="#">tokens.css</NockerlLink> gives all pages another{' '}
          <code>--color-accent-primary</code>.
        </NockerlCallout>
      </div>

      <div className="nk-co-demo__group">
        <p className="nk-co-demo__lbl">Try it</p>
        <NockerlCallout tone="important" title="A link in it">
          Press this <NockerlLink href="#" onClick={() => setLinkClicks((c) => c + 1)}>link</NockerlLink>. So far, that was{' '}
          <strong>{linkClicks}</strong> {linkClicks === 1 ? 'time' : 'times'}.
        </NockerlCallout>
      </div>
    </div>
  );
}
