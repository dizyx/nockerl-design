/**
 * What is open above the page, the last one on top. Here is what all of these parts have to agree on:
 *
 *   - Escape closes one of them, and nothing else happens with that key.
 *   - Behind a dialog, the rest of the page is asleep: no click, no Tab, no focus, and a screen reader does not find it.
 *     The browser's own `<dialog>` does that too, but it puts the toasts to sleep as well.
 *   - That goes for what the app writes into the page a moment later, too, and the dialog keeps the focus.
 *   - The page holds still.
 *   - The toasts lie above all of them.
 */
import { ANNOUNCEMENTS } from './announce.js';
import { endsAWord } from './composing.js';

export interface Layer {
  element: HTMLElement;
  /** What Escape does when the focus is nowhere, or on the button. With the focus inside, the layer hears the key by itself. */
  close: () => void;
  /** A dialog takes the place of the page. Behind a list, a menu or a popover, the page only holds still. */
  isDialog: boolean;
  /** What a list, a menu or a popover belongs to. It may keep the focus. */
  button?: HTMLElement | null | undefined;
}

const layers: Layer[] = [];
let toasts: HTMLElement | undefined;

/** Puts a layer on top of the others. What it returns takes it away again. */
export function lift(layer: Layer): () => void {
  hearEscape();
  hearFocus();
  layers.push(layer);
  raiseToasts();
  settle();
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    settle();
  };
}

/** Whether anything lies above the page. */
export const hasLayers = (): boolean => layers.length > 0;

/**
 * Whether something lies above the page: a dialog, a drawer, a photo, a list or a menu. A shortcut of the app asks this
 * first, so that it does nothing while the page behind them sleeps. The window hears its keys anyway, as it does with a
 * dialog of the browser.
 */
export const nockerlIsCovered = (): boolean => hasLayers();

/** Keeps the layer with the toasts above all the others, and awake. */
export function keepOnTop(element: HTMLElement): () => void {
  toasts = element;
  settle();
  return () => {
    toasts = undefined;
    settle();
  };
}

/** The browser puts on top what was shown last. A countdown goes on meanwhile, because nothing is drawn in between. */
function raiseToasts(): void {
  if (!toasts || !('showPopover' in toasts)) return;
  const focused = document.activeElement;
  toasts.hidePopover();
  toasts.showPopover();
  if (focused instanceof HTMLElement && toasts.contains(focused)) focused.focus({ preventScroll: true });
}

// ── The page behind it ──

const asleep = new Set<Element>();

/** Everything below `parent`, apart from these and what leads to them. `into` gets every element on the way down. */
function without(awake: Element[], parent: Element, into: Element[]): Element[] {
  into.push(parent);
  return [...parent.children].flatMap((child) => {
    if (awake.includes(child)) return [];
    return awake.some((one) => child.contains(one)) ? without(awake, child, into) : [child];
  });
}

function sleep(elements: Element[]): void {
  const still = new Set(elements);
  for (const one of asleep) {
    if (still.has(one)) continue;
    one.removeAttribute('inert');
    asleep.delete(one);
  }
  for (const one of elements) {
    if (one.hasAttribute('inert')) continue; // it is ours already, or the app did it and has its reasons
    one.setAttribute('inert', '');
    asleep.add(one);
  }
}

/**
 * The part of the page that goes to sleep: the child of <body> in which the layer is written, usually the whole app. What
 * else stands in the <body> belongs to others and stays awake, like the small button of a password manager that offers
 * a password for a field in this dialog. When the layer itself stands in the <body>, nobody can tell them apart.
 */
function appOf(layer: HTMLElement): Element {
  const app = [...document.body.children].find((one) => one.contains(layer));
  return app && app !== layer ? app : document.body;
}

/** The dialog on top, if there is one. */
const topDialog = (): Layer | undefined => layers.filter((one) => one.isDialog).at(-1);

/** What may be used while the dialog is open: the layers from it on, the place for announcements, the toasts. */
function awakeNow(dialog: Layer): Element[] {
  // What has opened since then may be used, too. "Copied" has to be read out in a dialog as well, and somebody has to be
  // able to close a toast.
  const others = [document.getElementById(ANNOUNCEMENTS), toasts].filter((one): one is HTMLElement => !!one);
  return [...layers.slice(layers.indexOf(dialog)).map((one) => one.element), ...others];
}

/** Looks for new children in the elements on the way down to the layer. One for the whole module, made when it is needed. */
let watcher: MutationObserver | undefined;

function settle(): void {
  watcher?.disconnect();
  const dialog = topDialog();
  const awake = dialog ? awakeNow(dialog) : [];
  const into: Element[] = [];
  sleep(dialog ? without(awake, appOf(dialog.element), into) : []);
  // What arrives in one of these is awake until the next moment. Never the <body>: what comes there belongs to somebody
  // else, like a menu of another library, and stays awake.
  const watch = (watcher ??= new MutationObserver(settle));
  for (const one of into) if (one !== document.body) watch.observe(one, { childList: true });
  holdStill(layers.length > 0);
}

