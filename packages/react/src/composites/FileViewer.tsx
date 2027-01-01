/**
 * NockerlFileViewer is the window in which a file opens. It grows out of the name of the file in a reply, or out of its row in a list, and goes back into it.
 * It shows what has changed in the file, a page to read, code, or a picture. For everything else it says in a few words why there is nothing to see.
 *
 * What it shows comes from the app, because only that can load a file. `fileWindow.ts` has the numbers of its way, `useFileWindow.ts` moves it, `FileHead`
 * and `FilePage` are its two parts, and here are the focus and the keys.
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { AboveAll } from '../behaviors/Above.js';
import { FileHead, namesOf } from '../behaviors/FileHead.js';
import { useFileWindow, type FileWindow } from '../behaviors/useFileWindow.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { rowsOf } from '../diffRows.js';
import { isShort, pictureSaid, sightsOf, waitsAs, type FileView, type NockerlFile } from '../file.js';
import { IF_WIDE, PAGE_HEIGHT, PAGE_WIDTH, WIDE } from '../fileWindow.js';
import { awake } from '../layers.js';
import { IS_SOLID } from '../onTriangles.js';
import { focusIsLost, hasRing } from '../opening.js';
import type { Room } from '../photoZoom.js';
import { unseenSaid } from '../unseen.js';
import { useWide } from '../useWide.js';
import { FilePage, Pane, type FileShows } from './FilePage.js';

export type { NockerlFile, NockerlFileChange, NockerlFileContent } from '../file.js';

export interface NockerlFileViewerProps {
  /** The file that is open. Without it, the window is closed. As long as it has no `content`, it still loads. With a `change`, the window begins with what has changed. */
  file: NockerlFile | undefined;
  /** What the window grows out of and goes back into: the name of the file in a text, or its row in a list. Without it, the window comes and goes where it stands. */
  from?: HTMLElement | null | undefined;
  /** Called when somebody closes it: with the x or the arrow, with Escape, with a click beside it, or by pulling it down. */
  onDismiss: () => void;
}

export const NOCKERL_FILE_VIEWER_STYLES = `
.nk-fv { container: nk-fv / size; position: absolute; inset: 0; overflow: hidden; }
.nk-fv__dark { position: absolute; inset: 0; background: var(--color-scrim); opacity: 0; }
.nk-fv__window { ${IS_SOLID} position: absolute; top: 0; left: 0; outline: 0; color: var(--color-on-card-alt); }
.nk-fv__ground { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, var(--color-card-alt), var(--color-canvas-alt)); }
.nk-fv__edge { box-sizing: border-box; position: absolute; z-index: 1; inset: 0; border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: inherit; pointer-events: none; }
.nk-fv__inside { position: absolute; inset: 0; overflow: clip; isolation: isolate; border-radius: inherit; }
.nk-fv__page { box-sizing: border-box; position: absolute; top: 0; left: 0; width: 100cqw; height: 100cqh; padding-top: calc(var(--space-16) + var(--space-1)); }
.nk-fv__panes { position: relative; height: 100%; transition: background-color .17s var(--motion-easing-standard); }
.nk-fv__panes[data-dark] { background: var(--color-canvas-alt); }
${IF_WIDE} {
  .nk-fv__window { color: var(--color-on-card); }
  .nk-fv__ground { background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); box-shadow: 0 var(--elevation-sheet) 0 color-mix(in srgb, var(--color-shadow-tint) 35%, transparent); }
  .nk-fv__line { box-sizing: border-box; position: absolute; inset: 0; border: var(--space-px) solid var(--color-card-hairline); border-radius: inherit; }
  /* It lies beside the line, so that one is as light around code as around a page. */
  .nk-fv__inside { inset: var(--space-px); border-radius: calc(var(--radius-card) - var(--space-px)); }
  .nk-fv__page { width: ${PAGE_WIDTH}; height: ${PAGE_HEIGHT}; padding-top: calc(var(--space-16) + var(--space-2)); }
}
@media (prefers-reduced-motion: reduce) { .nk-fv__panes { transition: none; } }
`;

/**
 * The window in which a file opens.
 *
 * @example
 * <NockerlFileViewer file={open && { ...open, content }} from={open?.from} onDismiss={() => setOpen(undefined)} />
 */
