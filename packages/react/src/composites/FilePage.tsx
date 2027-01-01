/**
 * FilePage is what stands in the window for a file, below its head: what has changed in it, a page to read, its code, a picture, a few words about why nothing
 * can be shown, or gray lines while it still loads. One of them goes when another one comes, and each keeps its place. It is an inner part of NockerlFileViewer, and it is not
 * published.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, UIEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlDiffLine } from '../diffRows.js';
import { bytesSaid, waitsAs, type FileView, type NockerlFile, type NockerlFileContent, type Sights } from '../file.js';
import { IF_WIDE } from '../fileWindow.js';
import { NockerlButton } from '../primitives/Button.js';
import { SHEET } from '../primitives/FileSign.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlSkeleton, NockerlSkeletonGroup } from '../primitives/Skeleton.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { useCopied } from '../useCopied.js';
import { NockerlCodeBlock } from './CodeBlock.js';
import { NockerlDiff } from './Diff.js';
import { NockerlEmptyState } from './EmptyState.js';
import { NockerlProse } from './Prose.js';

/** What went needs so long to be gone, and what comes a little longer. */
const GOES = 170;

export const FILE_PAGE_STYLES = `
.nk-fv__pane { position: absolute; inset: 0; display: flex; flex-direction: column; opacity: 0; visibility: hidden; transition: opacity ${GOES}ms var(--motion-easing-standard), visibility 0s ${GOES}ms; }
.nk-fv__pane[data-shown] { opacity: 1; visibility: visible; transition: none; animation: nk-fv-comes .24s var(--motion-easing-standard); }
@keyframes nk-fv-comes { from { opacity: 0; } }
.nk-fv__scroll { flex: 1 1 0; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; outline: 0; }
.nk-fv__scroll:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-fv__text { box-sizing: border-box; padding: var(--space-6) var(--space-5) var(--space-10); }
${IF_WIDE} {
  /* As wide as one can read well, and always in the middle. */
  .nk-fv__text { width: min(720px, 100% - 2 * var(--space-6)); margin: 0 auto; padding: var(--space-6) 0 calc(var(--space-16) - var(--space-1)); }
  /* The line of the head lies on its first pixel. The button that copies stands in the head there. */
  .nk-fv__pane > .nk-fv__code { box-sizing: border-box; border-top: var(--space-px) solid transparent; }
  .nk-fv__code .nk-code__corner { display: none; }
}
.nk-fv__picture { flex: 1 1 0; min-height: 0; display: grid; place-items: center; grid-template: 100% / 100%; }
.nk-fv__picture > * { grid-area: 1 / 1; }
.nk-fv__picture img { display: block; max-width: 100%; max-height: 100%; object-fit: contain; opacity: 0; }
.nk-fv__picture img[data-loaded] { opacity: 1; transition: opacity .24s var(--motion-easing-standard); }
/* Most files are there before anybody sees that they load. */
.nk-fv__late { animation: nk-fv-comes .24s .3s var(--motion-easing-standard) backwards; }
/* From line to line as in the text that comes. */
.nk-fv__lines { display: grid; gap: var(--space-4); padding-top: var(--space-8); }
.nk-fv__lines--code { box-sizing: border-box; gap: calc(var(--space-3) - var(--space-px)); padding: calc(var(--space-3) + var(--space-0-5)) var(--space-3) var(--space-4) var(--space-12); }
@media (prefers-reduced-motion: reduce) { .nk-fv__pane, .nk-fv__picture img[data-loaded] { transition: none; } .nk-fv__pane[data-shown] { animation: none; } .nk-fv__late { animation-duration: 1ms; } }
`;

interface PaneProps {
  isShown: boolean;
  /** It stays in the page when something else is shown, so that it keeps its place. */
  stays?: boolean | undefined;
  children: ReactNode;
}

