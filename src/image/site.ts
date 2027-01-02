import type { Site } from '../types'
import { eventWords } from '../words'

/** Every comic Image has published. This page has no events, so it opens on the titles. */
export const site: Site = {
  publisher: 'Image',
  words: eventWords('Image'),
  at: 'image/',
  universes: {},
  lanes: {},
  mainLanes: [],
  marks: {},
  laneOf: (e) => e.line,
  firstYear: 1992,
  decades: [1990, 2000, 2010, 2020],
  lanesKey: 'timeline-lanes-image',
  sourceOf: (l) => ({ url: l.page, name: 'the source', note: '' }),
  footnote: 'Unofficial fan project.',
  events: [],
  issues: {},
  covers: {},
}
