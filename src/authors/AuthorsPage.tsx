import { useEffect, useMemo, useState } from 'react'
import { Book as BookPanel } from '../comics/BookPanel'
import { day } from '../comics/Comics'
import { authorLink, entity, load, plural, routeOf, worked, written, type Book, type Index } from '../comics/data'
import { openComic } from '../comics/reading'
import { useNarrow } from '../narrow'
import { pageOf } from '../storylines/links'
import { Top } from '../Top'
import { Author, Authors } from './Lists'
import { join, nameOf, PUBS, type Person } from './people'

const here = () => {
  const r = routeOf(location.hash)
  return r?.view === 'author' ? r : undefined
}

/** Everyone who wrote a comic, and one page for each of them with the comics of every publisher. */
export function AuthorsPage() {
  const narrow = useNarrow()
  const [route, setRoute] = useState(here)
  const [indexes, setIndexes] = useState<Index[]>()
  useEffect(() => {
    const sync = () => setRoute(here())
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    Promise.allSettled(PUBS.map((p) => load<Index>('index', p))).then((all) => setIndexes(all.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))))
  }, [])
  const years = indexes?.flatMap((i) => Object.keys(i.years).map(Number))
  const range: [number, number] = years?.length ? [Math.min(...years), Math.max(...years)] : [0, 0]
  const index = indexes?.[0]
  return (
    <div className="flex h-full flex-col">
      <header><Top heading="Comic book authors" at="authors/" onSelf={() => { location.hash = '' }} /></header>
      <main className="relative flex min-h-0 flex-1">
        {!indexes ? <p className="empty">Loading</p> : !index ? <p className="empty">The comics didn’t load. Reload the page to try again.</p>
          : route ? <One key={route.id} id={route.id} list={route.list} at={route.at} narrow={narrow} range={range} source={<Source index={index} />} />
            : (
              <div className={`comics ${narrow ? 'tight' : ''}`}>
                <Authors narrow={narrow} range={range} />
                <Source index={index} />
              </div>
            )}
      </main>
    </div>
  )
}

const Source = ({ index }: { index: Index }) => (
  <p className="source">
    Placed by cover date. Data from the <a href="https://www.comics.org/">Grand Comics Database™</a> as of {day(index.asOf)}{index.metron && <> and, for newer comics, from <a href="https://metron.cloud/">Metron</a> as of {day(index.metron)}</>}, {index.metron && 'both '}under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
  </p>
)

interface OneProps { id: string; list: boolean; at?: number; narrow: boolean; range: [number, number]; source: React.ReactNode }

function One({ id, list, at, narrow, range, source }: OneProps) {
  const [person, setPerson] = useState<Person | null>()
  const [missing, setMissing] = useState<string[]>([])
  const [pub, setPub] = useState('')
  const [all, setAll] = useState(false)
  const [asked, setAsked] = useState(false)
  const [open, setOpen] = useState<Book>()
  useEffect(() => {
    let on = true
    Promise.allSettled(PUBS.map((p) => entity('creator', id, p))).then((got) => {
      if (!on) return
      setMissing(PUBS.filter((_, i) => got[i].status === 'rejected'))
      setPerson(join(got.map((r, i) => [PUBS[i], r.status === 'fulfilled' ? r.value : undefined])) ?? null)
    })
    return () => { on = false }
  }, [id])
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpen(undefined)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])

  const books = person?.books ?? []
  const wrote = useMemo(() => written(books, true), [person])
  // An artist who never wrote has a page too, with everything they worked on.
  const every = all || !wrote.length
  const again = useMemo(() => (every ? books : wrote), [person, every])
  const own = useMemo(() => (every ? worked(books) : written(books, false)), [person, every])
  const reprints = asked || !own.length
  const shown = reprints ? again : own
  const count = (p: string) => shown.filter((b) => person!.pubs.get(b[0])!.includes(p)).length
  const have = person ? PUBS.filter(count) : []
  const only = have.includes(pub) ? pub : ''
  const picked = useMemo(() => (only ? shown.filter((b) => person!.pubs.get(b[0])!.includes(only)) : shown), [shown, only])

  const failed = missing.length > 0 && `The ${missing.map(nameOf).join(' and ')} comics didn’t load. Reload the page to try again.`
  if (person === undefined) return <p className="empty">Loading</p>
  if (!person) return <p className="empty">{failed || <>No author is at this address. <a href="#">See all authors</a>.</>}</p>
  const titles = new Set(picked.map((b) => b[1])).size
  const [first, last] = [picked[0][3], picked.at(-1)![3]]
  const show = (b: Book) => { setOpen(b); openComic(person.series[b[1]], b[2], b[3]) }
  return (
    <>
      <div className="comics person">
        <div className="about">
          <h2>{person.name}</h2>
          <p>
            {wrote.length ? 'Author' : 'Artist or other creator'}. {plural(picked.length)} in {titles.toLocaleString('en-US')} {titles === 1 ? 'title' : 'titles'}, {first === last ? first : `${first} to ${last}`}. {!own.length ? 'These are all reprints.' : again.length > own.length && (reprints ? 'With reprints of earlier work.' : 'Reprints of earlier work are left out.')}
            {failed && <strong> {failed}</strong>}
          </p>
          <div className="jump">
            <nav className="pages" aria-label="Show as">
              <a href={authorLink(id)} aria-current={list ? undefined : 'page'}>Timeline</a>
              <a href={authorLink(id, true)} aria-current={list ? 'page' : undefined}>List</a>
              <a href="#">All authors</a>
            </nav>
            {have.length > 1 && <div className="pubs" role="group" aria-label="Publisher">
              {['', ...have].map((p) => <button type="button" key={p} aria-pressed={only === p} onClick={() => setPub(p)}>{p ? nameOf(p) : narrow ? 'All' : 'All publishers'} <small>{(p ? count(p) : shown.length).toLocaleString('en-US')}</small></button>)}
            </div>}
            {wrote.length > 0 && wrote.length < books.length && <select className="btn" aria-label="Which comics" value={all ? 'all' : ''} onChange={(ev) => setAll(!!ev.target.value)}><option value="">What they wrote</option><option value="all">Everything they worked on</option></select>}
            {own.length > 0 && again.length > own.length && <label className="tick"><input type="checkbox" checked={asked} onChange={(ev) => setAsked(ev.target.checked)} /> Reprints too</label>}
          </div>
        </div>
        <Author key={`${list} ${only} ${every} ${reprints}`} id={id} list={list} at={at} person={person} books={picked} pubs={only ? [only] : have} narrow={narrow} range={range} selected={open?.[0]} onOpen={show} />
        {source}
      </div>
      {open && <BookPanel key={open[0]} book={open} series={person.series[open[1]]} of={person.pubs.get(open[0])![0]} page={pageOf(person.pubs.get(open[0])![0])} onClose={() => setOpen(undefined)} />}
    </>
  )
}
