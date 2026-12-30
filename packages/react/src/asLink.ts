import type { AnchorHTMLAttributes, MouseEvent, Ref } from 'react';

type Link = AnchorHTMLAttributes<HTMLAnchorElement>;

/** What a link knows besides its address: where it opens, what the other page is for this one, and whether it gets saved. */
export type LinkAttributes = Pick<Link, 'target' | 'rel' | 'download'>;

/** The props of a button for the link in its place. Whoever gives it an `href` knows that the ref and the events are the ones of a link. */
export const asLink = (props: { ref: unknown } & Record<string, unknown>): Link & { ref: Ref<HTMLAnchorElement> } => props as Link & { ref: Ref<HTMLAnchorElement> };

/** A button resets all of this by itself, and a link takes it over from the text around it. */
export const LINK_AS_BUTTON = 'text-decoration: none; text-transform: none; text-align: center; text-indent: 0; text-shadow: none; word-spacing: normal; font-style: normal;';

/** A click that means "open it here". With a key held down, or with another button, the browser opens a link in a tab of its own. */
export const isPlainClick = (event: MouseEvent): boolean => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
