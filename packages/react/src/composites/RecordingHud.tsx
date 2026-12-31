/**
 * NockerlRecordingHud is the pill that says how a recording is doing: a red dot, the time and how loud it is while somebody
 * speaks, and then that the words are on their way, that they are there, or what went wrong. In a chat it stands above the
 * message box, as its `contextAccessory`.
 *
 * It only draws. The microphone, the clock and what comes of it belong to the app.
 *
 * It is the same pill as on Android and in Nockerl Voice. It is always equally high, and only its width goes along with
 * what stands in it. The dot is the one thing in it that is red. Everything else has the ink of the theme and cyan.
 */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, ReactNode, RefObject } from 'react';
import { useAnnounce } from '../announce.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlLogo } from '../primitives/Logo.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlSpinner } from '../primitives/Spinner.js';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from '../spring.js';
import { unseen, unseenSaid } from '../unseen.js';

export type NockerlRecordingHudPhase = 'recording' | 'paused' | 'transcribing' | 'result' | 'error';

export interface NockerlRecordingHudProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * How the recording is doing. While it is `recording` or `paused`, the pill shows the time and how loud it is. After that come
   * `transcribing`, and then `result` or `error`.
   */
  phase?: NockerlRecordingHudPhase | undefined;
  /** How long it is already, ready to read: "0:12". */
  elapsedLabel?: string | undefined;
  /** How loud it is, from 0 to 1, with one value for each bar. The apps of Nockerl have five of them. Without any, there are no bars. */
  amplitudes?: number[] | undefined;
  /** What went wrong, for `error`. */
  errorMessage?: string | undefined;
  /** For `result`: whether the words were put where somebody writes. With `false` they were only copied. */
  pasted?: boolean | undefined;
  /** The words for `transcribing`. */
  transcribingLabel?: string | undefined;
  /** The word for `paused`. */
  pausedLabel?: string | undefined;
  /** The word for a `result` that was pasted. */
  resultPastedLabel?: string | undefined;
  /** The word for a `result` that was copied. */
  resultCopiedLabel?: string | undefined;
  /** `false` leaves out the sign at the start and the line behind it, for a place that shows already whose it is. */
  showBrand?: boolean | undefined;
  /** Another sign at the start than the logo of Nockerl, 16 high: `<NockerlProductMark product="voice" size={16} ariaLabel={null} />`. */
  mark?: ReactNode;
  /** Shows a button at the end, and is called when somebody clicks on it. */
  onCancel?: (() => void) | undefined;
  /** The word on that button. */
  cancelLabel?: string | undefined;
}

/** The same bars as in the apps, in pixels. Even in silence one sees a little of them. */
const BAR = { wide: 3, apart: 3, high: 20, least: 0.08 } as const;
/** How high a bar is. An ear hears that something is twice as loud only when it is ten times as strong, so the numbers go up like that. */
export function barHeight(level: number): number {
  const loud = Math.log(Math.min(1, Math.max(0, level)) * 32_767 + 1) / Math.log(32_768);
  return Math.max(BAR.least, loud) * BAR.high;
}

