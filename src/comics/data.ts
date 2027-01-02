import { site } from 'site'
import { keyAt } from '../pages'
import type { Cover } from '../types'

/** A published comic: database id, series id, number, year, month (0 if the source gives none), and for a creator's list, the parts they had. */
export type Book = [id: number, series: number, number: string, year: number, month: number, parts?: string]
/** Added to a part that someone only has in a comic because it reprints their work. Keep in step with scripts/comics/pack.py. */
const REPRINT = ' (reprint)'
/** Someone who wrote comics. `filed` is the name as in a card index, `years` how many comics a year, `also` names the other publishers that have some too, and `twice` is what an earlier publisher's list has as well. Reprints don't count. */
export type Writer = [id: string, name: string, filed: string, count: number, titles: number, years: [year: number, count: number][], also: string[], twice?: [titles: number, years: [year: number, count: number][]]]
/** Name, year of the first issue, and the imprint if it isn't the main company. */
export type Series = [name: string, began: number, imprint?: string]
export type Kind = 'character' | 'creator' | 'title'
export type Hit = [kind: Kind, id: string, name: string, note: string, count: number, first: number, last: number]
export interface Shelf { series: Record<string, Series>; books: Book[] }
/** `guesses` counts the comics that name only "Batman", say, in years when nearly every Batman was this one. */
export interface Entity extends Shelf { name: string; note: string; guesses?: number }
export type Sort = 'ongoing' | 'limited' | 'one'
/** One series: id, name, year and month of its first and last comic, how many there are, kind and imprint. */
export type Title = [id: number, name: string, y1: number, m1: number, y2: number, m2: number, count: number, sort: Sort, imprint: string]
export interface Index {
  /** How many comics have no date in the source and sit in the year of those around them in their series. */
  placed?: string
  /** The day the source's copy was made. */
  asOf: string
  /** The day the newer comics were last read from Metron. */
  metron?: string
  /** When the files were packed. */
  made?: number
  /** Comics per month, January first, with those that have no known month at the end. `cast` is how many name their characters. */
  years: Record<string, { months: number[]; cast: number }>
}
/** The id is empty for a name with no page of its own. */
type Who = [id: string, name: string]
export interface Issue { names: string[]; sale: string; credits: [part: string, who: Who[]][]; cast: Who[] }

declare global {
  interface Window {
    /** A preview has no server, and brings its own way to get a file. See scripts/comics/preview.py. */
    comicsFile?: (path: string) => Promise<unknown>
  }
}

const company = keyAt(site.at)
const kept = new Map<string, Promise<unknown>>()

const get = (url: string, how?: RequestInit) => fetch(url, how).then((r) => {
  if (r.status === 404) return undefined
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json()
})

/** One packed file, or undefined when there is none under that name. */
export function load<T>(key: string, of = company): Promise<T | undefined> {
  const path = `${of}/${key}`
  let wait = kept.get(path)
  if (!wait) {
    wait = window.comicsFile
      ? window.comicsFile(path)
      : key === 'index'
        ? get(`/data/${path}.json`, { cache: 'no-cache' })
        // Files are kept for a day, under an address that changes with every update.
        : load<Index>('index', of).then((i) => get(`/data/${path}.json?v=${i?.made ?? ''}`))
    // A failed request may work the next time.
    wait.catch(() => kept.delete(path))
    kept.set(path, wait)
  }
  return wait as Promise<T | undefined>
}

/** Keep in step with words() in scripts/comics/pack.py. */
export const words = (s: string) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’.]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const SHARD = 3
export const shardOf = (word: string) => [...word].slice(0, SHARD).join('')

/** Names where every word that was typed starts a word of the name, most comics first. */
export async function find(query: string, of?: string): Promise<Hit[]> {
  const asked = words(query)
  const longest = [...asked].sort((a, b) => b.length - a.length)[0]
  if (!longest) return []
  const list = (await load<Hit[]>(`find/${shardOf(longest)}`, of)) ?? []
  return rank(list, asked)
}
export function rank(list: Hit[], asked: string[]): Hit[] {
  const whole = asked.join(' ')
  return list
    .map((h) => ({ h, has: words(`${h[2]} ${h[3]}`), name: words(h[2]).join(' ') }))
    .filter(({ has }) => asked.every((a) => has.some((w) => w.startsWith(a))))
    .sort((a, b) => Number(b.name === whole) - Number(a.name === whole) || b.h[4] - a.h[4])
    .map(({ h }) => h)
}

/** Ids share a file in groups. Long lists have a file of their own, and the group says so with a 1. */
const GROUP = 64
export const groupOf = (id: string) => (/^\d+$/.test(id) ? String(Math.floor(Number(id) / GROUP)) : id.slice(0, 3))
export async function entity(kind: Kind, id: string, of?: string): Promise<Entity | undefined> {
  const found = (await load<Record<string, Entity | 1>>(`${kind}/${groupOf(id)}`, of))?.[id]
  return found === 1 ? load<Entity>(`${kind}/one-${id}`, of) : found
}
/** Comics that only Metron has carry its id plus this. Keep in step with OWN in scripts/comics/metron.py. */
export const fromMetron = (id: number) => id >= 50_000_000
export const issue = async (id: number, of?: string) => (await load<Record<string, Issue>>(`issue/${groupOf(String(id))}`, of))?.[id]

/** The cover of a title's first issue, where one was found. */
export const coverOf = async (id: string, of?: string) => (await load<Record<string, Cover>>(`cover/${groupOf(id)}`, of))?.[id]

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** Books in one stretch of time, such as a month. `books` is missing until its year has arrived. */
export interface Group { key: string; year: number; month?: number; count: number; books?: Book[] }

