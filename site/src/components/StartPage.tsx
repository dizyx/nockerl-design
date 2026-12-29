/**
 * StartPage: what the first page shows. A chat on the ground of Nockerl, and below it a wall of parts. All of them are the real ones, and one can use them.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  NockerlAvatar, NockerlBadge, NockerlButton, NockerlChatInput, NockerlChip, NockerlCodeBlock, NockerlFacetedBackground, NockerlGauge, NockerlIcon, NockerlLink,
  NockerlMessage, NockerlSegmentedControl, NockerlSlider, NockerlSparkline, NockerlStatusDot, NockerlSurface, NockerlSwitch, NockerlSystemLine, NockerlToast, NockerlToolCard,
  type NockerlCodePiece, type NockerlRunningJob,
} from '@dizyx/nockerl-react';

const nothing = (): void => {};
const terminal = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const plus = <NockerlIcon path="M12 5v14M5 12h14" />;
const robot = <NockerlIcon path="M12 8V4H8M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM2 14h2M20 14h2M15 13v2M9 13v2" />;
const clock = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </NockerlIcon>
);

const JOBS: NockerlRunningJob[] = [
  { id: 'tests', line: 'Run all tests of the app', icon: terminal, family: 'shellFs', time: '4m 12s' },
  { id: 'storage', line: 'Find all uses of the storage', icon: robot, family: 'agent', time: '1m 5s' },
  { id: 'timer', line: 'Goes on at 3:30 PM', icon: clock, time: 'in 10 min' },
];

const STYLES = `
.nk-start { position: relative; isolation: isolate; overflow: hidden; border-radius: var(--radius-card); border: var(--space-px) solid var(--color-card-hairline); padding: var(--space-4) var(--space-4) var(--space-5); font-family: var(--font-family-sans); }
.nk-start__facets { position: absolute; inset: 0; z-index: -1; }
.nk-start__chat { max-width: 40rem; margin: 0 auto; }
.nk-start__box { padding-top: var(--space-10); }
.nk-wall { container-type: inline-size; font-family: var(--font-family-sans); }
.nk-wall__grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-4); }
.nk-wall__one { grid-column: span 2; display: flex; flex-direction: column; min-width: 0; padding: var(--space-4); }
.nk-wall__one--half { grid-column: span 3; }
@container (max-width: 40rem) { .nk-wall__grid { grid-auto-flow: dense; } .nk-wall__one { grid-column: span 3; } .nk-wall__one--half { grid-column: span 6; } }
.nk-wall__part { flex: 1; min-height: 6.5rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); min-width: 0; }
.nk-wall__part--full > * { width: 100%; min-width: 0; }
.nk-wall__name { margin-top: var(--space-3); padding-top: var(--space-3); border-top: var(--space-px) solid var(--color-card-hairline); font-size: var(--font-size-12); }
.nk-wall__faces { display: flex; } .nk-wall__faces > * + * { margin-left: calc(-1 * var(--space-2)); }
.nk-wall__type { font-size: 3.5rem; line-height: 1; font-weight: var(--font-weight-thin); letter-spacing: var(--font-tracking-snug); color: var(--color-on-card); }
`;

/**
 * A chat on the facets. The message box works, and what somebody sends shows up. A moment after the page is there, the box opens once by itself
 * and closes again, so that everybody sees how the parts move. Not for somebody who wants less motion, and not any more as soon as somebody does
 * something in it.
 */
export function StartStage(): ReactNode {
  const [text, setText] = useState('');
  const [said, setSaid] = useState('Is the new login ready?');
  const [jobs, setJobs] = useState(JOBS);
  const [isOpen, setOpen] = useState(false);
  const isUsed = useRef(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const turn = (open: boolean) => (): void => {
      if (!isUsed.current) setOpen(open);
    };
    const timers = [window.setTimeout(turn(true), 1600), window.setTimeout(turn(false), 5200)];
    return () => timers.forEach(window.clearTimeout);
  }, []);
  const use = (): void => void (isUsed.current = true);
  const stop = (id: string) => (): void => {
    setJobs((all) => all.map((job) => (job.id === id ? { ...job, stopping: true } : job)));
    window.setTimeout(() => setJobs((all) => all.filter((job) => job.id !== id)), 600);
  };
  const running = jobs.filter(({ id }) => id !== 'timer').length;
  return (
    <div className="nk-start not-content" onPointerDownCapture={use} onKeyDownCapture={use}>
      <style>{STYLES}</style>
      <div className="nk-start__facets"><NockerlFacetedBackground bare>{null}</NockerlFacetedBackground></div>
      <div className="nk-start__chat">
        <NockerlMessage from="user" status="sent">{said}</NockerlMessage>
        <NockerlMessage from="agent" meta={['3:18 PM', '1m 12s']}>
          <NockerlToolCard name="Bash" line="bun test login" icon={terminal} family="shellFs" status="done" time="4.2s">
            <NockerlCodeBlock size="slim" code={'48 pass\n0 fail'} />
          </NockerlToolCard>
          <p>It is. All 48 tests pass, also the three new ones for a wrong password.</p>
        </NockerlMessage>
        <NockerlSystemLine text="Check-in" icon={clock} line="Look at the numbers of today" time="3:20 PM" fullText={'Look at the numbers of today.\n\nWhen nothing is new, say it in one sentence.'} />
        <div className="nk-start__box">
          <NockerlChatInput
            value={text} onValueChange={setText} onMic={nothing} onAttach={nothing} placeholder="Message Nockerl"
            running={{
              line: running > 0 ? `${running} running` : undefined, time: '3:30 PM', expanded: isOpen, onExpandedChange: setOpen,
              jobs: jobs.map((job) => (job.id === 'timer' ? job : { ...job, onStop: stop(job.id) })),
            }}
            onSend={() => { if (text.trim()) setSaid(text.trim()); setText(''); }}
          />
        </div>
      </div>
    </div>
  );
}

