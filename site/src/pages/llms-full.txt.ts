import type { APIRoute } from 'astro';
import { allPages } from '../as-text';
import { loadSite } from './_site';

export const GET: APIRoute = async ({ site }) => new Response(allPages(await loadSite(site)));