/** One of several things that stand in the same place. While it goes, one still sees what was in it. */
export function Pane({ isShown, stays = false, children }: PaneProps) {
  const [isThere, setThere] = useState(isShown);
  if (isShown && !isThere) setThere(true);
  const last = useRef(children);
  if (isShown) last.current = children;
  useEffect(() => {
    if (isShown || stays) return;
    const goes = window.setTimeout(() => setThere(false), GOES);
    return () => window.clearTimeout(goes);
  }, [isShown, stays]);
  if (!isThere) return null;
  return (
    <div className="nk-fv__pane" data-shown={isShown || undefined} inert={!isShown}>
      {last.current}
    </div>
  );
}

/** The button that copies the path of a file. */
function useCopyPath(path: string): ReactNode {
  const { copied, copy } = useCopied(() => navigator.clipboard.writeText(path));
  return <NockerlButton variant="secondary" size="sm" text={copied ? 'Copied' : 'Copy its path'} onClick={() => void copy()} />;
}

const FOLD = 'M14 2v5a1 1 0 0 0 1 1h5';
/** What stands on the sheet. Lucide: file, file-exclamation-point, file-question-mark, file-x */
const ON_THE_SHEET = { empty: FOLD, large: 'M12 9v4M12 17h.01', other: 'M12 17h.01M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3', failed: `${FOLD}M14.5 12.5l-5 5M9.5 12.5l5 5` };

/** Why there is nothing to see. With `change`, somebody would like to see what has changed. */
function Nothing({ path, content }: { path: string; content: Exclude<NockerlFileContent, { kind: 'picture' }> | { kind: 'change'; why: string } }) {
  const { kind } = content;
  const look = { icon: <NockerlIcon path={SHEET + ON_THE_SHEET[kind === 'text' ? 'empty' : kind === 'change' ? 'other' : kind]} />, 'data-middle': 'both' };
  const copies = useCopyPath(path);
  if (kind === 'change') return <NockerlEmptyState {...look} title="Nothing to compare" description={content.why} actions={copies} />;
  if (kind === 'text') return <NockerlEmptyState {...look} title="Nothing in it" />;
  if (kind === 'large') return <NockerlEmptyState {...look} title="Too large to show" description={`It has ${bytesSaid(content.bytes)}. Up to ${bytesSaid(content.most)} can be shown here.`} actions={copies} />;
  if (kind === 'other') return <NockerlEmptyState {...look} title="Nothing to read" description={content.what ? `This file is ${content.what}.` : 'There is no text in this file.'} actions={copies} />;
  const { why, onRetry } = content;
  return (
    <NockerlEmptyState
      {...look}
      tone="error"
      title="It can't be opened"
      description={why}
      actions={
        <>
          {onRetry && <NockerlButton variant="secondary" size="sm" text="Try again" onClick={() => onRetry()} />}
          {copies}
        </>
      }
    />
  );
}

/** How wide the gray lines of code are, in letters, and how far they are set in. Nothing stands in an empty one. */
const CODE_LINES = [[34], [38, 1], [52, 1], [30, 1], [3], [], [28], [46, 1], [41, 2], [26, 2], [14, 1], [3], [], [36], [24, 1], [3]] as const;
/** The same for a page, in percent, with how high they are. It begins with a heading. */
const PAGE_LINES = [[52, 28], [], [100], [96], [58], [], [], [34, 20], [], [98], [100], [94], [42]] as const;

/** Gray lines, in the shape of what comes. */
function Lines({ name, isPage }: { name: string; isPage: boolean }) {
  return (
    <NockerlSkeletonGroup label={`Loading ${name}`} className={`nk-fv__late nk-fv__lines ${isPage ? 'nk-fv__text' : 'nk-fv__lines--code'}`} data-middle={isPage ? '' : undefined}>
      {isPage
        ? PAGE_LINES.map(([wide = 0, high = 12], i) => (wide ? <NockerlSkeleton key={i} width={`${wide}%`} height={high} /> : <span key={i} />))
        : CODE_LINES.map(([wide = 0, set = 0], i) => <NockerlSkeleton key={i} width={`${wide}ch`} height={11} style={{ marginInlineStart: `calc(${set} * var(--space-8))` }} />)}
    </NockerlSkeletonGroup>
  );
}

