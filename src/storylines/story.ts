import { monthAt, MONTHS, type Book } from '../comics/data'
import { PUBLISHERS } from '../pages'

/** Publisher in lower case, name, and year of the first issue. */
export type From = [of: string, name: string, began: number]
export interface Part { name: string; books: Book[] }
/** Comics from any number of series, in the order to read them. */
export interface Story {
  id: string
  name: string
  by: string
  summary: string
  /** Its place in the poll in iconic.ts. */
  rank?: number
  series: Record<string, From>
  parts: Part[]
}

export const booksOf = (s: Story) => s.parts.flatMap((p) => p.books)
/** Issues of one series in a row. */
export function runsOf(books: Book[]): Book[][] {
  const out: Book[][] = []
  for (const b of books) out.at(-1)?.[0][1] === b[1] ? out.at(-1)!.push(b) : out.push([b])
  return out
}
/** "24 (481)" has the old numbering after it. */
export const plain = (number: string) => number.replace(/ \(.*/, '')
const sign = (n: string) => (/^-?\d/.test(n) ? `#${n}` : n)
/** "#1 to #5, #8". Empty for comics without a number. */
export function numbersOf(books: Book[]): string {
  const spans: string[][] = []
  for (const b of books) {
    const n = plain(b[2])
    const last = spans.at(-1)
    if (last && Number(n) - Number(last.at(-1)) === 1) last.push(n)
    else spans.push([n])
  }
  return spans.map((s) => (s.length < 3 ? s.map(sign).join(', ') : `${sign(s[0])} to ${sign(s.at(-1)!)}`)).filter(Boolean).join(', ')
}
export function spanOf(s: Story): [number, number] {
  const ys = booksOf(s).map((b) => b[3])
  return ys.length ? [Math.min(...ys), Math.max(...ys)] : [0, 0]
}
export const yearsOf = (s: Story) => { const [a, z] = spanOf(s); return !a ? '' : a === z ? String(a) : `${a} to ${z}` }
/** The series in the order the story gets to them. */
export const seriesOf = (s: Story) => [...new Set(booksOf(s).map((b) => b[1]))]

/** Where each series runs, for the overview. A pause of over a year starts a new piece. */
export function stretches(s: Story): { series: number; from: number; to: number }[][] {
  return seriesOf(s).map((series) => {
    const at = booksOf(s).filter((b) => b[1] === series).map((b) => monthAt(b[3], b[4])).sort((a, b) => a - b)
    const out: { series: number; from: number; to: number }[] = []
    for (const t of at) {
      const last = out.at(-1)
      if (last && t - last.to <= 1) last.to = t + 1 / 12
      else out.push({ series, from: t, to: t + 1 / 12 })
    }
    return out
  })
}

export const when = (b: Book) => `${b[4] ? `${MONTHS[b[4] - 1]} ` : ''}${b[3]}`
const order = (b: Book) => b[3] * 13 + (b[4] || 13)
/** By cover month. Comics of one month keep their order, and so does every series. */
export function byDate(books: Book[]): Book[] {
  const latest = new Map<number, number>()
  return books
    .map((b, i) => {
      const at = Math.max(latest.get(b[1]) ?? 0, order(b))
      latest.set(b[1], at)
      return { b, i, at }
    })
    .sort((x, y) => x.at - y.at || x.i - y.i)
    .map(({ b }) => b)
}

/** Adds comics to the last chapter, without those that the story already has. */
export function add(s: Story, series: number, from: From, books: Book[]): Story {
  const have = new Set(booksOf(s).map((b) => b[0]))
  const fresh = books.filter((b) => !have.has(b[0])).map((b): Book => [b[0], series, plain(b[2]), b[3], b[4]])
  if (!fresh.length) return s
  const parts = s.parts.length ? s.parts : [{ name: '', books: [] }]
  return { ...s, series: { ...s.series, [series]: from }, parts: parts.map((p, i) => (i === parts.length - 1 ? { ...p, books: [...p.books, ...fresh] } : p)) }
}
/** Changes the chapters, and forgets series that have no comic left. */
export function withParts(s: Story, parts: Part[]): Story {
  const next = { ...s, parts }
  const used = new Set(seriesOf(next))
  return { ...next, series: Object.fromEntries(Object.entries(s.series).filter(([id]) => used.has(Number(id)))) }
}
/** Moves a link one place up or down, into the next chapter at the edge. */
export function move(s: Story, part: number, run: number, by: -1 | 1): Story {
  const lists = s.parts.map((p) => runsOf(p.books))
  const [it] = lists[part].splice(run, 1)
  const to = run + by
  if (to < 0 || to > lists[part].length) {
    const next = lists[part + by]
    if (!next) return s
    by < 0 ? next.push(it) : next.unshift(it)
  } else lists[part].splice(to, 0, it)
  return withParts(s, s.parts.map((p, i) => ({ ...p, books: lists[i].flat() })))
}

const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '')
const COMPANIES = new Set(PUBLISHERS.map((p) => p.name.toLowerCase()))
/** A story from storage or from someone's code, with only what belongs in it, or null. */
export function clean(raw: unknown): Story | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.parts) || !r.series || typeof r.series !== 'object') return null
  const series: Story['series'] = {}
  for (const [id, from] of Object.entries(r.series as object)) {
    if (/^\d{1,10}$/.test(id) && Array.isArray(from) && COMPANIES.has(from[0]) && typeof from[1] === 'string') series[id] = [from[0], from[1].slice(0, 300), Number(from[2]) || 0]
  }
  const whole = (v: unknown, least: number, most: number) => Number.isInteger(v) && (v as number) >= least && (v as number) <= most
  const seen = new Set<number>()
  const parts = r.parts.slice(0, 200).map((p): Part => ({
    name: text(p?.name, 120),
    books: (Array.isArray(p?.books) ? p.books as unknown[] : []).flatMap((b): Book[] => {
      if (!Array.isArray(b) || !whole(b[0], 1, 1e10) || !Object.hasOwn(series, String(b[1])) || !whole(b[3], 1800, 2200) || !whole(b[4], 0, 12) || seen.has(b[0])) return []
      seen.add(b[0])
      return [[b[0], Number(b[1]), text(b[2], 40), b[3], b[4]]]
    }),
  }))
  return withParts({ id: text(r.id, 40), name: text(r.name, 120), by: text(r.by, 200), summary: text(r.summary, 2000), series, parts }, parts)
}
