import type { APIRoute } from 'astro';
import { listOfPages } from '../as-text';
import { loadSite } from './_site';

export const GET: APIRoute = async ({ site }) => new Response(listOfPages(await loadSite(site)));
