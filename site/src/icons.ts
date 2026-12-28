/**
 * icons.ts: puts the icons of the browser tab into the head of every page.
 *
 * They come from here and not from site/public, because the build gives each file a name that changes when
 * the icon does. A browser keeps a file for 30 days, and so does the CDN. At a fixed address, a new logo
 * would arrive a month late.
 *
 * `bun run marks` makes the files, and `bun run check:links` looks at the links in the built site.
 */
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import touch from './icons/apple-touch-icon.png';
import small from './icons/favicon-16.png';
import large from './icons/favicon-32.png';
import drawing from './icons/favicon.svg';

const link = (attrs: Record<string, string>) => ({ tag: 'link' as const, attrs, content: '' });

export const onRequest = defineRouteMiddleware(({ locals: { starlightRoute } }) => {
  starlightRoute.head = [
    // Starlight always links /favicon.svg by itself, and the first link would win.
    ...starlightRoute.head.filter(({ attrs }) => attrs?.['rel'] !== 'shortcut icon'),
    link({ rel: 'icon', href: drawing.src, type: 'image/svg+xml' }),
    link({ rel: 'icon', href: large.src, sizes: '32x32', type: 'image/png' }),
    link({ rel: 'icon', href: small.src, sizes: '16x16', type: 'image/png' }),
    link({ rel: 'apple-touch-icon', href: touch.src, sizes: '180x180' }),
  ];
});
