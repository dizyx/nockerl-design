/**
 * NockerlSystemLine is a short line between the messages of a conversation, about the conversation itself:
 * "Context compacted", "Context cleared". It is quiet and gray, because nothing is wrong and nobody has to
 * do anything. Amber would say that something waits for an answer.
 *
 * Like a message, it brings its space along, 16 above it. So put it into the same list, which leaves
 * nothing free between its items.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export interface NockerlSystemLineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What happened, in normal words. */
  text: string;
  /** A small sign in front of the text, an svg. */
  icon?: ReactNode;
}

export const NOCKERL_SYSTEM_LINE_STYLES = `
.nk-sys { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-3); padding-top: var(--space-4); color: var(--color-on-canvas-muted);
  font: var(--type-body-small-font-weight) var(--type-body-small-font-size)/var(--type-body-small-line-height) var(--type-body-small-font-family); }
.nk-sys::before, .nk-sys::after { content: ""; flex: 1 0 var(--space-4); height: var(--space-px); background: color-mix(in srgb, currentColor 35%, transparent); }
.nk-sys__words { min-width: 0; overflow-wrap: anywhere; text-align: center; text-wrap: balance; }
/* As high as a line of text, so that the sign stays beside the first one when the words break. */
.nk-sys__sign { display: inline-flex; align-items: center; height: var(--type-body-small-line-height); margin-right: 7px; vertical-align: top; }
.nk-sys__sign svg { display: block; width: 13px; height: 13px; }
`;

/**
 * A line from the system.
 *
 * @example
 * <NockerlSystemLine text="Context compacted" icon={<CompactIcon />} />
 */
export const NockerlSystemLine = forwardRef<HTMLDivElement, NockerlSystemLineProps>(function NockerlSystemLine(
  { text, icon, className, ...rest },
  ref,
) {
  return (
    <div {...rest} ref={ref} className={['nk-sys', className].filter(Boolean).join(' ')}>
      <span className="nk-sys__words">
        {icon && (
          <span className="nk-sys__sign" aria-hidden="true">
            {icon}
          </span>
        )}
        {text}
      </span>
      <ComponentStyles name="system-line" css={NOCKERL_SYSTEM_LINE_STYLES} />
    </div>
  );
});

/** LEAF: a few words between two lines. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlSystemLine;
