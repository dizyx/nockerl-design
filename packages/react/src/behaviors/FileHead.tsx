/**
 * FileHead is the head of the window for a file: its name, its folder, and what one can do with it. With little room, a cyan arrow leads back, and a finger
 * can pull the window down there. It is an inner part of NockerlFileViewer, and it is not published.
 */
import type { DOMAttributes } from 'react';
import type { Sum } from '../changes.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { FileView } from '../file.js';
import { stemAndEnding } from '../fileName.js';
import { IF_WIDE } from '../fileWindow.js';
import { NockerlBadge } from '../primitives/Badge.js';
import { FileSign } from '../primitives/FileSign.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { LineCounts } from '../primitives/LineCounts.js';
import { NockerlSegmentedControl } from '../primitives/SegmentedControl.js';
import { unseen } from '../unseen.js';

export interface FileHeadProps {
  path: string;
  /** In place of the folder: how large a picture is. */
  facts?: string | undefined;
  /** What stands behind that: how many lines have changed, or that all of it is new. */
  counts?: Pick<Sum, 'added' | 'removed'> | undefined;
  isNew: boolean;
  isWide: boolean;
  /** Whether a line stands below it. */
  hasLine: boolean;
  /** What one can choose from, and which of them is shown. */
  views: readonly FileView[];
  view: FileView | undefined;
  onView: (view: FileView) => void;
  /** Copies the text of the file. Without a text there is no button for it. */
  onCopy?: (() => Promise<void>) | undefined;
  onClose: () => void;
  /** What a finger does here. */
  hands: DOMAttributes<HTMLElement>;
}

export const FILE_HEAD_STYLES = `
/* It lies above the page, and its line does, too. */
.nk-fv__head { box-sizing: border-box; position: absolute; z-index: 1; inset: 0 0 auto; display: flex; align-items: center; gap: var(--space-1); height: calc(var(--space-16) + var(--space-1)); padding: var(--space-2) var(--space-4) 0 var(--space-1); touch-action: none; }
.nk-fv__head::after { content: ""; position: absolute; inset: auto 0 0; height: var(--space-px); background: var(--color-alt-hairline); opacity: 0; pointer-events: none; transition: opacity .17s var(--motion-easing-standard); }
.nk-fv__head[data-line]::after { opacity: 1; }
.nk-fv__names { flex: 1 1 0; min-width: 0; }
.nk-fv__name { display: flex; font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); white-space: pre; }
.nk-fv__stem { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* A folder is cut at its beginning, because its end says more. So the line runs from the right, and the words in it as always. */
.nk-fv__below { display: flex; align-items: center; gap: calc(var(--space-2) + var(--space-0-5)); }
.nk-fv__folder { direction: rtl; flex: 0 1 auto; min-width: 0; overflow: hidden; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); text-align: left; text-overflow: ellipsis; white-space: pre; }
.nk-fv__folder > bdi { direction: ltr; }
/* A long folder ends before the numbers, and the words to choose from stand a little away from them. */
.nk-fv__below > .nk-lc { margin-inline-end: var(--space-2); }
.nk-ico.nk-fv__button { color: var(--color-on-card-muted); }
.nk-ico.nk-fv__button svg { width: 22px; height: 22px; }
.nk-ico.nk-fv__back { color: var(--color-accent-primary); }

.nk-fv__sign { flex: 0 0 auto; width: var(--icon-xl); height: var(--icon-xl); color: var(--color-on-card-muted); }
/* The button has the color of what it stands in. */
.nk-fv__copy { flex: 0 0 auto; margin: 0 calc(-1 * var(--space-2)) 0 var(--space-2); color: var(--color-on-card-muted); }
${IF_WIDE} {
  /* The line lies on the first pixel of the page, and is as dark as what stands there. */
  .nk-fv__head { gap: var(--space-3); height: calc(var(--space-16) + var(--space-2) + var(--space-px)); padding: 0 var(--space-4) var(--space-px) var(--space-6); touch-action: auto; }
  .nk-fv__head::after { background: var(--color-card-hairline); }
  .nk-fv__names { display: flex; align-items: baseline; gap: var(--space-3); }
  .nk-fv__name { flex: 0 1 auto; min-width: 0; font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-32) var(--font-family-sans); }
  .nk-fv__below { display: contents; }
  /* It gives away its room first, and the name only after that. */
  .nk-fv__folder { flex: 0 9999 auto; font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
}
@media (prefers-reduced-motion: reduce) { .nk-fv__head::after { transition: none; } }
`;

const LABELS: Record<FileView, string> = { change: 'Change', preview: 'Preview', code: 'Code' };

/** The name of a file, and the folder in which it is. */
export function namesOf(path: string): { name: string; folder: string } {
  const parts = path.split('/');
  return { name: parts.at(-1)!, folder: parts.slice(0, -1).join(' / ') };
}

export function FileHead({ path, facts, counts, isNew, isWide, hasLine, views, view, onView, onCopy, onClose, hands }: FileHeadProps) {
  const { name, folder } = namesOf(path);
  // A name is cut in front of its ending: `a-very-long-na….test.tsx`.
  const [stem, ending] = stemAndEnding(name);
  const below = facts ?? folder;
  return (
    <div className="nk-fv__head" data-line={hasLine || undefined} {...(!isWide && hands)}>
      {isWide ? (
        <FileSign path={path} className="nk-fv__sign" />
      ) : (
        <NockerlIconButton className="nk-fv__button nk-fv__back" size={44} label="Close" onClick={onClose} icon={<NockerlIcon path="m12 19-7-7 7-7M19 12H5" strokeWidth={1.5} /* Lucide: arrow-left */ />} />
      )}
      <div className="nk-fv__names">
        <div className="nk-fv__name">
          <span className="nk-fv__stem">{unseen(stem)}</span>
          <span>{ending}</span>
        </div>
        <div className="nk-fv__below">
          {below && (
            <div className="nk-fv__folder">
              <bdi>{unseen(below)}</bdi>
            </div>
          )}
          {isNew ? <NockerlBadge label="new file" tone="neutral" variant="soft" size="sm" mono /> : counts && <LineCounts {...counts} />}
        </div>
      </div>
      {view && views.length > 1 && (
        <NockerlSegmentedControl size="sm" label="How to see it" segments={views.map((value) => ({ value, label: LABELS[value] }))} value={view} onChange={(next) => onView(next as FileView)} />
      )}
      {isWide && (
        <>
          {onCopy && (
            <span className="nk-fv__copy">
              <NockerlCopyButton size={44} iconSize={18} onCopy={onCopy} />
            </span>
          )}
          <NockerlIconButton className="nk-fv__button" size={44} label="Close" onClick={onClose} icon={<NockerlIcon name="x" strokeWidth={1.5} />} />
        </>
      )}
      <ComponentStyles name="file-head" css={FILE_HEAD_STYLES} />
    </div>
  );
}

/** LEAF: a name and its buttons. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default FileHead;
