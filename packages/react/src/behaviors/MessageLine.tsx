/**
 * MessageLine is the cyan line at the upper edge of the message box, with the tags on it: a question, what still runs, a notice, and
 * "Stop" while a reply is written. It is an inner part of NockerlChatInput, and it is not published.
 *
 * A tag can open. Then it pulls the line up, and the line becomes the edge of a box with whatever belongs to the tag. The box opens over
 * the page and pushes nothing away. So it stays as high as the row where somebody writes, and he can go on writing. Closed and at rest,
 * nothing is drawn here: the message box is the one that it always was, with tags on it. For everything else useLineMovement has the
 * movement, and this part renders the pieces.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { useAnnounce } from '../announce.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { keepGone } from '../kept.js';
import { hasLayers, isEscape, spendEscape } from '../layers.js';
import { IS_SOLID } from '../onTriangles.js';
import { hasRing } from '../opening.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlTaskSign } from '../primitives/TaskSign.js';
import { spokenTime } from '../spokenTime.js';
import { unseenSaid } from '../unseen.js';
import { LineNotice, type NockerlNotice } from './LineNotice.js';
import { LinePlan, planStepsOf, planSummaryOf, sameSteps, usePlanScroll, type NockerlPlan, type PlanSummary } from './LinePlan.js';
import { LineQuestion, type NockerlQuestion } from './LineQuestion.js';
import { LineTag, type LineTagProps } from './LineTag.js';
import { RunningJob, type NockerlRunningJob } from './RunningJob.js';
import { useLineMovement } from './useLineMovement.js';

/** What still runs, also after the reply, and what comes later. */
export interface NockerlRunning {
  /** The words of the tag: "2 running". Leave them out when there are only timers, and the tag has just the time, behind an alarm clock. */
  line?: string | undefined;
  /** When the next one goes on, ready to read: "15:30". */
  time?: string | undefined;
  /** What stands in the list. Without any of them, there is no tag. */
  jobs: NockerlRunningJob[];
  /** Whether the list is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when somebody opens or closes the list, and when it closes because the last job is gone. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export interface MessageLineProps {
  running?: NockerlRunning | undefined;
  plan?: NockerlPlan | undefined;
  question?: NockerlQuestion | undefined;
  notice?: NockerlNotice | undefined;
  /** Shows "Stop" on the line. */
  onStop?: (() => void) | undefined;
  /** Somebody has stopped it, and it has not answered yet. */
  stopping?: boolean | undefined;
  /** Whether Escape closes what is open. Without it, that key belongs to the app. */
  closesOnEscape?: boolean | undefined;
  /** Hears how much higher the box gets. */
  onOpenHeight?: ((height: number) => void) | undefined;
  /** The row where somebody writes. */
  children: ReactNode;
}

