/**
 * NockerlTaskProjects is what there is to do in all projects, one row for each of them: its sign, its name, all of its tasks as mountains, and how many are
 * open. One project at a time opens in its place, and its tasks stand below its name. It brings its own card along.
 *
 * It has the order of the app. A project without an open task is not there.
 */
import { forwardRef, isValidElement, memo, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, RefObject } from 'react';
import { BETWEEN, SIGN } from '../behaviors/TaskRow.js';
import { TaskRows } from '../behaviors/TaskRows.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { useHeld, type Held } from '../held.js';
import { NavFrameContext } from '../navFrame.js';
import { lettersOf } from '../navLetters.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { NockerlTaskRange } from '../primitives/TaskRange.js';
import { useRow, useRows } from '../rows.js';
import { Slides } from '../slides.js';
import { HIGH } from '../taskRange.js';
import { countOpen, countWaiting, projectSaid, sameCounts, sameTasks, stillOpen, type NockerlTask, type NockerlTaskCounts } from '../tasks.js';
import { useUnfolds } from '../unfolds.js';
import type { NockerlHoldPlace } from '../useHold.js';
import { useUnfolded, type Unfolded } from '../useUnfolded.js';

/** A project is one row from this width of the card on, without its two edges. In a narrower one, the mountains stand below its name. */
const ONE_ROW = 600 - 2;
/** The sign, the name, the number and the arrow, and how much is free between them. */
const WIDE = { high: 64, above: 10, sign: 32, name: 200, number: 34, arrow: 20, between: 16 };
const NARROW = { sign: SIGN, number: 28, between: BETWEEN, above: 14 };
/** How much is free below the mountains. */
const [LOW, LOWER] = [2, 24];
/** How large a photo or the sign of a product is, and how far behind the sign of a task its name begins. In a narrow card, the name of a project begins there, too. */
const [PICTURE, TASK] = [26, SIGN + BETWEEN];

