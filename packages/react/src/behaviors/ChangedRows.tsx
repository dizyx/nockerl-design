/**
 * ChangedRows is a row for each file that has changed: its sign, its name, its folder, and how many lines are new and gone in it. A new row unfolds, one that
 * gets another place slides there, and one that is gone folds up. It is an inner part of NockerlChanges, and it is not published.
 */
import { memo, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { fileSaid, type NockerlChangedFile } from '../changes.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { stemAndEnding } from '../fileName.js';
import { FileSign } from '../primitives/FileSign.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { LineCounts } from '../primitives/LineCounts.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { useRow, useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { UNDER_THE_MOUSE } from '../underTheMouse.js';
import { unseen, unseenSaid } from '../unseen.js';

export const CHANGED_ROWS_STYLES = `
.nk-chr { margin: 0; padding: 0; list-style: none; }
/* A browser draws only what one sees, and there can be hundreds. */
.nk-chr__place { content-visibility: auto; contain-intrinsic-block-size: auto calc(var(--space-12) - var(--space-0-5)); }
/* One that comes later unfolds from nothing, and a browser that has not seen it yet would keep the room for all of it free. */
.nk-chr__place--late { content-visibility: visible; }
.nk-chr__place > div { display: flow-root; }
.nk-chr__row { box-sizing: border-box; display: flex; align-items: center; gap: calc(var(--space-2) + var(--space-0-5)); width: 100%; min-height: calc(var(--space-12) - var(--space-0-5)); margin: 0; padding: 0 calc(var(--space-1) + var(--space-0-5)); border: 0; border-radius: var(--radius-control);
  background: transparent; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; text-align: start; text-transform: none; cursor: pointer; -webkit-tap-highlight-color: transparent;
  transition: background-color .12s, transform .12s var(--motion-easing-standard); }
@media (pointer: coarse) { .nk-chr__row { min-height: var(--space-12); } }
@media (hover: hover) { .nk-chr__row:not([aria-disabled="true"]):hover { background: ${UNDER_THE_MOUSE}; } }
.nk-chr__row:not([aria-disabled="true"]):active { background: ${UNDER_THE_MOUSE}; transform: scale(.992); }
.nk-chr__row[aria-disabled="true"] { cursor: default; }
.nk-chr__row[aria-current] { box-shadow: inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-accent-primary) 45%, transparent); }
.nk-chr__row:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-chr__sign { flex: 0 0 auto; box-sizing: border-box; width: var(--icon-lg); height: var(--icon-lg); padding: var(--space-px); color: var(--color-on-card-muted); transition: color .25s var(--motion-easing-standard); }
.nk-chr__says { flex: 1 1 auto; min-width: 0; }
/* The name is cut in front of its ending, and a folder in front of its last part. */
.nk-chr__name, .nk-chr__below { display: flex; white-space: pre; }
.nk-chr__name { transition: color .25s var(--motion-easing-standard); }
.nk-chr__name > :first-child, .nk-chr__below > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-chr__below { color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
.nk-chr__below > span:first-child { flex: 0 9999 auto; }
.nk-chr__below > svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--font-line-height-16); margin-inline-start: var(--space-1); }
.nk-chr__row--writes :is(.nk-chr__name, .nk-chr__sign) { color: var(--color-accent-primary); }
.nk-chr__row--gone .nk-chr__name { color: var(--color-on-card-muted); }
.nk-chr__row--gone .nk-chr__name > span { text-decoration: line-through; }
/* Its place is always there, so the numbers of all rows stand below each other. */
.nk-chr__ring { flex: 0 0 var(--icon-sm); display: grid; place-items: center; height: var(--icon-sm); }
@media (prefers-reduced-motion: reduce) { .nk-chr__row, .nk-chr__sign, .nk-chr__name { transition: none; } }
`;

/** Lucide: arrow-right */
const LEADS_TO = 'M5 12h14M12 5l7 7-7 7';

export interface ChangedRowsProps {
  /** What a screen reader calls the list. */
  label: string;
  files: readonly (NockerlChangedFile & { id: string })[];
  /** The one that is open beside the list. */
  open: string | undefined;
  /** The one that Tab leads to. */
  stop: string | undefined;
  onOpen: (id: string, from: HTMLElement) => void;
}

interface PlaceProps {
  file: NockerlChangedFile & { id: string };
  comes: boolean;
  goes: boolean;
  isOpen: boolean;
  isStop: boolean;
  calls: RefObject<ChangedRowsProps['onOpen']>;
  onDone: (id: string) => void;
}

/** The folder of a file, or where the file was before. Its last part stays when there is no room for all of it. */
function Below({ path, moves }: { path: string; moves: boolean }) {
  const at = path.lastIndexOf('/');
  return (
    <span className="nk-chr__below">
      <span>{unseen(path.slice(0, Math.max(0, at)))}</span>
      <span>{unseen(path.slice(Math.max(0, at)))}</span>
      {moves && <NockerlIcon path={LEADS_TO} strokeWidth={1.5} />}
    </span>
  );
}

const FIELDS = ['id', 'path', 'from', 'added', 'removed', 'state', 'isWriting'] as const;

/** One row. As long as nothing about its file has changed, it is not drawn again, also when the app has asked its server and has all of them anew. */
const Place = memo(
  function Place({ file, comes, goes, isOpen, isStop, calls, onDone }: PlaceProps) {
    const { id, path, from, added, removed, state = 'changed', isWriting = false } = file;
    const isLocked = isWriting && !((added ?? 0) > 0 || (removed ?? 0) > 0);
    const { row, box, there } = useRow({ id, comes, goes, onDone });
    const name = path.slice(path.lastIndexOf('/') + 1);
    const folder = path.slice(0, Math.max(0, path.length - name.length - 1));
    const [stem, ending] = stemAndEnding(name);
    return (
      <li ref={row} className={comes ? 'nk-chr__place nk-chr__place--late' : 'nk-chr__place'} inert={goes}>
        {there && (
          <div ref={box}>
            <button
              type="button"
              className={['nk-chr__row', `nk-chr__row--${state}`, isWriting && 'nk-chr__row--writes'].filter(Boolean).join(' ')}
              data-id={id}
              aria-label={unseenSaid(fileSaid(file))}
              aria-current={isOpen || undefined}
              aria-disabled={isLocked || undefined}
              tabIndex={isStop ? 0 : -1}
              onClick={(event) => {
                if (!isLocked) calls.current(id, event.currentTarget);
              }}
            >
              <FileSign path={path} className="nk-chr__sign" />
              <span className="nk-chr__says">
                <span className="nk-chr__name">
                  <span>{unseen(stem)}</span>
                  <span>{ending}</span>
                </span>
                {(from ?? folder) && <Below path={from ?? folder} moves={from !== undefined} />}
              </span>
              <LineCounts added={added} removed={removed} isSaid />
              <span className="nk-chr__ring">{isWriting && <NockerlSpinner size="xs" aria-hidden="true" />}</span>
            </button>
          </div>
        )}
      </li>
    );
  },
  (one, other) => FIELDS.every((name) => one.file[name] === other.file[name]) && (['goes', 'isOpen', 'isStop'] as const).every((name) => one[name] === other[name]),
);

export function ChangedRows({ label, files, open, stop, onOpen }: ChangedRowsProps) {
  const [rows, onDone] = useRows(files);
  const calls = useRef(onOpen);
  useLayoutEffect(() => void (calls.current = onOpen));
  const list = useRef<HTMLUListElement>(null);
  return (
    <>
      <Slides order={JSON.stringify(rows.map(({ item, comes }) => [item.id, comes]))} list={list}>
        <ul ref={list} className="nk-chr" aria-label={label}>
          {rows.map(({ item, comes, goes }) => (
            <Place key={`${comes} ${item.id}`} file={item} comes={comes} goes={goes} isOpen={item.id === open} isStop={item.id === stop} calls={calls} onDone={onDone} />
          ))}
        </ul>
      </Slides>
      <ComponentStyles name="changed-rows" css={CHANGED_ROWS_STYLES} />
    </>
  );
}

/** CONTAINER of its own rows. OWNS button: a row is as wide as the list, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default ChangedRows;
