/**
 * The switch at the top of every page. `all` is the part of a page that lists every comic, which opens
 * under an address of its own and needs no reload from the events of the same publisher. The home page
 * searches the comics of each of those. `more` puts a page in the menu behind the others, to keep the
 * switch short enough to read.
 */
const PAGES: { name: string; at: string; all?: boolean; more?: boolean }[] = [
  { name: 'All', at: '' },
  { name: 'Marvel', at: 'marvel/', all: true },
  { name: 'DC', at: 'dc/', all: true },
  { name: 'Image', at: 'image/', all: true },
  { name: 'IDW', at: 'idw/', all: true, more: true },
  { name: 'Dark Horse', at: 'darkhorse/', all: true, more: true },
  { name: 'BOOM!', at: 'boom/', all: true, more: true },
  { name: 'Dynamite', at: 'dynamite/', all: true, more: true },
  { name: 'Titan', at: 'titan/', all: true, more: true },
  { name: 'Vertigo', at: 'dc/vertigo/' },
  { name: 'Authors', at: 'authors/' },
  { name: 'Iconic Storylines', at: 'storylines/' },
  { name: 'Marvel Events', at: 'marvel/' },
  { name: 'DC Events', at: 'dc/' },
]
/** `key` is the publisher in the addresses of the data, and the same as in scripts/comics/pack.py. */
export const PUBLISHERS = PAGES.filter((p) => p.all).map(({ name, at }) => ({ name, at, key: at.slice(0, -1) }))
export const publisherName = (key: string) => PUBLISHERS.find((p) => p.key === key)?.name ?? key
export const keyAt = (at: string) => PUBLISHERS.find((p) => p.at === at)?.key ?? ''

/** Links from the page at `here`, one of the addresses above. */
export function pagesFrom(here: string, all: boolean) {
  const up = '../'.repeat(here.split('/').length - 1) || './'
  return PAGES.map((p) => ({
    name: p.name,
    href: (p.at === here ? '' : up + p.at) + (p.all ? '#titles' : p.at === here ? '#' : ''),
    more: !!p.more,
    current: p.at === here && !!p.all === all,
  }))
}
