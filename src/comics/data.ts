import { site } from 'site'

/** A published comic: database id, series id, number, year, month (0 if the source gives none), and for a creator's list, the parts they had. */
export type Book = [id: number, series: number, number: string, year: number, month: number, parts?: string]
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
  /** The day the source's copy was made. */
  asOf: string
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

const company = site.publisher.toLowerCase()
const kept = new Map<string, Promise<unknown>>()

/** One packed file, or undefined when there is none under that name. */
export function load<T>(key: string): Promise<T | undefined> {
  const path = `${company}/${key}`
  let wait = kept.get(path)
  if (!wait) {
    wait = window.comicsFile
      ? window.comicsFile(path)
      : fetch(`/data/${path}.json`).then((r) => {
          if (r.status === 404) return undefined
          if (!r.ok) throw new Error(`${r.status}`)
          return r.json()
        })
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
export async function find(query: string): Promise<Hit[]> {
  const asked = words(query)
  const longest = [...asked].sort((a, b) => b.length - a.length)[0]
  if (!longest) return []
  const list = (await load<Hit[]>(`find/${shardOf(longest)}`)) ?? []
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
export async function entity(kind: Kind, id: string): Promise<Entity | undefined> {
  const found = (await load<Record<string, Entity | 1>>(`${kind}/${groupOf(id)}`))?.[id]
  return found === 1 ? load<Entity>(`${kind}/one-${id}`) : found
}
export const issue = async (id: number) => (await load<Record<string, Issue>>(`issue/${groupOf(String(id))}`))?.[id]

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

export type Route = { view: 'titles' | 'az' } | { view: 'all' | 'date'; at?: string } | { view: Kind; id: string }
/** The addresses of the comics views. Any other one names an event. */
export function routeOf(hash: string): Route | null {
  if (/^#(titles|az|all|date)$/.test(hash)) return { view: hash.slice(1) as 'titles' | 'az' | 'all' | 'date' }
  const month = hash.match(/^#all-(\d{4}-\d\d)$/)
  if (month) return { view: 'all', at: month[1] }
  const date = hash.match(/^#date-(\d{4}(-(0\d|1[012]))?)$/)
  if (date) return { view: 'date', at: date[1] }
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
export const plural = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'comic' : 'comics'}`