export const NOCKERL_TASK_PROJECTS_STYLES = `
.nk-tp { ${IS_SOLID} box-sizing: border-box; container: nk-tp / inline-size; min-width: 0; border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1));
  box-shadow: ${dropShadow('level2')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); text-align: start; }
.nk-tp:not(:has(.nk-tp__row)) { display: none; }
/* The first row has no line above it, only its place. */
.nk-tp__rows { box-sizing: border-box; margin: calc(-1 * var(--space-px)) 0 0; padding: 0 var(--space-4); list-style: none; }
.nk-tp__row { margin: 0; padding: 0; }
.nk-tp__line { height: var(--space-px); background: var(--color-card-hairline); }
.nk-tp__row:first-child .nk-tp__line { visibility: hidden; }
/* All of it is one button. The mountains lie over it, because a picture is not a word of its name. */
.nk-tp__head { position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr); transition: transform .12s var(--motion-easing-standard); }
.nk-tp__button, .nk-tp__range { grid-area: 1 / 1; }
.nk-tp__button { --nk-tp-number: max(${WIDE.number}px, calc(var(--nk-tp-digits) * 1ch)); box-sizing: border-box; display: grid; grid-template-columns: ${WIDE.sign}px ${WIDE.name}px minmax(0, 1fr) var(--nk-tp-number) ${WIDE.arrow}px; column-gap: ${WIDE.between}px; align-items: center; width: 100%; min-height: ${WIDE.high}px; margin: 0; padding: ${WIDE.above}px 0 0;
  border: 0; background: transparent; color: var(--color-on-card-muted); font: inherit; letter-spacing: normal; text-align: start; text-transform: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.nk-tp__sign { display: grid; place-content: center; line-height: 1; white-space: nowrap; }
.nk-tp__sign > span { display: grid; place-items: center; width: ${PICTURE}px; height: ${PICTURE}px; }
/* The one on the line at the side is as large as its ring allows. Here it has a little more room. */
.nk-tp__sign img, .nk-tp__sign > span > svg { display: block; width: 100%; height: 100%; }
.nk-tp__sign img { border-radius: var(--radius-pill); object-fit: cover; }
.nk-tp__sign > .nk-tp__icon > svg { width: ${WIDE.arrow}px; height: ${WIDE.arrow}px; }
.nk-tp__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; color: var(--color-on-card); }
.nk-tp__number { grid-column: -3; text-align: end; }
.nk-tp__button .nk-tp__arrow { grid-column: -2; display: block; width: ${WIDE.arrow}px; height: ${WIDE.arrow}px; stroke-width: 1.5; transition: transform var(--motion-duration-fast); }
.nk-tp__button[aria-expanded="true"] .nk-tp__arrow { transform: rotate(180deg); }
.nk-tp__range.nk-tp__range { align-self: end; min-width: 0; pointer-events: none; --nk-tp-number: max(${WIDE.number}px, calc(var(--nk-tp-digits) * 1ch));
  margin: ${WIDE.high - HIGH - LOW}px calc(var(--nk-tp-number) + ${WIDE.arrow + 2 * WIDE.between}px) ${LOW}px ${WIDE.sign + WIDE.name + 2 * WIDE.between}px; }
/* What lights up under a mouse is a little wider than the row, so everything in it stays where it is. */
.nk-tp__button::before { content: ""; position: absolute; z-index: -1; inset: 0 calc(-1 * var(--space-2)); border-radius: var(--radius-control); background: color-mix(in srgb, var(--color-on-card) 6%, transparent); opacity: 0; transition: opacity .12s; }
@media (hover: hover) { .nk-tp__button:hover::before { opacity: 1; } }
.nk-tp__button:active::before { opacity: 1; }
.nk-tp__head:has(> .nk-tp__button:active) { transform: scale(.992); }
.nk-tp__button:focus-visible { outline: 0; }
.nk-tp__button:focus-visible::before { opacity: 1; outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* The tasks begin where the name begins. */
.nk-tp__inside { box-sizing: border-box; padding: 0 0 var(--space-3) ${WIDE.sign + WIDE.between}px; }
/* There are only a few, and while they unfold, all of them have to be as high as they are. */
.nk-tp__inside .nk-tl__row.nk-tl__row { content-visibility: visible; }
/* And whatever is more begins where the names of the tasks begin. */
.nk-tp__more { box-sizing: border-box; padding: var(--space-2) 0 var(--space-1) ${TASK}px; font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-tp__all { position: relative; margin: 0; padding: 0; border: 0; border-radius: var(--radius-small); background: transparent; color: var(--color-on-card-muted); font: inherit; letter-spacing: normal; text-transform: none; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: color .12s; }
/* A finger hits more than one sees. */
.nk-tp__all::after { content: ""; position: absolute; inset: calc(-1 * var(--space-2)) calc(-1 * var(--space-3)) calc(-1 * var(--space-4)); }
.nk-tp__all:hover { color: var(--color-on-card); }
.nk-tp__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-tp .nk-tp__more .nk-more { margin-bottom: 0; color: var(--color-on-card-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-tp .nk-tp__more .nk-more svg { width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
@container nk-tp (width < ${ONE_ROW}px) {
  .nk-tp__rows { padding: 0 var(--space-3); }
  .nk-tp__button, .nk-tp__range.nk-tp__range { --nk-tp-number: max(${NARROW.number}px, calc(var(--nk-tp-digits) * 1ch)); }
  .nk-tp__button { grid-template-columns: ${NARROW.sign}px minmax(0, 1fr) var(--nk-tp-number) ${WIDE.arrow}px; column-gap: ${NARROW.between}px; align-items: start; padding: ${NARROW.above}px 0 ${8 + HIGH + LOWER}px; }
  .nk-tp__sign, .nk-tp__button .nk-tp__arrow { height: var(--font-line-height-24); }
  .nk-tp__range.nk-tp__range { margin: 0 0 ${LOWER}px ${NARROW.sign + NARROW.between}px; }
  .nk-tp__inside { padding-inline-start: 0; }
}
@media (prefers-reduced-motion: reduce) { .nk-tp__head, .nk-tp__button::before, .nk-tp__button .nk-tp__arrow, .nk-tp__all { transition: none; } }
`;