export function NockerlFileViewer({ file, from, onDismiss }: NockerlFileViewerProps) {
  // It is still there while it goes back into the name. One that opens meanwhile, out of another name, is a new window.
  const [last, setLast] = useState({ file, from, isOpen: file !== undefined, times: 0 });
  if (file ? file !== last.file || from !== last.from || !last.isOpen : last.isOpen) {
    const isNew = file !== undefined && !last.isOpen && (from !== last.from || file.path !== last.file?.path);
    setLast({ file: file ?? last.file, from: file ? from : last.from, isOpen: file !== undefined, times: last.times + (isNew ? 1 : 0) });
  }
  if (!last.file) return null;
  return <Viewer key={last.times} file={last.file} from={last.from} isOpen={file !== undefined} onDismiss={onDismiss} onGone={() => setLast((now) => ({ ...now, file: undefined }))} />;
}

interface ViewerProps extends NockerlFileViewerProps {
  file: NockerlFile;
  isOpen: boolean;
  onGone: () => void;
}

/** Where Tab goes to. */
const STOPS = 'a[href], button, input, select, textarea, summary, [tabindex]';

function Viewer({ file, from, isOpen, onDismiss, onGone }: ViewerProps) {
  const layer = useRef<HTMLDivElement>(null);
  const [stage, wide] = useWide<HTMLDivElement>();
  const box = useRef<HTMLDivElement>(null);
  const isWide = wide >= WIDE;
  const { path, content } = file;
  const { name, folder } = namesOf(path);

  /** The first one, and not a name in the page that it shows. */
  const origin = useRef(from);
  const latest = useRef<FileWindow>({ nameOf: () => origin.current, onPulled: () => undefined });
  const { settle, hands } = useFileWindow(stage, latest);
  const dismiss = (): void => awake(onDismiss);
  useLayoutEffect(() => {
    if (!box.current!.contains(from ?? null)) origin.current = from;
  }, [from]);
  useLayoutEffect(() => void (latest.current.onPulled = dismiss));

  /** Only what is shown has a size, and a page can ask for its own. So it comes a moment after the window, and nobody sees that. */
  const [isUp, setUp] = useState(false);
  useLayoutEffect(() => setUp(true), []);
  /** It stands there. A long file waits for that, so that the window moves as easily with it as with a short one. */
  const [isThere, setThere] = useState(false);
  const [chosen, choose] = useState<FileView>();
  const sights = sightsOf(file);
  const { views, first, text, change, why, isNew, waits } = sights;
  const view = chosen && views.includes(chosen) ? chosen : first;

  /** How large the picture is that has come, or that it can't be loaded. */
  const [picture, setPicture] = useState<{ src: string; size: Room | undefined }>();
  const photo = !waits && content?.kind === 'picture' && (!view || view === 'preview') ? content : undefined;
  const loaded = picture?.src === photo?.src ? picture : undefined;
  const isBroken = loaded !== undefined && !loaded.size;

  const look = waits ? waitsAs(file) : photo ? 'picture' : view === 'preview' ? 'page' : 'code';
  const areShort = [text, change?.before].every((one) => one === undefined || isShort(one));
  const shows = ((): FileShows => {
    if (waits) return look === 'picture' ? 'picture' : 'waits';
    if (photo) return isBroken ? 'nothing' : 'picture';
    if (!view) return 'nothing';
    return isThere || areShort ? view : 'later';
  })();
  /** Code and pictures stand on a darker ground, from one side to the other. It is there before they are. */
  const isDark = look !== 'page' && shows !== 'nothing' && !(shows === 'change' && why !== undefined);

  // The head says how many lines have changed, so they are compared here. Nobody compares those of a very long file.
  const { before: was, after: is, lines: given } = change ?? {};
  const compares = change !== undefined && (isThere || areShort);
  const lines = useMemo(() => (compares ? (given ?? rowsOf(was ?? '', is ?? '') ?? undefined) : undefined), [compares, given, was, is]);
  const counts = useMemo(() => lines && { added: lines.filter(({ kind }) => kind === 'added').length, removed: lines.filter(({ kind }) => kind === 'removed').length }, [lines]);
  // A file that is gone still has its old text.
  const copies = text === undefined ? (was ?? lines?.flatMap((one) => (one.kind === 'removed' ? [] : one.text)).join('\n')) : text.trim() ? text : undefined;

  /** Every file that was open in this window. Only the last one is shown, and the one before it goes. */
  const [files, setFiles] = useState({ all: [path], at: path });
  /** The page has left its beginning. */
  const [isScrolled, setScrolled] = useState(false);
  if (files.at !== path) {
    setFiles({ all: [...new Set([...files.all, path])], at: path });
    setScrolled(false);
  }

  /** What scrolls in it, so that the arrow keys, Space and Page Down work at once. */
  const focusPage = (isWithKeyboard: boolean): void => {
    const scroller = [...box.current!.querySelectorAll<HTMLElement>('.nk-fv__scroll, .nk-code__scroll')].find((one) => !one.closest('[inert]'));
    (scroller ?? box.current!).focus({ preventScroll: true, focusVisible: isWithKeyboard } as FocusOptions);
  };
  /** Where the focus was. */
  const opener = useRef<HTMLElement | null>(null);
  const before = useRef<boolean | undefined>(undefined);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = isOpen;
    const focused = document.activeElement as HTMLElement | null;
    if (isOpen) {
      opener.current ??= focused;
      // The page can come later than the window, and another file takes the name with it that somebody was at.
      if (was !== isOpen || focused === box.current || focusIsLost()) focusPage(hasRing(focused));
      if (was !== isOpen) settle(1, () => setThere(true));
    } else if (was !== isOpen) {
      // It goes back at once, unless the app has put it somewhere else.
      const back = [origin.current, opener.current].find((one) => one?.isConnected && one.matches(STOPS));
      if (focusIsLost()) back?.focus({ preventScroll: true, focusVisible: hasRing(focused) } as FocusOptions);
      settle(0, onGone);
    }
  });
  // In its strict mode, React takes it away once at the beginning, and then all of it has to begin again.
  useLayoutEffect(() => () => void (before.current = undefined), []);

  /** Tab goes around in it. */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Tab') return;
    const stops = [...box.current!.querySelectorAll<HTMLElement>(STOPS)].filter((one) => one.tabIndex >= 0 && !one.matches(':disabled') && !one.closest('[inert]') && one.checkVisibility());
    const [first, last, now] = [stops[0], stops.at(-1), document.activeElement];
    const to = event.shiftKey && (now === first || now === box.current) ? last : !event.shiftKey && now === last ? first : undefined;
    if (!to) return;
    event.preventDefault();
    to.focus();
  };
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    if ((event.target as HTMLElement).classList.contains('nk-fv__dark')) dismiss();
  };

  const facts = photo && !isBroken && pictureSaid({ width: photo.width ?? loaded?.size?.width, height: photo.height ?? loaded?.size?.height, bytes: photo.bytes });
  return (
    <AboveAll layerRef={layer} open={isOpen} onDismiss={onDismiss}>
      <div ref={stage} className="nk-fv" onClick={onClick}>
        <div className="nk-fv__dark" />
        <div ref={box} className="nk-fv__window" role="dialog" aria-modal="true" aria-label={unseenSaid([name, folder].filter(Boolean).join(', '))} tabIndex={-1} onKeyDown={onKeyDown}>
          <div className="nk-fv__ground" />
          <div className="nk-fv__line" />
          <div className="nk-fv__edge" />
          <div className="nk-fv__inside">
            <FileHead
              path={path}
              facts={facts || undefined}
              counts={counts}
              isNew={isNew}
              isWide={isWide}
              hasLine={!isWide || isDark || (shows === 'preview' && isScrolled)}
              views={views}
              view={view}
              onView={choose}
              onCopy={copies === undefined ? undefined : () => navigator.clipboard.writeText(copies)}
              onClose={dismiss}
              hands={hands}
            />
            <div className="nk-fv__page">
              <div className="nk-fv__panes" data-dark={isDark || undefined}>
                {isUp &&
                  files.all.map((one) => (
                    <Pane key={one} isShown={one === path}>
                      {one === path && (
                        <FilePage
                          file={isBroken ? { ...file, content: { kind: 'failed' } } : file}
                          name={name}
                          sights={sights}
                          lines={lines}
                          shows={shows}
                          isWide={isWide}
                          onScrolled={setScrolled}
                          onPicture={(size) => photo && setPicture({ src: photo.src, size })}
                        />
                      )}
                    </Pane>
                  ))}
              </div>
            </div>
          </div>
        </div>
        <ComponentStyles name="file-viewer" css={NOCKERL_FILE_VIEWER_STYLES} />
      </div>
    </AboveAll>
  );
}

/** LEAF: a file is data and no part. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlFileViewer;
