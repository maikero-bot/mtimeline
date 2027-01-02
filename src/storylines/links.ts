import { site } from 'site'
import { keyAt, pagesFrom, publisherName, PUBLISHERS } from '../pages'

/** The address of the storylines page from this publisher's page. */
export const storylines = () => pagesFrom(site.at, true).find((p) => p.name === 'Iconic Storylines')!.href
/** The publisher as in the addresses of the data. */
export const company = (of = keyAt(site.at)) => of
/** Opens the page with a series, or one issue of it, ready to go into a storyline. */
export const addLink = (of: string, series: number, book?: number) => `#add-${of}-${series}${book ? `-${book}` : ''}`
/** A publisher's page, seen from the storylines page. */
export const pageOf = (of: string) => `../${PUBLISHERS.find((p) => p.key === of)?.at ?? ''}`
export const nameOf = publisherName