/** A box without a head does not say its language, so the colors come along with the code. */
const CODE: NockerlCodePiece[][] = [
  [{ text: 'export function', kind: 'keyword' }, { text: ' ' }, { text: 'peaks', kind: 'function' }, { text: '(line: ' }, { text: 'number', kind: 'type' }, { text: ') {' }],
  [
    { text: '  ' }, { text: 'return', kind: 'keyword' }, { text: ' [' }, { text: '1', kind: 'number' }, { text: ', ' }, { text: '2', kind: 'number' }, { text: ', ' },
    { text: '3', kind: 'number' }, { text: '].' }, { text: 'map', kind: 'function' }, { text: '((n) => n * line);' },
  ],
  [{ text: '}' }],
];

function View(): ReactNode {
  const [view, setView] = useState('chat');
  return <NockerlSegmentedControl label="View" value={view} onChange={setView} segments={[{ value: 'chat', label: 'Chat' }, { value: 'tasks', label: 'Tasks' }, { value: 'files', label: 'Files' }]} />;
}
function Setting(): ReactNode {
  const [isOn, setOn] = useState(true);
  return <NockerlSwitch checked={isOn} onChange={setOn} label="Wake me up" description="When a job is done" />;
}
function Volume(): ReactNode {
  const [value, setValue] = useState(60);
  return <NockerlSlider label="Volume" value={value} onChange={setValue} unit="%" />;
}
function Chips(): ReactNode {
  const [chosen, setChosen] = useState('Open');
  return <>{['Open', 'Done', 'All'].map((one) => <NockerlChip key={one} text={one} selected={one === chosen} onClick={() => setChosen(one)} />)}</>;
}

/** `half` takes half of the width, and `full` fills that half. The others take a third. */
const WALL: [name: string, page: string, part: ReactNode, size?: 'half' | 'full'][] = [
  ['Button', 'button', <><NockerlButton text="Create" leadingIcon={plus} onClick={nothing} /><NockerlButton text="Later" variant="tertiary" onClick={nothing} /></>],
  ['Typography', '/foundations/typography/', <span className="nk-wall__type">Aa</span>],
  ['Gauge', 'context-gauge', <NockerlGauge shape="ring" value={41} label="Context" centerPrimary="41%" centerSecondary="used" />],
  ['Switch', 'switch', <Setting />, 'full'],
  ['Code block', 'code-block', <NockerlCodeBlock size="slim" code={CODE} />, 'full'],
  ['Avatar', 'avatar', <div className="nk-wall__faces">{['Ada Lovelace', 'Grace Hopper', 'Alan Turing'].map((name) => <NockerlAvatar key={name} name={name} />)}</div>],
  ['Chart', 'chart', <NockerlSparkline data={[4, 6, 5, 9, 8, 12, 11, 15]} width={140} height={48} stroke="var(--color-accent-primary)" showLast ariaLabel="Going up" />],
  ['Chip', 'chip', <Chips />],
  ['Toast', 'toast', <NockerlToast intent="success" title="Copied" message="The link is in your clipboard." onClose={nothing} />, 'full'],
  ['Slider', 'slider', <Volume />, 'full'],
  ['Segmented control', 'segmented-control', <View />, 'half'],
  ['Badge', 'badge', <><NockerlBadge label="New" /><NockerlBadge count={12} /><NockerlStatusDot status="success" label="Online" /></>, 'half'],
];

/** Twelve parts, each with the way to its page. */
export function StartParts(): ReactNode {
  return (
    <div className="nk-wall not-content">
      <div className="nk-wall__grid">
        {WALL.map(([name, page, part, size]) => (
          <NockerlSurface key={name} level={2} className={`nk-wall__one${size ? ' nk-wall__one--half' : ''}`}>
            <div className={`nk-wall__part${size === 'full' ? ' nk-wall__part--full' : ''}`}>{part}</div>
            <div className="nk-wall__name"><NockerlLink href={page.startsWith('/') ? page : `/components/${page}/`} variant="muted">{name}</NockerlLink></div>
          </NockerlSurface>
        ))}
      </div>
    </div>
  );
}
