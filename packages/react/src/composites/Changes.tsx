/**
 * NockerlChanges is what has changed in the files of a project: how many files and lines, a mountain for each of them, and below that a row for each, the newest
 * first. The file that is being written right now is the cyan peak. A tap on a row opens the file.
 *
 * It has no card, because it stands in a `NockerlPane` or in a sheet, above a quiet `NockerlTree` with all the files.
 */
import { forwardRef, useMemo, useRef, useState } from 'react';
import type { HTMLAttributes, KeyboardEvent } from 'react';
import { ChangedRows } from '../behaviors/ChangedRows.js';
import { useHoldsStill } from '../behaviors/useHoldsStill.js';
import { idOf, sumOf, type NockerlChangedFile } from '../changes.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { ChangedMountains } from '../primitives/ChangedMountains.js';
import { LineCounts } from '../primitives/LineCounts.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { useUnfolds } from '../unfolds.js';

export type { NockerlChangedFile } from '../changes.js';

export const NOCKERL_CHANGES_STYLES = `
/* What lights up under a mouse is a little wider than the words, so everything else stands as far from the edge as they do. */
.nk-chg { --nk-chg-side: calc(var(--space-1) + var(--space-0-5)); min-width: 0; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); text-align: start; }
.nk-chg > div { display: flow-root; }
.nk-chg__sum { box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-2); margin: 0; padding: var(--space-1) var(--nk-chg-side) var(--space-2); color: var(--color-on-card-muted); }
.nk-chg__sum > strong { color: var(--color-on-card); font: var(--font-weight-extralight) var(--font-size-40)/var(--font-line-height-44) var(--font-family-sans); }
.nk-chg__sum > .nk-lc { margin-inline-start: auto; }
.nk-chg__line { margin: 0 var(--nk-chg-side) calc(var(--space-2) + var(--space-0-5)); }
/* It begins where the names begin. */
.nk-chg__more { box-sizing: border-box; padding: var(--space-2) var(--nk-chg-side) var(--space-1) calc(var(--nk-chg-side) + var(--icon-lg) + var(--space-2) + var(--space-0-5)); }
.nk-chg .nk-chg__more .nk-more { margin-bottom: 0; color: var(--color-on-card-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-chg .nk-chg__more .nk-more svg { width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
`;

export interface NockerlChangesProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The files, the newest first. Without any, there is nothing at all. */
  files: readonly NockerlChangedFile[];
  /** The file that is open beside the list: its `id`, or its `path` when it has none. Its row has a thin cyan edge. */
  open?: string | undefined;
  /** Called on a tap on a file, with its `id`, or its `path` when it has none, and with its row, so a `NockerlFileViewer` can grow out of it. */
  onOpen: (id: string, from: HTMLElement) => void;
}

/** So many files have a row at first. */
const MOST = 8;

/**
 * What has changed in the files of a project.
 *
 * @example
 * <NockerlChanges files={[{ path: 'src/line.ts', added: 124, removed: 31, isWriting: true }]} open={open} onOpen={show} />
 */
export const NockerlChanges = forwardRef<HTMLDivElement, NockerlChangesProps>(function NockerlChanges({ files, open, onOpen, className, onKeyDown, ...rest }, ref) {
  // The first file unfolds all of it, and after the last one it folds up. Until then one still sees what was there.
  const [last, setLast] = useState(files);
  if (files.length > 0 && files !== last) setLast(files);
  const { there, box } = useUnfolds<HTMLDivElement>(files.length > 0);

  const list = useRef<HTMLDivElement>(null);
  const all = useMemo(() => last.map((file) => ({ ...file, id: idOf(file) })), [last]);
  const rows = useHoldsStill(all, list);
  const [first, more] = useMemo(() => [rows.slice(0, MOST), rows.slice(MOST)], [rows]);
  const [isAll, setAll] = useState(false);
  const others = useUnfolds<HTMLDivElement>(isAll, { can: more.length > 0, button: (one) => one.nextElementSibling });

  // One of the rows is a stop for Tab, and the arrow keys go on from there.
  const [at, setAt] = useState<string>();
  const seen = isAll ? rows : first;
  const stop = [at, open].find((id) => seen.some((file) => file.id === id)) ?? seen[0]?.id;
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    const buttons = [...list.current!.querySelectorAll<HTMLElement>('.nk-chr__row')].filter((row) => !row.closest('[inert]'));
    const now = buttons.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (event.defaultPrevented || now < 0 || to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, to))]!.focus();
  };

  if (!there) return null;
  const { files: count, added, removed } = sumOf(last);
  const its = { open, stop, onOpen };
  return (
    <div {...rest} ref={ref} className={['nk-chg', className].filter(Boolean).join(' ')} onKeyDown={onKey}>
      <div ref={box} inert={files.length === 0}>
        <p className="nk-chg__sum">
          <strong>{count.toLocaleString('en')}</strong> {count === 1 ? 'file changed' : 'files changed'}
          <LineCounts added={added} removed={removed} />
        </p>
        <div className="nk-chg__line">
          <ChangedMountains files={last} />
        </div>
        <div ref={list} onFocus={(event) => setAt((event.target as HTMLElement).dataset.id ?? at)}>
          <ChangedRows {...its} label="Changed files" files={first} />
          {others.there && more.length > 0 && (
            <div ref={others.box} inert={!isAll} style={{ display: 'flow-root' }}>
              <ChangedRows {...its} label="More changed files" files={more} />
            </div>
          )}
          {more.length > 0 && (
            <div className="nk-chg__more">
              <MoreButton words={isAll ? 'Less' : `All ${rows.length.toLocaleString('en')} files`} label={isAll ? 'Fewer files' : undefined} open={isAll} onClick={() => setAll(!isAll)} />
            </div>
          )}
        </div>
      </div>
      <ComponentStyles name="changes" css={NOCKERL_CHANGES_STYLES} />
    </div>
  );
});

/** CONTAINER of its own rows. Nobody puts anything else into it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlChanges;
