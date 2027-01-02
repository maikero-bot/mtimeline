/**
 * The switch at the top of every page. `all` is the part of a page that lists every comic, which opens
 * under an address of its own and needs no reload from the events of the same publisher. The home page
 * searches the comics of each of those.
 */
const PAGES = [
  { name: 'All', at: '' },
  { name: 'Marvel', at: 'marvel/', all: true },
  { name: 'DC', at: 'dc/', all: true },
  { name: 'Image', at: 'image/', all: true },
  { name: 'Vertigo', at: 'dc/vertigo/' },
  { name: 'Authors', at: 'authors/' },
  { name: 'Iconic Storylines', at: 'storylines/' },
  { name: 'Marvel Events', at: 'marvel/' },
  { name: 'DC Events', at: 'dc/' },
]
export const PUBLISHERS = PAGES.filter((p) => p.all).map(({ name, at }) => ({ name, at }))

/** Links from the page at `here`, one of the addresses above. */
export function pagesFrom(here: string, all: boolean) {
  const up = '../'.repeat(here.split('/').length - 1) || './'
  return PAGES.map((p) => ({
    name: p.name,
    href: (p.at === here ? '' : up + p.at) + (p.all ? '#titles' : p.at === here ? '#' : ''),
    current: p.at === here && !!p.all === all,
  }))
}
