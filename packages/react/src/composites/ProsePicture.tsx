/**
 * NockerlProsePicture is a picture in a formatted text: centered on a line of its own with the block gap,
 * capped at 70 % of the window height in `compact` and `comfortable`, and opens in NockerlPhotoViewer with
 * all pictures of the same NockerlProse in order.
 *
 * It lives in a file of its own so pages that render only text do not pull in NockerlPhotoViewer.
 */
import { forwardRef, useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, ImgHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlPhoto } from '../photo.js';
import { ProsePicturesContext, type ProsePicturesStore } from '../prosePictures.js';
import { watchSizes } from '../watchSizes.js';
import { NockerlPhotoViewer } from './PhotoViewer.js';

/** A picture in a text takes the same attributes as `<img>`. */
export type NockerlProsePictureProps = ImgHTMLAttributes<HTMLImageElement>;

/** A picture not higher than this (a badge, a sign) stays in its line of text. */
const INLINE_MAX = 32;

const noop = (): (() => void) => () => {};
const useIsBrowser = (): boolean => useSyncExternalStore(noop, () => true, () => false);

/** Parses a positive pixel length from an HTML `width` or `height` attribute, ignoring percentages. */
function parsePixels(value: number | string | undefined): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d+)?(?:px)?$/i.test(trimmed)) return undefined;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/** Whether there is visible text or another element on one side of a picture in its parent. */
function hasSiblingContent(start: Node, dir: 'previousSibling' | 'nextSibling'): boolean {
  for (let node = start[dir]; node; node = node[dir]) {
    if (node.nodeType === Node.COMMENT_NODE) continue;
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent?.trim()) return true;
      continue;
    }
    if (node instanceof HTMLBRElement) continue;
    return true;
  }
  return false;
}

/** Whether one side of a picture ends or begins at a line boundary (nothing, `<br>`, newline or a block). */
function isLineBoundary(start: Node, dir: 'previousSibling' | 'nextSibling'): boolean {
  for (let node = start[dir]; node; node = node[dir]) {
    if (node.nodeType === Node.COMMENT_NODE) continue;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      if (dir === 'previousSibling' ? /\n[ \t\r]*$/.test(text) : /^[ \t\r]*\n/.test(text)) return true;
      if (!text.trim()) continue;
      return false;
    }
    if (node instanceof HTMLBRElement) return true;
    if (node instanceof HTMLElement) {
      const display = getComputedStyle(node).display;
      return display === 'block' || display === 'flex' || display === 'grid' || display === 'table';
    }
    return false;
  }
  return true;
}

/** A `<br>` directly beside a picture, with no words in between. */
function adjacentBreak(start: Node, dir: 'previousSibling' | 'nextSibling'): HTMLBRElement | null {
  for (let node = start[dir]; node; node = node[dir]) {
    if (node.nodeType === Node.COMMENT_NODE) continue;
    if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) continue;
    return node instanceof HTMLBRElement ? node : null;
  }
  return null;
}

/** Anchor node for sibling checks: the enclosing `<a>` when the picture is its only content. */
function anchorOf(wrap: HTMLSpanElement, inLink: boolean): Node {
  const parent = wrap.parentElement;
  const onlyInLink = inLink && parent?.tagName === 'A' && !hasSiblingContent(wrap, 'previousSibling') && !hasSiblingContent(wrap, 'nextSibling');
  return onlyInLink ? parent : wrap;
}

export const NOCKERL_PROSE_PICTURE_STYLES = `
/* A picture in a text stands in the middle on a line of its own, unless it is small (a badge or a sign) or in a cell of a table. */
.nk-prose-pic { display: inline; }
.nk-prose-pic[data-block] { position: relative; display: block; width: fit-content; max-width: min(100%, var(--nk-prose-pic-w, 100%)); margin-inline: auto; }
.nk-prose-pic[data-above] { margin-top: var(--nk-prose-gap, var(--space-4)); }
.nk-prose-pic[data-below] { margin-bottom: var(--nk-prose-gap, var(--space-4)); }
.nk-prose-pic > img { display: inline; width: auto; max-width: min(100%, var(--nk-prose-pic-w, 100%)); height: auto; max-height: var(--nk-prose-picture-max, 70svh); border-radius: var(--radius-control); vertical-align: middle; }
.nk-prose-pic[data-block] > img { display: block; max-width: 100%; }
.nk-prose-pic[data-open] > img { cursor: zoom-in; }
/* The button stays for keyboard and screen readers, while pointer events pass through to the img for right-click menus and drag. */
.nk-prose-pic__hit { all: unset; box-sizing: border-box; position: absolute; inset: 0; border-radius: var(--radius-control); pointer-events: none; }
.nk-prose-pic__hit:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-prose-pic:has(> .nk-prose-pic__hit[style*="hidden"]) > img { visibility: hidden; }
:is(td, th) .nk-prose-pic[data-block] { margin-inline: 0; }
a:has(> .nk-prose-pic[data-block]) { text-decoration: none; }
.nk-prose br[data-nk-prose-br] { display: none; }
`;

