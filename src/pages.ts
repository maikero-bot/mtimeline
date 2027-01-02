/**
 * The switch at the top of every page. `all` is the part of a page that lists every comic, which opens
 * under an address of its own and needs no reload from the events of the same publisher.
 */
const PAGES = [
  { name: 'Marvel Events', at: '' },
  { name: 'DC Events', at: 'dc/' },
  { name: 'All Marvel', at: '', all: true },
  { name: 'All DC', at: 'dc/', all: true },
  { name: 'Image', at: 'image/', all: true },
  { name: 'Vertigo', at: 'dc/vertigo/' },
]

declare global {
  interface Window {
    /** Where the pages are in a preview, by name, since they aren't next to each other there. */
    previewPages?: Record<string, string>
  }
}

/** Links from the page at `here`, one of the addresses above. */
export function pagesFrom(here: string, all: boolean) {
  const up = '../'.repeat(here.split('/').length - 1) || './'
  return PAGES.map((p) => ({
    name: p.name,
    href: (p.at !== here && typeof window !== 'undefined' && window.previewPages?.[p.name]) || (p.at === here ? '' : up + p.at) + (p.all ? '#titles' : p.at === here ? '#' : ''),
    current: p.at === here && !!p.all === all,
  }))
}
