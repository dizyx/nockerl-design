/**
 * NockerlTextArea is a field for a text of several lines. It sinks in like every field, its label stands above it, and it grows while somebody types.
 *
 * With a microphone it is the field for a prompt, because a long one is easier to say than to type. Its letters are a little larger then, and a line below
 * them has the microphone at its end. While somebody speaks, the pill of the recording stands in the middle of the field. The field keeps its height
 * meanwhile, and grows as soon as the words are there.
 */
import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode, TextareaHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useGrowsWithText } from '../growsWithText.js';
import { focusIsLost, hasRing } from '../opening.js';
import { NockerlButton } from '../primitives/Button.js';
import { FIELD_SIGN, type FieldStatus } from '../primitives/Field.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlWell } from '../primitives/Well.js';
import { NockerlRecordingHud, type NockerlRecordingHudPhase, type NockerlRecordingHudProps } from './RecordingHud.js';

/** A recording that somebody has begun in a field. What the pill shows is the same as in `NockerlRecordingHud`. */
export interface NockerlFieldRecording
  extends Pick<NockerlRecordingHudProps, 'elapsedLabel' | 'amplitudes' | 'errorMessage' | 'transcribingLabel' | 'pausedLabel' | 'mark'> {
  /** How it is doing. When the words are there, they are the result, and the recording is over. */
  phase: Exclude<NockerlRecordingHudPhase, 'result'>;
  /** Called when somebody clicks on "Cancel". The field is then as it was before. */
  onCancel: () => void;
  /** Called when somebody clicks on the check, because he has said everything. */
  onDone: () => void;
  /** Shows "Try again" for an `error`, and is called when somebody clicks on it. */
  onRetry?: (() => void) | undefined;
}

/**
 * NockerlTextArea extends the native textarea attributes (minus the `value` it narrows to
 * `string`) + forwards a ref to the underlying <textarea>, merged with the internal
 * auto-grow measurement ref so BOTH run. `name`, `onBlur`, `required`, and aria-* /
 * data-* pass straight through to the <textarea>; the value-change
 * callback is the unified `onChange` (value-first `(value) => void`). The native DOM
 * `onChange` is also Omitted so the custom value-first handler doesn't collide with it.
 */
export interface NockerlTextAreaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  /** What goes into the field. It stands above it. */
  label: string;
  /** `false` leaves the label to a screen reader, for a field that says by itself what it is for. */
  showLabel?: boolean | undefined;
  /** The text in the field. */
  value: string;
  /** Called with the new text when it changes. */
  onChange?: ((value: string) => void) | undefined;
  /** Stands in the field while it is empty. */
  placeholder?: string | undefined;
  /** A line below the field. An error or `statusText` takes its place. */
  helperText?: string | undefined;
  /** What is wrong. The edge of the field turns red, and these words stand below it. */
  errorText?: string | undefined;
  /** Says how it is, with a sign: `error` is red, `warning` yellow, and `success` has a gray check and no color. `errorText` counts more. */
  status?: FieldStatus | undefined;
  /** The words below the field for its `status`. */
  statusText?: string | undefined;
  /** Puts a red star behind the label. A form can't be sent while the field is empty. */
  required?: boolean | undefined;
  /** Dims the field, and nobody can write in it. */
  disabled?: boolean | undefined;
  /** Nobody can change the text, only read and copy it. */
  readOnly?: boolean | undefined;
  /** Counts the letters below the field. Somebody can write more than that, and then it is an error. */
  maxLength?: number | undefined;
  /** How many lines it has at the beginning. */
  minRows?: number | undefined;
  /** How many lines it grows to while somebody types. After that it scrolls. */
  maxRows?: number | undefined;
  /**
   * How many lines it shows while nobody writes in it, such as 2 in a list of prompts. The last one ends with "…", and a click shows all of them again.
   * Only in a field with a microphone.
   */
  restRows?: number | undefined;
  /**
   * Shows a microphone at the lower end, and is called when somebody clicks on it. It is for every field where somebody writes a prompt. The app records,
   * and puts the words behind the ones that are in `value`.
   */
  onMic?: (() => void) | undefined;
  /** Turns the microphone off, for example while another field records. */
  micDisabled?: boolean | undefined;
  /** How the recording is doing that somebody has begun here. As long as there is one, the field shows it, and nobody can type. */
  recording?: NockerlFieldRecording | undefined;
  /** Something at the start of the line with the microphone, like a button with the account. */
  accessory?: ReactNode;
  /** Something at the end of the first line, like a small cross that takes the field away. Only in a field with a microphone. */
  corner?: ReactNode;
}

