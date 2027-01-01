import { site } from 'site'

/** A published comic: database id, series id, number, year, month (0 if the source gives none), and for a creator's list, the parts they had. */
export type Book = [id: number, series: number, number: string, year: number, month: number, parts?: string]
/** Name, year of the first issue, and the imprint if it isn't the main company. */
export type Series = [name: string, began: number, imprint?: string]
export type Kind = 'character' | 'creator' | 'title'
export type Hit = [kind: Kind, id: string, name: string, note: string, count: number, first: number, last: number]
export interface Shelf { series: Record<string, Series>; books: Book[] }
export interface Entity extends Shelf { name: string; note: string }
export interface Index {
  /** The day the source's copy was made. */
  asOf: string
  /** Comics per month, January first, with those that have no known month at the end. `cast` is how many name their characters. */
  years: Record<string, { months: number[]; cast: number }>
}
type Who = [id: string, name: string]
export interface Issue { names: string[]; sale: string; credits: [part: string, who: Who[]][]; cast: Who[] }

declare global {
  interface Window {
    /** A preview in one file carries its data with it. */
    comicsData?: Promise<Record<string, unknown>>
  }
}

const company = site.publisher.toLowerCase()
const kept = new Map<string, Promise<unknown>>()

/** One packed file, or undefined when there is none under that name. */
export function load<T>(key: string): Promise<T | undefined> {
  const path = `${company}/${key}`
  let wait = kept.get(path)
  if (!wait) {
    wait = window.comicsData
      ? window.comicsData.then((all) => all[path])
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

export type Route = { view: 'all'; at?: string } | { view: Kind; id: string }
/** Addresses that start with a slash are for comics. The others name an event. */
export function routeOf(hash: string): Route | null {
  const [, view, rest] = hash.match(/^#?\/(all|character|creator|title)(?:\/([\w-]+))?$/) ?? []
  if (!view) return null
  return view === 'all' ? { view, at: rest } : rest ? { view: view as Kind, id: rest } : null
}
export const linkTo = (kind: Kind, id: string) => `#/${kind}/${id}`
export const plural = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'comic' : 'comics'}`
