/** above.tsx: the page for above.browser.ts. The same button with the same tooltip stands in many places, also in awkward ones. */
import './page';
import { useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlIcon, NockerlIconButton, NockerlTooltip } from '../packages/react/src/index';

const WORDS = 'A few words about it, in more than one line';
const nothing = (): void => {};
const sign = <NockerlIcon path="M12 5v14M5 12h14" />;
const plus = (id: string): ReactElement => <NockerlIconButton id={id} icon={sign} label="Add" onClick={nothing} />;
const tip = (id: string, text = WORDS): ReactElement => <NockerlTooltip text={text} delayMs={0}>{plus(id)}</NockerlTooltip>;

/**
 * The button as somebody has it up to 2.6.1, in a stage. Every other one has to look like it. The browser draws this stage
 * by itself, too, because it smooths letters a little differently there.
 */
const staged = (
  <NockerlTooltip delayMs={0}>
    {({ stageRef, triggerProps, tip: bubble }) => (
      <div ref={stageRef} style={{ position: 'absolute', inset: 0, willChange: 'transform' }}>
        <div style={{ position: 'absolute', left: 130, top: 0 }}>
          <NockerlIconButton id="stage" icon={sign} label="Add" onClick={nothing} {...triggerProps({ key: 'a', text: WORDS, side: 'bottom', multiline: true, width: 220 })} />
        </div>
        {bubble}
      </div>
    )}
  </NockerlTooltip>
);
/** A column that is as large as the button, and shows nothing beside it. */
const column: CSSProperties = { width: 40, height: 40, overflow: 'auto', position: 'relative', zIndex: 0 };
const turned: CSSProperties = { width: 40, height: 40, overflow: 'hidden', contain: 'paint', transform: 'translateZ(0)', filter: 'brightness(1)', willChange: 'transform' };
const head: CSSProperties = { padding: 0, fontSize: 9, fontStyle: 'italic', letterSpacing: 2, wordSpacing: 9, lineHeight: '40px', textAlign: 'right', textIndent: 7, textTransform: 'uppercase', textShadow: '1px 1px red', whiteSpace: 'nowrap', fontFamily: 'monospace' };
const places: Record<string, ReactNode> = {
  page: tip('page'),
  column: <div style={column}>{tip('column')}<div style={{ height: 400 }} /></div>,
  turned: <div style={turned}>{tip('turned')}</div>,
  head: <table style={{ borderSpacing: 0 }}><tbody><tr><th style={head}><span style={{ display: 'block', textIndent: 0, lineHeight: 0 }}>{tip('head')}</span></th></tr></tbody></table>,
};
const edges: [string, CSSProperties][] = (['left', 'center', 'right'] as const).flatMap((x) =>
  (['top', 'middle', 'bottom'] as const).map((y): [string, CSSProperties] => [
    `${y}-${x}`,
    { position: 'fixed', ...(x === 'left' ? { left: 0 } : x === 'right' ? { right: 0 } : { left: 480 }), ...(y === 'top' ? { top: 0 } : y === 'bottom' ? { bottom: 0 } : { top: 340 }) },
  ]),
);

function Page() {
  const [above, setAbove] = useState(0);
  Object.assign(globalThis, { grow: () => setAbove((height) => height + 37) });
  return (
    <div style={{ height: 3000 }}>
      <style>{'.row { display: flex; width: 400px; justify-content: flex-end; } .row > :not(:last-child) { margin-inline-end: 8px; }'}</style>
      <div style={{ height: above }} />
      <div style={{ position: 'relative', width: 300, height: 120 }}>{staged}</div>
      {Object.entries(places).map(([name, place]) => (
        <div key={name} style={{ position: 'relative', width: 300, height: 120 }}><div style={{ position: 'absolute', left: 130, top: 0 }}>{place}</div></div>
      ))}
      <div className="row">{tip('one', 'One')}{tip('two', 'Two')}{tip('three', 'Three')}</div>
      <div style={{ position: 'absolute', left: 700, top: 160 }}>
        <NockerlTooltip text="Finish the running task first" delayMs={0}><NockerlButton id="off" text="Delete" disabled /></NockerlTooltip>
        <div style={{ marginTop: 80 }}>{tip('word', 'OneSingleWordThatIsFarTooLongForItsTooltipAndHasNoSpace')}</div>
      </div>
      {edges.map(([name, style]) => <div key={name} style={style}>{tip(name)}</div>)}
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
