/** FacetedBackgroundDemo: a small chat on the ground, as in an app. There is nothing to switch, because nothing about the ground can be set. */
import { NockerlFacetedBackground, NockerlMessage } from '@dizyx/nockerl-react';

const STYLES = `
.nk-fbd { font-family: var(--font-family-sans); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-fbd__lbl { margin: 0 0 var(--space-2); font-size: var(--font-size-10); font-weight: var(--font-weight-label); letter-spacing: var(--font-tracking-eyebrow);
  text-transform: uppercase; color: var(--color-on-canvas-muted); }
.nk-fbd__chat { align-self: stretch; }
.nk-fbd__note { margin: var(--space-4) 0 0; font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
.nk-fbd__still { display: none; }
@media (prefers-reduced-motion: reduce) { .nk-fbd__moves { display: none; } .nk-fbd__still { display: inline; } }
`;

export default function FacetedBackgroundDemo() {
  return (
    <div className="nk-fbd">
      <style>{STYLES}</style>
      <p className="nk-fbd__lbl">A small chat on the ground</p>
      <NockerlFacetedBackground>
        <div className="nk-fbd__chat">
          <NockerlMessage from="user">Does it look the same on the phone?</NockerlMessage>
          <NockerlMessage from="agent">It does: the same triangles, in the same gray. What lies on them is solid, so every word stays easy to read.</NockerlMessage>
        </div>
      </NockerlFacetedBackground>
      <p className="nk-fbd__note">
        <span className="nk-fbd__moves">A slow wave of light goes across the triangles, once in 18 seconds.</span>
        <span className="nk-fbd__still">The system asks for less motion, so the triangles stand still.</span>
      </p>
    </div>
  );
}
