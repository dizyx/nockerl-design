/** Everything in which somebody writes or chooses something, with its name: a text field, a select, a switch with words. */
const FIELD = ':is(.nk-field, .nk-area, .nk-sel, .nk-sl, .nk-cb, .nk-sw-row, [role="radiogroup"])';

/**
 * Two fields below each other always have 20 between them. None of them brings that along, because beside each other they would not stand on one line then.
 * So the form gives it, and where they stand right inside of a dialog, a sheet or a drawer, this rule does. `gap` is what that place has between its parts already.
 */
export const betweenFields = (inside: string, gap = '0px'): string => `.${inside} > ${FIELD} + ${FIELD} { margin-top: calc(var(--space-5) - ${gap}); }`;
