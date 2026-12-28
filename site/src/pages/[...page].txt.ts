import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { pageAsText } from '../as-text';
import { loadSite } from './_site';

export const getStaticPaths = (async () => (await getCollection('docs')).map(({ id }) => ({ params: { page: id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site, params }) => {
  const all = await loadSite(site);
  return new Response(pageAsText(all.pages.find((page) => page.id === params['page'])!, all));
};
