/**
 * WidgetPictures is what a NockerlWidget draws for a body of the kind `pictures`: the newest pictures below each other, each with what it belongs to and when it was. They
 * share the height, and when there are more than have room, the last line says how many. In a large card, all of them are there.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { MORE_STYLES, moreSaid } from '../moreRows.js';
import { ONLY_SAID } from '../onlySaid.js';
import { useCardRoom } from '../useCardRoom.js';
import { Opens, type OpensProps } from './Opens.js';

export interface WidgetPicture extends Pick<OpensProps, 'id' | 'href'> {
  src: string;
  of: string;
  at: string;
}
interface WidgetPicturesProps extends Pick<OpensProps, 'onOpen'> {
  pictures: readonly WidgetPicture[];
  more?: number | undefined;
  /** Loads a picture. Without it, the browser does. */
  picture?: ((src: string) => ReactNode) | undefined;
  ariaLabel?: string | undefined;
}

export const WIDGET_PICTURES_STYLES = `
.nk-wp { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; margin: 0; padding: calc(var(--space-1) + var(--space-px)) 0 0; list-style: none; color: var(--color-on-card-muted);
  font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
/* Half of the room between two of them belongs to each, so the last one goes a little below the edge. */
.nk-wp > li { flex: 1 1 calc(var(--space-16) + var(--space-6)); display: grid; min-width: 0; min-height: 0; margin: 0; padding: 0; }
.nk-wp > li:last-child { margin-bottom: calc(-1 * var(--space-1) - var(--space-px)); }
.nk-wp > .nk-others { flex: none; margin-bottom: 0; }
.nk-wp:not([data-measured]) > [data-away] { display: none; }
.nk-wp[data-measured] > li { flex: none; }
.nk-wp__one { all: unset; box-sizing: border-box; display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-1); min-width: 0; min-height: 0; padding-block: calc(var(--space-1) + var(--space-px)); }
/* So high has to be each of several. One that is alone is there in any case, also where there is hardly any room. */
.nk-wp[data-measured] .nk-wp__one { grid-template-rows: minmax(calc(var(--space-12) + var(--space-2)), 1fr) auto; }
/* A picture is as wide as its card, and its upper part says more than its middle. The thin edge belongs to it in both themes. */
.nk-wp__picture { position: relative; display: block; overflow: hidden; min-height: 0; border-radius: var(--radius-small); background: color-mix(in srgb, var(--color-on-card) 6%, transparent); }
.nk-wp__picture > * { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
.nk-wp__picture::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-on-card) 10%, transparent); }
.nk-wp--large { flex: 1 0 auto; height: auto; }
.nk-wp--large > li { flex: none; }
.nk-wp--large .nk-wp__one { grid-template-rows: auto; }
.nk-wp--large .nk-wp__picture { aspect-ratio: 16 / 10; }
.nk-wp__small { display: flex; gap: var(--space-2); min-width: 0; white-space: nowrap; }
.nk-wp__of { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-wp__at { flex: none; margin-inline-start: auto; }
.nk-wp__said { ${ONLY_SAID} }
:is(a, button).nk-wp__one { cursor: pointer; }
:is(a, button).nk-wp__one:active > .nk-wp__picture { opacity: .85; }
:is(a, button).nk-wp__one:focus-visible > .nk-wp__picture { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
${MORE_STYLES}
`;

export function WidgetPictures({ pictures, more = 0, picture = (src) => <img src={src} alt="" loading="lazy" decoding="async" />, onOpen, ariaLabel }: WidgetPicturesProps) {
  const { list, drawn, shown, isMeasured, isLarge } = useCardRoom<HTMLUListElement>(pictures.length, { hasMore: more > 0 });
  return (
    <ul ref={list} className={isLarge ? 'nk-wp nk-wp--large' : 'nk-wp'} role="list" aria-label={ariaLabel}>
      {pictures.slice(0, drawn).map(({ id, href, src, of, at }, i) => (
        <li key={id} data-row={`${of}, ${at}`} data-away={i < shown ? undefined : ''}>
          <Opens id={id} href={href} onOpen={onOpen} className="nk-wp__one">
            <span className="nk-wp__picture" aria-hidden="true">
              {isMeasured && i < shown && picture(src)}
            </span>
            <span className="nk-wp__small">
              <span className="nk-wp__of">{of}</span>
              <span className="nk-wp__said">, </span>
              <span className="nk-wp__at">{at}</span>
            </span>
          </Opens>
        </li>
      ))}
      {moreSaid(pictures.length - shown + more)}
      <ComponentStyles name="widget-pictures" css={WIDGET_PICTURES_STYLES} />
    </ul>
  );
}

/** LEAF: pictures and words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default WidgetPictures;
