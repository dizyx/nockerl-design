/**
 * NockerlPane is a card beside a page, with a few pages of its own: the tasks of a project, and its files. A word at its top leads to each of them, and the
 * open one is large. It is as wide as the place that it stands in, as high as what is in it, and scrolls when that is more than there is room for.
 *
 * NockerlProjectPage has one already. In a window without room for it, the same thing comes from below there.
 */
import { useId, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { PaneHead, wordId } from '../behaviors/PaneHead.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlSurface } from '../primitives/Surface.js';
import type { NockerlTool } from '../sessions.js';
import { wantsLessMotion } from '../spring.js';

export interface NockerlPaneProps {
  /** Its pages, each with a word at the top. These are the `tools` of a `NockerlSessionChipsBar`, so that both show the same ones. */
  pages: readonly NockerlTool[];
  /** The `id` of the open one. */
  open: string;
  /** Somebody goes to another one, with its `id`. */
  onOpen?: ((id: string) => void) | undefined;
  /** Somebody puts it away, with the x. Without this, there is none. */
  onDismiss?: (() => void) | undefined;
  /** Something of the open page is open itself, like one task. This word stands in place of all others then, and leads back: "Tasks". */
  back?: string | undefined;
  /** A click on that word. */
  onBack?: (() => void) | undefined;
  /** More buttons in front of the x, like a plus. */
  actions?: ReactNode;
  /** The page for an `id`. */
  children: (id: string) => ReactNode;
  /** A class for the card. */
  className?: string | undefined;
  /** Its style, like how wide it is. */
  style?: CSSProperties | undefined;
}

export const NOCKERL_PANE_STYLES = `
.nk-pane.nk-surface { box-sizing: border-box; display: flex; flex-direction: column; width: 100%; max-height: 100%; min-height: 0; padding-inline: var(--space-3); overflow: hidden; background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); color: var(--color-on-card); }
/* It reaches to both edges of the card, and has the room at its sides inside. What lights up beside a row lies in there, so nothing is cut off, and nothing can be moved sideways. */
.nk-pane__body { box-sizing: border-box; flex: 0 1 auto; min-height: 0; margin-inline: calc(-1 * var(--space-3)); padding: 0 var(--space-3) var(--space-3); overflow-y: auto; overscroll-behavior: contain; }
`;

const LONG = 240;

export function NockerlPane({ pages, open, onOpen, onDismiss, back, onBack, actions, children, className, style }: NockerlPaneProps) {
  const bodyId = useId();
  const card = useRef<HTMLElement>(null);
  const before = useRef<{ what: string; height: number }>(undefined);
  const what = `${open}/${back ?? ''}`;
  useLayoutEffect(() => {
    const one = card.current!;
    const height = one.offsetHeight;
    // Another page is often higher or lower. The lower edge goes there, and does not jump.
    if (before.current && before.current.what !== what && before.current.height !== height && !wantsLessMotion())
      one.animate([{ height: `${before.current.height}px` }, { height: `${height}px` }], { duration: LONG, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    before.current = { what, height };
  });
  return (
    <NockerlSurface as="aside" level={2} ref={card} className={['nk-pane', className].filter(Boolean).join(' ')} style={style} aria-label={pages.map(({ label }) => label).join(', ')}>
      <PaneHead {...{ pages, open, onOpen, bodyId, back, onBack, actions, onDismiss }} />
      <div className="nk-pane__body" id={bodyId} {...(pages.length > 1 && back === undefined && { role: 'tabpanel', 'aria-labelledby': wordId(bodyId, open) })}>
        {children(open)}
      </div>
      <ComponentStyles name="pane" css={NOCKERL_PANE_STYLES} />
    </NockerlSurface>
  );
}

/** CONTAINER of the pages of an app, and of its buttons in the head. */
export const compose = { slots: { default: { accepts: '*' }, actions: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlPane;
