import raw from './issues.json'
import type { MarvelEvent } from './types'

export const ROLES = { prelude: 'Before', core: 'Main issues', tie: 'Tie-ins', after: 'After' }
export type Role = keyof typeof ROLES
/** Issues of one series that play one role in an event. */
export interface Run { role: Role; series: string; numbers: string[]; year?: number }
/**
 * `page` is the Marvel Database wiki page the facts come from. Where the wiki gives an issue no role,
 * its cover month decides: well before the event, during it or after it.
 * Events with no entry show only the main issues from events.json.
 */
interface Listed {
  page: string
  /** Role, series, numbers, year of the series' first issue, year of the first issue listed here. */
  runs: [Role, string, string, number | null, number | null][]
}

const listed = raw as unknown as Record<string, Listed>

/** "1-3, 5, Annual 1" becomes 1, 2, 3, 5, Annual 1. */
export function spread(numbers: string): string[] {
  return numbers.split(',').map((s) => s.trim()).filter(Boolean).flatMap((part) => {
    const m = part.match(/^(\d+)-(\d+)$/)
    if (!m || +m[2] < +m[1]) return [part]
    return Array.from({ length: +m[2] - +m[1] + 1 }, (_, i) => String(+m[1] + i))
  })
}

export interface IssueList { runs: Run[]; source?: string; count: number }

export function issuesOf(e: MarvelEvent): IssueList {
  const l = listed[e.id]
  const runs: Run[] = l
    ? l.runs.map(([role, series, n, began, ran]) => ({ role, series, numbers: spread(n), year: began ?? ran ?? undefined }))
    : e.core.map((c) => {
        const [, series, n] = c.match(/^(.*?)(?: #(.+))?$/)!
        return { role: 'core', series, numbers: spread(n ?? '') }
      })
  return { runs, source: l && `https://marvel.fandom.com/wiki/${encodeURIComponent(l.page.replace(/ /g, '_'))}`, count: runs.reduce((n, r) => n + r.numbers.length, 0) }
}
