import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { newPlaceAsText, pageAsText } from '../as-text';
import { moved } from '../moved';
import { loadSite } from './_site';

export const getStaticPaths = (async () => [
  ...(await getCollection('docs')).map(({ id }) => ({ params: { page: id } })),
  ...Object.entries(moved).map(([from, to]) => ({ params: { page: from.slice(1, -1) }, props: { to } })),
]) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site, params, props }) => {
  const all = await loadSite(site);
  return new Response(props['to'] ? newPlaceAsText(props['to'], all) : pageAsText(all.pages.find((page) => page.id === params['page'])!, all));
};