export const MESSAGE_LINE_STYLES = `
/* Without a tag, it is as if it were not there. */
.nk-ci-line--tagged { position: relative; isolation: isolate; }
/* What stands above the box stays as far away from the tags as it was from the box. That space belongs to it, and goes with it. While a tag comes or goes, the drawing says how large it is. */
.nk-ci-host > .nk-ci-host__ctx:has(+ .nk-ci-line--tagged) { margin-bottom: var(--nk-ci-room, calc(var(--space-3) - var(--space-px))); }
.nk-ci-host > .nk-ap:has(+ .nk-ci-line--tagged) { margin-bottom: calc(var(--space-2) - var(--space-5) + var(--nk-ci-room, calc(var(--space-3) - var(--space-px)))); }

/* While the box is open, one drawing has the ground, the edge, the light and the shadow of all of it. The edge of the row below it keeps its room. Its color would fade, so an empty picture hides it. */
.nk-ci-line.nk-ci-line--open > .nk-ci.nk-ci { position: relative; background: none; box-shadow: none; border-image: linear-gradient(transparent, transparent) 1; }
.nk-ci-line__draw { position: absolute; z-index: -1; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.nk-ci-line__draw--edge { z-index: 1; }
.nk-ci-line__shadow { transform: translateY(var(--elevation-level3)); fill: color-mix(in srgb, var(--color-shadow-tint) calc(var(--elevation-shadow-tint-alpha-level3) * 100%), transparent); }
.nk-ci-line__ground { fill: var(--color-chrome-surface); }
.nk-ci-line__light { fill: var(--color-surface-highlight); fill-rule: evenodd; }
.nk-ci-line__edge { fill: none; stroke: var(--color-accent-primary); stroke-linejoin: round; transition: stroke .12s var(--motion-easing-standard); }
.nk-ci-line:has(.nk-ci__field:focus) .nk-ci-line__edge { stroke: var(--color-accent-primary-hi); }

/* What stands in the box comes out behind the row where somebody writes. Nothing of it is seen below the upper edge of that row. */
.nk-ci-line__slot { position: absolute; left: 0; right: 0; bottom: 100%; overflow: clip; pointer-events: none; }
.nk-ci-line__content { ${IS_SOLID} box-sizing: border-box; position: absolute; left: calc(var(--space-2) + var(--space-0-5)); right: calc(var(--space-2) + var(--space-0-5)); bottom: 0; margin: 0; padding: calc(var(--space-2) + var(--space-0-5)) var(--space-2) 0; list-style: none; overflow: hidden; overflow-anchor: none; overscroll-behavior: contain; scrollbar-width: thin; pointer-events: auto; }
.nk-ci-line__row { position: relative; margin: 0; padding: 0; }
.nk-ci-line__row::before, .nk-ci-line__above { content: ""; position: absolute; top: 0; left: 0; right: 0; height: var(--space-px); background: var(--color-card-hairline); }
.nk-ci-line__row::before { opacity: var(--nk-ci-hair, 1); }
.nk-ci-line__row:first-child::before { opacity: var(--nk-ci-hair, 0); }
.nk-ci-line__above { left: calc(var(--space-4) + var(--space-0-5)); right: calc(var(--space-4) + var(--space-0-5)); }

/* What says something stands at the left, and "Stop" at the right, beside the round button. */
.nk-ci-line__left, .nk-ci-line__right { position: absolute; z-index: 2; top: calc(var(--space-px) - var(--space-3)); display: flex; gap: var(--space-2); }
.nk-ci-line__left { left: calc(var(--space-8) + var(--space-0-5)); }
.nk-ci-line__right { right: calc(var(--space-16) - var(--space-0-5)); }
/* While they move, each tag has a place of its own on the line. */
.nk-ci-line[data-moves] > :is(.nk-ci-line__left, .nk-ci-line__right) { display: contents; }
.nk-ci-line[data-moves] .nk-ci-tag { z-index: 2; }
@media (prefers-reduced-motion: reduce) { .nk-ci-line__edge { transition: none; } }
`;

/** Something went wrong. In a box as large as the one of the other signs, an x would look smaller than they do. */
const FAILED = <NockerlIcon name="x" className="nk-ci-tag__failed" />;

/** The tags that open something. */
type Opener = 'question' | 'plan' | 'notice' | 'running';
type Tag = Omit<LineTagProps, 'gone' | 'open' | 'controls'> & { opens?: Opener | undefined; onRight?: boolean | undefined };

/** Whether there is more to say than what stands on the tag. */
const saysMore = (notice: NockerlNotice | undefined): boolean => !!notice?.fullText?.trim();

