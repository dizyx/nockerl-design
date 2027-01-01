/**
 * cloneForFlight.ts: builds inert visual copies of a panel row and a session chip for the fork flight.
 * Uses plain `cloneNode(true)` inside an `inert` + `aria-hidden` layer, stripping only `id`, `name`, and
 * `autofocus`, and copying live field values, choices, and scroll positions by walking both trees together.
 */
import type { Rect } from './forkFlight.js';

const STRIP_ATTRS = ['id', 'name', 'autofocus'] as const;

export interface ClonedTree {
  node: HTMLElement;
  /** Applies captured scroll offsets after the clone is attached to the document. */
  applyScroll: () => void;
}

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

function cloneSubtree(root: HTMLElement): ClonedTree {
  const clone = root.cloneNode(true) as HTMLElement;
  const scrolls: [Element, number, number][] = [];

  const sync = (src: Element, dst: Element): void => {
    for (const attr of STRIP_ATTRS) dst.removeAttribute(attr);
    if (src instanceof HTMLTextAreaElement && dst instanceof HTMLTextAreaElement) {
      dst.value = src.value;
    } else if (src instanceof HTMLInputElement && dst instanceof HTMLInputElement) {
      dst.value = src.value;
      dst.checked = src.checked;
    } else if (src instanceof HTMLSelectElement && dst instanceof HTMLSelectElement) {
      dst.selectedIndex = src.selectedIndex;
    }
    if (src.scrollTop !== 0 || src.scrollLeft !== 0) {
      scrolls.push([dst, src.scrollTop, src.scrollLeft]);
    }
    const srcKids = src.children;
    const dstKids = dst.children;
    for (let i = 0; i < srcKids.length && i < dstKids.length; i++) {
      sync(srcKids[i]!, dstKids[i]!);
    }
  };

  sync(root, clone);
  return {
    node: clone,
    applyScroll: () => {
      for (const [el, top, left] of scrolls) {
        el.scrollTop = top;
        el.scrollLeft = left;
      }
    },
  };
}

/** Clones a row's visual box at its fixed starting size with its own ground, border color, and shadow stripped. */
export function cloneRowVisual(boxEl: HTMLElement, rowRect: Rect): ClonedTree {
  const cloned = cloneSubtree(boxEl);
  const s = cloned.node.style;
  s.boxSizing = 'border-box';
  s.width = `${rowRect.width.toFixed(2)}px`;
  s.height = `${rowRect.height.toFixed(2)}px`;
  s.margin = '0';
  s.background = 'transparent';
  s.borderColor = 'transparent';
  s.boxShadow = 'none';
  return cloned;
}

/** Clones a chip's inner body (sign, name, context line) without its pill ground, border, or shadow. */
export function cloneChipContent(chipEl: HTMLElement, innerWidth: number): HTMLElement {
  const body = chipEl.querySelector<HTMLElement>('.nk-cchip__body') ?? chipEl;
  const cs = getComputedStyle(body);
  const { node } = cloneSubtree(body);
  const s = node.style;
  s.boxSizing = 'border-box';
  s.width = `${Math.max(0, innerWidth).toFixed(2)}px`;
  s.minHeight = '0';
  s.margin = '0';
  s.border = '0';
  s.background = 'transparent';
  s.boxShadow = 'none';
  s.color = cs.color;
  return node;
}
