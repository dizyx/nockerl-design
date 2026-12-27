/**
 * LockupDemo: the logo of Nockerl, the signs of its products, and the lockup.
 *
 * It only arranges three parts of the package: NockerlLockup, a sign beside its name, NockerlLogo, the
 * peaks on their line, and NockerlProductMark, the sign of one product. Nothing is drawn here.
 *
 * Every one of them follows the theme of the page. Two tiles do not, because one is always black and
 * one always white, so what stands on them has a `tone`.
 */
import type { CSSProperties } from 'react';
import { NockerlLockup, NockerlLogo, NockerlProductMark, type NockerlLogoTone, type NockerlProduct } from '@dizyx/nockerl-react';

const STYLES = `
.nk-lkd { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-lkd__sec + .nk-lkd__sec { margin-top: var(--space-8); }
.nk-lkd__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-semibold); margin: 0 0 var(--space-4); }
.nk-lkd__row { display: flex; flex-wrap: wrap; gap: var(--space-6); align-items: flex-end; }
/* The names stand below each other, so that every "Nockerl" starts at the same place. */
.nk-lkd__col { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-5); }
.nk-lkd__fig { display: inline-flex; flex-direction: column; align-items: center; gap: var(--space-2); }
.nk-lkd__cap { font-size: var(--font-size-12); line-height: var(--font-line-height-16); opacity: .72; }

.nk-lkd__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--space-4); }
.nk-lkd__tile { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-4); padding: var(--space-6);
  border-radius: var(--radius-card); border: var(--space-px) solid var(--color-card-hairline); }
.nk-lkd__tile--card { background: var(--color-card-surface1); color: var(--color-on-card);
  box-shadow: var(--nk-shadow-2), inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-lkd__tile--dark { background: var(--color-core-black); color: var(--color-core-white); }
.nk-lkd__tile--light { background: var(--color-core-white); color: var(--color-core-black); }

/* The space that stays free is half the height of the sign. The dashed line is the edge of the logo. */
.nk-lkd__clear { display: inline-flex; padding: calc(var(--nk-lkd-size) / 2); border-radius: var(--radius-card);
  background: var(--color-canvas-alt); border: var(--space-px) solid var(--color-card-hairline); }
.nk-lkd__clear > * { outline: var(--space-px) dashed color-mix(in srgb, var(--color-on-canvas) 28%, transparent); }
`;

const PRODUCTS: { product: NockerlProduct; word: string }[] = [
  { product: 'nockerl', word: 'Nockerl' },
  { product: 'voice', word: 'Voice' },
  { product: 'ctxms', word: 'CtxMS' },
  { product: 'security', word: 'Security' },
  { product: 'design', word: 'Design' },
];

const SURFACES: { name: string; cls?: string; tone?: NockerlLogoTone }[] = [
  { name: 'On the page' },
  { name: 'On a card', cls: 'nk-lkd__tile--card' },
  { name: 'Always dark, with tone="on-dark"', cls: 'nk-lkd__tile--dark', tone: 'on-dark' },
  { name: 'Always light, with tone="on-light"', cls: 'nk-lkd__tile--light', tone: 'on-light' },
];

const SIZES = [16, 20, 28, 40, 88];

export default function LockupDemo() {
  return (
    <div className="nk-lkd">
      <style>{STYLES}</style>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">Nockerl and its products</p>
        <div className="nk-lkd__col">
          <NockerlLockup size={36} />
          {PRODUCTS.slice(1).map(({ product, word }) => (
            <NockerlLockup key={product} size={36} product={word} />
          ))}
        </div>
      </section>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">The signs alone</p>
        <div className="nk-lkd__row">
          {PRODUCTS.map(({ product, word }) => (
            <span className="nk-lkd__fig" key={product}>
              <NockerlProductMark product={product} size={56} ariaLabel={null} />
              <span className="nk-lkd__cap">{word}</span>
            </span>
          ))}
        </div>
      </section>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">On different surfaces</p>
        <div className="nk-lkd__grid">
          {SURFACES.map(({ name, cls = '', tone }) => (
            <div className={`nk-lkd__tile ${cls}`} key={name}>
              <NockerlLockup size={28} {...(tone && { tone })} />
              <NockerlLockup size={28} product="Voice" {...(tone && { tone })} />
              <span className="nk-lkd__cap">{name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">From 16 to 88 pixels high</p>
        <div className="nk-lkd__row">
          {SIZES.map((size) => (
            <span className="nk-lkd__fig" key={size}>
              <NockerlLogo size={size} ariaLabel={null} />
              <span className="nk-lkd__cap">{size}</span>
            </span>
          ))}
        </div>
      </section>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">Side by side, or stacked</p>
        <div className="nk-lkd__row">
          <NockerlLockup size={40} product="Security" />
          <NockerlLockup size={48} product="Security" stacked />
        </div>
      </section>

      <section className="nk-lkd__sec">
        <p className="nk-lkd__lbl">Half its height stays free on every side</p>
        <div className="nk-lkd__row">
          <span className="nk-lkd__clear" style={{ '--nk-lkd-size': '64px' } as CSSProperties}>
            <NockerlLogo size={64} ariaLabel={null} />
          </span>
          <span className="nk-lkd__clear" style={{ '--nk-lkd-size': '40px' } as CSSProperties}>
            <NockerlLockup size={40} product="Design" />
          </span>
        </div>
      </section>
    </div>
  );
}
