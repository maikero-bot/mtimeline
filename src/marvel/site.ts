import covers from '../covers.json'
import events from '../events.json'
import issues from '../issues.json'
import type { ComicEvent, Site } from '../types'
import { eventWords } from '../words'

export const site: Site = {
  publisher: 'Marvel',
  words: eventWords('Marvel'),
  pages: [{ name: 'Marvel' }, { name: 'DC', href: './dc/' }],
  universes: {
    main: 'Main Marvel universe',
    ultimate: 'Ultimate (2000 to 2015)',
    'new-ultimate': 'Ultimate (2023 to 2026)',
    'marvel-2099': '2099',
    midnight: 'Midnight',
    mc2: 'MC2',
    'new-universe': 'New Universe',
    'heroes-reborn': 'Heroes Reborn (1996)',
    zombies: 'Marvel Zombies',
  },
  lanes: {
    company: 'Company-wide',
    avengers: 'Avengers',
    'x-men': 'X-Men',
    'spider-man': 'Spider-Man',
    cosmic: 'Cosmic',
    other: 'Street, magic and monsters',
    ultimate: 'Ultimate',
    'marvel-2099': '2099',
    worlds: 'Other universes',
  },
  mainLanes: ['company', 'avengers', 'x-men', 'spider-man', 'cosmic', 'other'],
  marks: {
    company: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
    avengers: 'M12 4.5 18.5 16h-13ZM12 4.5V22.5',
    'x-men': 'M5 4.6a10.5 10.5 0 0 1 0 14.8M19 4.6a10.5 10.5 0 0 0 0 14.8M1.5 12h21',
    'spider-man': 'M12 1.5v21M1.5 12h21M4.6 4.6l14.8 14.8M19.4 4.6 4.6 19.4M12 7l3.5 1.5L17 12l-1.5 3.5L12 17l-3.5-1.5L7 12l1.5-3.5Z',
    cosmic: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 17C8 20 21 11 21 7M3 17C1.5 14 14 4 21 7',
    other: 'M15 2a10.5 10.5 0 0 0 0 20M15 2a13 13 0 0 1 0 20',
    ultimate: 'M6 3.5v17M12 1.5v21M18 3.5v17',
    'marvel-2099': 'M1.5 12h21M12 12v10.5M12 12 4.6 4.6M12 12l7.4-7.4',
    worlds: 'M9 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM15 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
  },
  laneOf(e) {
    if (e.universe === 'ultimate' || e.universe === 'new-ultimate') return 'ultimate'
    if (e.universe === 'marvel-2099') return 'marvel-2099'
    if (e.universe !== 'main') return 'worlds'
    return e.tier === 'company' ? 'company' : e.line
  },
  firstYear: 1982,
  decades: [1980, 1990, 2000, 2010, 2020],
  lanesKey: 'timeline-lanes',
  sourceOf: (l) => ({
    url: `https://marvel.fandom.com/wiki/${encodeURIComponent(l.page.replace(/ /g, '_'))}`,
    name: 'the Marvel Database wiki',
    note: 'Where the wiki doesn’t say what part an issue plays, it’s placed by cover month.',
  }),
  footnote: 'Unofficial fan project.',
  events: events as ComicEvent[],
  issues: issues as unknown as Site['issues'],
  covers,
}
