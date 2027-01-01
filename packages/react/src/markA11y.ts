/** What makes a drawing decoration, or gives it a name. */
export const markA11y = (name: string | null) => (name === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name });
