import { site } from 'site'
import type { ComicEvent } from './types'

export const ROLES = { prelude: 'Before', core: 'Main issues', tie: 'Tie-ins', after: 'After' }
export type Role = keyof typeof ROLES
/** Issues of one series that play one role in an event. */
export interface Run { role: Role; series: string; numbers: string[]; year?: number }
/** "1-3, 5, Annual 1" becomes 1, 2, 3, 5, Annual 1. */
export function spread(numbers: string): string[] {
  return numbers.split(',').map((s) => s.trim()).filter(Boolean).flatMap((part) => {
    const m = part.match(/^(\d+)-(\d+)$/)
    if (!m || +m[2] < +m[1]) return [part]
    return Array.from({ length: +m[2] - +m[1] + 1 }, (_, i) => String(+m[1] + i))
  })
}

/** The main issues as named on the event itself, such as "Fables #1-150". */
export const coreRuns = (e: ComicEvent): Run[] => e.core.map((c) => {
  const [, series, n] = c.match(/^(.*?)(?: #(.+))?$/)!
  return { role: 'core', series, numbers: spread(n ?? '') }
})

export interface IssueList { runs: Run[]; source?: ReturnType<typeof site.sourceOf>; count: number }

export function issuesOf(e: ComicEvent): IssueList {
  const l = site.issues[e.id]
  const runs: Run[] = l
    ? l.runs.map(([role, series, n, began, ran]) => ({ role, series, numbers: spread(n), year: began ?? ran ?? undefined }))
    : coreRuns(e)
  return { runs, source: l && site.sourceOf(l), count: runs.reduce((n, r) => n + r.numbers.length, 0) }
}
