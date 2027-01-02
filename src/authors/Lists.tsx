import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { authorLink, byTitle, filed, groupBooks, linkTo, load, MONTHS, plural, stints, words, type Book, type Writer } from '../comics/data'
import { Flow } from '../comics/Flow'
import { openComic } from '../comics/reading'
import { Bars } from '../comics/Titles'
import { pageOf } from '../storylines/links'
import { joinWriters, nameOf, PUBS, type Person } from './people'

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const ROW = { wide: 30, narrow: 58 }
const order = new Intl.Collator('en', { numeric: true }).compare
const letter = (w: Writer) => words(w[2])[0]?.match(/^[a-z]/)?.[0].toUpperCase() ?? '#'
const spell = (a: number, b: number) => (a === b ? String(a) : `${a} to ${b}`)

/** Everyone who wrote a comic, by last name or by how many they wrote. */
export function Authors({ narrow, range }: { narrow: boolean; range: [number, number] }) {
  const [lists, setLists] = useState<[pub: string, list: Writer[]][]>()
  const [pub, setPub] = useState('')
  const [most, setMost] = useState(false)
  const [text, setText] = useState('')
  useEffect(() => {
    Promise.allSettled(PUBS.map((p) => load<Writer[]>('writers', p))).then((got) => setLists(got.flatMap((r, i) => (r.status === 'fulfilled' && r.value ? [[PUBS[i], r.value] as [string, Writer[]]] : []))))
  }, [])
  const all = useMemo(() => joinWriters((lists ?? []).filter(([p]) => !pub || p === pub)), [lists, pub])
  const list = useMemo(() => {
    const asked = words(text)
    const fit = all.filter((w) => asked.every((a) => words(w[1]).some((x) => x.startsWith(a))))
    return most ? fit.sort((a, b) => b[3] - a[3]) : fit
  }, [all, most, text])
  if (!lists) return <p className="empty">Loading</p>
  if (!lists.length) return <p className="empty">The list of authors didn’t load. Reload the page to try again.</p>
  const missing = PUBS.filter((p) => !lists.some(([x]) => x === p))
  return (
    <>
      <div id="filters" className="kinds">
        {narrow ? <select className="btn" aria-label="Order" value={most ? 'most' : ''} onChange={(ev) => setMost(!!ev.target.value)}><option value="">By last name</option><option value="most">Most comics</option></select> : <div className="chips" role="group" aria-label="Order">
          <button type="button" className="btn" aria-pressed={!most} onClick={() => setMost(false)}>By last name</button>
          <button type="button" className="btn" aria-pressed={most} onClick={() => setMost(true)}>Most comics</button>
        </div>}
        <label><span>Publisher </span><select className="btn" aria-label="Publisher" value={pub} onChange={(ev) => setPub(ev.target.value)}><option value="">All publishers</option>{lists.map(([p]) => <option key={p} value={p}>{nameOf(p)}</option>)}</select></label>
        <label><span>Name </span><input className="btn" type="search" placeholder={narrow ? 'Name' : undefined} aria-label="Name" value={text} onChange={(ev) => setText(ev.target.value)} /></label>
        <span role="status">{list.length.toLocaleString('en-US')} {list.length === 1 ? 'author' : 'authors'}</span>
        {missing.length > 0 && <span>The {missing.map(nameOf).join(' and ')} authors didn’t load.</span>}
      </div>
      {list.length ? <Rows key={`${most} ${pub} ${text}`} list={list} letters={!most} narrow={narrow} range={range} /> : <p className="empty">No author has that name. Check the spelling, or type only the last name.</p>}
    </>
  )
}