/** Every month of every year that has comics. Those with no known month come last in their year. */
export function monthsOf(index: Index): Group[] {
  return Object.keys(index.years).map(Number).sort((a, b) => a - b).flatMap((year) =>
    index.years[year].months.flatMap((count, i) => (count ? [{ key: `${year}-${i === 12 ? 0 : i + 1}`, year, month: i === 12 ? 0 : i + 1, count }] : [])))
}
/** One person's or title's comics by month, or by year when the months would be nearly empty. */
export function groupBooks(books: Book[]): Group[] {
  const by = (key: (b: Book) => string) => {
    const out = new Map<string, Book[]>()
    for (const b of books) out.set(key(b), [...(out.get(key(b)) ?? []), b])
    return out
  }
  const months = by((b) => `${b[3]}-${b[4]}`)
  const monthly = books.length / months.size >= 6
  const order = (b: Book) => b[3] * 13 + (b[4] || 13)
  return [...(monthly ? months : by((b) => String(b[3])))]
    .map(([key, list]) => ({ key, year: list[0][3], month: monthly ? list[0][4] : undefined, count: list.length, books: list.sort((a, b) => order(a) - order(b)) }))
    .sort((a, b) => order(a.books[0]) - order(b.books[0]))
}
export const countYears = (groups: Group[]) => {
  const out = new Map<number, number>()
  for (const g of groups) out.set(g.year, (out.get(g.year) ?? 0) + g.count)
  return out
}

/** What someone wrote, oldest first. */
export const written = (books: Book[], reprints: boolean) => books.filter((b) => {
  const parts = b[5]?.split(', ') ?? []
  return parts.includes('Writer') || (reprints && parts.includes(`Writer${REPRINT}`))
})
/** What someone did that was new in these comics, whatever part they had. */
export const worked = (books: Book[]) => books.filter((b) => b[5]?.split(', ').some((p) => !p.endsWith(REPRINT)))
/** One author's books by title, in the order they began. */
export function byTitle(books: Book[]): Book[][] {
  const by = new Map<number, Book[]>()
  for (const b of books) by.get(b[1])?.push(b) ?? by.set(b[1], [b])
  return [...by.values()]
}
/** An author's bars on the timeline: one per title, and a new one when they come back after more than two years. */
export function stints(books: Book[], series: Record<string, Series>): Title[] {
  return byTitle(books).flatMap((list) => {
    const runs: Book[][] = []
    for (const b of list) {
      const last = runs.at(-1)?.at(-1)
      if (last && monthAt(b[3], b[4]) - monthAt(last[3], last[4]) <= 2) runs.at(-1)!.push(b)
      else runs.push([b])
    }
    return runs.map((run): Title => {
      const [a, z] = [run[0], run.at(-1)!]
      return [a[1], series[a[1]][0], a[3], a[4], z[3], z[4], run.length, 'ongoing', series[a[1]][2] ?? '']
    })
  }).sort((a, b) => monthAt(a[2], a[3]) - monthAt(b[2], b[3]))
}

export type Route = { view: 'authors' } | { view: 'author'; id: string; list: boolean; at?: number } | { view: 'titles' | 'az' } | { view: 'all' | 'date'; at?: string } | { view: Kind; id: string }
/** The routes of a publisher's page. Authors have a page of their own. */
export type ComicsRoute = Exclude<Route, { view: 'authors' | 'author' }>
/** The addresses of the comics views. Any other one names an event. */
export function routeOf(hash: string): Route | null {
  if (/^#(titles|az|all|date)$/.test(hash)) return { view: hash.slice(1) as 'titles' | 'az' | 'all' | 'date' }
  const month = hash.match(/^#all-(\d{4}-\d\d)$/)
  if (month) return { view: 'all', at: month[1] }
  const date = hash.match(/^#date-(\d{4}(-(0\d|1[012]))?)$/)
  if (date) return { view: 'date', at: date[1] }
  if (hash === '#authors') return { view: 'authors' }
  const author = hash.match(/^#author-(\d+|t[0-9a-f]{10})(-list(?:-(\d+))?)?$/)
  if (author) return { view: 'author', id: author[1], list: !!author[2], ...(author[3] && { at: Number(author[3]) }) }
  const one = hash.match(/^#(character|creator|title)-(\d+|t[0-9a-f]{10})$/)
  return one && { view: one[1] as Kind, id: one[2] }
}
export const monthAt = (y: number, m: number) => y + ((m || 1) - 1) / 12

/** A title is filed without the article it starts with: The Avengers is under A. */
export const filed = (name: string) => words(name.replace(/^(the|an?)\s+(?=\S)/i, '')).join(' ')
export const letterOf = (name: string) => filed(name).match(/^[a-z]/)?.[0].toUpperCase() ?? '#'
/** Titles from A to Z, numbers first. Runs that share a name are together, oldest first. */
export function byName(list: Title[]): Title[][] {
  const by = new Map<string, Title[]>()
  for (const t of list) {
    const key = filed(t[1]) || t[1]
    by.get(key)?.push(t) ?? by.set(key, [t])
  }
  const order = new Intl.Collator('en', { numeric: true }).compare
  return [...by]
    .sort(([a], [b]) => Number(/^[a-z]/.test(a)) - Number(/^[a-z]/.test(b)) || order(a, b))
    .map(([, runs]) => runs.sort((a, b) => monthAt(a[2], a[3]) - monthAt(b[2], b[3])))
}
export const linkTo = (kind: Kind, id: string) => `#${kind}-${id}`
export const authorLink = (id: string, list = false, title?: number) => `#author-${id}${list ? '-list' : ''}${title ? `-${title}` : ''}`
export const plural = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'comic' : 'comics'}`