/** In pixels: one line of the words, and of the ones in a field for a prompt. */
const LINE = 20;
const LARGE = 22;
/** Above the words of a prompt. */
const TOP = 11;
/** The line with the microphone. With one line of words, the field is 88 high. */
const LOWER = 53;
/** So wide a field has to be, so that the pill has room between "Cancel" and the check. */
const NARROW = 340;
/** So long the recording takes to go away, and to come. */
const GOES = 160;
const COMES = '.28s var(--motion-easing-standard)';

export const NOCKERL_TEXT_AREA_STYLES = `
.nk-area { min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); overflow-wrap: break-word; }
.nk-area__label { font-size: var(--font-size-12); font-weight: var(--font-weight-label); color: var(--color-on-card); line-height: var(--font-line-height-20); }
.nk-area__req { color: var(--color-on-card-error); margin-left: var(--space-0-5); }
.nk-area__input {
  /* Nothing at its sides, so that its words begin where the ones of every other field begin. */
  display: block; width: 100%; box-sizing: border-box; padding: var(--space-0-5) 0;
  background: transparent; border: 0; outline: none; resize: none;
  color: var(--color-on-card); font: inherit; font-size: var(--font-size-14); line-height: var(--font-line-height-20);
  overflow-y: auto;
}
.nk-area__input::placeholder { color: color-mix(in srgb, var(--color-on-card-muted) 70%, transparent); }
.nk-area__input:disabled { color: var(--color-on-card-muted); cursor: not-allowed; -webkit-text-fill-color: var(--color-on-card-muted); }
/* the footer row, when there is something in it: helper / error on the left, counter on the right. */
.nk-area__footer { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); min-height: var(--font-line-height-16); }
.nk-area__help { overflow-wrap: anywhere; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); margin: 0; }
.nk-area__help.is-error { color: var(--color-on-card-error); display: flex; align-items: center; gap: var(--space-1); }
.nk-area__help > span { flex: 0 0 auto; }
.nk-area__help svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
/* the help line tone for the warning / success rungs of the ladder (icon + text). */
.nk-area__help.is-warning { color: var(--color-status-warning); display: flex; align-items: center; gap: var(--space-1); }
.nk-area__help.is-success { display: flex; align-items: center; gap: var(--space-1); }
.nk-area__count { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.nk-area__count.is-error { color: var(--color-on-card-error); font-weight: var(--font-weight-label); }
/* A field for a prompt: larger words, and a line below them. What stands in it is measured by the field, and not by the window. */
.nk-area__well.nk-area__well--prompt { position: relative; display: grid; grid-template: auto minmax(${LOWER}px, auto) / minmax(0, 1fr); padding: 0;
  container-type: inline-size; contain-intrinsic-inline-size: calc(var(--space-16) * 4); }
/* Beside the words, the whole field takes a click, and says so. While it records or cannot be written in, it does not. */
.nk-area__well--prompt { cursor: text; }
.nk-area__well--prompt.nk-area__well--records { cursor: auto; }
.nk-area__well--prompt.is-disabled { cursor: not-allowed; }
.nk-area__well--prompt > .nk-area__input { grid-area: 1 / 1; width: calc(100% - 2 * var(--space-3)); margin: ${TOP}px var(--space-3) 0; padding: 0;
  font-size: var(--font-size-16); font-weight: var(--font-weight-light); line-height: ${LARGE}px; }
/* At rest the first lines of a long text lie on the field, the last one with a sign that there is more. The field keeps its words for a screen reader and the search. */
.nk-area__well--rests > .nk-area__input { color: transparent; }
.nk-area__rest { grid-area: 1 / 1; box-sizing: border-box; width: calc(100% - 2 * var(--space-3)); margin: ${TOP}px var(--space-3) 0; padding: 0; pointer-events: none;
  color: var(--color-on-card); font-size: var(--font-size-16); font-weight: var(--font-weight-light); line-height: ${LARGE}px;
  white-space: pre-wrap; overflow-wrap: break-word; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; }
.nk-area__well--corner > .nk-area__rest { width: calc(100% - var(--space-10) - var(--space-3));
  margin-inline-start: var(--space-3); margin-inline-end: var(--space-10); }
.nk-area__with { grid-area: 2 / 1; align-self: end; justify-self: start; display: flex; align-items: center; box-sizing: border-box; max-width: calc(100% - var(--space-12)); min-height: var(--space-10); margin-bottom: var(--space-1); }
/* Something at the end of the first line, like a small cross that takes the field away. It stands on the edge of the field, and what is in it stands in the middle of it. */
.nk-area__well--prompt > .nk-area__corner { position: absolute; inset-inline-end: 0; top: 0; box-sizing: border-box; display: grid; place-items: center;
  width: var(--space-10); height: calc(var(--space-10) + var(--space-1)); }
/* What stands in the corner is above the room that the microphone has for a finger, and that reaches under it. */
.nk-area__well--prompt > .nk-area__corner > * { position: relative; z-index: 1; }
/* With something in the corner, the words end where it begins: 40 free at their end, and not 12. */
.nk-area__well--prompt.nk-area__well--corner > .nk-area__input { width: calc(100% - var(--space-10) - var(--space-3));
  margin-inline-start: var(--space-3); margin-inline-end: var(--space-10); }
.nk-area__with > * { min-width: 0; }
/* The microphone, and the check of a recording: one button, which goes from the one place to the other. */
.nk-area__end.nk-ico { position: absolute; inset-inline-end: var(--space-1); bottom: var(--space-1); color: var(--color-on-chrome); }
.nk-area__end::before { content: ""; position: absolute; inset: calc(-1 * var(--space-1)); }
.nk-area__well.is-focus > .nk-area__end.nk-ico { color: var(--color-accent-primary); }
.nk-area__signs { display: grid; place-items: center; }
.nk-area__sign { grid-area: 1 / 1; opacity: 0; transform: scale(.6); }
.nk-area__sign > svg { stroke-width: 1.6; }
.nk-area__sign + .nk-area__sign > svg { stroke-width: 2.2; }
.nk-area__sign--on { opacity: 1; transform: none; }
/* While it records, only what belongs to the recording can be clicked on. What was written stays above it. */
.nk-area__well--records > .nk-area__input { pointer-events: none; }
.nk-area__well--records > .nk-area__with { opacity: 0; }
/* It fades while somebody speaks, and its room stays, so that the words keep their lines. */
.nk-area__well--records > .nk-area__corner { opacity: 0; }
.nk-area__well.nk-area__well--records > .nk-area__end.nk-ico { inset-inline-end: calc(var(--space-2) - var(--space-px)); bottom: calc(var(--space-1) + var(--space-0-5)); color: var(--color-on-accent);
  box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-core-white) 28%, transparent); }
.nk-area__says { grid-area: 2 / 1; display: grid; }
.nk-area__says[inert] { opacity: 0; }
/* On its way out it keeps the place it had, at the top of the whole field, and as high as an empty one, so the pill fades where it stood. */
.nk-area__says--free { grid-area: 1 / 1 / -1; }
.nk-area__says--free[inert] { align-self: start; }
/* "Cancel", the pill, and the room for the check. The pill stands in the middle of the field, and not of what the other two leave. */
.nk-area__row { box-sizing: border-box; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; align-content: center; gap: var(--space-0-5);
  padding-block: calc(var(--space-1) + var(--space-px)); padding-inline: calc(var(--space-1) + var(--space-0-5)) calc(var(--space-2) - var(--space-px)); }
.nk-area__row > .nk-btn { justify-self: start; padding-inline: var(--space-3); color: var(--color-on-chrome); white-space: nowrap; }
.nk-area__row > :last-child { justify-self: end; }
/* It ends where the microphone ended. */
.nk-area__row > .nk-btn:last-child { margin-inline-end: calc(-1 * var(--space-1)); }
.nk-area__row > span { width: var(--space-10); height: var(--space-10); }
/* Nothing is written yet, so the recording has all of the field. */
.nk-area__well--free > .nk-area__input { opacity: 0; }
.nk-area__well.nk-area__well--free > .nk-area__end.nk-ico { bottom: calc(50% - var(--space-5)); }
@container (max-width: ${NARROW}px) {
  .nk-area__row { grid-template-columns: 1fr auto; align-content: end; }
  .nk-area__row > .nk-hud { grid-area: 1 / 1 / auto / -1; justify-self: center; }
  .nk-area__well.nk-area__well--free > .nk-area__end.nk-ico { bottom: calc(var(--space-1) + var(--space-0-5)); }
}
@media (prefers-reduced-motion: no-preference) {
  .nk-area__well--prompt > :is(.nk-area__input, .nk-area__with, .nk-area__corner, .nk-area__says) { transition: opacity ${GOES}ms; }
  .nk-area__says { animation: nk-area-comes ${COMES}; }
  .nk-area__end.nk-ico { transition: inset-inline-end ${COMES}, bottom ${COMES}, background-color ${GOES}ms, transform .12s var(--motion-easing-standard), filter .12s; }
  .nk-area__sign { transition: opacity var(--motion-duration-fast) var(--motion-easing-standard), transform var(--motion-duration-fast) var(--motion-easing-standard); }
}
@keyframes nk-area-comes { 0%, 25% { opacity: 0; } }
`;