/** A project with its tasks. Its name and its sign are the ones that it has on a `NockerlNavLine`, so an app gives the same to both. */
export interface NockerlTaskProject {
  /** `onOpen`, `onHold` and `onAll` are called with it. */
  id: string;
  /** What it is called: "Greenhouse". */
  name: string;
  /** The letters before its name. Without them they are the ones on the line, or when there is no line, letters made from the `name`. */
  letters?: string | undefined;
  /** A sign in place of letters. */
  icon?: ReactNode;
  /** A picture in place of letters: a photo, and that is cut round, or the sign of a product. It gets 26 large, whatever size it has. */
  picture?: ReactNode;
  /** Its tasks, in the order in which they stand. One that is done or cancelled has no row, only its place among the mountains. Whatever is still open below it stands there on its own. */
  tasks: readonly NockerlTask[];
  /** How many more there are that `tasks` does not have, like `{ done: 240, todo: 14 }`. The mountains and the number count them, too. */
  more?: NockerlTaskCounts | undefined;
}

export interface NockerlTaskProjectsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What a screen reader calls the list, like "The tasks of all projects". */
  label: string;
  /** The projects, in the order in which they stand. */
  projects: readonly NockerlTaskProject[];
  /** Called on a tap on a task, with its `id` and the one of its project. */
  onOpen?: ((task: string, project: string) => void) | undefined;
  /** Called on a long press on a task, on the right button of the mouse, and on the menu key. The last value says where a menu belongs, for `openAt` of `NockerlMenu`. Without it, the browser shows its own menu. */
  onHold?: ((task: string, project: string, at: NockerlHoldPlace) => void) | undefined;
  /** Called with the `id` of a project on "22 more" below its first seven tasks. The app shows all of them then. Without it, the rest of `tasks` opens right there. */
  onAll?: ((project: string) => void) | undefined;
  /** The `id` of the project that is open at the beginning, or `null` for none. Without it, that is the first one in which something waits for whoever reads it, and otherwise none. */
  firstOpen?: string | null | undefined;
  /** Called with the `id` of the project that is open, or with `null` when none is: at the beginning, and whenever that changes. An app that keeps it gives it back as `firstOpen`. */
  onOpenChange?: ((project: string | null) => void) | undefined;
  /** The `id`s of the tasks that show the ones below them at the beginning. Without it, none do. */
  firstUnfolded?: readonly string[] | undefined;
  /** Called with the `id`s of all tasks that show the ones below them, whenever that changes. An app that keeps them gives them back as `firstUnfolded`. */
  onUnfoldedChange?: ((ids: string[]) => void) | undefined;
}

/** So many tasks stand below a project. */
const MOST = 7;

/** Whether two signs look the same. An app often makes them anew each time, like a photo with the same address. */
function sameSign(one: ReactNode, other: ReactNode): boolean {
  if (one === other) return true;
  if (!isValidElement<Record<string, unknown>>(one) || !isValidElement<Record<string, unknown>>(other)) return false;
  const [its, others] = [one.props, other.props];
  return one.type === other.type && one.key === other.key && Object.keys({ ...its, ...others }).every((name) => its[name] === others[name]);
}
const sameProject = (one: NockerlTaskProject, other: NockerlTaskProject): boolean =>
  one === other ||
  (one.id === other.id && one.name === other.name && sameSign(one.icon, other.icon) && sameSign(one.picture, other.picture) && sameCounts(one.more, other.more) && sameTasks(one.tasks, other.tasks));

interface Calls extends Pick<NockerlTaskProjectsProps, 'onOpen' | 'onHold' | 'onAll'>, Pick<Held, 'around'> {
  onToggle: (id: string, row: HTMLElement) => void;
}
interface ProjectProps {
  project: NockerlTaskProject;
  letters: string | undefined;
  open: boolean;
  /** What the app wants to hear of. */
  opens: boolean;
  holds: boolean;
  leads: boolean;
  unfolded: Unfolded;
  comes: boolean;
  goes: boolean;
  calls: RefObject<Calls>;
  onDone: (id: string) => void;
}