export const NOCKERL_RECORDING_HUD_STYLES = `
.nk-hud { ${IS_SOLID} box-sizing: border-box; display: inline-flex; padding: var(--space-2) var(--space-4); overflow: hidden;
  border: var(--border-width-floating) solid var(--color-accent-primary); border-radius: var(--radius-pill); background: var(--color-chrome-surface); color: var(--color-on-chrome);
  box-shadow: ${dropShadow('level3')}, inset 0 var(--space-px) 0 var(--color-surface-highlight); font: var(--font-weight-label) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); text-align: left; transition: border-color .2s; }
.nk-hud--error { border-color: var(--color-status-warning); }
/* While the pill moves, what stands in it has its place already, and the pill uncovers it. */
.nk-hud__in { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; gap: var(--space-3); }
.nk-hud__mark { flex: 0 0 auto; display: inline-flex; }
.nk-hud__rule { flex: 0 0 auto; width: var(--space-px); height: var(--space-6); background: var(--color-divider); }
/* As high in every phase, whatever stands in it. */
.nk-hud__content { flex: 0 1 auto; min-width: 0; min-height: var(--space-6); display: inline-flex; align-items: center; gap: var(--space-3); white-space: nowrap; animation: nk-hud-comes .28s cubic-bezier(.2, 0, 0, 1); }
@keyframes nk-hud-comes { from { opacity: 0; } }
.nk-hud__content > * { flex: 0 0 auto; }
.nk-hud__dot { width: var(--space-2); height: var(--space-2); border-radius: var(--radius-pill); background: var(--color-status-error); animation: nk-hud-pulse .6s ease-in-out infinite alternate; }
@keyframes nk-hud-pulse { to { opacity: .3; } }
/* The numbers of this font are all equally wide, so nothing jumps while they count. */
.nk-hud__time { font-family: var(--font-family-mono); color: var(--color-on-canvas); }
.nk-hud__bars { display: block; overflow: visible; }
.nk-hud__bars rect { fill: var(--color-accent-primary); transition: height .08s ease-out, y .08s ease-out; }
.nk-hud--paused .nk-hud__dot { opacity: .5; animation: none; }
.nk-hud--paused .nk-hud__time { color: var(--color-on-chrome-muted); }
.nk-hud--paused .nk-hud__bars rect { fill: var(--color-on-chrome-muted); }
.nk-hud__end { display: inline-flex; align-items: center; gap: var(--space-2); }
.nk-hud__end > svg { flex: 0 0 auto; display: block; width: var(--icon-md); height: var(--icon-md); color: var(--color-accent-primary); }
/* An error can be a whole sentence. It breaks, and nothing of it is cut off. */
.nk-hud--error .nk-hud__end { flex: 0 1 auto; min-width: 0; font-weight: var(--font-weight-light); white-space: normal; overflow-wrap: anywhere; }
.nk-hud--error .nk-hud__end > svg { color: var(--color-status-warning); }
/* Its word ends as far from the edge as the sign begins on the other side, so what is in the pill stands in its middle. For a finger it is as high as the pill. */
.nk-hud .nk-hud__cancel { flex: 0 0 auto; position: relative; margin-inline-end: calc(-1 * var(--space-3)); }
/* The ring of the keyboard stands at its own edge. Further out it would lie on the edge of the pill. */
.nk-hud .nk-hud__cancel:focus-visible { outline-offset: calc(-1 * var(--space-0-5)); }
.nk-hud__cancel::before { content: ""; position: absolute; inset: calc(-1 * var(--space-2)) calc(-1 * var(--space-1)); }
@media (prefers-reduced-motion: reduce) {
  .nk-hud, .nk-hud__bars rect { transition: none; }
  .nk-hud__content, .nk-hud__dot { animation: none; }
}
`;

/** The words are there. What became of them says the word beside it, as in the apps. */
const DONE = (
  <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" fill="currentColor" />
    <path d="M7.5 12.4l3 3 6-6.6" stroke="var(--color-chrome-surface)" />
  </svg>
);

/** As a view on Android moves when its size changes. */
const WIDTH: Spring = { stiffness: 400, damping: 1 };
/** Lets the pill get wider and narrower with what stands in it. `what` is another one whenever that needs another width. */
function useSoftWidth(pill: RefObject<HTMLDivElement | null>, what: string): void {
  /** How wide somebody sees it, and 0 as long as nobody does. */
  const wide = useRef<Moving>({ at: 0, speed: 0 });
  useEffect(() => {
    const sizes = new ResizeObserver(([one]) => void (wide.current.at = one!.borderBoxSize[0]!.inlineSize));
    sizes.observe(pill.current!);
    return () => sizes.disconnect();
  }, [pill]);
  useLayoutEffect(() => {
    const box = pill.current!;
    const inside = box.firstElementChild as HTMLElement;
    const now = wide.current;
    const to = parseFloat(getComputedStyle(box).width);
    if (now.at === 0 || isStill(now, to, 1) || wantsLessMotion()) return;
    const free = (): void => void (box.style.width = inside.style.cssText = '');
    // A sixty-fourth of a pixel gets lost on the way through a style, and no error may break because of that.
    inside.style.cssText = `flex: none; width: calc(${getComputedStyle(inside).width} + .05px)`;
    const draw = (): void => void (box.style.width = `${now.at}px`);
    draw();
    const step = (): boolean => {
      pull(now, to, WIDTH);
      return isStill(now, to, 1);
    };
    const stop = play(step, draw, free);
    return () => {
      stop();
      free();
    };
  }, [pill, what]);
}

