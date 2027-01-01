import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { site } from 'site'
import { Across, type TimelineHandle } from './Across'
import { Detail } from './Detail'
import { Down } from './Down'
import { byId, events as all, LANES, matches, shown, TIERS, UNIVERSES } from './timeline'
import type { Tier } from './types'

const TIER_IDS = Object.keys(TIERS) as Tier[]
const fromHash = () => {
  const id = location.hash.slice(1)
  return byId.has(id) ? id : null
}

function useNarrow() {
  const q = useMemo(() => matchMedia('(max-width: 760px)'), [])
  const [narrow, setNarrow] = useState(q.matches)
  useEffect(() => {
    const on = () => setNarrow(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [q])
  return narrow
}

export function App() {
  const narrow = useNarrow()
  const [query, setQuery] = useState('')
  const [decade, setDecade] = useState<number | null>(null)
  const [tiers, setTiers] = useState<Tier[]>(TIER_IDS)
  const [place, setPlace] = useState('all')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(fromHash)
  const line = useRef<TimelineHandle>(null)

  const events = useMemo(() => all.filter((e) => shown(e, { tiers, place })), [tiers, place])
  const found = useMemo(() => events.filter((e) => matches(e, query, decade)), [events, query, decade])
  const hits = useMemo(() => new Set(found.map((e) => e.id)), [found])
  const event = selected ? byId.get(selected) : undefined
  const filters = (decade !== null ? 1 : 0) + (tiers.length < TIER_IDS.length ? 1 : 0) + (place !== 'all' ? 1 : 0)

  const close = useCallback(() => {
    setSelected(null)
    history.replaceState(null, '', location.pathname + location.search)
  }, [])

  useEffect(() => {
    const sync = () => setSelected(fromHash())
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && close()
    addEventListener('hashchange', sync)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('keydown', esc)
    }
  }, [close])

  // Wait for the panel to take its space, then bring the event into what is left.
  useEffect(() => {
    if (!event) return
    const t = setTimeout(() => line.current?.reveal(event), 80)
    return () => clearTimeout(t)
  }, [event, narrow])

  // A search or a family filter moves to its first result.
  const first = found[0]
  useEffect(() => {
    if (!first || (!query && place === 'all')) return
    const t = setTimeout(() => line.current?.reveal(first, found), 300)
    return () => clearTimeout(t)
  }, [query, place, first])

  const select = (id: string) => {
    location.hash = id
    setSelected(id)
  }
  const pickDecade = (d: number | null) => {
    setDecade(d)
    line.current?.showDecade(d)
  }
  const flip = (t: Tier) => setTiers((now) => (now.includes(t) ? now.filter((x) => x !== t) : [...now, t]))

  return (
    <div className="flex h-full flex-col">
      <header>
        <h1>{site.publisher} events timeline</h1>
        <nav className="pages" aria-label="Publisher">
          {site.pages.map((p) => <a key={p.name} href={p.href} aria-current={p.href ? undefined : 'page'}>{p.name}</a>)}
        </nav>
        <form className="search" role="search" onSubmit={(ev) => { ev.preventDefault(); if (first) select(first.id) }}>
          <label htmlFor="q" className="sr-only">Search events, characters or creators</label>
          <input id="q" type="search" placeholder="Event, character or creator" autoComplete="off" value={query} onChange={(ev) => setQuery(ev.target.value)} />
        </form>
        {narrow && <button type="button" className="btn" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>Filters{filters > 0 && ` (${filters})`}</button>}
        {!narrow && (
          <div className="chips zoom" role="group" aria-label="Zoom">
            <button type="button" className="btn square" onClick={() => line.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
            <button type="button" className="btn square" onClick={() => line.current?.zoomBy(1.5)} aria-label="Zoom in">+</button>
          </div>
        )}
        {(!narrow || open) && (
          <div id="filters">
            <div className="chips" role="group" aria-label="Decade">
              <button type="button" className="btn" aria-pressed={decade === null} onClick={() => pickDecade(null)}>All years</button>
              {site.decades.map((d) => <button type="button" className="btn" key={d} aria-pressed={decade === d} onClick={() => pickDecade(d)}>{d}s</button>)}
            </div>
            <div className="chips" role="group" aria-label="Size of event">
              {TIER_IDS.map((t) => <button type="button" className="btn" data-tier={t} key={t} aria-pressed={tiers.includes(t)} onClick={() => flip(t)}>{TIERS[t]}</button>)}
            </div>
            <label htmlFor="place" className="sr-only">Family of books or universe</label>
            <select id="place" className="btn" value={place} onChange={(ev) => setPlace(ev.target.value)}>
              <option value="all">All books and universes</option>
              <optgroup label={UNIVERSES.main}>
                {site.mainLanes.map((l) => <option key={l} value={`lane:${l}`}>{LANES[l]}</option>)}
              </optgroup>
              <optgroup label="Other universes">
                {Object.entries(UNIVERSES).slice(1).map(([id, name]) => <option key={id} value={`universe:${id}`}>{name}</option>)}
              </optgroup>
            </select>
          </div>
        )}
      </header>
      <main className="relative flex min-h-0 flex-1">
        {narrow ? <Down ref={line} events={found} selected={selected} onSelect={select} /> : (
          <Across ref={line} events={events} hits={hits} selected={selected} onSelect={select} />
        )}
        {event && <Detail event={event} events={found} onSelect={select} onClose={close} />}
      </main>
      <footer>
        <span role="status">{found.length === 0 ? 'No events match. Try another name or fewer filters.' : found.length === all.length ? `${all.length} events` : `${found.length} of ${all.length} events`}</span>
        <span>{narrow ? `Placed by cover date. ${site.footnote}` : `Placed by cover date. Scroll or drag to move, Ctrl and scroll to zoom, Shift and scroll for lower lanes. ${site.footnote}`}</span>
      </footer>
    </div>
  )
}
