/**
 * scenes-grounds.tsx: the eight grounds on one sheet, a ground with a wave mid-flight, and the ground choice
 * in both forms plus keyboard focus on an unselected strip.
 */
import { GroundCanvas } from '../packages/react/src/primitives/FacetedBackground';
import { STILL } from '../packages/react/src/ground/grounds';
import {
  NOCKERL_GROUND_LIST,
  NockerlChatInput,
  NockerlFacetedBackground,
  NockerlGroundChoice,
  NockerlSurface,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;

/** All eight grounds on one sheet: four beside each other when wide, two when narrow, each about 280 x 380. */
const allGrounds: Scene = {
  name: 'grounds',
  widths: [612, 1188],
  show: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
      {NOCKERL_GROUND_LIST.map(({ id, name }) => (
        <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ position: 'relative', height: 380, borderRadius: 12, overflow: 'clip' }}>
            <NockerlFacetedBackground bare reduced ground={id} />
          </div>
          <span
            style={{
              font: 'var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans)',
              color: 'var(--color-on-canvas)',
            }}
          >
            {name}
          </span>
        </div>
      ))}
    </div>
  ),
};

/** One ground with a wave in the middle of its run out from the message box. */
const groundWave: Scene = {
  name: 'ground-wave',
  widths: [850],
  show: () => (
    <div style={{ position: 'relative', height: 540, margin: -16, overflow: 'clip' }}>
      <GroundCanvas
        ground="plates"
        stillAt={{ time: STILL, waves: [{ x: 642, y: 462, age: 0.42, much: 1 }] }}
        className="nk-fb-canvas"
      />
      <div style={{ position: 'absolute', left: 32, right: 32, bottom: 20, maxWidth: 760, margin: '0 auto' }}>
        <NockerlChatInput value="" onValueChange={nothing} onSend={nothing} onMic={nothing} placeholder="Message Nockerl" />
      </div>
    </div>
  ),
};

/** The choice in both forms: stacked on a narrow phone, side-by-side in a wide card. */
const groundChoice: Scene = {
  name: 'ground-choice',
  widths: [411, 792],
  show: () => (
    <NockerlSurface level={1} style={{ padding: 24 }}>
      <NockerlGroundChoice value="plates" onChange={nothing} />
    </NockerlSurface>
  ),
};

/** Keyboard focus on an unselected strip (`Folded paper`) while `Plates` stays chosen. */
const groundChoiceFocus: Scene = {
  name: 'ground-choice-focus',
  widths: [792],
  focus: '.nk-gc__strip:nth-child(2)',
  show: () => (
    <NockerlSurface level={1} style={{ padding: 24 }}>
      <NockerlGroundChoice value="plates" onChange={nothing} />
    </NockerlSurface>
  ),
};

export const GROUND_SCENES: Scene[] = [allGrounds, groundWave, groundChoice, groundChoiceFocus];