/** What stands below a project: its first tasks, and then how many more there are. */
function Inside({ project: { id, name, tasks, more }, opens, holds, leads, unfolded, calls }: Pick<ProjectProps, 'project' | 'opens' | 'holds' | 'leads' | 'unfolded' | 'calls'>) {
  const all = useMemo(() => stillOpen(tasks), [tasks]);
  const [first, rest] = useMemo(() => [all.slice(0, MOST), all.slice(MOST)], [all]);
  const [isAll, setAll] = useState(false);
  const hasRest = !leads && rest.length > 0;
  const { there, box } = useUnfolds<HTMLDivElement>(isAll, { can: hasRest, button: (one) => one.nextElementSibling });
  const count = leads ? countOpen(tasks, more) - countOpen(first) : countOpen(rest);
  // While "1 more" folds up, it still says what it said.
  const [said, setSaid] = useState(count);
  if (count > 0 && count !== said) setSaid(count);
  const words = `${said.toLocaleString('en')} more`;
  const its = {
    unfolded,
    onOpen: opens ? (task: string) => calls.current.onOpen?.(task, id) : undefined,
    onHold: holds ? (task: string, at: NockerlHoldPlace) => calls.current.onHold?.(task, id, at) : undefined,
  };
  return (
    <>
      <TaskRows {...its} label={name} tasks={first} />
      {there && hasRest && (
        <div ref={box} inert={!isAll} style={{ display: 'flow-root' }}>
          <TaskRows {...its} label={`More of ${name}`} tasks={rest} />
        </div>
      )}
      <Unfolds open={count > 0}>
        {() => (
          <div className="nk-tp__more">
            {leads ? (
              <button type="button" className="nk-tp__all" aria-label={`${words}: ${name}`} onClick={() => calls.current.onAll?.(id)}>{words}</button>
            ) : (
              <MoreButton words={isAll ? 'Show less' : words} label={`${isAll ? 'Show less' : words}: ${name}`} open={isAll} onClick={() => setAll(!isAll)} />
            )}
          </div>
        )}
      </Unfolds>
    </>
  );
}

/** One project. As long as nothing about it has changed, it is not drawn again, also when the app has asked its server and has all of them anew. */
const Project = memo(
  function Project({ project, letters, open, comes, goes, onDone, ...rest }: ProjectProps) {
    const { id, name, icon, picture, tasks, more } = project;
    const { calls } = rest;
    const { row, box, there } = useRow({ id, comes, goes, onDone });
    const inside = useId();
    const count = countOpen(tasks, more);
    return (
      <li ref={row} className="nk-tp__row" inert={goes}>
        {there && (
          <div ref={box}>
            <div className="nk-tp__line" />
            <div className="nk-tp__head">
              <button
                type="button"
                className="nk-tp__button"
                aria-expanded={open}
                aria-controls={open ? inside : undefined}
                aria-label={projectSaid(name, count, countWaiting(tasks))}
                onClick={(event) => calls.current.onToggle(id, event.currentTarget)}
              >
                <span className="nk-tp__sign">{picture ? <span>{picture}</span> : icon ? <span className="nk-tp__icon">{icon}</span> : letters}</span>
                <span className="nk-tp__name">{name}</span>
                <span className="nk-tp__number">{count.toLocaleString('en')}</span>
                <NockerlIcon name="chevronDown" className="nk-tp__arrow" />
              </button>
              <NockerlTaskRange tasks={tasks} more={more} className="nk-tp__range" aria-hidden="true" />
            </div>
            <Unfolds open={open} around={(draw) => calls.current.around(draw)}>
              {() => (
                <div id={inside} className="nk-tp__inside">
                  <Inside project={project} {...rest} />
                </div>
              )}
            </Unfolds>
          </div>
        )}
      </li>
    );
  },
  (one, other) => sameProject(one.project, other.project) && (['letters', 'open', 'opens', 'holds', 'leads', 'comes', 'goes'] as const).every((name) => one[name] === other[name]) &&
    // Nobody sees it in a project that is closed.
    (!one.open || one.unfolded.shown === other.unfolded.shown),
);

