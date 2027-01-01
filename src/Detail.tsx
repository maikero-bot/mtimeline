import { useEffect, useRef } from 'react'
import { site } from 'site'
import { Dial } from './Dial'
import { RunItem } from './Issues'
import { coreRuns, issuesOf } from './issues'
import { hasReader, openInReader, wanted } from './reader'
import { byId, dateLabel, dateNote, events as all, LANES, laneOf, STATUS, statusNote, statusOf, TIER_ONE, UNIVERSES, WORDS } from './timeline'
import type { ComicEvent } from './types'

interface Props {
  event: ComicEvent
  /** The events on show, which Previous and Next step through. */
  events: ComicEvent[]
  onSelect(id: string): void
  onClose(): void
}

export function Detail({ event: e, events, onSelect, onClose }: Props) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.scrollTo(0, 0)
  }, [e])
  const i = events.indexOf(e)
  const prev = i > 0 ? events[i - 1] : undefined
  const next = i >= 0 ? events[i + 1] : undefined
  const from = all.filter((o) => o.leadsInto.includes(e.id))
  const note = dateNote(e)
  // The full issue list knows the year of a series, which tells two with one name apart.
  const known = issuesOf(e).runs
  const core = coreRuns(e).map((r) => ({ ...r, year: known.find((k) => k.series === r.series)?.year }))
  const status = statusOf(e)
  // Comic Vine asks for a link back wherever its data is used.
  const cover = site.covers[e.id]
  const facts = site.titles ? [] : ([['Writers', e.writers], ['Artists', e.artists]] as [string, string[]][]).filter(([, v]) => v.length)
  // A comic's summary already says what it is and who made it.
  const place = e.universe !== 'main' ? UNIVERSES[e.universe] : laneOf(e) === 'company' ? '' : LANES[laneOf(e)]

  const kind = !site.titles ? [TIER_ONE[e.tier], place] : [e.startBasis !== 'none' && LANES[laneOf(e)], e.universe !== 'main' && place]

  return (
    <aside ref={panel} className="detail" aria-label={`About ${e.name}`}>
      <div className="plate">
        <button type="button" className="btn square" onClick={onClose} aria-label="Close details">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2.5" /></svg>
        </button>
        <h2>{hasReader() ? <button type="button" className="open" onClick={() => openInReader(wanted(e))}>{e.name}</button> : e.name}</h2>
        <p>{dateLabel(e)}</p>
        {status && <p className="status"><b className="tag">{STATUS[status]}</b> {statusNote(e)}</p>}
        {e.startBasis !== 'none' && <>
          <Dial event={e} />
          <p className="key">{site.titles ? `The red arc is when it ran. The circle starts in ${site.firstYear}, with a mark for each year.` : 'The red arc is when it ran, with January at the top.'}</p>
        </>}
      </div>
      <div className="data">
      <p className="kind">{kind.filter(Boolean).join(', ')}</p>
      <p className="summary">{e.summary}</p>
      {site.titles && hasReader() && e.startBasis !== 'none' && <button type="button" className="btn read" onClick={() => openInReader(wanted(e))}>Open this comic</button>}
      {cover && (
        <figure key={e.id} className="cover">
          <img src={cover.image} alt={`Cover of ${cover.issue}`} loading="lazy" onError={(ev) => (ev.currentTarget.parentElement!.hidden = true)} />
          <figcaption>{cover.issue}. Cover from <a href={cover.page}>Comic Vine</a>.</figcaption>
        </figure>
      )}
      {e.characters.length > 0 && <><h3>Key characters</h3><ol className="cast">{e.characters.map((c) => <li key={c}>{c}</li>)}</ol></>}
      <h3>{site.titles ? 'Issues' : 'Where it ran'}</h3>
      <p>{e.format}</p>
      {e.core.length > 0 && <ul className="issues">{hasReader() ? core.map((r, i) => <RunItem key={i} event={e} run={r} />) : e.core.map((c) => <li key={c}>{c}</li>)}</ul>}
      {facts.length > 0 && <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(', ')}</dd></div>)}</dl>}
      {(facts.length > 0 || (site.titles && e.writers.length + e.artists.length > 0)) && site.creditsNote && <p className="credits">{site.creditsNote}</p>}
      {(from.length > 0 || e.leadsInto.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {from.map((o) => <button type="button" className="btn" key={o.id} onClick={() => onSelect(o.id)}>Follows {o.name}</button>)}
          {e.leadsInto.map((id) => <button type="button" className="btn" key={id} onClick={() => onSelect(id)}>Leads into {byId.get(id)!.name}</button>)}
        </div>
      )}
      {note && <p className="note">{note}</p>}
      <p className="mt-3"><a href={e.source}>Source{/wikipedia\.org/.test(e.source) ? ' on Wikipedia' : /comicvine/.test(e.source) ? ' on Comic Vine' : ` on ${new URL(e.source).hostname.replace(/^www\./, '')}`}</a></p>
      {site.attribution && <p className="credits">{site.attribution.text} <a href={site.attribution.url}>{site.attribution.name}</a>, used and adapted under <a href={site.attribution.licenseUrl}>{site.attribution.license}</a>.</p>}
      <nav className="mt-4 flex gap-2" aria-label={`Other ${WORDS.many}`}>
        <button type="button" className="btn flex-1" disabled={!prev} onClick={() => prev && onSelect(prev.id)}>Previous</button>
        <button type="button" className="btn flex-1" disabled={!next} onClick={() => next && onSelect(next.id)}>Next</button>
      </nav>
      </div>
    </aside>
  )
}
