/**
 * menu.ts: the menu at the left of the website, and the order of the pages in llms.txt.
 *
 * The menu of the components is components-nav.json. Each group begins with an overview, and then come its
 * parts. The ones that are not finished get their "WIP" from wip.ts.
 */
import components from './components-nav.json';
import { wip } from './wip';

const labelled = components.map((group) => ({
  ...group,
  items: group.items.map((item) => {
    const unfinished = wip.get(item.slug);
    return unfinished ? { ...item, badge: { text: 'WIP', class: 'nk-wip' }, attrs: { title: unfinished.missing } } : item;
  }),
}));

export const menu = [
  {
    label: 'Getting started',
    items: [
      { label: 'Installation', slug: 'getting-started/installation' },
      { label: "How it's designed", slug: 'getting-started/how-its-designed' },
      { label: 'Something new', slug: 'getting-started/something-new' },
    ],
  },
  {
    label: 'Foundations',
    items: [
      { label: 'Color', slug: 'foundations/color' },
      { label: 'Typography', slug: 'foundations/typography' },
      { label: 'Spacing', slug: 'foundations/spacing' },
      { label: 'Density', slug: 'foundations/density' },
      { label: 'Layout grids', slug: 'foundations/layout-grids' },
      { label: 'Radius', slug: 'foundations/radius' },
      { label: 'Elevation & depth', slug: 'foundations/elevation-and-depth' },
      { label: 'Motion', slug: 'foundations/motion' },
      { label: 'Gradients', slug: 'foundations/gradients' },
      { label: 'Iconography', slug: 'foundations/iconography' },
      { label: 'Platform gotchas', slug: 'foundations/platform-gotchas' },
    ],
  },
  { label: 'Components', items: labelled },
  { label: 'Composition contracts', link: '/composition/' },
];
