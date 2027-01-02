import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { site } from 'site'
import { Comics } from './comics/Comics'
import { routeOf } from './comics/data'
import { Find } from './comics/Find'
import { Across, type TimelineHandle } from './Across'
import { Detail } from './Detail'
import { Down } from './Down'
import { byId, events as all, LANES, matches, shown, TIERS, UNIVERSES, WORDS } from './timeline'
import { pagesFrom } from './pages'
import { appChooses, pickTheme, savedTheme, THEMES } from './themes'
import type { Tier } from './types'

const TIER_IDS = Object.keys(TIERS) as Tier[]
/** The Vertigo page is part of DC, whose page has every comic. */
const EVERY = !site.titles
/** A page without events, such as Image's, opens on the titles. */
const here = () => (EVERY ? routeOf(location.hash) ?? (all.length ? null : { view: 'titles' as const }) : null)
const FINDS = all.length ? 'Character, creator, title or event' : 'Character, creator or title'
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
  const [route, setRoute] = useState(here)
  const [finding, setFinding] = useState(false)
  const box = useRef<HTMLFormElement>(null)
  const [theme, setTheme] = useState(savedTheme)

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
    const sync = () => {
      setRoute(here())
      setSelected(fromHash())
    }
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      setFinding(false)
      if (!here()) close()
    }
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

  useEffect(() => {
    const away = (ev: Event) => !box.current?.contains(ev.target as Node) && setFinding(false)
    addEventListener('pointerdown', away)
    addEventListener('focusin', away)
    return () => {
      removeEventListener('pointerdown', away)
      removeEventListener('focusin', away)
    }
  }, [])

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
        <h1>{route ? `${site.publisher} comics timeline` : WORDS.heading}</h1>
        <nav className="pages" aria-label="Timelines">
          {pagesFrom(site.at, !!route).map((p) => (
            <a key={p.name} href={p.href} aria-current={p.current ? 'page' : undefined}
              onClick={p.href === '#' ? (ev) => { ev.preventDefault(); close(); setRoute(null) } : undefined}>{p.name}</a>
          ))}
          {!appChooses() && (
            <select className="btn theme" aria-label="Colors" value={theme} onChange={(ev) => { setTheme(ev.target.value); pickTheme(ev.target.value) }}>
              <option value="">Black, white and red</option>
              {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </nav>
        <form ref={box} className="search" role="search" onSubmit={(ev) => { ev.preventDefault(); if (route) box.current?.querySelector<HTMLElement>('.found a')?.click(); else if (first) { select(first.id); setFinding(false) } }}>
          <label htmlFor="q" className="sr-only">Search: {EVERY ? FINDS.toLowerCase() : WORDS.search}</label>
          <input id="q" type="search" placeholder={EVERY ? FINDS : WORDS.search} autoComplete="off" value={query} onFocus={() => setFinding(true)} onChange={(ev) => { setQuery(ev.target.value); setFinding(true) }} />
          {EVERY && finding && query.trim() && (
            <div className="found">
              {found.length > 0 && found.length < all.length && (
                <section><h3>Events</h3><ul>{found.slice(0, 5).map((e) => <li key={e.id}><a href={`#${e.id}`} onClick={() => setFinding(false)}><b>{e.name}</b><span>{e.start.slice(0, 4)}</span></a></li>)}</ul></section>
              )}
              <Find query={query} onPick={() => setFinding(false)} />
            </div>
          )}
        </form>
        {narrow && !route && <button type="button" className="btn" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>Filters{filters > 0 && ` (${filters})`}</button>}
        {!narrow && !route && (
          <div className="chips zoom" role="group" aria-label="Zoom">
            <button type="button" className="btn square" onClick={() => line.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
            <button type="button" className="btn square" onClick={() => line.current?.zoomBy(1.5)} aria-label="Zoom in">+</button>
          </div>
        )}
        {!route && (!narrow || open) && (
          <div id="filters">
            <div className="chips" role="group" aria-label="Decade">
              <button type="button" className="btn" aria-pressed={decade === null} onClick={() => pickDecade(null)}>All years</button>
              {site.decades.map((d) => <button type="button" className="btn" key={d} aria-pressed={decade === d} onClick={() => pickDecade(d)}>{d}s</button>)}
            </div>
            <div className="chips" role="group" aria-label={WORDS.sizes}>
              {TIER_IDS.map((t) => <button type="button" className="btn" data-tier={t} key={t} aria-pressed={tiers.includes(t)} onClick={() => flip(t)}>{TIERS[t]}</button>)}
            </div>
            <label htmlFor="place" className="sr-only">{WORDS.places}</label>
            <select id="place" className="btn" value={place} onChange={(ev) => setPlace(ev.target.value)}>
              <option value="all">{WORDS.allPlaces}</option>
              <optgroup label={WORDS.mainGroup}>
                {site.mainLanes.map((l) => <option key={l} value={`lane:${l}`}>{LANES[l]}</option>)}
              </optgroup>
              <optgroup label={WORDS.otherGroup}>
                {Object.entries(UNIVERSES).slice(1).map(([id, name]) => <option key={id} value={`universe:${id}`}>{name}</option>)}
              </optgroup>
            </select>
          </div>
        )}
      </header>
      <main className="relative flex min-h-0 flex-1">
        {route ? <Comics route={route} narrow={narrow} /> : narrow ? <Down ref={line} events={found} selected={selected} onSelect={select} /> : (
          <Across ref={line} events={events} hits={hits} selected={selected} onSelect={select} />
        )}
        {!route && event && <Detail event={event} events={found} onSelect={select} onClose={close} />}
      </main>
      {!route && <footer>
        <span role="status">{found.length === 0 ? `No ${WORDS.many} match. Try another name or fewer filters.` : found.length === all.length ? `${all.length} ${WORDS.many}` : `${found.length} of ${all.length} ${WORDS.many}`}</span>
        <span>{narrow ? `Placed by cover date. ${site.footnote}` : `Placed by cover date. The filled part of a bar is when it ran. Scroll or drag to move, Ctrl and scroll to zoom, Shift and scroll for lower lanes. ${site.footnote}`}</span>
      </footer>}
    </div>
  )
}
