import { words, type Book, type Entity, type Hit, type Series, type Writer } from '../comics/data'
import { PUBLISHERS } from '../pages'

/** The publishers as in the addresses of their data, in the order of the top bar. */
export const PUBS = PUBLISHERS.map((p) => p.name.toLowerCase())
export const nameOf = (pub: string) => PUBLISHERS.find((p) => p.name.toLowerCase() === pub)?.name ?? pub
/** A person has one id at every publisher. This is their page, for pages next to it such as /dc/. */
export const personAt = (id: string, up = '../') => `${up}authors/#author-${id}`

export interface Person {
  name: string
  series: Record<string, Series>
  /** Oldest first. A comic by two publishers is in here once. */
  books: Book[]
  /** Who published each comic, by its id. */
  pubs: Map<number, string[]>
}
/** What one person did for each publisher, put together. */
export function join(found: [pub: string, entity?: Entity][]): Person | undefined {
  const have = found.filter((f): f is [string, Entity] => !!f[1])
  if (!have.length) return
  const books = new Map<number, Book>()
  const pubs = new Map<number, string[]>()
  for (const [pub, e] of have) for (const b of e.books) {
    books.set(b[0], b)
    pubs.set(b[0], [...(pubs.get(b[0]) ?? []), pub])
  }
  return {
    name: have[0][1].name,
    series: Object.assign({}, ...have.map(([, e]) => e.series)),
    books: [...books.values()].sort((a, b) => a[3] - b[3] || (a[4] || 13) - (b[4] || 13) || a[0] - b[0]),
    pubs,
  }
}

/** Every publisher's authors as one list, by last name. Comics that two publishers share count once. */
export function joinWriters(lists: [pub: string, list: Writer[]][]): Writer[] {
  const by = new Map<string, { w: Writer; years: Map<number, number>; pubs: string[] }>()
  for (const [pub, list] of lists) for (const w of list) {
    const [id, , , count, titles, years, , twice = [0, []]] = w
    const one = by.get(id) ?? { w: [...w] as Writer, years: new Map<number, number>(), pubs: [] }
    const again = one.pubs.length ? twice : ([0, []] as const)
    if (one.pubs.length) {
      one.w[3] += count - again[1].reduce((n, [, c]) => n + c, 0)
      one.w[4] += titles - again[0]
    }
    for (const [y, n] of years) one.years.set(y, (one.years.get(y) ?? 0) + n)
    for (const [y, n] of again[1]) one.years.set(y, one.years.get(y)! - n)
    one.pubs.push(pub)
    by.set(id, one)
  }
  return [...by.values()]
    .map(({ w, years, pubs }) => ({ key: words(w[2]).join(' '), w: [w[0], w[1], w[2], w[3], w[4], [...years].sort((a, b) => a[0] - b[0]), pubs] as Writer }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ w }) => w)
}

export interface Found { id: string; name: string; count: number; side: string }
/** Search results for people, one for each, whoever published them. A name that is exactly what was asked comes first, then who has the most comics. */
export function joinHits(hits: [pub: string, hit: Hit][], query: string): Found[] {
  const by = new Map<string, { name: string; count: number; first: number; last: number; pubs: string[] }>()
  for (const [pub, [, id, name, , count, first, last]] of hits) {
    const p = by.get(id)
    by.set(id, p ? { name, count: p.count + count, first: Math.min(p.first, first), last: Math.max(p.last, last), pubs: [...p.pubs, pub] } : { name, count, first, last, pubs: [pub] })
  }
  const asked = words(query).join(' ')
  const exact = (p: { name: string }) => Number(words(p.name).join(' ') === asked)
  return [...by].sort(([, a], [, b]) => exact(b) - exact(a) || b.count - a.count).map(([id, p]) => ({
    id, name: p.name, count: p.count,
    side: `${PUBS.filter((x) => p.pubs.includes(x)).map(nameOf).join(', ')}, ${p.first === p.last ? p.first : `${p.first} to ${p.last}`}`,
  }))
}
