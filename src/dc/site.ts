import type { ComicEvent, Site } from '../types'
import { eventWords } from '../words'
import covers from './covers.json'
import events from './events.json'
import issues from './issues.json'

/** Imprints with their own line of books. */
const IMPRINTS = ['milestone', 'impact', 'vertigo', 'wildstorm', 'young-animal']

export const site: Site = {
  publisher: 'DC',
  words: eventWords('DC'),
  pages: [{ name: 'Marvel', href: '../' }, { name: 'DC' }, { name: 'Vertigo', href: './vertigo/' }],
  universes: {
    main: 'Main DC universe',
    absolute: 'Absolute Universe',
    'earth-2': 'Earth 2 (New 52)',
    dceased: 'DCeased',
    'kingdom-come': 'Kingdom Come',
    milestone: 'Milestone',
    impact: '!mpact',
    vertigo: 'Vertigo',
    wildstorm: 'WildStorm',
    'young-animal': 'Young Animal',
  },
  lanes: {
    company: 'Company-wide',
    batman: 'Batman',
    superman: 'Superman',
    'justice-league': 'Justice League',
    'green-lantern': 'Green Lantern and cosmic',
    titans: 'Titans and the Legion',
    other: 'Flash, Wonder Woman, magic',
    imprints: 'Imprints',
    worlds: 'Other universes',
  },
  mainLanes: ['company', 'batman', 'superman', 'justice-league', 'green-lantern', 'titans', 'other'],
  marks: {
    company: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
    batman: 'M12 1.5v21M1.5 12C6 9 9 12 12 17c3-5 6-8 10.5-5',
    superman: 'M12 22.5V6M4.5 13.5 12 6l7.5 7.5',
    'justice-league': 'M12 5.5 17.6 8.75v6.5L12 18.5l-5.6-3.25v-6.5Z',
    'green-lantern': 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 17C8 20 21 11 21 7M3 17C1.5 14 14 4 21 7',
    titans: 'M5 9.5 12 4l7 5.5M5 15l7-5.5 7 5.5M5 20.5 12 15l7 5.5',
    other: 'M15 2a10.5 10.5 0 0 0 0 20M15 2a13 13 0 0 1 0 20',
    imprints: 'M6.5 6.5h11v11h-11ZM1.5 12h5M17.5 12h5',
    worlds: 'M9 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM15 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
  },
  laneOf(e) {
    if (IMPRINTS.includes(e.universe)) return 'imprints'
    if (e.universe !== 'main') return 'worlds'
    return e.tier === 'company' ? 'company' : e.line
  },
  firstYear: 1982,
  decades: [1980, 1990, 2000, 2010, 2020],
  lanesKey: 'timeline-lanes-dc',
  sourceOf: (l) => {
    const host = new URL(l.page).hostname.replace(/^www\./, '')
    if (host === 'comicvine.gamespot.com') return { url: l.page, name: 'Comic Vine', note: 'Comic Vine doesn’t say what part an issue plays. Where an event has a series of its own, that counts as the main one.' }
    if (host === 'dc.fandom.com') return { url: l.page, name: 'the DC Database wiki', note: 'The wiki may list more or fewer issues than DC’s own checklists. Where it doesn’t name the main issues, the series that carries the event’s name counts as the main one.' }
    return { url: l.page, name: host === 'en.wikipedia.org' ? 'Wikipedia' : host, note: '' }
  },
  creditsNote: 'Credits name up to four writers and artists of the main issues.',
  footnote: 'Unofficial fan project.',
  events: events as ComicEvent[],
  issues: issues as unknown as Site['issues'],
  covers,
}