/**
 * How a recording is doing.
 *
 * @example
 * <NockerlRecordingHud phase="recording" elapsedLabel="0:12" amplitudes={levels} onCancel={cancelRecording} />
 */
export const NockerlRecordingHud = forwardRef<HTMLDivElement, NockerlRecordingHudProps>(function NockerlRecordingHud(
  {
    phase = 'recording',
    elapsedLabel = '',
    amplitudes = [],
    errorMessage = '',
    pasted = true,
    transcribingLabel = 'Transcribing…',
    pausedLabel = 'Paused',
    resultPastedLabel = 'Pasted',
    resultCopiedLabel = 'Copied',
    showBrand = true,
    mark = <NockerlLogo size={16} ariaLabel={null} />,
    onCancel,
    cancelLabel = 'Cancel',
    className,
    ...rest
  },
  ref,
) {
  const pill = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => pill.current!, []);

  const isLive = phase === 'recording' || phase === 'paused';
  const words = { recording: 'Recording', paused: pausedLabel, transcribing: transcribingLabel, result: pasted ? resultPastedLabel : resultCopiedLabel, error: `Error: ${errorMessage}` }[phase];
  useSoftWidth(pill, [phase, words, elapsedLabel.length, amplitudes.length, showBrand, onCancel && cancelLabel].join());

  // It is read out once for each phase. The time goes on with every second, and nobody could listen to that.
  const announce = useAnnounce();
  useEffect(() => announce(unseenSaid(words)), [announce, words]);

  return (
    <div role="group" aria-label={unseenSaid(isLive && elapsedLabel ? `${words}, ${elapsedLabel}` : words)} {...rest} ref={pill} className={['nk-hud', `nk-hud--${phase}`, className].filter(Boolean).join(' ')}>
      <div className="nk-hud__in">
        {showBrand && (
          <>
            <span className="nk-hud__mark" aria-hidden="true">
              {mark}
            </span>
            <span className="nk-hud__rule" />
          </>
        )}
        <span key={phase} className="nk-hud__content" aria-hidden="true">
          {isLive ? (
            <>
              <span className="nk-hud__dot" />
              {elapsedLabel && <span className="nk-hud__time">{elapsedLabel}</span>}
              {amplitudes.length > 0 && <Bars levels={amplitudes} />}
              {phase === 'paused' && <span>{unseen(pausedLabel)}</span>}
            </>
          ) : (
            <span className="nk-hud__end">
              {phase === 'transcribing' ? <NockerlSpinner size="xs" track /> : phase === 'error' ? SIGNS.risk : DONE}
              <span>{unseen(phase === 'error' ? errorMessage : words)}</span>
            </span>
          )}
        </span>
        {onCancel && <NockerlButton className="nk-hud__cancel" text={cancelLabel} variant="ghost" size="sm" onClick={onCancel} />}
      </div>
      <ComponentStyles name="recording-hud" css={NOCKERL_RECORDING_HUD_STYLES} />
    </div>
  );
});

function Bars({ levels }: { levels: number[] }) {
  const wide = levels.length * (BAR.wide + BAR.apart) - BAR.apart;
  return (
    <svg className="nk-hud__bars" width={wide} height={BAR.high} viewBox={`0 0 ${wide} ${BAR.high}`}>
      {levels.map((level, i) => {
        const high = barHeight(level);
        return <rect key={i} x={i * (BAR.wide + BAR.apart)} y={(BAR.high - high) / 2} width={BAR.wide} height={high} rx={BAR.wide / 2} />;
      })}
    </svg>
  );
}

/** LEAF: what stands in it are words and numbers, and a sign. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlRecordingHud;
