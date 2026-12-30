/**
 * onTriangles.ts: how a part knows that it stands on the triangles, and no app has to tell it. They say it to everything on them, with a variable that is
 * there and has nothing in it. A declaration that begins with that variable counts then, and everywhere else it is void. Whatever is solid says the
 * opposite to everything in it.
 */

/** In front of a value that only counts on the triangles. A property without any other value has its initial one elsewhere, like `none`. */
export const ON_TRIANGLES = 'var(--nk-on-triangles)';
/** For the rule of whatever has the triangles in it. */
export const HAS_TRIANGLES = '--nk-on-triangles: ;';
/** For the rule of a card, and of everything else that is solid and can hold a field, a button or a label. */
export const IS_SOLID = '--nk-on-triangles: initial;';