/** All tags in their order: question, plan, what runs (or a notice in its place), and Stop at the end. */
function tagsOf(
  { running, question, notice, onStop, stopping }: Omit<MessageLineProps, 'children' | 'closesOnEscape' | 'onOpenHeight' | 'plan'>,
  planSummary: PlanSummary | undefined,
  toggle: (id: Opener) => void,
): Tag[] {
  const tags: Tag[] = [];
  if (question) tags.push({ id: 'question', opens: 'question', tone: 'question', sign: SIGNS.hand, words: question.line, said: `${question.line}: ${question.title}`, onClick: () => toggle('question') });
  if (planSummary)
    tags.push({
      id: 'plan',
      opens: 'plan',
      sign: <NockerlTaskSign state={planSummary.signState} steps={planSummary.steps} waits={planSummary.waits} size="sm" ariaLabel={null} />,
      words: planSummary.words,
      said: planSummary.said,
      onClick: () => toggle('plan'),
    });
  if (notice) tags.push({ id: 'notice', tone: notice.isError ? 'error' : undefined, sign: notice.icon ?? (notice.isError ? FAILED : undefined), words: notice.line, said: notice.line, isNotice: true, onDismiss: notice.onDismiss, ...(saysMore(notice) && { opens: 'notice', onClick: () => toggle('notice') }) });
  else if (running && running.jobs.length > 0) {
    const { line, time, jobs } = running;
    const said = [line, time && `${line ? 'next' : 'Goes on'} at ${spokenTime(time)}`].filter(Boolean).join(', ') || `${jobs.length} running`;
    // Nothing runs, and a time alone would say nothing. An alarm clock says what it is.
    const isLater = !line && !!time;
    tags.push({ id: 'running', opens: 'running', ...(isLater ? { tone: 'later', sign: SIGNS.alarm, words: time } : { sign: 'dot', words: line || said, time }), said, onClick: () => toggle('running') });
  }
  if (onStop) tags.push({ id: 'stop', onRight: true, sign: SIGNS.stop, words: stopping ? 'Stopping' : 'Stop', said: stopping ? 'Stopping the reply' : 'Stop the reply', off: stopping, onClick: onStop });
  return tags;
}

/** Whether another question has come. When somebody answers one of three somewhere else, the next one is no reason to open the box again. */
const hasCome = (before: NockerlQuestion | undefined, now: NockerlQuestion | undefined): boolean => {
  if (!now || !before) return !!now;
  const [was, is] = [before.of ?? 1, now.of ?? 1];
  return is > was || (is === was && now.id !== before.id);
};

