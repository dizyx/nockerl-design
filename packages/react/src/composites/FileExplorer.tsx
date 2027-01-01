/**
 * NockerlFileExplorer is the files of a project with a title and buttons above them, and a sunken box with a few words
 * when there are none. The files themselves are a NockerlTree, and everything about them is in there.
 *
 * It exists for the web only. Swift has the tree alone, and Kotlin has neither.
 */
import type { ReactNode } from 'react';
import { NockerlTree, type NockerlTreeNode } from './Tree.js';
import { NockerlWell } from '../primitives/Well.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { IS_SOLID } from '../onTriangles.js';

export interface NockerlFileExplorerProps {
  /** The words at the top. */
  title?: string | undefined;
  /** Buttons at the top, at the end of the row. */
  actions?: ReactNode;
  /** The files and folders, as in a `NockerlTree`. */
  nodes: NockerlTreeNode[];
  /** What the tree is, for a screen reader. Without it, that is the `title`. */
  ariaLabel?: string | undefined;
  /** The ids of the open folders. */
  expandedIds: Set<string>;
  /** Called with the ids of all open folders when somebody opens or closes one. */
  onToggleExpand?: ((next: Set<string>) => void) | undefined;
  /** The id of the chosen file. */
  selectedId?: string | null | undefined;
  /** Called with the id of a file that somebody clicks, and with its row, so a `NockerlFileViewer` can grow out of it. */
  onSelect?: ((id: string, row: HTMLElement) => void) | undefined;
  /** What stands there without any files. */
  emptyTitle?: string | undefined;
  /** A line below it. */
  emptyMessage?: string | undefined;
  /** A button below that. */
  emptyAction?: ReactNode;
  /** The tree in gray and without its card, as in a `NockerlTree`. */
  quiet?: boolean | undefined;
  /** How high the tree gets, as a length in CSS. Then it scrolls. */
  maxBodyHeight?: string | undefined;
  /** A class for the element around all of it. */
  className?: string | undefined;
}

// The shell is a bordered panel: a CHROME header strip (eyebrow + actions) over the
// scrolling tree body. The tree rows carry their own selection/hover recipes; the
// shell adds only the frame. Depth stays quiet (a panel, not a lifted card).
export const NOCKERL_FILE_EXPLORER_STYLES = `
.nk-fx { ${IS_SOLID} box-sizing: border-box; display: flex; flex-direction: column; min-width: 0; overflow: hidden;
  border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-panel);
  background: var(--color-card-surface1);
  box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight); }
/* header strip: chrome plane, eyebrow voice, actions right */
.nk-fx__head { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); flex: 0 0 auto;
  padding: var(--space-1) var(--space-2) var(--space-1) var(--space-3);
  background: var(--color-chrome-surface);
  border-bottom: var(--space-px) solid var(--color-chrome-hairline); min-height: var(--space-8); }
.nk-fx__title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-chrome-muted); font-weight: var(--font-weight-label); }
.nk-fx__actions { display: inline-flex; align-items: center; gap: var(--space-1); flex: 0 0 auto; }
/* body: the tree scrolls inside the panel */
.nk-fx__body { box-sizing: border-box; flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: thin;
  padding: var(--space-2); max-height: var(--nk-fx-max, none); }
/* the built-in EMPTY state: the packaged recessed well, centered + quiet. Both classes, because
   the well has a padding of its own, and otherwise the sheet that comes last decides. */
.nk-fx__empty.nk-well { box-sizing: border-box; margin: var(--space-3); display: flex; flex-direction: column; align-items: center;
  gap: var(--space-1); padding: var(--space-6) var(--space-4); text-align: center; }
.nk-fx__empty-title { font-size: var(--font-size-14); font-weight: var(--font-weight-label); color: var(--color-on-card); }
.nk-fx__empty-msg { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
.nk-fx__empty-act { margin-top: var(--space-2); }
`;

/**
 * The explorer shell: [eyebrow title · actions] over the scrolling NockerlTree; an
 * empty forest renders the packaged Well with a message of the app + optional action.
 */
export function NockerlFileExplorer({
  title = 'Files',
  actions,
  nodes,
  ariaLabel,
  expandedIds,
  onToggleExpand,
  selectedId,
  onSelect,
  emptyTitle = 'No files',
  emptyMessage = 'Nothing to show here yet.',
  emptyAction,
  quiet,
  maxBodyHeight,
  className,
}: NockerlFileExplorerProps) {
  return (
    <div className={['nk-fx', className].filter(Boolean).join(' ')}>
      <div className="nk-fx__head">
        <span className="nk-fx__title">{title}</span>
        {actions && <span className="nk-fx__actions">{actions}</span>}
      </div>
      <div className="nk-fx__body" style={maxBodyHeight ? ({ ['--nk-fx-max' as string]: maxBodyHeight } as React.CSSProperties) : undefined}>
        {nodes.length > 0 ? (
          <NockerlTree
            nodes={nodes}
            ariaLabel={ariaLabel ?? title}
            selectable="single"
            expandedIds={expandedIds}
            onToggleExpand={onToggleExpand}
            selectedId={selectedId}
            onSelect={onSelect}
            quiet={quiet}
          />
        ) : (
          <NockerlWell layout="area" className="nk-fx__empty">
            <span className="nk-fx__empty-title">{emptyTitle}</span>
            <span className="nk-fx__empty-msg">{emptyMessage}</span>
            {emptyAction && <span className="nk-fx__empty-act">{emptyAction}</span>}
          </NockerlWell>
        )}
      </div>
      <ComponentStyles name="file-explorer" css={NOCKERL_FILE_EXPLORER_STYLES} />
    </div>
  );
}

// CONTAINER, a thin shell: `actions` + `emptyAction` are open slots; the forest is
// DATA passed through to the composed NockerlTree; the empty state composes the
// packaged NockerlWell. The shell owns NO raw controls (header actions arrive composed
// from the host). No owns.
export const compose = {
  slots: { actions: { accepts: '*', required: false }, emptyAction: { accepts: '*', required: false } },
} satisfies ComposeContract;

export default NockerlFileExplorer;
