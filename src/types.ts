/**
 * How sure a month is.
 * listed: a source prints it as the cover month.
 * derived: the on-sale month plus two, which is how far cover dates run ahead.
 * list: as Wikipedia's crossover list gives it, without saying if it is a cover or an on-sale month.
 * estimate: the source gives only the year, or one end of the run.
 * year: the issues carry no month at all.
 */
export type DateBasis = 'listed' | 'derived' | 'list' | 'estimate' | 'year'
export type Tier = 'company' | 'line' | 'minor'
/** The ids each site gives its own families of books, universes and lanes. See site.ts in src/marvel and src/dc. */
export type Line = string
export type Universe = string
export type Lane = string

export interface ComicEvent {
  id: string
  name: string
  tier: Tier
  universe: Universe
  line: Line
  start: string
  end: string
  startBasis: DateBasis
  endBasis: DateBasis
  /** Days the first and the last main issue go on sale, once known. They decide if an event is announced or in progress. */
  onSale?: [first: string, last?: string]
  format: string
  core: string[]
  writers: string[]
  artists: string[]
  characters: string[]
  leadsInto: string[]
  summary: string
  source: string
  note?: string
}

export interface Cover { issue: string; image: string; page: string }

/**
 * The issues of one event. `page` is where the facts come from: a wiki page title for Marvel, a Comic Vine
 * address for DC. Runs hold role, series, numbers, year of the series' first issue and year of the first
 * issue listed here.
 */
export interface Listed {
  page: string
  runs: [role: 'prelude' | 'core' | 'tie' | 'after', series: string, numbers: string, began: number | null, ran: number | null][]
}

/** Everything that differs between the Marvel and the DC page. The build picks one as "site". */
export interface Site {
  publisher: string
  /** Shown in the switch at the top. Exactly one has no address, the page you are on. */
  pages: { name: string; href?: string }[]
  universes: Record<Universe, string>
  /** In the order they first appear. */
  lanes: Record<Lane, string>
  /** The lanes that belong to the main universe, for the filter. */
  mainLanes: Lane[]
  /** One geometric mark per lane, drawn in a 24 by 24 box. */
  marks: Record<Lane, string>
  laneOf(e: ComicEvent): Lane
  firstYear: number
  decades: number[]
  /** Where the browser keeps the order of the lanes. */
  lanesKey: string
  /** Where an issue list comes from, and how issues got their role where that source doesn't say. */
  sourceOf(l: Listed): { url: string; name: string; note: string }
  /** Shown under the writers and artists. */
  creditsNote?: string
  footnote: string
  events: ComicEvent[]
  issues: Record<string, Listed | undefined>
  covers: Record<string, Cover | undefined>
}