interface AllProps extends Pick<ProjectProps, 'opens' | 'holds' | 'leads' | 'unfolded' | 'calls'> {
  label: string;
  projects: readonly NockerlTaskProject[];
  letters: ReadonlyMap<string, string>;
  open: string | undefined;
}
function All({ label, projects, letters, open, ...rest }: AllProps) {
  const [rows, onDone] = useRows(projects);
  const list = useRef<HTMLUListElement>(null);
  return (
    <Slides order={JSON.stringify(rows.map(({ item, comes }) => [item.id, comes]))} list={list}>
      <ul ref={list} className="nk-tp__rows" aria-label={label}>
        {rows.map(({ item, comes, goes }) => (
          <Project key={`${comes} ${item.id}`} {...rest} project={item} letters={letters.get(item.id)} open={item.id === open} comes={comes} goes={goes} onDone={onDone} />
        ))}
      </ul>
    </Slides>
  );
}

/** The letters of each project: its own, or the ones on the line at the side of the app, or some that are made from its name. */
function useLetters(projects: readonly NockerlTaskProject[]): ReadonlyMap<string, string> {
  const onLine = useContext(NavFrameContext)?.letters;
  return useMemo(() => {
    const letters = lettersOf(projects.map(({ name }) => name), [], projects.map((project) => project.letters ?? onLine?.get(project.id)));
    return new Map(projects.map(({ id }, i) => [id, letters[i]!]));
  }, [projects, onLine]);
}

/**
 * What there is to do in all projects.
 *
 * @example
 * <NockerlTaskProjects label="The tasks of all projects" projects={projects} onOpen={showTask} onAll={showProject} />
 */
export const NockerlTaskProjects = forwardRef<HTMLDivElement, NockerlTaskProjectsProps>(function NockerlTaskProjects({ label, projects, onOpen, onHold, onAll, firstOpen, onOpenChange, firstUnfolded, onUnfoldedChange, className, style, ...rest }, ref) {
  const unfolded = useUnfolded(firstUnfolded, onUnfoldedChange);
  const shown = useMemo(() => projects.filter(({ tasks, more }) => countOpen(tasks, more) > 0), [projects]);
  // The app may still be asking its server. So the beginning is when the first projects are there.
  const [view, setView] = useState<{ open: string | undefined }>();
  let now = view;
  if (!now && shown.length > 0) {
    const first = firstOpen === null ? undefined : (shown.find(({ id }) => id === firstOpen) ?? shown.find(({ tasks }) => countWaiting(tasks) > 0));
    setView((now = { open: first?.id }));
  }

  // The last task of the open one can be done, and then it is not there any more.
  const its = now?.open;
  const open = now && (shown.find(({ id }) => id === its)?.id ?? null);
  const heard = useRef<string | null>(undefined);
  useEffect(() => {
    if (open === undefined || open === heard.current) return;
    heard.current = open;
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  const { touch, around } = useHeld();
  const calls = useRef<Calls>({ around, onToggle: () => {} });
  useLayoutEffect(() => {
    calls.current = {
      onOpen, onHold, onAll, around,
      onToggle: (id, row) => {
        touch(row);
        setView((one) => ({ open: one?.open === id ? undefined : id }));
      },
    };
  });
  const letters = useLetters(projects);
  const digits = Math.max(0, ...shown.map(({ tasks, more }) => countOpen(tasks, more).toLocaleString('en').length));

  return (
    <div {...rest} ref={ref} className={['nk-tp', className].filter(Boolean).join(' ')} style={{ '--nk-tp-digits': digits, ...style } as CSSProperties}>
      {now && <All label={label} projects={shown} letters={letters} open={now.open} opens={Boolean(onOpen)} holds={Boolean(onHold)} leads={Boolean(onAll)} unfolded={unfolded} calls={calls} />}
      <ComponentStyles name="task-projects" css={NOCKERL_TASK_PROJECTS_STYLES} />
    </div>
  );
});

/** CONTAINER of its own rows. OWNS button: a project, and what shows the rest of its tasks. Nobody puts anything else into it. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlTaskProjects;