/** How many `awake(run)` are under way: the app may put the focus on the page on purpose meanwhile. */
let awakeRuns = 0;

/**
 * Runs something of the app that may close a layer, like its `onDismiss`. The page is awake meanwhile, so the app can
 * put the focus somewhere there. When the layer is still open afterwards, the page goes back to sleep.
 */
export function awake(run: () => void): void {
  awakeRuns++;
  sleep([]);
  try {
    run();
  } finally {
    // React takes the layer away in a microtask of its own, and that one comes first.
    queueMicrotask(() => {
      awakeRuns--;
      settle();
    });
  }
}

// ── The focus stays in the dialog ──

let hearsFocus = false;

function hearFocus(): void {
  if (hearsFocus) return;
  hearsFocus = true;
  document.addEventListener('focusin', keepFocus, true);
}

/**
 * An element that has just arrived in the page can take the focus itself, like a field with `autoFocus`, in the same
 * moment in which it arrives. The observer puts it to sleep only a moment later, so the focus goes back to where it was.
 */
function keepFocus(e: FocusEvent): void {
  if (awakeRuns > 0) return;
  const dialog = topDialog();
  if (!dialog) return;
  const app = appOf(dialog.element);
  const got = e.target;
  if (app === document.body || !(got instanceof Element) || !app.contains(got)) return;
  const awake = awakeNow(dialog);
  if (awake.some((one) => one.contains(got))) return;
  const back = e.relatedTarget;
  // Where it was may be gone. Then it stays where it is, and the newcomer is asleep a moment later.
  if (back instanceof HTMLElement && awake.some((one) => one.contains(back))) back.focus({ preventScroll: true });
}

let letGo: (() => void) | undefined;

function holdStill(still: boolean): void {
  if (still === !!letGo) return;
  if (letGo) {
    letGo();
    letGo = undefined;
    return;
  }
  const root = document.documentElement;
  // The window scrolls as the <html> says, or as the <body> says when the <html> says nothing.
  const scrolls = getComputedStyle(root).overflowY === 'visible' ? document.body : root;
  const before = [scrolls.style.overflow, root.style.scrollbarGutter] as const;
  // The scroll bar goes away and its room stays, or the whole page would move to the side.
  if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
  scrolls.style.overflow = 'hidden';
  letGo = () => {
    [scrolls.style.overflow, root.style.scrollbarGutter] = before;
  };
}

// ── Escape ──

let hears = false;
/** An Escape that has done its work and is still held down. */
let held = false;

function hearEscape(): void {
  if (hears) return;
  hears = true;
  window.addEventListener('keydown', onEscape, true);
}

/** The first place that a key reaches, before the page and every other library. */
function onEscape(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || endsAWord(e)) return;
  if (!e.repeat) held = false;
  else if (held) return spend(e);
  const top = layers.at(-1);
  if (!top) return;
  const at = e.target as Node;
  if (toasts?.contains(at)) held = true; // it closes this one by itself
  else if (top.element.contains(at)) {
    held = true;
    // Whoever has the focus inside comes first, and then the layer. On its way there, nobody outside gets to know the
    // key. Radix listens on the document, and would close the dialog around our layer.
    const own = Object.getOwnPropertyDescriptor(e, 'key'); // a real browser has it on the prototype
    Object.defineProperty(e, 'key', { configurable: true, value: 'Unidentified' });
    const back = (): unknown => (own ? Object.defineProperty(e, 'key', own) : Reflect.deleteProperty(e, 'key'));
    top.element.addEventListener('keydown', back, { capture: true, once: true });
  } else if (at === document.body || at === document.documentElement || top.button?.contains(at)) {
    held = true;
    spend(e);
    awake(top.close);
  }
  // With the focus anywhere else, it belongs to somebody else.
}

/** Whether somebody has pressed Escape just now, for whoever hears it here. One that is still held down was meant for something else. */
export const isEscape = (e: KeyboardEvent): boolean => e.key === 'Escape' && !e.repeat && !e.defaultPrevented && !endsAWord(e);

/** An Escape that has closed something without a layer. Nobody else hears it, and nobody hears it again while it is still held down. */
export function spendEscape(e: Pick<Event, 'preventDefault' | 'stopPropagation'>): void {
  hearEscape();
  held = true;
  spend(e);
}

/** For everybody further out, this key has done its work. */
export function spend(e: Pick<Event, 'preventDefault' | 'stopPropagation'>): void {
  e.preventDefault();
  e.stopPropagation();
}
