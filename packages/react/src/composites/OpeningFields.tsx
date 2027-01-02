/**
 * NockerlOpeningFields is a row of fields, and each one opens something below itself. A field says in a word what is set there, like the model, and what
 * one can choose stands behind it. So a page shows everything at once and is still short. One of them is open at a time.
 *
 * The app says what stands in the open one, and it opens and closes them.
 */
import { forwardRef, Fragment, useId } from 'react';
import type { CSSProperties, HTMLAttributes, ReactElement, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { flatTile } from '../flatTile.js';
import { useOpensBelow } from '../opensBelow.js';
import { NockerlIcon } from '../primitives/Icon.js';

export interface NockerlOpeningField {
  /** Names the field. */
  id: string;
  /** What it is, like "Model". One reads it as long as there is no `value`, and a screen reader always says it. */
  label: string;
  /** What is set there now, like "Opus 5.6". */
  value?: string | undefined;
  /** A sign before the words. A logo keeps its own colors, as an `<svg>` that has some or as an `<img>`. */
  icon?: ReactElement | undefined;
  /** What stands below the field while it is open. */
  content: ReactNode;
}

export interface NockerlOpeningFieldsProps extends HTMLAttributes<HTMLDivElement> {
  /** The fields, in this order. They stand beside each other, and below each other where there is little room. */
  fields: NockerlOpeningField[];
  /** The `id` of the open one, or `null`. */
  open: string | null;
  /** Called with the `id` of the field that somebody opens, and with `null` when somebody closes the open one. */
  onOpenChange: (id: string | null) => void;
}

/** With less room than this, a field has only half a word. Then they stand below each other. */
const LEAST = 140;

export const NOCKERL_OPENING_FIELDS_STYLES = `
.nk-of { display: flow-root; }
/* Never more columns than fields. Whatever is open reaches over all of them, and stands right below the row of its field. */
.nk-of__grid { --nk-of-each: calc((100% + var(--space-2)) / var(--nk-of-count) - var(--space-2)); display: grid; grid-auto-flow: row dense; column-gap: var(--space-2);
  grid-template-columns: repeat(auto-fill, minmax(min(100%, max(${LEAST}px, var(--nk-of-each))), 1fr)); margin-top: calc(-1 * var(--space-2)); }
${flatTile('nk-of__field')}
.nk-of__field { display: flex; align-items: center; gap: var(--space-2); width: 100%; min-width: 0; height: var(--size-min-touch); margin: var(--space-2) 0 0; padding: 0 var(--space-3);
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-of__field > :is(svg, img) { flex: none; width: var(--icon-md); height: var(--icon-md); object-fit: contain; }
.nk-of__field > svg { stroke-width: 1.8; color: var(--color-on-chrome-muted); }
.nk-of__field > svg:last-child { transition: transform var(--motion-duration-base); }
.nk-of__words { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-of__field[aria-expanded="true"] { border-color: var(--color-accent-primary); color: var(--color-accent-primary); }
.nk-of__field[aria-expanded="true"] > svg:last-child { transform: rotate(180deg); }

.nk-of__below { grid-column: 1 / -1; min-width: 0; }
.nk-of__in { box-sizing: border-box; display: flow-root; padding-top: calc(var(--space-3) + var(--space-0-5)); }
@media (prefers-reduced-motion: reduce) { .nk-of__field > svg:last-child { transition: none; } }
`;

export const NockerlOpeningFields = forwardRef<HTMLDivElement, NockerlOpeningFieldsProps>(function NockerlOpeningFields({ fields, open, onOpenChange, className, ...rest }, ref) {
  const name = useId();
  const now = fields.some(({ id }) => id === open) ? open : null;
  const { grid, isThere } = useOpensBelow<HTMLDivElement>(now);
  return (
    <div {...rest} ref={ref} className={className ? `nk-of ${className}` : 'nk-of'}>
      <div ref={grid} className="nk-of__grid" style={{ '--nk-of-count': fields.length } as CSSProperties}>
        {fields.map(({ id, label, value, icon, content }) => (
          <Fragment key={id}>
            <button
              type="button"
              className="nk-of__field"
              aria-label={value === undefined ? undefined : `${label}, ${value}`}
              aria-expanded={id === now}
              aria-controls={isThere(id) ? `${name}-${id}` : undefined}
              onClick={() => onOpenChange(id === now ? null : id)}
            >
              {icon}
              <span className="nk-of__words">{value ?? label}</span>
              <NockerlIcon name="chevronDown" />
            </button>
            {isThere(id) && (
              <div id={`${name}-${id}`} data-below={id} className="nk-of__below" role="group" aria-label={label} inert={id !== now}>
                <div className="nk-of__in">{content}</div>
              </div>
            )}
          </Fragment>
        ))}
      </div>
      <ComponentStyles name="opening-fields" css={NOCKERL_OPENING_FIELDS_STYLES} />
    </div>
  );
});

/** CONTAINER: what stands in an open field is up to the app. OWNS button: a field is as wide as its place, and says that it opens something. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlOpeningFields;
