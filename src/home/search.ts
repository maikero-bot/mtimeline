import { joinHits, personAt } from '../authors/people'
import { find, linkTo, words, type Hit, type Kind } from '../comics/data'
import { countOf, HEADS } from '../comics/Find'
import dc from '../dc/events.json'
import marvel from '../events.json'
import type { Group, Row } from '../Found'
import { PUBLISHERS } from '../pages'
import { NAMED } from '../storylines/named'
import type { ComicEvent } from '../types'
import vertigo from '../vertigo/titles.json'

const indexed = (list: unknown, of: string, at: string) => (list as ComicEvent[]).map((e) => ({
  e, of, at,
  name: words(e.name),
  all: words([e.name, e.start.slice(0, 4), ...e.core, ...e.characters, ...e.writers, ...e.artists].join(' ')),
}))
const EVENTS = [...indexed(marvel, 'Marvel', 'marvel/'), ...indexed(dc, 'DC', 'dc/')]
const VERTIGO = indexed(vertigo, '', 'dc/vertigo/')
const SIZE = { company: 0, line: 1, minor: 2 }

/** Events or Vertigo titles in which every word starts a word. The ones with it in their name come first, then the larger ones. */
function among(list: typeof EVENTS, asked: string[]): Row[] {
  const whole = asked.join(' ')
  const has = (ws: string[]) => asked.every((a) => ws.some((w) => w.startsWith(a)))
  return list
    .filter((x) => has(x.all))
    .map((x) => ({ x, score: (x.name.join(' ') === whole ? 0 : has(x.name) ? 10 : 20) + SIZE[x.e.tier] }))
    .sort((a, b) => a.score - b.score)
    .map(({ x }) => {
      const [a, z] = [x.e.start.slice(0, 4), x.e.end.slice(0, 4)]
      const when = x.e.startBasis === 'none' ? 'no date yet' : x.e.open ? `${a} to now` : a === z ? a : `${a} to ${z}`
      return { href: `./${x.at}#${x.e.id}`, name: x.e.name, side: x.of ? `${x.of}, ${when}` : when }
    })
}

/** Everything that fits what was typed, for all publishers. Headings that have exactly that name come first. */
export async function search(query: string): Promise<{ groups: Group[]; missing: string[] }> {
  const asked = words(query)
  if (!asked.length) return { groups: [], missing: [] }
  const whole = asked.join(' ')
  const exact = (name: string) => words(name).join(' ') === whole
  const missing: string[] = []
  const hits = (await Promise.all(PUBLISHERS.map(async (p) => {
    try {
      return (await find(query, p.name.toLowerCase())).map((h) => ({ h, p }))
    } catch {
      missing.push(p.name)
      return []
    }
  }))).flat().sort((a, b) => Number(exact(b.h[2])) - Number(exact(a.h[2])) || b.h[4] - a.h[4])
  const of = (kind: Kind): Group => ({
    head: HEADS[kind],
    rows: hits.filter(({ h }) => h[0] === kind).map(({ h, p }: { h: Hit; p: { name: string; at: string } }) => (
      { href: `./${p.at}${linkTo(kind, h[1])}`, name: h[2], note: h[3], side: `${p.name}, ${countOf(h)}` })),
  })
  const people: Group = { head: HEADS.creator, rows: joinHits(hits.filter(({ h }) => h[0] === 'creator').map(({ h, p }): [string, Hit] => [p.name.toLowerCase(), h]), query).map((p) => ({ href: personAt(p.id, './'), name: p.name, side: p.side })) }
  const lines = NAMED.filter((s) => asked.every((a) => s.words.some((w) => w.startsWith(a)))).map((s): Row => ({ href: `./storylines/#${s.id}`, name: s.name, side: s.side }))
  const groups = [{ head: 'Events', rows: among(EVENTS, asked) }, of('character'), people, of('title'), { head: 'Iconic Storylines', rows: lines }, { head: 'On the Vertigo timeline', rows: among(VERTIGO, asked) }]
  const first = (g: Group) => Number(g.rows.some((r) => exact(r.name)))
  return { groups: groups.filter((g) => g.rows.length).sort((a, b) => first(b) - first(a)), missing }
}