function Rows({ list, letters, narrow, range: [from, to] }: { list: Writer[]; letters: boolean; narrow: boolean; range: [number, number] }) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ y: 0, h: 0 })
  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setView({ y: el.scrollTop, h: el.clientHeight })
    read()
    el.addEventListener('scroll', read, { passive: true })
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => { el.removeEventListener('scroll', read); sized.disconnect() }
  }, [])
  const row = narrow ? ROW.narrow : ROW.wide
  const starts = useMemo(() => {
    const out = new Map<string, number>()
    if (letters) list.forEach((w, i) => out.has(letter(w)) || out.set(letter(w), i))
    return out
  }, [list, letters])
  const now = [...starts].filter(([, i]) => i * row <= view.y + 2).at(-1)?.[0]
  const span = to + 1 - from
  const top = Math.sqrt(Math.max(...list.flatMap((w) => w[5].map(([, n]) => n))))
  const decades = Array.from({ length: span }, (_, i) => from + i).filter((y) => y % (narrow ? 20 : 10) === 0)
  const at = (y: number) => `${((y - from) / span) * 100}%`
  const first = Math.max(0, Math.floor(view.y / row) - 8)
  return (
    <div className="flow">
      {letters && <nav className="letters" aria-label="Go to a letter">
        {LETTERS.map((l) => <button type="button" key={l} disabled={!starts.has(l)} aria-current={l === now ? 'true' : undefined} aria-label={l === '#' ? 'Numbers and signs' : l} onClick={() => box.current!.scrollTo({ top: starts.get(l)! * row })}>{l}</button>)}
      </nav>}
      <div className={`az authors ${narrow ? 'narrow' : ''}`} ref={box} tabIndex={0} role="region" aria-label="Authors">
        <div className="az-head" aria-hidden="true"><div className="track">{decades.map((y) => <span key={y} style={{ left: at(y) }}>{y}</span>)}</div></div>
        <div style={{ position: 'relative', height: list.length * row + 40 }}>
          {list.slice(first, first + Math.ceil(view.h / row) + 16).map(([id, name, as, count, titles, years, pubs], i) => {
            // The last name is the part before the comma in "Claremont, Chris".
            const last = as.split(',')[0]
            const cut = as.includes(',') ? name.lastIndexOf(last) : -1
            const when = spell(years[0][0], years.at(-1)![0])
            return (
              <a key={id} className="author-row" href={authorLink(id)} style={{ top: (first + i) * row, height: row }} aria-label={`${name}, ${when}, ${plural(count)}`}>
                <strong title={name}>{cut < 0 ? <b>{name}</b> : <>{name.slice(0, cut)}<b>{last}</b>{name.slice(cut + last.length)}</>}</strong>
                <span className="when">{when}</span>
                <span className="many">{plural(count)}</span>
                {!narrow && <span className="many">{titles} {titles === 1 ? 'title' : 'titles'}</span>}
                {!narrow && <span className="many cut" title={pubs.map(nameOf).join(', ')}>{pubs.map(nameOf).join(', ')}</span>}
                <span className="track">
                  {decades.map((y) => <u key={y} style={{ left: at(y) }} />)}
                  <svg viewBox={`0 0 ${span} 1`} preserveAspectRatio="none" aria-hidden="true"><path d={years.map(([y, n]) => `M${y - from} 1V${(1 - Math.max(0.12, Math.sqrt(n) / top)).toFixed(3)}h.85V1Z`).join('')} /></svg>
                </span>
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}

interface OneProps {
  id: string
  list: boolean
  /** The title to start the list at. */
  at?: number
  person: Person
  /** The ones to show, and the publishers they are from. */
  books: Book[]
  pubs: string[]
  narrow: boolean
  range: [number, number]
  selected?: number
  onOpen(b: Book): void
}

/** What one author did, in time with a section for each publisher, or by title. */
export function Author(props: OneProps) {
  const { id, list, person: { name, series, pubs: of }, books, pubs, narrow, range, selected, onOpen } = props
  const sections = useMemo(() => pubs.map((p) => {
    const mine = books.filter((b) => of.get(b[0])!.includes(p))
    return { name: nameOf(p), note: plural(mine.length), list: stints(mine, series) }
  }), [books, series, pubs.join()])
  const groups = useMemo(() => groupBooks([...books]), [books])
  if (list) return <Works {...props} />
  if (narrow) return <Flow ref={null} groups={groups} seriesOf={(b) => series[b[1]]} tagOf={pubs.length > 1 ? (b) => of.get(b[0])!.map(nameOf).join(', ') : undefined} narrow label={`Comics of ${name}`} selected={selected} onYears={none} onOpen={onOpen} range={range} />
  return <Bars sections={sections} groups={groups} range={range} until={books.at(-1)![3]} onOpen={(t) => { openComic(series[t[0]]); location.hash = authorLink(id, true, t[0]) }} />
}
const none = () => {}

type Order = 'name' | 'first' | 'most' | 'pub'
const ORDERS: Record<Order, string> = { name: 'A to Z', first: 'Oldest first', most: 'Most comics', pub: 'By publisher' }

function Works({ narrow, at, person: { series, pubs: of }, books, pubs, selected, onOpen }: OneProps) {
  const [by, setBy] = useState<Order>('name')
  const [text, setText] = useState('')
  const mark = useRef<HTMLElement>(null)
  const pubsOf = (list: Book[]) => pubs.filter((p) => list.some((b) => of.get(b[0])!.includes(p)))
  const works = useMemo(() => {
    const asked = words(text)
    const fit = byTitle(books).filter(([b]) => asked.every((a) => words(series[b[1]][0]).some((w) => w.startsWith(a))))
    if (by === 'most') fit.sort((a, b) => b.length - a.length)
    if (by === 'name' || by === 'pub') fit.sort(([a], [b]) => order(filed(series[a[1]][0]), filed(series[b[1]][0])))
    if (by === 'pub') fit.sort((a, b) => pubs.indexOf(pubsOf(a)[0]) - pubs.indexOf(pubsOf(b)[0]))
    return fit
  }, [books, series, by, text])
  useEffect(() => { mark.current?.scrollIntoView() }, [at])
  const orders = (Object.keys(ORDERS) as Order[]).filter((o) => o !== 'pub' || pubs.length > 1)
  return (
    <>
      <div id="filters" className="kinds">
        {narrow ? <select className="btn" aria-label="Order" value={by} onChange={(ev) => setBy(ev.target.value as Order)}>{orders.map((o) => <option key={o} value={o}>{ORDERS[o]}</option>)}</select> : <div className="chips" role="group" aria-label="Order">
          {orders.map((o) => <button type="button" className="btn" key={o} aria-pressed={by === o} onClick={() => setBy(o)}>{ORDERS[o]}</button>)}
        </div>}
        <label>{!narrow && 'Title '}<input className="btn" type="search" aria-label="Title" placeholder={narrow ? 'Title' : undefined} value={text} onChange={(ev) => setText(ev.target.value)} /></label>
      </div>
      <div className="works" tabIndex={0} role="region" aria-label="Titles and issues">
        {!works.length && <p className="empty">No titles match. Try another word.</p>}
        {works.map((list, i) => {
          const sid = list[0][1]
          const [title, began, imprint] = series[sid]
          const mine = pubsOf(list)
          return (
            <Fragment key={sid}>
              {by === 'pub' && (!i || pubsOf(works[i - 1])[0] !== mine[0]) && <h2>{nameOf(mine[0])}</h2>}
              <section ref={sid === at ? mark : undefined} className={sid === at ? 'at' : undefined}>
                <div>
                  <h3><a href={pageOf(mine[0]) + linkTo('title', String(sid))} onClick={() => openComic([title, began])}>{title}</a></h3>
                  <p>{mine.map(nameOf).join(' and ')}{imprint && ` (${imprint})`}, {spell(list[0][3], list.at(-1)![3])}, {plural(list.length)}</p>
                </div>
                <ol className="numbers">
                  {list.map((b) => {
                    const when = `${b[4] ? `${MONTHS[b[4] - 1]} ` : ''}${b[3]}`
                    return <li key={b[0]}><button type="button" aria-pressed={selected === b[0]} title={when} aria-label={`${title} ${b[2]}, ${when}`} onClick={() => onOpen(b)}>{b[2] || b[3]}</button></li>
                  })}
                </ol>
              </section>
            </Fragment>
          )
        })}
      </div>
    </>
  )
}
