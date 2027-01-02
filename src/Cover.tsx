import { useState } from 'react'
import { site } from 'site'
import { coreRuns, issuesOf, type Run } from './issues'
import { Mark } from './Mark'
import { laneOf } from './timeline'
import type { Cover as Art, ComicEvent } from './types'

export const creditOf = (cover: Art) => (/^https:\/\/metron\.cloud\//.test(cover.page) ? 'Metron' : 'Comic Vine')

/** A name with no numbers after it is one comic. */
const count = (runs: Run[]) => runs.reduce((n, r) => n + Math.max(1, r.numbers.length), 0)
const issues = (n: number) => `${n} ${n === 1 ? 'issue' : 'issues'}`

/** The cover of an event or title, or a drawn comic book when there is none. */
export function Cover({ event: e }: { event: ComicEvent }) {
  const [lost, setLost] = useState(false)
  const cover = site.covers[e.id]
  // Each source gets a link back wherever its covers are used.
  if (cover && !lost) return (
    <figure className="cover">
      <img src={cover.image} alt={`Cover of ${cover.issue}`} onError={() => setLost(true)} />
      <figcaption>{cover.issue}. Cover from <a href={cover.page}>{creditOf(cover)}</a>.</figcaption>
    </figure>
  )
  const main = count(coreRuns(e))
  const all = count(issuesOf(e).runs)
  return (
    <div className="book">
      <div className="front">
        {(main > 0 || all > 0) && <p className="total"><b>{main || all}</b> {issues(main || all).split(' ')[1]}{main > 0 && all > main && <small>{all} with tie-ins</small>}</p>}
        <Mark lane={laneOf(e)} size={84} />
        <dl>{([['Writer', e.writers], ['Artist', e.artists]] as const).map(([what, who]) => who.length > 0 && <div key={what}><dt>{what}{who.length > 1 && 's'}</dt><dd>{who.join(', ')}</dd></div>)}</dl>
      </div>
    </div>
  )
}
