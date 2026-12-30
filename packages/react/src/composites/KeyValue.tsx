/**
 * NockerlKeyValue is a list of facts about one thing, each a label and its value: what a tool was given, or
 * what is known about a session. For many things with the same facts there is NockerlTable.
 *
 * The label stands beside its value, and above it where there is little room. A value of several lines stands
 * in a code box. A long one is cut after a few lines, with "Show all" below.
 *
 * On a surface of its own, an id or a long text can be copied, and the button for that comes out under the mouse. In a
 * card there is none, unless the app asks for it.
 *
 * What a tool was given has to stand here exactly as it is, because somebody may have to allow it.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CutText } from '../behaviors/CutText.js';
import { AFTER_SLASHES, BETWEEN_WORDS, breakable } from '../breakable.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { unseen } from '../unseen.js';
import { NockerlCodeBlock } from './CodeBlock.js';

/** A fact. */
export interface NockerlKeyValueItem {
  /** What it is: "Model", or the name of a parameter. */
  label: string;
  /** A text, a number, a list of them, or anything else: a badge, a link. Without it, "Not set" stands there, and an empty text says "Empty". */
  value?: ReactNode;
  /** In the letters for code: an id, a path, a number of tokens. In the regular size it can be copied. */
  mono?: boolean | undefined;
  /** What is copied, when that is something else than the value. It brings the button, in the compact size, too. */
  copyText?: string | undefined;
}

export interface NockerlKeyValueProps extends Omit<HTMLAttributes<HTMLDListElement>, 'children'> {
  /** The facts, from the first to the last. */
  items: NockerlKeyValueItem[];
  /** `regular` fills a surface of its own, with lines between the facts. `compact` stands in a card, in smaller letters. */
  size?: 'regular' | 'compact' | undefined;
  /** `auto` puts the label above the value when the list is narrower than 360 pixels. The other two never change. */
  layout?: 'auto' | 'aligned' | 'stacked' | undefined;
  /** A longer value is cut after so many lines, with "Show all" below. */
  maxLines?: number | undefined;
}

/** From here on, a text is long enough that somebody may want to copy it. */
const LONG = 80;

/** What a value can begin with, alone or in something. */
const PICTURE = ':is(img, svg, .nk-av):first-child';

export const NOCKERL_KEY_VALUE_STYLES = `
/* column: how wide the labels are. side and above: the room around a fact. hit: how far the copy button reaches beyond its sign. */
.nk-kv { --nk-kv-column: calc(var(--space-16) + var(--space-12)); --nk-kv-side: var(--space-4); --nk-kv-above: var(--space-3); --nk-kv-line: var(--font-line-height-20); --nk-kv-hit: var(--space-1); --nk-kv-narrow: 360px;
  container: nk-kv / inline-size; contain-intrinsic-inline-size: var(--nk-kv-narrow); margin: 0; min-width: 0; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-14)/var(--nk-kv-line) var(--font-family-sans); }
.nk-kv__fact { box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-0-5) var(--space-4); padding: var(--nk-kv-above) var(--nk-kv-side); }
.nk-kv__fact + .nk-kv__fact { border-top: var(--space-px) solid var(--color-card-hairline); }
/* When the list is narrower than that, the value has no room beside the label. Then it goes below, and each takes a whole row. */
.nk-kv__label { flex: 1 0 var(--nk-kv-column); min-width: 0; color: var(--color-on-card-muted); font-size: var(--font-size-12); font-weight: var(--font-weight-label); overflow-wrap: anywhere; }
.nk-kv__value { flex: 9999 1 calc(var(--nk-kv-narrow) - 2 * var(--nk-kv-side) - var(--nk-kv-column) - var(--space-4)); min-width: 0; margin: 0; display: flex; align-items: flex-start; gap: var(--space-2); }
/* A picture has no line of words for the label to stand on. So the label goes to its middle, and the words of the value stand beside it. */
.nk-kv__fact:has(.nk-kv__own > ${PICTURE}, .nk-kv__own > :first-child > ${PICTURE}) { align-items: center; }
.nk-kv__own:has(> ${PICTURE}, > :first-child > ${PICTURE}) { display: flex; align-items: center; gap: var(--space-2); }
.nk-kv--aligned .nk-kv__fact { flex-wrap: nowrap; }
.nk-kv--stacked :is(.nk-kv__label, .nk-kv__value) { flex-basis: 100%; }
/* Above its value, a label is a small heading. Not in a card, where it is the name of a field and has to stay as it is. */
.nk-kv--stacked:not(.nk-kv--compact) .nk-kv__label { font-size: var(--font-size-10); text-transform: uppercase; }
.nk-kv__own { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.nk-kv__none { color: var(--color-on-card-muted); }
.nk-kv__value--mono { font-family: var(--font-family-mono); font-size: var(--font-size-12); font-weight: var(--font-weight-regular); }
/* The sign ends where the row ends. What a mouse or a finger hits is larger, and takes no room. */
.nk-ico.nk-kv__copy { flex: 0 0 auto; margin: calc(-1 * var(--space-1)) calc(-1 * var(--nk-kv-hit)); }
/* With a mouse, the button comes out under it, and with the keyboard. A finger has nothing to point with, so there it is always to be seen. */
@media (hover: hover) {
  .nk-kv:not(.nk-kv--compact) .nk-kv__copy { opacity: 0; transition: opacity var(--motion-duration-fast), background-color var(--motion-duration-fast), transform var(--motion-duration-fast); }
  .nk-kv:not(.nk-kv--compact) :is(.nk-kv__fact:is(:hover, :has(:focus-visible)) .nk-kv__copy, .nk-kv__copy.is-copied) { opacity: 1; }
}

/* In a card: smaller, and the labels are only as wide as the widest of them. */
.nk-kv--compact { --nk-kv-column: calc(var(--space-16) + var(--space-8)); --nk-kv-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-kv-hit: calc(var(--space-1) + var(--space-px));
  display: grid; grid-template-columns: fit-content(var(--nk-kv-column)) minmax(0, 1fr); gap: var(--space-1) var(--space-4); font-size: var(--font-size-12); }
.nk-kv.nk-kv--compact .nk-kv__fact { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; gap: inherit; padding: 0; border: 0; }
.nk-kv--compact .nk-kv__label { font-weight: var(--font-weight-light); }
.nk-kv--compact .nk-ico.nk-copy.nk-kv__copy:not(.is-copied) { color: var(--color-on-card-muted); }
/* In a card, boxes with code stand above and below. Their signs that copy are all in one column, and this one stands in it, too. */
.nk-kv--compact .nk-ico.nk-kv__copy { margin-right: calc(var(--space-2) + var(--space-px)); }
/* With the labels above their values, more room between two facts shows what belongs together. */
.nk-kv.nk-kv--compact.nk-kv--stacked { row-gap: var(--space-2); }
.nk-kv.nk-kv--compact.nk-kv--stacked .nk-kv__fact { grid-template-columns: 100%; row-gap: var(--space-0-5); }
@container nk-kv (width < 360px) {
  .nk-kv:not(.nk-kv--compact, .nk-kv--aligned) .nk-kv__label { font-size: var(--font-size-10); text-transform: uppercase; }
  .nk-kv.nk-kv--compact:not(.nk-kv--aligned) .nk-kv__fact { grid-template-columns: 100%; row-gap: var(--space-0-5); }
  .nk-kv.nk-kv--compact:not(.nk-kv--aligned, .nk-kv--stacked) .nk-kv__fact + .nk-kv__fact { padding-top: var(--space-1); }
}
@media (prefers-reduced-motion: reduce) { .nk-kv:not(.nk-kv--compact) .nk-kv__copy { transition: none; } }
/* A box needs more room, also to its own label. */
.nk-kv.nk-kv .nk-kv__fact:has(.nk-code) { row-gap: var(--space-1); }
.nk-kv.nk-kv--compact .nk-kv__fact:is(:has(.nk-code) + *, * + :has(.nk-code)) { padding-top: var(--space-1); }
`;

