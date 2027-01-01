/**
 * cloneForFlight.ts: builds inert, non-interactive visual copies of a panel row and a session chip for the fork flight.
 * Strips all ids, names, ARIA attributes, focusability, and form controls, copies live textarea/input text and scroll
 * offsets, and removes any own ground or border from the inner layers so the flying shell is the only pill.
 */
import type { Rect } from './forkFlight.js';

const STRIP_ATTRS = [
  'id',
  'for',
  'name',
  'form',
  'tabindex',
  'role',
  'contenteditable',
  'autofocus',
  'disabled',
  'required',
  'readonly',
  'title',
  'alt',
  'href',
  'target',
  'download',
  'rel',
  'action',
  'method',
  'type',
  'value',
  'checked',
  'selected',
  'placeholder',
];

const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'AUDIO', 'VIDEO', 'OBJECT', 'EMBED']);

const TEXT_PROPS = [
  'boxSizing',
  'display',
  'gridArea',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderTopStyle',
  'borderRightStyle',
  'borderBottomStyle',
  'borderLeftStyle',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRadius',
  'backgroundColor',
  'color',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'direction',
  'whiteSpace',
  'wordBreak',
  'overflowWrap',
  'opacity',
] as const;

const CONTROL_PROPS = [
  'boxSizing',
  'display',
  'alignItems',
  'justifyContent',
  'flexDirection',
  'flex',
  'gap',
  'columnGap',
  'rowGap',
  'gridArea',
  'gridColumn',
  'gridRow',
  'position',
  'inset',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'margin',
  'padding',
  'border',
  'borderRadius',
  'background',
  'boxShadow',
  'color',
  'font',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'whiteSpace',
  'opacity',
] as const;

/** Finds the visual box element inside a `NockerlPanelRow` wrapper (unwrapping `display: contents` and `NockerlTextArea`). */
export function findRowBox(rowEl: HTMLElement): HTMLElement {
  let target: HTMLElement = rowEl;
  if (getComputedStyle(rowEl).display === 'contents' || rowEl.classList.contains('nk-prow')) {
    const first = [...rowEl.children].find((el): el is HTMLElement => el instanceof HTMLElement && el.tagName !== 'STYLE');
    if (first) target = first;
  }
  if (target.classList.contains('nk-area')) {
    const well = target.querySelector<HTMLElement>(':scope > .nk-well');
    if (well) return well;
  }
  return target;
}

function stripAttributes(el: Element): void {
  for (const attr of STRIP_ATTRS) el.removeAttribute(attr);
  for (const name of [...el.getAttributeNames()]) {
    if (name.startsWith('aria-') || name.startsWith('on')) el.removeAttribute(name);
  }
}

function copyStyles(src: Element, dst: HTMLElement, props: readonly string[]): void {
  const cs = getComputedStyle(src);
  for (const prop of props) {
    const value = cs[prop as keyof CSSStyleDeclaration];
    if (typeof value === 'string' && value.length > 0) {
      (dst.style as unknown as Record<string, string>)[prop] = value;
    }
  }
}

function replaceTextArea(src: HTMLTextAreaElement): HTMLElement {
  const box = document.createElement('div');
  copyStyles(src, box, TEXT_PROPS);
  box.style.overflow = 'hidden';
  box.style.whiteSpace = 'pre-wrap';
  box.style.overflowWrap = 'break-word';
  box.style.pointerEvents = 'none';

  const inner = document.createElement('div');
  const innerWidth = src.clientWidth - (parseFloat(box.style.paddingLeft) || 0) - (parseFloat(box.style.paddingRight) || 0);
  if (innerWidth > 0) inner.style.width = `${innerWidth}px`;
  inner.style.whiteSpace = 'pre-wrap';
  inner.style.overflowWrap = 'break-word';
  if (src.scrollTop !== 0 || src.scrollLeft !== 0) {
    inner.style.transform = `translate(${-src.scrollLeft}px, ${-src.scrollTop}px)`;
  }

  if (src.value.length > 0) {
    inner.textContent = src.value;
  } else if (src.placeholder) {
    inner.textContent = src.placeholder;
    const phColor = getComputedStyle(src, '::placeholder').color;
    if (phColor) inner.style.color = phColor;
  }
  box.appendChild(inner);
  return box;
}

