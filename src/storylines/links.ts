import { site } from 'site'
import { pagesFrom, PUBLISHERS } from '../pages'

/** The address of the storylines page from this publisher's page. */
export const storylines = () => pagesFrom(site.at, true).find((p) => p.name === 'Iconic Storylines')!.href
/** The publisher in lower case, as in the addresses of the data. */
export const company = (of = site.publisher.toLowerCase()) => of
/** Opens the page with a series, or one issue of it, ready to go into a storyline. */
export const addLink = (of: string, series: number, book?: number) => `#add-${of}-${series}${book ? `-${book}` : ''}`
/** A publisher's page, seen from the storylines page. */
export const pageOf = (of: string) => `../${PUBLISHERS.find((p) => p.name.toLowerCase() === of)?.at ?? ''}`
export const nameOf = (of: string) => PUBLISHERS.find((p) => p.name.toLowerCase() === of)?.name ?? of
