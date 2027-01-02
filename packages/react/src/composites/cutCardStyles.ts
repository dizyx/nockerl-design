import {
  CUT_BOTTOM_BESIDE,
  CUT_CLOSED_BESIDE,
  CUT_HEAD_BESIDE,
  CUT_HEAD_STACK,
  CUT_LEAST_STACK,
} from '../cutCardMotion.js';
import { shadowBelow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';
import { STRIP_GAP, slantedRowCss, slantedStackCss } from '../slantedStrips.js';

const CC_STRIPS = {
  strip: '.nk-cc__strip',
  cut: '.nk-cc__cut',
  inner: '.nk-cc__in',
  active: '[data-open="true"]',
  focus: ':has(.nk-cc__head:focus-visible)',
};

export const NOCKERL_CUT_CARD_STYLES = `
.nk-cc {
  --cut: var(--space-0);
  --gap: ${STRIP_GAP}px;
  --round: var(--radius-card);
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  width: 100%;
  border-radius: var(--round);
}
/* A strip is its place and its shadow. One sees and touches what is cut in it, so a tap in the corner of a neighbour goes to that one. */
.nk-cc__strip {
  --ring: var(--space-px);
  --rest-ring: var(--space-px);
  box-sizing: border-box;
  position: relative;
  flex: 1 0 auto;
  min-height: calc(${CUT_LEAST_STACK}px + var(--cut));
  pointer-events: none;
}
.nk-cc__strip::before { content: ""; position: absolute; inset: 0; clip-path: var(--shape); border-radius: inherit; ${shadowBelow('level2')} }
.nk-cc__cut {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background:
    linear-gradient(180deg, var(--color-surface-highlight), transparent),
    linear-gradient(var(--color-card-hairline), var(--color-card-hairline)),
    var(--color-card-surface1);
  pointer-events: auto;
}
${slantedStackCss(CC_STRIPS)}
.nk-cc__strip[data-open="true"] {
  --ring: var(--space-0-5);
  --rest-ring: var(--space-0-5);
  flex: 0 0 auto;
  min-height: calc(var(--nk-cc-head, ${CUT_HEAD_STACK}px) + var(--cut));
}
.nk-cc__strip[data-open="true"] > .nk-cc__cut { background: var(--color-accent-primary); }
.nk-cc__in {
  ${IS_SOLID}
  background: var(--color-card-surface1);
  color: var(--color-on-card);
}
/* Keeps name, sign, and rows at the exact same coordinates when :focus-visible widens --ring. */
.nk-cc__stage {
  box-sizing: border-box;
  position: absolute;
  inset: calc(var(--rest-ring) - var(--ring));
}
.nk-cc__heading { margin: 0; font: inherit; }
.nk-cc__head {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  text-align: start;
  color: inherit;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.nk-cc__head:focus-visible { outline: none; }
.nk-cc__strip[data-open="true"] .nk-cc__head { bottom: auto; height: var(--nk-cc-head, ${CUT_HEAD_STACK}px); }
.nk-cc__words, .nk-cc__sign {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  transition: color var(--motion-duration-slow) var(--motion-easing-standard);
}
.nk-cc__words {
  display: block;
  transform-origin: 0 50%;
  font: var(--font-weight-extralight) var(--font-size-28)/calc(var(--font-line-height-32) + var(--space-0-5)) var(--font-family-sans);
  color: var(--color-on-card);
  overflow-wrap: break-word;
}
.nk-cc__words:dir(rtl) { transform-origin: 100% 50%; text-align: end; }
.nk-cc__sign {
  display: inline-grid;
  place-items: center;
  width: var(--space-12);
  height: var(--space-12);
  transform-origin: 50% 50%;
  color: var(--color-on-card-muted);
}
.nk-cc__sign > svg { display: block; width: 100%; height: 100%; stroke-width: 1; }
.nk-cc__strip[data-open="true"] :is(.nk-cc__words, .nk-cc__sign) { color: var(--color-accent-primary); }
.nk-cc__rows {
  box-sizing: border-box;
  margin-top: var(--nk-cc-head, ${CUT_HEAD_STACK}px);
  padding-bottom: var(--cut);
}

/* Beside each other, from 980px of the card's own width on. */
.nk-cc--beside { flex: none; flex-direction: row; }
.nk-cc--beside .nk-cc__strip { flex: 1 1 0; height: 100%; min-height: 0; }
.nk-cc--beside[data-has-open="true"] .nk-cc__strip:not([data-open="true"]) { flex: 0 0 ${CUT_CLOSED_BESIDE}px; }
.nk-cc--beside .nk-cc__strip[data-open="true"] { flex: 1 1 0; min-height: 0; }
${slantedRowCss(CC_STRIPS, '.nk-cc--beside ')}
.nk-cc--beside .nk-cc__strip[data-open="true"] .nk-cc__head { height: var(--nk-cc-head, ${CUT_HEAD_BESIDE}px); }
.nk-cc--beside .nk-cc__rows {
  margin-top: var(--nk-cc-head, ${CUT_HEAD_BESIDE}px);
  margin-inline: var(--cut);
  padding-bottom: ${CUT_BOTTOM_BESIDE}px;
}

@media (prefers-reduced-motion: reduce) {
  .nk-cc__words, .nk-cc__sign { transition: none; }
}
`;
