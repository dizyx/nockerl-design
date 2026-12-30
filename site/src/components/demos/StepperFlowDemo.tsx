/**
 * StepperFlowDemo: something that somebody goes through step by step, here a new session. The stepper is at the top, then come the
 * fields of the open step, and "Back" and "Next" below them. "Next" waits until the step has what it needs, the last step shows all
 * of it once more, and the focus goes to the heading of each new step.
 *
 * The stepper, the fields, the rows and the buttons are the published parts. Only the card around them is drawn here.
 */
import { useEffect, useRef, useState } from 'react';
import { NockerlButton, NockerlIcon, NockerlListItem, NockerlRadioGroup, NockerlSelect, NockerlStepper, NockerlSurface, NockerlTextField, type ComposeContract, type NockerlSelectOption } from '@dizyx/nockerl-react';

const STYLES = `
.nk-wz-demo { font-family: var(--font-family-sans); color: var(--color-on-card); }

/* NockerlSurface brings the color, the line around it, the corners of 16 and the shadow. */
.nk-wz {
  max-width: 540px; display: flex; flex-direction: column;
  overflow: hidden;
}
.nk-wz__head { padding: var(--space-5) var(--space-5) var(--space-4); }
.nk-wz__eyebrow { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }

/* The open step, as wide as the stepper. */
.nk-wz__body { position: relative; padding: var(--space-1) var(--space-5) var(--space-5); border-top: var(--space-px) solid var(--color-card-hairline); margin-top: var(--space-2); }
.nk-wz__panel { animation: nk-wz-in .26s cubic-bezier(.2,0,0,1); }
.nk-wz__panel--back { animation-name: nk-wz-in-back; }
@keyframes nk-wz-in { from { opacity: 0; transform: translateX(var(--space-3)); } to { opacity: 1; transform: none; } }
@keyframes nk-wz-in-back { from { opacity: 0; transform: translateX(calc(-1 * var(--space-3))); } to { opacity: 1; transform: none; } }
.nk-wz__title { font-size: var(--font-size-18); font-weight: var(--font-weight-semibold); line-height: var(--font-line-height-24); color: var(--color-on-card); margin: var(--space-4) 0 var(--space-1); }
.nk-wz__title:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-1); border-radius: var(--radius-control); }
.nk-wz__sub { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); margin: 0 0 var(--space-4); }

/* The last step: the rows lie in a sunken box, and each leads back to its step. */
.nk-wz__note { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); display: inline-flex; align-items: center; gap: var(--space-1); margin: 0 0 var(--space-3); }
.nk-wz__note svg { display: block; width: 14px; height: 14px; color: var(--color-accent-primary); }
.nk-wz__summary { margin: 0 0 var(--space-1); border-radius: var(--radius-control); overflow: hidden; background: var(--color-canvas-alt); border: var(--space-px) solid var(--color-outline-subtle); box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 35%, transparent); }

/* "Back" at the left, "Next" at the right. */
.nk-wz__foot { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4) var(--space-5); border-top: var(--space-px) solid var(--color-card-hairline); background: color-mix(in srgb, var(--color-canvas) 35%, transparent); }
.nk-wz__spacer { flex: 1 1 auto; }

/* When it is done, a sign and a sentence take the place of the steps. */
.nk-wz__done { padding: var(--space-8) var(--space-6); display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--space-2); animation: nk-wz-in .3s cubic-bezier(.2,0,0,1); }
.nk-wz__seal { width: var(--space-12); height: var(--space-12); border-radius: var(--radius-pill); display: inline-flex; align-items: center; justify-content: center; margin-bottom: var(--space-2); background: var(--color-accent-primary); color: var(--color-on-accent); box-shadow: var(--nk-shadow-1), inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-wz__seal svg { display: block; width: var(--space-6); height: var(--space-6); }
.nk-wz__done-title { font-size: var(--font-size-18); font-weight: var(--font-weight-semibold); color: var(--color-on-card); }
.nk-wz__done-title:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-1); border-radius: var(--radius-control); }
.nk-wz__done-sub { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); max-width: 34ch; }
.nk-wz-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-4); }
.nk-wz-demo__count b { color: var(--color-accent-primary); }

@media (prefers-reduced-motion: reduce) {
  .nk-wz__panel, .nk-wz__panel--back, .nk-wz__done { animation: none; }
}
`;

const IconCheck = <NockerlIcon name="check" strokeWidth={2.4} />;
const IconArrowL = (<NockerlIcon strokeWidth={2.4}><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></NockerlIcon>);
const IconArrowR = (<NockerlIcon strokeWidth={2.4}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></NockerlIcon>);

