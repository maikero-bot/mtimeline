import { PUBLISHERS } from '../pages'
import type { Site } from '../types'
import { eventWords } from '../words'

/** The publishers whose page is every comic and no events, by the mode they are built with. The year is that of the first comic. */
const LISTS: Record<string, { firstYear: number; editions?: string }> = {
  image: { firstYear: 1992 },
  idw: { firstYear: 2002 },
  darkhorse: { firstYear: 1986 },
  boom: { firstYear: 2005 },
  dynamite: { firstYear: 2005 },
  titan: { firstYear: 1983, editions: 'British and US' },
}
const { name, at, key } = PUBLISHERS.find((p) => p.key === import.meta.env.MODE && LISTS[p.key])!

export const site: Site = {
  publisher: name,
  words: eventWords(name),
  at,
  universes: {},
  lanes: {},
  mainLanes: [],
  marks: {},
  laneOf: (e) => e.line,
  decades: [],
  lanesKey: `timeline-lanes-${key}`,
  sourceOf: (l) => ({ url: l.page, name: 'the source', note: '' }),
  footnote: 'Unofficial fan project.',
  events: [],
  issues: {},
  covers: {},
  ...LISTS[key],
}
