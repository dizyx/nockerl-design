/** Every page as it was written, for the three files with plain text. */
import { getCollection } from 'astro:content';
import pkg from '../../../package.json';
import type { Site } from '../as-text';

export const loadSite = async (address: URL | undefined): Promise<Site> => ({
  address: address!.origin,
  version: pkg.version,
  pages: (await getCollection('docs')).map(({ id, body, data }) => ({
    id,
    title: data.title,
    description: data.description ?? '',
    body: body ?? '',
  })),
});