/** Mounts `NockerlPhotoViewer` only for the picture that was opened, showing all pictures of its `NockerlProse` in DOM order. */
function OpenedViewer({
  prose,
  self,
  shown,
  onShow,
  onDismiss,
  ownPlace,
}: {
  prose: ProsePicturesStore | null;
  self: NockerlPhoto | undefined;
  shown: string | undefined;
  onShow: (id: string) => void;
  onDismiss: () => void;
  ownPlace: () => HTMLElement | null;
}) {
  const [version, setVersion] = useState(0);
  useLayoutEffect(() => (prose ? prose.subscribe(() => setVersion((v) => v + 1)) : undefined), [prose]);

  const photos = useMemo<NockerlPhoto[]>(() => {
    void version;
    if (!prose) return self ? [self] : [];
    return [...prose.entries.values()]
      .sort((a, b) => (a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map(({ id, alt, width, height, content }) => ({ id, alt, width, height, content }));
  }, [prose, self, version]);

  const placeOf = useCallback(
    (targetId: string) => (prose ? prose.entries.get(targetId)?.element : self?.id === targetId ? ownPlace() : undefined),
    [prose, self, ownPlace],
  );

  return <NockerlPhotoViewer photos={photos} shown={shown} onShow={onShow} onDismiss={onDismiss} placeOf={placeOf} />;
}

/**
 * A picture in a text. Stands in the middle on a line of its own, at most 70 % of the window high, and opens in
 * `NockerlPhotoViewer` on click or keyboard. Small ones (badges, signs) stay inline, and one in a link stays a link.
 *
 * @example
 * <NockerlProsePicture src={address} alt="The garden page" />
 */
export const NockerlProsePicture = forwardRef<HTMLImageElement, NockerlProsePictureProps>(function NockerlProsePicture(
  { alt, src, srcSet, sizes, crossOrigin, referrerPolicy, width, height, style, onClick, onLoad, onError, ...rest },
  ref,
) {
  const isBrowser = useIsBrowser();
  const id = useId();
  const prose = useContext(ProsePicturesContext);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | 'failed' | undefined>();
  const [inLink, setInLink] = useState(false);
  const [ownLine, setOwnLine] = useState(false);
  const [around, setAround] = useState({ above: false, below: false });
  const [shown, setShown] = useState<string | undefined>();
  const [hasOpened, setHasOpened] = useState(false);

  const setImg = useCallback(
    (node: HTMLImageElement | null) => {
      imgRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const measure = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setSize((prev) =>
        typeof prev === 'object' && prev.width === img.naturalWidth && prev.height === img.naturalHeight
          ? prev
          : { width: img.naturalWidth, height: img.naturalHeight },
      );
    } else if (img.complete) {
      setSize('failed');
    }
  }, []);

  useLayoutEffect(() => {
    if (!isBrowser) return;
    const wrap = wrapRef.current;
    const linked = wrap?.closest('a') !== null;
    setInLink(linked);
    if (wrap) {
      const anchor = anchorOf(wrap, linked);
      setOwnLine(isLineBoundary(anchor, 'previousSibling') && isLineBoundary(anchor, 'nextSibling'));
    }
    const img = imgRef.current;
    if (!img) return;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) measure();
    else if (img.complete) setSize('failed');
    else setSize(undefined);
    return watchSizes(measure, img);
  }, [isBrowser, src, srcSet, measure]);

  const attrW = parsePixels(width);
  const attrH = parsePixels(height);
  const capW = useMemo(() => {
    const fromH = attrH !== undefined && typeof size === 'object' ? (attrH * size.width) / size.height : undefined;
    if (attrW !== undefined && fromH !== undefined) return Math.min(attrW, fromH);
    return attrW ?? fromH;
  }, [attrW, attrH, size]);

  const effectiveHeight =
    typeof size === 'object'
      ? capW !== undefined && size.width > capW
        ? (size.height * capW) / size.width
        : size.height
      : undefined;
  const isBlock = effectiveHeight !== undefined ? effectiveHeight > INLINE_MAX : size !== 'failed' && ownLine;
  const isInteractive = effectiveHeight !== undefined && effectiveHeight > INLINE_MAX && !inLink;
  const label = alt?.trim() || 'Picture';

  useLayoutEffect(() => {
    if (!isBrowser || !isBlock) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const marked = new Set<HTMLBRElement>();
    const clearMarked = (): void => {
      for (const one of marked) delete one.dataset['nkProseBr'];
      marked.clear();
    };
    const sync = (): void => {
      const anchor = anchorOf(wrap, inLink);
      const container = anchor.parentElement;
      const direct = container?.classList.contains('nk-prose') ?? false;
      const above = !direct && hasSiblingContent(anchor, 'previousSibling');
      const below = !direct && hasSiblingContent(anchor, 'nextSibling');
      setAround((prev) => (prev.above === above && prev.below === below ? prev : { above, below }));
      clearMarked();
      for (const one of [adjacentBreak(anchor, 'previousSibling'), adjacentBreak(anchor, 'nextSibling')]) {
        if (one) {
          one.dataset['nkProseBr'] = '';
          marked.add(one);
        }
      }
    };
    sync();
    const container = anchorOf(wrap, inLink).parentElement;
    if (!container) return clearMarked;
    const observer = new MutationObserver(sync);
    observer.observe(container, { childList: true, characterData: true });
    return () => {
      observer.disconnect();
      clearMarked();
    };
  }, [isBrowser, isBlock, inLink]);

  const viewerContent = useMemo(
    () => <img src={src} srcSet={srcSet} sizes={sizes} crossOrigin={crossOrigin} referrerPolicy={referrerPolicy} alt="" />,
    [src, srcSet, sizes, crossOrigin, referrerPolicy],
  );

  useLayoutEffect(() => {
    if (!isInteractive || !prose || typeof size !== 'object' || !hitRef.current) return;
    prose.set(id, { id, alt: label, width: size.width, height: size.height, element: hitRef.current, content: viewerContent });
    return () => prose.set(id, null);
  }, [isInteractive, prose, id, label, size, viewerContent]);

  const selfPhoto = useMemo<NockerlPhoto | undefined>(
    () => (!isInteractive || typeof size !== 'object' ? undefined : { id, alt: label, width: size.width, height: size.height, content: viewerContent }),
    [isInteractive, size, id, label, viewerContent],
  );
  const ownPlace = useCallback(() => hitRef.current, []);
  const open = useCallback(() => {
    setHasOpened(true);
    setShown(id);
  }, [id]);

  if (!isBrowser) {
    return (
      <>
        <img {...rest} ref={setImg} src={src} srcSet={srcSet} sizes={sizes} crossOrigin={crossOrigin} referrerPolicy={referrerPolicy} width={width} height={height} style={style} alt={alt} />
        <ComponentStyles name="prose-picture" css={NOCKERL_PROSE_PICTURE_STYLES} />
      </>
    );
  }

  const wrapStyle: CSSProperties | undefined = capW !== undefined ? ({ '--nk-prose-pic-w': `${capW}px` } as CSSProperties) : undefined;

  return (
    <>
      <span
        ref={wrapRef}
        className="nk-prose-pic"
        style={wrapStyle}
        data-block={isBlock ? '' : undefined}
        data-open={isInteractive ? '' : undefined}
        data-above={isBlock && around.above ? '' : undefined}
        data-below={isBlock && around.below ? '' : undefined}
      >
        <img
          {...rest}
          ref={setImg}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          crossOrigin={crossOrigin}
          referrerPolicy={referrerPolicy}
          width={width}
          height={height}
          style={style}
          alt={alt}
          aria-hidden={isInteractive || undefined}
          onClick={(event) => {
            onClick?.(event);
            if (isInteractive && !event.defaultPrevented) open();
          }}
          onLoad={(event) => {
            measure();
            onLoad?.(event);
          }}
          onError={(event) => {
            setSize('failed');
            onError?.(event);
          }}
        />
        {isInteractive && <button ref={hitRef} type="button" className="nk-prose-pic__hit" aria-label={label} onClick={open} />}
        <ComponentStyles name="prose-picture" css={NOCKERL_PROSE_PICTURE_STYLES} />
      </span>
      {hasOpened && <OpenedViewer prose={prose} self={selfPhoto} shown={shown} onShow={setShown} onDismiss={() => setShown(undefined)} ownPlace={ownPlace} />}
    </>
  );
});

/** LEAF: a picture in a text. OWNS button: it opens the viewer for keyboard and screen readers while the img keeps pointer events. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlProsePicture;
