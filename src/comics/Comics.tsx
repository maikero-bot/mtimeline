import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { site } from 'site'
import { Author, Authors, Elsewhere } from './Authors'
import { Book as BookPanel } from './BookPanel'
import { authorLink, entity, groupBooks, load, MONTHS, monthsOf, plural, type Book, type Entity, type Index, type Kind, type Route, type Series, type Shelf, written } from './data'
import { Dates } from './Dates'
import { Flow, type FlowHandle } from './Flow'
import { openComic } from './reading'
import { hasReader } from '../reader'
import { TitleCover } from './TitleCover'
import { Titles } from './Titles'
import { addLink, company, storylines } from '../storylines/links'

/** Every title, every comic by month, or only those of one character, creator or title. */
export function Comics({ route, narrow, search }: { route: Route; narrow: boolean; search: ReactNode }) {
  const [index, setIndex] = useState<Index>()
  const [failed, setFailed] = useState(false)
  const [one, setOne] = useState<Entity | null>()
  const [shelves, setShelves] = useState<Record<number, Shelf>>({})
  const [open, setOpen] = useState<Book>()
  const flow = useRef<FlowHandle>(null)
  const id = 'id' in route ? route.id : undefined
  const titles = route.view === 'titles' || route.view === 'az'

  useEffect(() => {
    load<Index>('index').then((i) => (i ? setIndex(i) : setFailed(true)), () => setFailed(true))
  }, [])
  useEffect(() => {
    setOpen(undefined)
    setOne(undefined)
    if (!('id' in route)) return
    let here = true
    entity(route.view === 'author' ? 'creator' : route.view, route.id).then((e) => here && setOne(e ?? null), () => here && setFailed(true))
    return () => { here = false }
  }, [route.view, id])
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpen(undefined)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])

  const all = !('id' in route)
  const author = route.view === 'author' ? route : undefined
  const [asked, setReprints] = useState(false)
  const own = useMemo(() => (author && one ? written(one.books, false) : []), [author?.id, one])
  const again = useMemo(() => (author && one ? written(one.books, true) : []), [author?.id, one])
  // Someone who is only in here with reprints still has a page.
  const reprints = asked || !own.length
  const wrote = reprints ? again : own
  const months = useMemo(() => (index ? monthsOf(index) : []), [index])
  const groups = useMemo(() => {
    if (!all) return one && !author ? groupBooks(one.books) : []
    return months.map((g) => ({ ...g, books: shelves[g.year]?.books.filter((b) => b[4] === g.month) }))
  }, [all, one, !author, months, shelves])
  const fetching = useRef(new Set<number>())
  const fetchYears = useCallback((years: number[]) => {
    if (!all) return
    for (const y of years) {
      if (fetching.current.has(y)) continue
      fetching.current.add(y)
      load<Shelf>(`year/${y}`).then((s) => s && setShelves((now) => ({ ...now, [y]: s })), () => { fetching.current.delete(y); setFailed(true) })
    }
  }, [all])
  const seriesOf = (b: Book): Series | undefined => (all ? shelves[b[3]] : one)?.series[b[1]]

  // Start at the month in the address, or else at the newest comics. A person's or title's list starts at the beginning.
  const at = route.view === 'all' ? route.at : undefined
  const ready = groups.length > 0
  useEffect(() => {
    if (!ready || !flow.current) return
    const [y, m] = at ? at.split('-').map(Number) : all ? [months.at(-1)!.year, 1] : [0]
    flow.current.go(y, m)
  }, [ready, at, route.view, id, !!index])

  if (failed) return <p className="empty">The list of comics didn’t load. Reload the page to try again.</p>
  if (!index || (!all && one === undefined)) return <p className="empty">Loading</p>
  if (!all && (!one || (author && !again.length))) return <p className="empty">That page doesn’t exist any more. Search for the name above.</p>

  const years = Object.keys(index.years).map(Number)
  const range: [number, number] = [Math.min(...years), Math.max(...years)]
  const total = months.reduce((n, g) => n + g.count, 0)
  const cast = Object.values(index.years).reduce((n, y) => n + y.cast, 0)
  const have = [...new Set((author ? wrote.map((b) => b[3]) : groups.map((g) => g.year)))]
  const first = have[0]
  const last = have.at(-1)
  const show = (b: Book) => { setOpen(b); openComic(seriesOf(b), b[2]) }
  const [year, month] = route.view === 'date' && route.at ? route.at.split('-').map(Number) : [range[1]]
  return (
    <>
      <div className={`comics ${narrow && (route.view === 'az' || route.view === 'date' || route.view === 'authors') ? 'tight' : ''}`}>
        <div className="about">
          {narrow && route.view === 'title' && <TitleCover key={route.id} id={route.id} />}
          <h2>{one ? route.view === 'title' && hasReader() ? <button type="button" className="open" onClick={() => openComic([one.name, Object.values(one.series)[0][1]])}>{one.name}</button> : one.name : `All ${site.publisher} comics`}</h2>
          <p>
            {author
              ? <>Author. {plural(wrote.length)} in {count(new Set(wrote.map((b) => b[1])).size, 'title')}, {first === last ? first : `${first} to ${last}`}. {own.length ? reprints ? 'With reprints of earlier work.' : again.length > own.length && 'Reprints of earlier work are left out.' : 'These are all reprints.'} <Elsewhere id={author.id} /></>
              : one
              ? <>{ROLE[route.view as Kind]}{one.note && `, ${one.note}`}. {plural(one.books.length)}, {first === last ? first : `${first} to ${last}`}.</>
              : <>{plural(total)}, {range[0]} to {range[1]}.</>}
            {route.view === 'character' && <> Some are missing: only {Math.round((cast / total) * 100)}% of {site.publisher}’s comics have a character list. Covers and reprints don’t count.{one?.guesses ? ` ${one.guesses.toLocaleString('en-US')} of these lists say only “${one.name}”, from years when nearly every ${one.name} was this one.` : ''}</>}
          </p>
          <div className="jump">
            {all && <nav className="pages" aria-label="Arrange by">
              <a href="#titles" aria-current={route.view === 'titles' ? 'page' : undefined}>Titles</a>
              <a href="#az" aria-current={route.view === 'az' ? 'page' : undefined}>A to Z</a>
              <a href="#all" aria-current={route.view === 'all' ? 'page' : undefined}>Months</a>
              <a href="#date" aria-current={route.view === 'date' ? 'page' : undefined}>Pick a date</a>
              <a href="#authors" aria-current={route.view === 'authors' ? 'page' : undefined}>Authors</a>
            </nav>}
            {author && <nav className="pages" aria-label="Show as">
              <a href={authorLink(author.id)} aria-current={author.list ? undefined : 'page'}>Timeline</a>
              <a href={authorLink(author.id, true)} aria-current={author.list ? 'page' : undefined}>List</a>
              <a href="#authors">All authors</a>
            </nav>}
            {author && own.length > 0 && again.length > own.length && <label className="tick"><input type="checkbox" checked={asked} onChange={(ev) => setReprints(ev.target.checked)} /> Reprints too</label>}
            {route.view === 'creator' && one && written(one.books, true).length > 0 && <a className="aside" href={authorLink(route.id)}>Only what they wrote</a>}
            {!titles && !author && route.view !== 'authors' && route.view !== 'date' && <label>Year <select className="btn" value="" onChange={(ev) => flow.current?.go(Number(ev.target.value))}><option value="" disabled>Go to</option>{have.map((y) => <option key={y}>{y}</option>)}</select></label>}
            {route.view === 'all' && <MonthPick onPick={(m) => (location.hash = `all-${m}`)} years={have} />}
            {route.view === 'title' && one && <a className="aside" href={storylines() + addLink(company(), Number(route.id))}>Add to a storyline</a>}
            {search}
          </div>
        </div>
        {route.view === 'authors' ? <Authors narrow={narrow} range={range} /> : author && one ? <Author key={`${author.id} ${author.list} ${reprints}`} id={author.id} name={one.name} list={author.list} at={author.at} books={wrote} series={one.series} narrow={narrow} range={range} selected={open?.[0]} onOpen={show} />
          : titles ? <Titles key={route.view} az={route.view === 'az'} narrow={narrow} range={range} /> : route.view === 'date' ? <Dates year={year} month={month} months={months} shelf={shelves[year]} fetchYears={fetchYears} range={range} selected={open?.[0]} onOpen={show} />
          : <Flow ref={flow} key={`${route.view} ${id}`} groups={groups} seriesOf={seriesOf} narrow={narrow} label={one ? `Comics of ${one.name}` : `All ${site.publisher} comics by cover month`} selected={open?.[0]} onYears={fetchYears} onOpen={show} range={range} />}
        <p className="source">
          {one || narrow ? 'Placed' : 'US editions, without collected editions and variant covers. Placed'} by cover date. Data from the <a href="https://www.comics.org/">Grand Comics Database™</a> as of {day(index.asOf)}{index.metron && <> and, for newer comics, from <a href="https://metron.cloud/">Metron</a> as of {day(index.metron)}</>}, {index.metron && 'both '}under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.{all && !narrow && index.placed && ` ${Number(index.placed).toLocaleString('en-US')} comics have no date there, and sit in the year of the issues around them.`}
        </p>
      </div>
      {!open && !narrow && route.view === 'title' && <TitleCover key={route.id} id={route.id} />}
      {open && <BookPanel key={open[0]} book={open} series={seriesOf(open)} onClose={() => setOpen(undefined)} />}
    </>
  )
}

const count = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`
const ROLE: Record<Kind, string> = { character: 'Character', creator: 'Creator', title: 'Title' }
export const day = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}` }

function MonthPick({ years, onPick }: { years: number[]; onPick(ym: string): void }) {
  return <label>Month <input className="btn" type="month" min={`${years[0]}-01`} max={`${years.at(-1)}-12`} onChange={(ev) => /^\d{4}-\d\d$/.test(ev.target.value) && onPick(ev.target.value)} /></label>
}