const words = (...all: (string | false | undefined)[]): string => all.filter(Boolean).join(' ');

/** A field for a text of several lines, and with `onMic` the one for a prompt. */
export const NockerlTextArea = forwardRef<HTMLTextAreaElement, NockerlTextAreaProps>(function NockerlTextArea(
  {
    label,
    showLabel = true,
    value,
    onChange,
    placeholder,
    helperText,
    errorText,
    status,
    statusText,
    required = false,
    disabled = false,
    readOnly = false,
    maxLength,
    minRows = 3,
    maxRows = 8,
    restRows,
    onMic,
    micDisabled = false,
    recording,
    accessory,
    corner,
    className,
    style,
    id: givenId,
    'aria-describedby': describedBy,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const ownId = useId();
  const id = givenId ?? ownId;
  const helpId = `${id}-help`;
  const field = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  /** Whether anything in the field has the keyboard, also the microphone, the corner or the accessory. */
  const [inside, setInside] = useState(false);
  /** Whether it is small now and its words are longer than that, so that a sign lies over them. */
  const [rests, setRests] = useState(false);

  // Validation ladder precedence: errorText / over-cap force 'error'; otherwise the
  // caller's `status` (warning / success) drives the treatment. Color is never the only
  // signal. Every rung pairs the well border with an icon-carrying help line.
  const overCap = maxLength != null && value.length > maxLength;
  const effectiveStatus: FieldStatus | undefined = errorText || overCap ? 'error' : status;
  const invalid = effectiveStatus === 'error';
  const inert = disabled || readOnly;

  let message: string | undefined;
  if (errorText) message = errorText;
  else if (overCap) message = `${value.length - maxLength!} characters over the limit.`;
  else if (effectiveStatus && statusText) message = statusText;
  else message = helperText;

  const sign = effectiveStatus && FIELD_SIGN[effectiveStatus];

  const isPrompt = Boolean(onMic || recording || accessory);
  // While nobody is in it and nobody records, a long text shows only its first lines. A field can never be higher than its `maxRows`.
  const restLines = isPrompt && restRows != null ? Math.min(restRows, maxRows) : undefined;
  const restHigh = restLines !== undefined && !inside && !recording ? restLines * LARGE : undefined;
  // Whatever nobody has typed here comes from the app: words that somebody has said, for example.
  const typed = useRef<string | undefined>(undefined);
  useGrowsWithText(field, value, {
    most: maxRows * (isPrompt ? LARGE : LINE),
    typed: isPrompt ? typed : undefined,
    rest: restHigh,
    onRest: setRests,
  });

  // It goes away and does not vanish, so what it showed last is still needed for a moment, and where it stood: at the top of the whole field when
  // there were no words yet, and otherwise on the line below them.
  const [last, setLast] = useState<{ recording: NockerlFieldRecording; isFree: boolean }>();
  if (recording && recording !== last?.recording) setLast({ recording, isFree: value === '' });
  const isOver = last !== undefined && !recording;
  useEffect(() => {
    if (!isOver) return;
    const gone = setTimeout(() => setLast(undefined), GOES);
    return () => clearTimeout(gone);
  }, [isOver]);

  // Whoever works in the field with the keyboard stays in it: first on the check, which was the microphone, and with the words he is behind them.
  const end = useRef<HTMLButtonElement>(null);
  const phase = recording?.phase;
  const before = useRef(phase);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = phase;
    if (was === phase) return;
    const at = document.activeElement;
    if (!focusIsLost() && at !== field.current) return;
    const to = phase === 'recording' ? end.current : field.current;
    to?.focus({ preventScroll: true, focusVisible: hasRing(at) });
  }, [phase]);

  const mic = recording ? undefined : onMic;
  const isLive = phase === 'recording' || phase === 'paused';

  // A click beside the words goes into the field, and the cursor stands behind them. What has a place of its own, the words, the microphone and what
  // the accessory holds, does what it does. While it records, and while it is disabled, the field takes nothing.
  const onWellDown = (e: MouseEvent<HTMLElement>): void => {
    if (!isPrompt || recording || disabled) return;
    const hit = (e.target as Element).closest('textarea, button, a, input, select, [tabindex]');
    // Only what is in the field counts. A window around it can have the focus itself.
    if (hit && e.currentTarget.contains(hit)) return;
    e.preventDefault();
    field.current?.focus();
    field.current?.setSelectionRange(value.length, value.length);
  };

  return (
    <div className={words('nk-area', className)} style={style}>
      {showLabel && (
        <label className="nk-area__label" htmlFor={id}>
          {label}
          {required && (
            <span className="nk-area__req" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <NockerlWell
        layout="area"
        onMouseDown={isPrompt ? onWellDown : undefined}
        onFocus={() => setInside(true)}
        onBlur={(e) => {
          // A key that goes from one thing in the field to another leaves the focus in the field.
          const next = e.relatedTarget;
          if (next instanceof Node && e.currentTarget.contains(next)) return;
          setInside(false);
        }}
        className={words(
          'nk-area__well',
          isPrompt && 'nk-area__well--prompt',
          isPrompt && corner ? 'nk-area__well--corner' : undefined,
          recording && 'nk-area__well--records',
          recording && value === '' && 'nk-area__well--free',
          rests && 'nk-area__well--rests',
          focused && !inert && !recording && 'is-focus',
          effectiveStatus && !recording && `is-${effectiveStatus}`,
          disabled && 'is-disabled',
          readOnly && 'is-readonly',
        )}
      >
        <textarea
          aria-label={showLabel ? undefined : label}
          {...rest}
          id={id}
          ref={(el) => {
            // Both need it: what measures its height, and the app.
            field.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
          className="nk-area__input"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly || recording !== undefined}
          required={required || undefined}
          rows={minRows}
          aria-invalid={invalid || undefined}
          aria-describedby={[describedBy, message ? helpId : ''].filter(Boolean).join(' ') || undefined}
          onChange={
            inert || recording
              ? undefined
              : (e) => {
                  typed.current = e.target.value;
                  onChange?.(e.target.value);
                }
          }
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {rests && restLines !== undefined && (
          <div aria-hidden="true" className="nk-area__rest" style={{ WebkitLineClamp: restLines }}>
            {value}
          </div>
        )}
        {isPrompt && corner && (
          <div className="nk-area__corner" inert={recording !== undefined}>
            {corner}
          </div>
        )}
        {accessory && (
          <div className="nk-area__with" inert={recording !== undefined}>
            {accessory}
          </div>
        )}
        {last && <Says recording={last.recording} isFree={last.isFree} isOver={isOver} freeHigh={TOP + minRows * LARGE + LOWER} />}
        {(mic || isLive) && (
          <NockerlIconButton
            ref={end}
            className="nk-area__end"
            variant={isLive ? 'filled-circle' : 'plain'}
            label={isLive ? 'Done' : `Voice input, ${label}`}
            icon={
              <span className="nk-area__signs">
                <span className={words('nk-area__sign', !isLive && 'nk-area__sign--on')}>{SIGNS.mic}</span>
                <span className={words('nk-area__sign', isLive && 'nk-area__sign--on')}>{SIGNS.check}</span>
              </span>
            }
            disabled={!isLive && (inert || micDisabled)}
            onClick={recording ? recording.onDone : mic}
          />
        )}
      </NockerlWell>
      {(message || maxLength != null) && (
        <div className="nk-area__footer">
          {message ? (
            <p id={helpId} className={words('nk-area__help', effectiveStatus && `is-${effectiveStatus}`)} role={invalid ? 'alert' : undefined}>
              {sign && <span aria-hidden="true">{sign}</span>}
              {message}
            </p>
          ) : (
            <span />
          )}
          {maxLength != null && (
            <span className={words('nk-area__count', overCap && 'is-error')} aria-hidden="true">
              {value.length} / {maxLength}
            </span>
          )}
        </div>
      )}
      <ComponentStyles name="text-area" css={NOCKERL_TEXT_AREA_STYLES} />
    </div>
  );
});

/**
 * What stands in the field while it records: "Cancel", the pill in the middle, and room for the check, or "Try again".
 * `isFree` is whether there were no words, so the pill stood in the middle of the whole field. On its way out it keeps that place, and stays as
 * high as an empty field however much the field grows, so the pill fades where it stood.
 */
function Says({
  recording: { onCancel, onDone: _, onRetry, ...pill },
  isFree,
  isOver,
  freeHigh,
}: {
  /** The recording, and its words, as long as it is to be seen. */
  recording: NockerlFieldRecording;
  isFree: boolean;
  isOver: boolean;
  /** How high an empty field is, in pixels. */
  freeHigh: number;
}) {
  return (
    <div
      className={words('nk-area__says', isFree && 'nk-area__says--free')}
      inert={isOver}
      style={isOver && isFree ? { minHeight: freeHigh } : undefined}
    >
      <div className="nk-area__row">
        <NockerlButton variant="ghost" text="Cancel" onClick={onCancel} />
        <NockerlRecordingHud {...pill} />
        {pill.phase === 'error' && onRetry ? <NockerlButton variant="ghost" text="Try again" onClick={onRetry} /> : <span />}
      </div>
    </div>
  );
}

/** LEAF: it is the field for several lines. What stands in the line below the words are words of the app, and a button. */
export const compose = { tier: 'leaf', owns: ['textarea'] } satisfies ComposeContract;

export default NockerlTextArea;
