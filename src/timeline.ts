import { site } from 'site'
import type { ComicEvent, Lane, Tier } from './types'

export const events = site.events
export const byId = new Map(events.map((e) => [e.id, e]))

export const WORDS = site.words
export const TIERS = WORDS.tiers
export const TIER_ONE = WORDS.tierOne
export const UNIVERSES = site.universes
export const LANES = site.lanes
export type { Lane }
export const laneIds = Object.keys(LANES)
export const laneOf = site.laneOf

const now = new Date()

/** Months since January of year 0, so that a month is a plain number on the axis. */
export const toMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + m - 1
}
export const startOf = (e: ComicEvent) => toMonth(e.start)
/** The end month is included, so the bar stops where the next month begins. */
export const endOf = (e: ComicEvent) => Math.max(toMonth(e.end), e.open ? now.getFullYear() * 12 + now.getMonth() : 0) + 1
export const yearOf = (e: ComicEvent) => Number(e.start.slice(0, 4))

export type Status = 'announced' | 'running'
export const STATUS: Record<Status, string> = { announced: 'Announced', running: 'In progress' }
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** The month, two before the cover month, in which an issue usually goes on sale. */
const saleMonth = (ym: string) => `${Math.floor((toMonth(ym) - 2) / 12)}-${String(((toMonth(ym) - 2) % 12) + 1).padStart(2, '0')}`
/** Whether an event is still to come or still running on a day. Nothing for one that is over. */
export function statusOf(e: ComicEvent, day = isoDay(new Date())): Status | undefined {
  if (e.startBasis === 'none') return 'announced'
  const first = e.onSale?.[0] ?? `${saleMonth(e.start)}-01`
  const last = e.onSale?.[1] ?? `${saleMonth(e.end)}-31`
  return day < first ? 'announced' : e.open || day <= last ? 'running' : undefined
}
export function statusNote(e: ComicEvent, day?: string): string {
  const status = statusOf(e, day)
  if (!status) return ''
  if (e.startBasis === 'none') return 'No date has been given.'
  const full = (d: string) => `${monthName(+d.slice(5, 7) - 1)} ${+d.slice(8)}, ${d.slice(0, 4)}`
  const when = status === 'announced' ? e.onSale && `The first issue goes on sale ${full(e.onSale[0])}.` : e.onSale?.[1] && `The last main issue goes on sale ${full(e.onSale[1])}.`
  return [when, 'Dates and issues may still change.'].filter(Boolean).join(' ')
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (m: number) => MONTHS[((m % 12) + 12) % 12]

export function dateLabel(e: ComicEvent): string {
  if (e.startBasis === 'none') return 'No date yet'
  const s = toMonth(e.start)
  if (e.open) return `${monthName(s)} ${Math.floor(s / 12)} to now`
  const n = toMonth(e.end)
  const ys = Math.floor(s / 12)
  const yn = Math.floor(n / 12)
  if (e.startBasis === 'year') return `${ys}`
  if (s === n) return `${monthName(s)} ${ys}`
  return ys === yn ? `${monthName(s)} to ${monthName(n)} ${yn}` : `${monthName(s)} ${ys} to ${monthName(n)} ${yn}`
}

export function dateNote(e: ComicEvent): string {
  const parts = [e.note]
  const which = [e.startBasis === 'derived' && 'first', e.endBasis === 'derived' && !e.note?.includes('end month') && 'last'].filter(Boolean)
  if (which.length) {
    const what = e.start === e.end ? 'month is' : which.length > 1 ? 'first and last months are' : `${which[0]} month is`
    parts.push(`The ${what} worked out from when the comic went on sale, usually two months before its cover date.`)
  }
  if (e.startBasis === 'list') parts.push(WORDS.listNote)
  if (e.startBasis === 'estimate') parts.push('These months are an estimate. The source gives only part of the dates.')
  else if (e.endBasis === 'estimate' && !e.open) parts.push('The last month is an estimate, because no end date has been given.')
  return parts.filter(Boolean).join(' ')
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '')

const text = new Map(
  events.map((e) => [
    e.id,
    fold([e.name, e.start.slice(0, 4), e.end.slice(0, 4), LANES[laneOf(e)], UNIVERSES[e.universe], ...e.core, ...e.characters, ...e.writers, ...e.artists].join(' ')),
  ]),
)

export function matches(e: ComicEvent, query: string, decade: number | null): boolean {
  if (decade !== null) {
    const a = Math.floor(toMonth(e.start) / 12)
    const b = Math.floor(toMonth(e.end) / 12)
    if (b < decade || a > decade + 9) return false
  }
  const t = text.get(e.id)!
  return fold(query).split(/\s+/).every((w) => t.includes(w))
}

export interface Filters { tiers: Tier[]; place: string }
/** `place` is "all", "lane:<id>" or "universe:<id>". */
export function shown(e: ComicEvent, f: Filters): boolean {
  if (!f.tiers.includes(e.tier)) return false
  const [kind, id] = f.place.split(':')
  return kind === 'all' || (kind === 'lane' ? laneOf(e) === id : e.universe === id)
}

/**
 * Shares out the height so that lanes with more events get more of it, and none gets less than it needs.
 * When there isn't enough for all, every lane gets what it needs and the timeline scrolls.
 */
export function share(total: number, lanes: { need: number; events: number }[]): number[] {
  const out = lanes.map((l) => l.need)
  let open = lanes.map((_, i) => i)
  let left = total
  while (open.length) {
    const events = open.reduce((n, i) => n + lanes[i].events, 0)
    const short = open.filter((i) => (left * lanes[i].events) / events < lanes[i].need)
    if (!short.length) {
      for (const i of open) out[i] = Math.floor((left * lanes[i].events) / events)
      break
    }
    left -= short.reduce((n, i) => n + lanes[i].need, 0)
    open = open.filter((i) => !short.includes(i))
  }
  return out
}

/** Moves a lane to just before another, or after the last of those on show. */
export function moveLane(order: Lane[], id: Lane, shown: Lane[], to: number): Lane[] {
  const rest = order.filter((l) => l !== id)
  const others = shown.filter((l) => l !== id)
  if (!others.length) return order
  const at = to < others.length ? rest.indexOf(others[Math.max(0, to)]) : rest.indexOf(others[others.length - 1]) + 1
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}

export interface Tile { id: Lane; top: number; height: number }

/**
 * Stacks lanes from the top. While one is dragged to `y`, the lane above stretches or shrinks to meet
 * its top edge and the lane below meets its bottom edge, so no gap ever opens between them.
 * `to` is the dragged lane's place among the others. It passes a lane once it covers half of it.
 */
export function tile(lanes: { id: Lane; height: number }[], dragged?: { id: Lane; y: number }): { tiles: Tile[]; total: number; to: number } {
  const total = lanes.reduce((n, l) => n + l.height, 0)
  const own = dragged && lanes.find((l) => l.id === dragged.id)
  let top = 0
  const tiles = lanes.filter((l) => l !== own).map((l) => ({ ...l, top: (top += l.height) - l.height }))
  if (!own || !dragged) return { tiles, total, to: -1 }
  const y = Math.min(total - own.height, Math.max(0, dragged.y))
  const to = tiles.filter((t) => y > t.top + t.height / 2).length
  const off = y - (tiles[to]?.top ?? total - own.height)
  for (const t of tiles.slice(to)) t.top += own.height
  if (to > 0) tiles[to - 1].height += off
  if (to < tiles.length) {
    tiles[to].top += off
    tiles[to].height -= off
  }
  tiles.splice(to, 0, { id: own.id, height: own.height, top: y })
  return { tiles, total, to }
}

export interface Box { id: string; x0: number; x1: number }

/** Puts each box in the first row with room for it. Boxes must come sorted by x0. */
export function pack(boxes: Box[], gap: number): { rows: Map<string, number>; count: number } {
  const ends: number[] = []
  const rows = new Map<string, number>()
  for (const b of boxes) {
    let r = ends.findIndex((end) => end + gap <= b.x0)
    if (r < 0) r = ends.length
    ends[r] = b.x1
    rows.set(b.id, r)
  }
  return { rows, count: ends.length }
}