export function MessageLine({ children, closesOnEscape = true, onOpenHeight, ...props }: MessageLineProps) {
  const { running, plan, question, notice, onStop, stopping } = props;
  const isListed = !notice && !!running && running.jobs.length > 0;
  const opensNotice = saysMore(notice);
  // Stabilize identical steps with state so a parent re-rendering during a long chat draws nothing anew,
  // and a render that React discards leaves no side effect.
  const rawPlan = plan && plan.items.length > 0 ? plan.items : undefined;
  const [keptPlan, setKeptPlan] = useState(rawPlan);
  const planItems = sameSteps(keptPlan, rawPlan) ? keptPlan : rawPlan;
  if (planItems !== keptPlan) setKeptPlan(planItems);
  const hasPlan = !!planItems;
  const planSummary = useMemo(() => (planItems ? planSummaryOf(planItems) : undefined), [planItems]);
  const planSteps = useMemo(() => (planItems ? planStepsOf(planItems) : []), [planItems]);

  // It opens by itself for a question. Otherwise somebody opens it, and only one tag at a time has it.
  const [own, setOwn] = useState<Opener | undefined>(question && 'question');
  const [asked, setAsked] = useState(question);
  if (asked !== question) {
    setAsked(question);
    if (hasCome(asked, question)) setOwn('question');
  }
  const isOpen = {
    question: !!question && (question.expanded ?? own === 'question'),
    plan: hasPlan && (plan!.expanded ?? own === 'plan'),
    notice: opensNotice && (notice!.expanded ?? own === 'notice'),
    running: isListed && (running.expanded ?? own === 'running'),
  };
  const open: Opener | undefined = (['question', 'plan', 'notice', 'running'] as const).find((id) => isOpen[id]);
  // An app often takes a question, a plan, a notice or the list away together with its function. It hears all the same that the box has closed.
  const given = useRef({ question, plan, notice, running });
  const say = (id: Opener, next: boolean): void => (props[id] ?? given.current[id])?.onExpandedChange?.(next);
  const change = (id: Opener, next: boolean): void => {
    setOwn((now) => (next ? id : now === id ? undefined : now));
    say(id, next);
    if (next && open && open !== id) say(open, false);
  };

  const onTag = useRef<(id: Opener) => void>(() => {});
  useLayoutEffect(() => void (onTag.current = (id) => change(id, open !== id)));
  const wantedTags = tagsOf(props, planSummary, (id) => onTag.current(id));
  const [wantedContents, jobs] = [open ? [{ id: open }] : [], isListed ? running.jobs : []];
  const next = { running, planItems, question, notice, onStop, stopping, open };
  // What is gone is seen until it has gone, with what it had. The rows of a list that closes stay as they are.
  const [seen, setSeen] = useState({
    ...next,
    last: { question, notice },
    tags: keepGone([], wantedTags),
    contents: keepGone([], wantedContents),
    rows: keepGone([], jobs),
    planRows: keepGone([], planSteps),
  });
  if ((Object.keys(next) as (keyof typeof next)[]).some((one) => seen[one] !== next[one]))
    setSeen({
      ...next,
      last: { question: question ?? seen.last.question, notice: opensNotice ? notice : seen.last.notice },
      tags: keepGone(seen.tags, wantedTags),
      contents: keepGone(seen.contents, wantedContents),
      rows: isListed ? keepGone(seen.contents.some(({ item }) => item.id === 'running') ? seen.rows : [], jobs) : seen.rows,
      planRows: hasPlan ? keepGone(seen.contents.some(({ item }) => item.id === 'plan') ? seen.planRows : [], planSteps) : seen.planRows,
    });
  const { tags, contents, rows, planRows, last } = seen;
  const isThere = contents.length > 0;

  const host = useRef<HTMLDivElement>(null);
  const isShown = (id: Opener): boolean => contents.some(({ item }) => item.id === id);
  const alone = (['question', 'notice'] as const).filter(isShown).map((id) => ({ item: { id: `${id}`, of: `${id}` }, gone: false }));
  const allRows = [
    ...alone,
    ...(isShown('plan') ? planRows.map(({ item, gone }) => ({ item: { id: `plan ${item.id}`, of: 'plan' }, gone })) : []),
    ...(isShown('running') ? rows.map(({ item, gone }) => ({ item: { id: `job ${item.id}`, of: 'running' }, gone })) : []),
  ];
  const takeAway = (): void => {
    if ([...tags, ...contents, ...rows, ...planRows].some(({ gone }) => gone))
      setSeen((was) => ({
        ...was,
        tags: was.tags.filter(({ gone }) => !gone),
        contents: was.contents.filter(({ gone }) => !gone),
        rows: was.rows.filter(({ gone }) => !gone),
        planRows: was.planRows.filter(({ gone }) => !gone),
      }));
  };
  const watch = open === 'question' ? question : open === 'notice' ? notice?.fullText : undefined;
  useLineMovement(host, { open, tags, contents, rows: allRows, watch }, takeAway, onOpenHeight);
  usePlanScroll(host, open === 'plan', planSummary?.activeIndex ?? -1);

  // When a question comes, the caller hears that the box opens for it, and closes for whatever was in it. When the question is answered, or the plan, notice or
  // last job is gone, the box closes. And it stays closed when the next one of them comes.
  const was = useRef<{ question: NockerlQuestion | undefined; open: Opener | undefined; hasPlan: boolean; opensNotice: boolean; isListed: boolean }>({ question: undefined, open: undefined, hasPlan, opensNotice, isListed });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { question, open, hasPlan, opensNotice, isListed };
    if (hasCome(before.question, question) && before.open !== 'question') {
      say('question', true);
      if (before.open) say(before.open, false);
    } else if (before.question && !question && before.open === 'question') change('question', false);
    if (before.hasPlan && !hasPlan && ((plan ?? given.current.plan)?.expanded ?? own === 'plan')) change('plan', false);
    if (before.opensNotice && !opensNotice && ((notice ?? given.current.notice)?.expanded ?? own === 'notice')) change('notice', false);
    if (before.isListed && !isListed && ((running ?? given.current.running)?.expanded ?? own === 'running')) change('running', false);
    given.current = { question, plan, notice, running };
  });

  const announce = useAnnounce();
  const asks = question && `Question: ${question.title}`;
  useEffect(() => {
    if (asks) announce(unseenSaid(asks));
  }, [announce, asks, question?.id]);
  const says = notice?.line;
  useEffect(() => {
    if (says) announce(unseenSaid(says));
  }, [announce, says]);

  // Whoever is with the keyboard in something that closes or goes, is at its tag then, and in the field when the tag goes, too.
  useLayoutEffect(() => {
    const at = document.activeElement;
    const box = host.current!;
    if (!at || !box.contains(at) || !hasRing(at) || !at.closest('.nk-ci-line [inert]')) return;
    const content = at.closest<HTMLElement>('.nk-ci-line__content')?.dataset['content'];
    const tag = content && box.querySelector<HTMLElement>(`button:is([data-tag=${content}], [data-tag=${content}] > *):not([inert], [inert] > *)`);
    (tag || box.querySelector<HTMLElement>('.nk-ci__field'))?.focus({ preventScroll: true });
  });

  // Escape closes the box, and nobody else hears that key then: from inside, and when the focus is nowhere.
  const hearsEscape = !!open && closesOnEscape;
  const onKeyDown = (event: ReactKeyboardEvent): void => {
    if (!hearsEscape || !isEscape(event.nativeEvent)) return;
    spendEscape(event);
    change(open, false);
  };
  const close = useRef(() => {});
  useEffect(() => void (close.current = () => open && change(open, false)));
  useEffect(() => {
    if (!hearsEscape) return;
    const hear = (event: KeyboardEvent): void => {
      const isNowhere = event.target === document.body || event.target === document.documentElement;
      if (!isNowhere || !isEscape(event) || hasLayers()) return;
      spendEscape(event);
      close.current();
    };
    window.addEventListener('keydown', hear, true);
    return () => window.removeEventListener('keydown', hear, true);
  }, [hearsEscape]);

  const id = useId();
  const show = (right: boolean) =>
    tags
      .filter(({ item }) => !!item.onRight === right)
      .map(({ item: { opens, onRight: _, ...tag }, gone }) => <LineTag key={tag.id} {...tag} open={opens && open === opens} controls={opens && isShown(opens) ? `${id}${opens}` : undefined} gone={gone} />);
  return (
    <div ref={host} className={['nk-ci-line', isThere ? 'nk-ci-line--open' : '', tags.length > 0 ? 'nk-ci-line--tagged' : ''].filter(Boolean).join(' ')} onKeyDown={onKeyDown}>
      {tags.length > 0 && <div className="nk-ci-line__left">{show(false)}</div>}
      {isThere && (
        <>
          <svg className="nk-ci-line__draw" aria-hidden="true">
            <path className="nk-ci-line__shadow" />
            <path className="nk-ci-line__ground" />
            <path className="nk-ci-line__light" />
          </svg>
          <div className="nk-ci-line__slot">
            {contents.map(({ item, gone }) =>
              item.id === 'plan' ? (
                <LinePlan key="plan" id={`${id}plan`} rows={planRows} gone={gone} />
              ) : item.id === 'running' ? (
                <ul key="running" id={`${id}running`} className="nk-ci-line__content nk-ci-line__list" data-content="running" role="list" aria-label="What still runs" inert={gone}>
                  {rows.map(({ item: job, gone: goes }) => (
                    <li key={job.id} className="nk-ci-line__row nk-ci-line__item" data-row={`job ${job.id}`} inert={goes}>
                      <RunningJob {...job} />
                    </li>
                  ))}
                </ul>
              ) : (
                <div key={item.id} id={`${id}${item.id}`} className="nk-ci-line__content" data-content={item.id} inert={gone}>
                  <div className="nk-ci-line__row" data-row={item.id}>
                    {item.id === 'question' ? last.question && <LineQuestion {...last.question} isOpen={open === 'question'} /> : last.notice && <LineNotice {...last.notice} />}
                  </div>
                </div>
              ),
            )}
          </div>
        </>
      )}
      {children}
      {isThere && (
        <>
          <div className="nk-ci-line__above" />
          <svg className="nk-ci-line__draw nk-ci-line__draw--edge" aria-hidden="true">
            <path className="nk-ci-line__edge" />
          </svg>
        </>
      )}
      {/* The last one with the keyboard: first what somebody writes, then what he stops. */}
      {tags.length > 0 && <div className="nk-ci-line__right">{show(true)}</div>}
      <ComponentStyles name="message-line" css={MESSAGE_LINE_STYLES} />
    </div>
  );
}

/** CONTAINER: the row where somebody writes stands in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default MessageLine;