/** What says itself. React would show `false` as nothing at all, and a list of texts as one long word. */
const isPlain = (value: unknown): boolean => ['string', 'number', 'bigint', 'boolean'].includes(typeof value);
const textOf = (value: ReactNode): string | undefined => (isPlain(value) ? String(value) : Array.isArray(value) && value.every(isPlain) ? value.join(', ') : undefined);

function Value({ label, value, mono, copyText, maxLines, slim }: NockerlKeyValueItem & { maxLines: number; slim: boolean }) {
  const text = textOf(value);
  if (value === undefined || value === null) return <span className="nk-kv__none">Not set</span>;
  // An empty text is a value, too. In a change of a file it means that something goes.
  if (text === '') return <span className="nk-kv__none">Empty</span>;
  if (text?.includes('\n')) return <NockerlCodeBlock size="slim" code={text} wrap maxLines={maxLines} copyText={copyText} />;
  const copy = copyText ?? (!slim && (mono || (text && text.length > LONG)) ? text : undefined);
  return (
    <>
      {text === undefined ? (
        <div className="nk-kv__own">{value}</div>
      ) : (
        <CutText lines={maxLines} about={label}>
          {mono ? breakable(text, AFTER_SLASHES) : unseen(text)}
        </CutText>
      )}
      {copy !== undefined && (
        <NockerlCopyButton className="nk-kv__copy" size={slim ? 24 : 28} iconSize={slim ? 14 : 16} label={`Copy ${label}`} onCopy={() => navigator.clipboard.writeText(copy)} />
      )}
    </>
  );
}

/**
 * Facts about one thing.
 *
 * @example
 * <NockerlKeyValue size="compact" items={[{ label: 'path', value: '/etc/hosts', mono: true }, { label: 'limit', value: 40 }]} />
 */
export const NockerlKeyValue = forwardRef<HTMLDListElement, NockerlKeyValueProps>(function NockerlKeyValue({ items, size = 'regular', layout = 'auto', maxLines = 4, className, ...rest }, ref) {
  return (
    <dl {...rest} ref={ref} className={['nk-kv', size === 'compact' ? 'nk-kv--compact' : '', layout === 'auto' ? '' : `nk-kv--${layout}`, className].filter(Boolean).join(' ')}>
      {items.map((item, i) => (
        <div key={i} className="nk-kv__fact">
          <dt className="nk-kv__label">{breakable(item.label, BETWEEN_WORDS)}</dt>
          <dd className={item.mono ? 'nk-kv__value nk-kv__value--mono' : 'nk-kv__value'}>
            <Value {...item} maxLines={maxLines} slim={size === 'compact'} />
          </dd>
        </div>
      ))}
      <ComponentStyles name="key-value" css={NOCKERL_KEY_VALUE_STYLES} />
    </dl>
  );
});

/** CONTAINER: a value can be any part. */
export const compose = { slots: { items: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlKeyValue;
