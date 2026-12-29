/**
 * The style sheet of one component. It is in the page once, however many of these
 * components there are: React moves a <style> that has an `href` and a `precedence` into
 * the <head>, and leaves out every further one with the same `href`.
 *
 * For whoever writes a component, three things follow from that:
 *
 *   - The order of the sheets says nothing. It is the order in which components first
 *     appear, and the CSS of the app can stand before or after all of them. So a rule that
 *     restyles another component needs more weight than the rule it replaces, which means
 *     two classes: `.nk-bs-panel.nk-surface`, never `.nk-bs-panel` alone.
 *   - The sheet does not end up where it is written, so it is nobody's first or last child.
 *     Only an <svg> cannot hold it: React moves nothing out of one.
 *   - The app can have a reset, such as the one of Tailwind, or none. So a sheet says
 *     `box-sizing: border-box` wherever there is a padding or an edge, and it says what a
 *     browser would do by itself otherwise: `margin: 0` for a paragraph, `font: inherit`
 *     for a button. `pictures/reset.browser.ts` compares every part in both kinds of app.
 *
 * `name` is the name of the constant, without NOCKERL and STYLES: NOCKERL_TEXT_FIELD_STYLES
 * is 'text-field'. A test checks that, because of two sheets with the same name only the
 * first one would reach the page.
 */
export function ComponentStyles({ name, css }: { name: string; css: string }) {
  return (
    <style href={`nockerl-${name}`} precedence="nockerl">
      {css}
    </style>
  );
}