/** What is shown of a file. `waits` is for its text, and with `later` nothing is seen of it yet. */
export type FileShows = FileView | 'picture' | 'nothing' | 'waits' | 'later';

export interface FilePageProps {
  file: NockerlFile;
  name: string;
  sights: Sights;
  /** The lines of its change, when somebody has compared them. */
  lines: NockerlDiffLine[] | undefined;
  shows: FileShows;
  isWide: boolean;
  /** Called when a page has left its beginning, or is back there. */
  onScrolled: (isScrolled: boolean) => void;
  /** Called when the picture is there, with how large it is, or without it when it can't be loaded. */
  onPicture: (size: { width: number; height: number } | undefined) => void;
}

export function FilePage({ file: { path, line, lastLine, ...file }, name, sights: { text, change, why, waits }, lines, shows, isWide, onScrolled, onPicture }: FilePageProps) {
  const { content } = file;
  const page = content?.kind === 'text' ? content.page : undefined;
  const picture = !waits && content?.kind === 'picture' ? content : undefined;
  const [loaded, setLoaded] = useState<string>();
  // No more than the file has. Somebody can write any number behind its name.
  const marked = useMemo(() => {
    if (line === undefined || text === undefined) return [];
    const last = Math.min(lastLine ?? line, text.split('\n').length);
    return Array.from({ length: Math.max(1, last - line + 1) }, (_, i) => line + i);
  }, [text, line, lastLine]);
  return (
    <>
      <Pane isShown={shows === 'waits'}>
        <Lines name={name} isPage={waitsAs({ path, line, change: file.change }) === 'page'} />
      </Pane>
      <Pane isShown={shows === 'change'} stays>
        {why !== undefined ? (
          <Nothing path={path} content={{ kind: 'change', why }} />
        ) : (
          change && <NockerlDiff className="nk-fv__code" size="page" path={path} before={change.before} after={change.after} lines={lines} copyText={text ?? change.before} wrap={!isWide} />
        )}
      </Pane>
      <Pane isShown={shows === 'preview'} stays>
        <div className="nk-fv__scroll" role="group" aria-label={name} tabIndex={0} onScroll={(event: UIEvent<HTMLElement>) => onScrolled(event.currentTarget.scrollTop > 0)}>
          <NockerlProse density="page" className="nk-fv__text" data-middle="">
            {page}
          </NockerlProse>
        </div>
      </Pane>
      <Pane isShown={shows === 'code'} stays>
        {text !== undefined && <NockerlCodeBlock className="nk-fv__code" size="page" code={text} filename={name} showLineNumbers highlightLines={marked} />}
      </Pane>
      <Pane isShown={shows === 'picture'}>
        <div className="nk-fv__picture">
          {(!picture || loaded !== picture.src) && <NockerlSpinner className="nk-fv__late" track label={`Loading ${name}`} data-middle="both" />}
          {picture && (
            <img
              src={picture.src}
              alt={name}
              data-middle="both"
              data-loaded={loaded === picture.src || undefined}
              onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) => {
                setLoaded(picture.src);
                onPicture({ width, height });
              }}
              onError={() => onPicture(undefined)}
            />
          )}
        </div>
      </Pane>
      <Pane isShown={shows === 'nothing'}>{content?.kind !== 'picture' && <Nothing path={path} content={content ?? { kind: 'text', text: '' }} />}</Pane>
      <ComponentStyles name="file-page" css={FILE_PAGE_STYLES} />
    </>
  );
}

/** CONTAINER: the page that an app has made out of a text. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default FilePage;