const STEPS = ['Basics', 'Model', 'Review'] as const;
type Engine = 'cloud-agent' | 'api-server';
const ENGINES: ReadonlyArray<{ value: Engine; label: string; desc: string }> = [
  { value: 'cloud-agent', label: 'Cloud Agent', desc: 'Runs in the cloud.' },
  { value: 'api-server', label: 'Local Engine', desc: 'Runs on your own computers.' },
];
const PROVIDERS: Record<Engine, string[]> = {
  'cloud-agent': ['cloud-personal', 'cloud-personal-2', 'cloud-work'],
  'api-server': ['local', 'openrouter'],
};
const MODELS: Record<string, string[]> = {
  'cloud-personal': ['Large 2.0', 'Medium 4.6', 'Small 4.6'],
  'cloud-personal-2': ['Large 2.0', 'Medium 4.6'],
  'cloud-work': ['Large 2.0', 'Medium 4.6'],
  local: ['Qwen3-Coder-480B', 'GLM-4.6'],
  openrouter: ['Gemini 2.5 Pro', 'GPT-5.2', 'Llama-4-Maverick'],
};

const ENGINE_LABEL: Record<Engine, string> = { 'cloud-agent': 'Cloud Agent', 'api-server': 'Local Engine' };

/** LEAF: its steps are data, and it takes no content from outside. */
export const compose = {
  tier: 'leaf',
} satisfies ComposeContract;