function replaceInput(src: HTMLInputElement): HTMLElement {
  const box = document.createElement('div');
  copyStyles(src, box, TEXT_PROPS);
  box.style.overflow = 'hidden';
  box.style.whiteSpace = 'nowrap';
  box.style.pointerEvents = 'none';

  const inner = document.createElement('span');
  if (src.scrollLeft !== 0) {
    inner.style.display = 'inline-block';
    inner.style.transform = `translateX(${-src.scrollLeft}px)`;
  }
  if (src.value.length > 0) {
    inner.textContent = src.value;
  } else if (src.placeholder) {
    inner.textContent = src.placeholder;
    const phColor = getComputedStyle(src, '::placeholder').color;
    if (phColor) inner.style.color = phColor;
  }
  box.appendChild(inner);
  return box;
}

function replaceSelect(src: HTMLSelectElement): HTMLElement {
  const box = document.createElement('div');
  copyStyles(src, box, TEXT_PROPS);
  box.style.overflow = 'hidden';
  box.style.whiteSpace = 'nowrap';
  box.textContent = src.selectedOptions[0]?.textContent ?? '';
  return box;
}

function sanitizeNode(node: Node): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return node.cloneNode(true);
  if (!(node instanceof Element)) return null;
  const tag = node.tagName.toUpperCase();
  if (DROP_TAGS.has(tag)) return null;

  if (node instanceof HTMLTextAreaElement) return replaceTextArea(node);
  if (node instanceof HTMLInputElement) return replaceInput(node);
  if (node instanceof HTMLSelectElement) return replaceSelect(node);

  // Preserve SVG graphics intact while stripping ids and ARIA attributes inside them.
  if (node instanceof SVGElement) {
    const svgClone = node.cloneNode(true) as SVGElement;
    stripAttributes(svgClone);
    for (const child of svgClone.querySelectorAll('*')) stripAttributes(child);
    return svgClone;
  }

  let dst: HTMLElement;
  if (tag === 'BUTTON' || tag === 'A' || tag === 'LABEL' || tag === 'FORM' || tag === 'FIELDSET' || tag === 'SUMMARY' || tag === 'DETAILS') {
    const cs = getComputedStyle(node);
    const isBlock = cs.display === 'block' || cs.display === 'flex' || cs.display === 'grid';
    dst = document.createElement(isBlock ? 'div' : 'span');
    if (node.className && typeof node.className === 'string') dst.className = node.className;
    const inlineStyle = node.getAttribute('style');
    if (inlineStyle) dst.setAttribute('style', inlineStyle);
    // For non-design controls (without an nk-* class), copy computed look so UA button/link styles stay intact.
    if (!/\bnk-/.test(dst.className)) copyStyles(node, dst, CONTROL_PROPS);
  } else {
    dst = node.cloneNode(false) as HTMLElement;
    stripAttributes(dst);
  }

  for (const child of node.childNodes) {
    const cloned = sanitizeNode(child);
    if (cloned) dst.appendChild(cloned);
  }
  return dst;
}

/**
 * Clones a row's visual box at its exact starting dimensions, removing its own ground, border color, and shadow
 * so the flying shell draws the smoothly morphing background and border instead.
 */
export function cloneRowVisual(boxEl: HTMLElement, rowRect: Rect): HTMLElement {
  const clone = (sanitizeNode(boxEl) as HTMLElement | null) ?? document.createElement('div');
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${rowRect.width.toFixed(2)}px`;
  clone.style.height = `${rowRect.height.toFixed(2)}px`;
  clone.style.margin = '0';
  clone.style.background = 'transparent';
  clone.style.borderColor = 'transparent';
  clone.style.boxShadow = 'none';
  clone.style.animation = 'none';
  clone.style.transition = 'none';
  return clone;
}

/**
 * Clones a session chip's inner body (sign, name, context line) without its pill ground, border, or shadow,
 * sized to match the real chip's inner box so there is never a pill inside a pill.
 */
export function cloneChipContent(chipEl: HTMLElement, innerWidth: number): HTMLElement {
  const body = chipEl.querySelector<HTMLElement>('.nk-cchip__body') ?? chipEl;
  const cs = getComputedStyle(body);
  const clone = (sanitizeNode(body) as HTMLElement | null) ?? document.createElement('span');
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${Math.max(0, innerWidth).toFixed(2)}px`;
  clone.style.minHeight = '0';
  clone.style.margin = '0';
  clone.style.border = '0';
  clone.style.background = 'transparent';
  clone.style.boxShadow = 'none';
  clone.style.color = cs.color;
  clone.style.animation = 'none';
  clone.style.transition = 'none';
  return clone;
}
