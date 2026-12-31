/** ground.tsx: the ground of triangles as a box of its own, with little on it and with a lot. ground.browser.ts measures it. */
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { CSSProperties, ReactNode } from 'react';
import { NockerlEmptyState, NockerlFacetedBackground, NockerlMessage, NockerlSystemLine } from '../packages/react/src/index';
import './look';

const Block = ({ high }: { high: number }) => <div className="on-it" style={{ height: high, width: '100%', flex: 'none' }} />;
const CASES: Record<string, { room: CSSProperties; on?: ReactNode; bare?: boolean; style?: CSSProperties }> = {
  little: { room: { width: 320 }, on: <Block high={40} /> },
  much: { room: { width: 320 }, on: <><Block high={150} /><Block high={150} /></> },
  nothing: { room: { width: 320 } },
  tiny: { room: { width: 90 } },
  list: { room: { width: 320 }, style: { height: 200 }, on: <div className="on-it" style={{ width: '100%', height: '100%', overflow: 'auto' }}><Block high={900} /></div> },
  bare: { room: { position: 'relative', width: 320, height: 40 }, bare: true, on: <Block high={10} /> },
};

const root = createRoot(document.getElementById('picture')!);
/** The box, and what lies on it, each from its top edge to its bottom edge and as seen from the top of the box. */
const measure = (name: string): { high: number; on: [number, number][] } => {
  const { room, on, bare = false, style } = CASES[name]!;
  flushSync(() => root.render(<div key={name} style={room}><NockerlFacetedBackground reduced bare={bare} style={style}>{on}</NockerlFacetedBackground></div>));
  const box = document.querySelector('.nk-fb-surface')!;
  const top = box.getBoundingClientRect().top;
  const from = (element: Element): [number, number] => { const r = element.getBoundingClientRect(); return [Math.round(r.top - top), Math.round(r.bottom - top)]; };
  return { high: from(box)[1], on: [...document.querySelectorAll('.nk-fb-overlay > .on-it')].map(from) };
};

const CHAT = (
  <>
    <NockerlMessage from="agent">The tests pass now.</NockerlMessage>
    <NockerlMessage from="user">Thanks</NockerlMessage>
    <NockerlMessage from="other">The new version is out.</NockerlMessage>
    <NockerlSystemLine>Today</NockerlSystemLine>
    <NockerlEmptyState title="Nothing here" />
  </>
);
/** A short chat, right on the triangles and below them in a box of the same width: where each of its parts begins, where it ends, and how high it is. */
const messages = (): { onIt: number[][]; inABox: number[][] } => {
  flushSync(() =>
    root.render(
      <div key="messages" style={{ width: 700 }}>
        <NockerlFacetedBackground reduced>{CHAT}</NockerlFacetedBackground>
        <div style={{ padding: '0 21px' }}>{CHAT}</div>
      </div>,
    ),
  );
  const all = [...document.querySelectorAll('.nk-msg__bubble, .nk-sys, .nk-es')].map((one) => {
    const { left, right, height } = one.getBoundingClientRect();
    // Where nothing is, the words stand in the middle of all the room that is left, so only its width is the same.
    return (one.matches('.nk-es') ? [left, right] : [left, right, height]).map(Math.round);
  });
  return { onIt: all.slice(0, 5), inABox: all.slice(5) };
};
Object.assign(globalThis, { measure, messages });
