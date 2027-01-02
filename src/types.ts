/**
 * How sure a month is.
 * listed: a source prints it as the cover month.
 * derived: the on-sale month plus two, which is how far cover dates run ahead.
 * list: as Wikipedia's crossover list gives it, without saying if it is a cover or an on-sale month.
 * estimate: the source gives only the year, or one end of the run.
 * year: the issues carry no month at all.
 * none: announced, without any date yet.
 */
export type DateBasis = 'listed' | 'derived' | 'list' | 'estimate' | 'year' | 'none'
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
  /** Still coming out with no end in sight, so `end` is only how far it has got. */
  open?: boolean
  /** The year a series began, when it is earlier than the part shown here. */
  began?: number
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

/** What a page calls the things on it. */
export interface Words {
  heading: string
  /** Several of the things on the page. */
  many: string
  search: string
  tiers: Record<Tier, string>
  tierOne: Record<Tier, string>
  /** The group of size buttons, the list of places, and the two halves of that list. */
  sizes: string
  places: string
  allPlaces: string
  mainGroup: string
  otherGroup: string
  /** What the lanes are, above their names. */
  lanes: string
  /** Said when a month comes from Wikipedia's list. */
  listNote: string
}

/** Everything that differs between the pages. The build picks one as "site". */
export interface Site {
  publisher: string
  /** Which editions the lists of comics have, when not only those from the US. */
  editions?: string
  words: Words
  /** Each bar is a comic of its own and not a story across several. */
  titles?: boolean
  /** Where the page is on the site, for the switch at the top. See pages.ts. */
  at: string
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
  /** A source whose license asks to be named on the page. */
  attribution?: { text: string; name: string; url: string; license: string; licenseUrl: string }
  footnote: string
  events: ComicEvent[]
  issues: Record<string, Listed | undefined>
  covers: Record<string, Cover | undefined>
}
