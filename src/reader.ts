import { site } from 'site'
import { coreRuns, issuesOf } from './issues'
import type { Theme } from './themes'
import type { ComicEvent } from './types'

/** What a comic reader app that shows this page inside it can be asked to open. */
export interface Wanted {
  title: string
  issue?: string
  /** The year of the series' first issue, or of this issue if that isn't known. */
  year?: number
  /** When this issue came out, which tells apart series with one name. */
  issueYear?: number
  /** The event it belongs to. Left out for a comic from the list of every comic. */
  eventName?: string
  eventStart?: number
  /** Left out when the event ended in the year it began. */
  eventEnd?: number
  role: 'event' | 'tie-in'
}

declare global {
  interface Window {
    comicReader?: { version: number; open(wanted: Wanted): unknown; getTheme?(): Theme | null; onThemeChange?(changed: (theme: Theme | null) => void): unknown }
  }
}

/** True only inside such an app. In a normal browser nothing links anywhere. */
export const hasReader = () => window.comicReader?.version === 1

export function wanted(e: ComicEvent, from?: { series: string; issue?: string; year?: number }): Wanted {
  // On a page of titles, a name is always a series and never an event.
  if (!from && site.titles) from = { series: e.core[0]?.replace(/ #.*$/, '') ?? e.name }
  if (from && site.titles) from = { ...from, year: e.began ?? Number(e.start.slice(0, 4)) }
  // Most events are a story and not a series of that name, so an event means its first main issue.
  if (!from) {
    const first = [...issuesOf(e).runs.filter((r) => r.role === 'core'), ...coreRuns(e)].find((r) => r.numbers.length)
    if (first) from = { ...first, issue: first.numbers[0] }
  }
  const eventStart = Number(e.start.slice(0, 4))
  const eventEnd = Number(e.end.slice(0, 4))
  return {
    // Two series with one name are told apart by "(volume 2)" here, which isn't part of the title.
    title: from ? from.series.replace(/ \(volume \d+\)$/, '') : e.name,
    ...(from?.issue && { issue: from.issue }),
    ...(from ? from.year && { year: from.year } : { year: eventStart }),
    eventName: e.name,
    eventStart,
    ...(eventEnd !== eventStart && { eventEnd }),
    role: from ? 'tie-in' : 'event',
  }
}

/** The app only accepts this straight from a click. */
export const openInReader = (w: Wanted) => void window.comicReader?.open(w)
