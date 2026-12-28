/**
 * menu.ts: the menu at the left of the website, and the order of the pages in llms.txt.
 *
 * The menu of the components is components-nav.json. Each group begins with an overview, and then come its
 * parts.
 */
import components from './components-nav.json';

export const menu = [
  {
    label: 'Getting started',
    items: [
      { label: 'Installation', slug: 'getting-started/installation' },
      { label: 'Principles', slug: 'getting-started/principles' },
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
      { label: 'Design laws', slug: 'foundations/design-laws' },
      { label: 'Platform gotchas', slug: 'foundations/platform-gotchas' },
    ],
  },
  { label: 'Components', items: components },
  { label: 'Composition contracts', link: '/composition/' },
];