export default function StepperFlowDemo() {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [done, setDone] = useState(false);
  const [finishing, setFinishing] = useState(false);

  // Live flow state (the real session-creation fields).
  const [name, setName] = useState('');
  const [engine, setEngine] = useState<Engine>('cloud-agent');
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState(''); // '' = Provider default (optional)

  // Per-step "have we tried to advance" → only then surface the inline error.
  const [tried, setTried] = useState<boolean[]>([false, false, false]);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  // Skip the FIRST run of the focus effect: on initial page load nothing should be
  // focused (a fresh demo must load calm, with no ring on an element the user never touched).
  // Focus only moves once the user actually advances / goes back / finishes a step.
  const didMountFocus = useRef(false);

  const nameInvalid = name.trim().length === 0;
  const providerInvalid = provider.length === 0;
  const stepInvalid = (s: number) => (s === 0 ? nameInvalid : s === 1 ? providerInvalid : false);
  const showNameErr = tried[0] && nameInvalid;
  const showProviderErr = tried[1] && providerInvalid;

  // Move focus to the new step's heading (or the completed seal) on transition, but NOT
  // on the initial mount (that would auto-ring the first step's heading on page load). The
  // first effect run is the mount; we no-op it, then move focus on every real step change.
  useEffect(() => {
    if (!didMountFocus.current) {
      didMountFocus.current = true;
      return;
    }
    if (done) doneRef.current?.focus();
    else headingRef.current?.focus();
  }, [step, done]);

  const markTried = (s: number) => setTried((t) => t.map((v, i) => (i === s ? true : v)));

  const goTo = (target: number, direction: 'fwd' | 'back') => {
    setDir(direction);
    setStep(target);
  };

  const next = () => {
    if (stepInvalid(step)) {
      markTried(step);
      return;
    }
    if (step < STEPS.length - 1) goTo(step + 1, 'fwd');
  };
  const back = () => {
    if (step > 0) goTo(step - 1, 'back');
  };
  const finish = () => {
    if (finishing) return;
    setFinishing(true);
    // Simulated async create: holds the button, then reveals the completed seal.
    window.setTimeout(() => {
      setFinishing(false);
      setDone(true);
    }, 1100);
  };
  const restart = () => {
    setDone(false); setStep(0); setDir('back'); setName(''); setEngine('cloud-agent');
    setProvider(''); setModel(''); setTried([false, false, false]);
  };

  const isLast = step === STEPS.length - 1;
  // The Provider / Model string lists become Select options; Model keeps an explicit
  // "Provider default" ('' value) option so it stays reselectable (as the raw <select> was).
  const providerOptions: NockerlSelectOption[] = PROVIDERS[engine].map((p) => ({ value: p, label: p }));
  const modelOptions: NockerlSelectOption[] = [
    { value: '', label: 'Provider default' },
    ...(provider ? (MODELS[provider] ?? []) : []).map((m) => ({ value: m, label: m })),
  ];

  // ── The internal step indicator IS the real NockerlStepper primitive (done = cyan, no
  // green). When the flow is complete every step reads done, so we point current PAST
  // the last index; otherwise it tracks the active step. Completed discs are clickable
  // to jump back (the NockerlStepper turns done steps into real buttons when onStepClick is
  // set); forward jumps stay gated, so we only navigate when the target is behind us. */
  const indicator = (
    <NockerlStepper
      steps={STEPS.map((label) => ({ label }))}
      current={done ? STEPS.length : step}
      orientation="horizontal"
      onStepClick={(i) => {
        if (i < step) goTo(i, 'back');
      }}
    />
  );

  return (
    <div className="nk-wz-demo">
      <style>{STYLES}</style>

      <NockerlSurface as="section" level={2} className="nk-wz" aria-label="Create session">
        <header className="nk-wz__head">
          <p className="nk-wz__eyebrow">Create session · {STEPS[step]}</p>
          {indicator}
        </header>

        {done ? (
          // ── COMPLETED STATE ──
          <div className="nk-wz__done" role="status">
            <span className="nk-wz__seal" aria-hidden="true">{IconCheck}</span>
            <p className="nk-wz__done-title" tabIndex={-1} ref={doneRef}>Session created</p>
            <p className="nk-wz__done-sub">
              “{name.trim()}” is live on {ENGINE_LABEL[engine]} · {provider} · {model || 'provider default'}.
            </p>
            <div style={{ marginTop: 'var(--space-3)' }}>
              <NockerlButton text="Create another" variant="secondary" size="md" onClick={restart} />
            </div>
          </div>
        ) : (
          <>
            {/* ── The active step's CONTENT PANEL ── */}
            <div className="nk-wz__body">
              <div className={`nk-wz__panel${dir === 'back' ? ' nk-wz__panel--back' : ''}`} key={step}>

                {step === 0 && (
                  <>
                    <h3 className="nk-wz__title" tabIndex={-1} ref={headingRef}>Basics</h3>
                    <p className="nk-wz__sub">Give it a name, and choose where it runs. That can’t be changed later.</p>

                    <NockerlTextField
                      label="Session name"
                      value={name}
                      onChange={setName}
                      placeholder="Feature work"
                      helperText="It stands on the chip of the session."
                      errorText={showNameErr ? 'Give the session a name to continue.' : undefined}
                    />

                    <NockerlRadioGroup
                      label="Where it runs"
                      variant="card"
                      orientation="horizontal"
                      options={ENGINES.map((e) => ({ value: e.value, label: e.label, description: e.desc }))}
                      value={engine}
                      onChange={(v) => { setEngine(v as Engine); setProvider(''); setModel(''); }}
                    />
                  </>
                )}

                {step === 1 && (
                  <>
                    <h3 className="nk-wz__title" tabIndex={-1} ref={headingRef}>Model</h3>
                    <p className="nk-wz__sub">Choose a provider for {ENGINE_LABEL[engine]}, and a model if you want.</p>

                    <NockerlSelect
                      label="Provider"
                      options={providerOptions}
                      value={provider || null}
                      onChange={(v) => { setProvider(v); setModel(''); }}
                      placeholder="Select a provider"
                      errorText={showProviderErr ? 'Choose a provider to continue.' : undefined}
                    />

                    <NockerlSelect
                      label="Model"
                      options={modelOptions}
                      value={model}
                      onChange={setModel}
                      placeholder="Provider default"
                      disabled={!provider}
                      helperText="With the default, the provider chooses."
                    />
                  </>
                )}

                {step === 2 && (
                  <>
                    <h3 className="nk-wz__title" tabIndex={-1} ref={headingRef}>Review</h3>
                    <p className="nk-wz__note">{IconCheck} Everything is there. Look at it once more.</p>
                    {/* Each summary row is a NockerlListItem: the value is the primary (emphasized)
                        line, the field name its supporting line, and a trailing nav chevron
                        replaces the "Edit" affordance; the whole row jumps back to its step. */}
                    <div className="nk-wz__summary">
                      <NockerlListItem primary={name.trim()} secondary="Name" chevron onSelect={() => goTo(0, 'back')} />
                      <NockerlListItem primary={ENGINE_LABEL[engine]} secondary="Where it runs" chevron onSelect={() => goTo(0, 'back')} />
                      <NockerlListItem primary={provider} secondary="Provider" chevron onSelect={() => goTo(1, 'back')} />
                      <NockerlListItem primary={model || 'Provider default'} secondary="Model" chevron onSelect={() => goTo(1, 'back')} />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* ── The navigation FOOTER: Back left, Next/Finish right ── */}
            <div className="nk-wz__foot">
              <NockerlButton text="Back" variant="secondary" size="md" leadingIcon={IconArrowL} onClick={back} disabled={step === 0} />
              <span className="nk-wz__spacer" />
              {isLast ? (
                <NockerlButton text="Create session" variant="primary" size="md" onClick={finish} loading={finishing} loadingText="Creating…" />
              ) : (
                <NockerlButton text="Next" variant="primary" size="md" trailingIcon={IconArrowR} onClick={next} />
              )}
            </div>
          </>
        )}
      </NockerlSurface>

      <p className="nk-wz-demo__count">
        {done ? 'Done' : <>Step <b>{step + 1}</b> of {STEPS.length}</>}
      </p>
    </div>
  );
}
