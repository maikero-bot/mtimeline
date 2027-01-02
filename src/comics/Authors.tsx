import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { site } from 'site'
import { pagesFrom } from '../pages'
import { authorLink, byTitle, filed, groupBooks, linkTo, load, MONTHS, plural, stints, words, type Book, type Series, type Writer } from './data'
import { Flow } from './Flow'
import { openComic } from './reading'
import { Bars } from './Titles'

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const ROW = { wide: 30, narrow: 58 }
const order = new Intl.Collator('en', { numeric: true }).compare
const letter = (w: Writer) => words(w[2])[0]?.match(/^[a-z]/)?.[0].toUpperCase() ?? '#'
const spell = (a: number, b: number) => (a === b ? String(a) : `${a} to ${b}`)

/** Everyone who wrote a comic, by last name or by how many they wrote. */
export function Authors({ narrow, range }: { narrow: boolean; range: [number, number] }) {
  const [all, setAll] = useState<Writer[]>()
  const [failed, setFailed] = useState(false)
  const [most, setMost] = useState(false)
  const [text, setText] = useState('')
  useEffect(() => { load<Writer[]>('writers').then((w) => (w ? setAll(w) : setFailed(true)), () => setFailed(true)) }, [])
  const list = useMemo(() => {
    const asked = words(text)
    const fit = (all ?? []).filter((w) => asked.every((a) => words(w[1]).some((x) => x.startsWith(a))))
    return most ? fit.sort((a, b) => b[3] - a[3]) : fit
  }, [all, most, text])
  if (failed) return <p className="empty">The list of authors didn’t load. Reload the page to try again.</p>
  if (!all) return <p className="empty">Loading</p>
  return (
    <>
      <div id="filters" className="kinds">
        <div className="chips" role="group" aria-label="Order">
          <button type="button" className="btn" aria-pressed={!most} onClick={() => setMost(false)}>By last name</button>
          <button type="button" className="btn" aria-pressed={most} onClick={() => setMost(true)}>Most comics</button>
        </div>
        <label><span>Name </span><input className="btn" type="search" placeholder={narrow ? 'Name' : undefined} aria-label="Name" value={text} onChange={(ev) => setText(ev.target.value)} /></label>
        <span role="status">{list.length.toLocaleString('en-US')} {list.length === 1 ? 'author' : 'authors'}</span>
      </div>
      {list.length ? <Rows key={`${most} ${text}`} list={list} letters={!most} narrow={narrow} range={range} /> : <p className="empty">No author has that name. Check the spelling, or type only the last name.</p>}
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
          {list.slice(first, first + Math.ceil(view.h / row) + 16).map(([id, name, as, count, titles, years], i) => {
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
  name: string
  list: boolean
  /** The title to start the list at. */
  at?: number
  books: Book[]
  series: Record<string, Series>
  narrow: boolean
  range: [number, number]
  selected?: number
  onOpen(b: Book): void
}

/** What one author wrote, in time or by title. */
export function Author({ id, name, list, at, books, series, narrow, range, selected, onOpen }: OneProps) {
  const bars = useMemo(() => stints(books, series), [books, series])
  const groups = useMemo(() => groupBooks([...books]), [books])
  if (list) return <Works narrow={narrow} at={at} books={books} series={series} selected={selected} onOpen={onOpen} />
  if (narrow) return <Flow ref={null} groups={groups} seriesOf={(b) => series[b[1]]} narrow label={`Comics ${name} wrote`} selected={selected} onYears={none} onOpen={onOpen} range={range} />
  return <Bars list={bars} groups={groups} range={range} until={books.at(-1)![3]} onOpen={(t) => { openComic(series[t[0]]); location.hash = authorLink(id, true, t[0]) }} />
}
const none = () => {}

type Order = 'name' | 'first' | 'most'
const ORDERS: Record<Order, string> = { name: 'A to Z', first: 'Oldest first', most: 'Most comics' }

function Works({ narrow, at, books, series, selected, onOpen }: Pick<OneProps, 'narrow' | 'at' | 'books' | 'series' | 'selected' | 'onOpen'>) {
  const [by, setBy] = useState<Order>('name')
  const [text, setText] = useState('')
  const mark = useRef<HTMLElement>(null)
  const works = useMemo(() => {
    const asked = words(text)
    const fit = byTitle(books).filter(([b]) => asked.every((a) => words(series[b[1]][0]).some((w) => w.startsWith(a))))
    if (by === 'most') fit.sort((a, b) => b.length - a.length)
    if (by === 'name') fit.sort(([a], [b]) => order(filed(series[a[1]][0]), filed(series[b[1]][0])))
    return fit
  }, [books, series, by, text])
  useEffect(() => { mark.current?.scrollIntoView() }, [at])
  return (
    <>
      <div id="filters" className="kinds">
        <div className="chips" role="group" aria-label="Order">
          {(Object.keys(ORDERS) as Order[]).map((o) => <button type="button" className="btn" key={o} aria-pressed={by === o} onClick={() => setBy(o)}>{ORDERS[o]}</button>)}
        </div>
        <label>{!narrow && 'Title '}<input className="btn" type="search" aria-label="Title" placeholder={narrow ? 'Title' : undefined} value={text} onChange={(ev) => setText(ev.target.value)} /></label>
      </div>
      <div className="works" tabIndex={0} role="region" aria-label="Titles and issues">
        {!works.length && <p className="empty">No titles match. Try another word.</p>}
        {works.map((list) => {
          const sid = list[0][1]
          const [title, began, imprint] = series[sid]
          return (
            <section key={sid} ref={sid === at ? mark : undefined} className={sid === at ? 'at' : undefined}>
              <div>
                <h3><a href={linkTo('title', String(sid))} onClick={() => openComic([title, began])}>{title}</a></h3>
                <p>{spell(list[0][3], list.at(-1)![3])}, {plural(list.length)}{imprint && `, ${imprint}`}</p>
              </div>
              <ol className="numbers">
                {list.map((b) => {
                  const when = `${b[4] ? `${MONTHS[b[4] - 1]} ` : ''}${b[3]}`
                  return <li key={b[0]}><button type="button" aria-pressed={selected === b[0]} title={when} aria-label={`${title} ${b[2]}, ${when}`} onClick={() => onOpen(b)}>{b[2] || b[3]}</button></li>
                })}
              </ol>
            </section>
          )
        })}
      </div>
    </>
  )
}

const PUBLISHERS: Record<string, string> = { marvel: 'Marvel', dc: 'DC', image: 'Image' }

/** Links to the same author on the other publishers' pages, if they wrote there too. */
export function Elsewhere({ id }: { id: string }) {
  const [also, setAlso] = useState<string[]>([])
  useEffect(() => {
    let here = true
    setAlso([])
    // Lists from before there were three publishers have a number here.
    load<Writer[]>('writers').then((all) => { const there = all?.find((w) => w[0] === id)?.[6]; if (here && Array.isArray(there)) setAlso(there) }, () => {})
    return () => { here = false }
  }, [id])
  const pages = pagesFrom(site.at, true)
  return also.map((c) => {
    const page = pages.find((p) => p.name === PUBLISHERS[c] || p.name === `All ${PUBLISHERS[c]}`)
    return page && <Fragment key={c}><a href={page.href.split('#')[0] + authorLink(id)}>Their {PUBLISHERS[c]} comics</a> </Fragment>
  })
}
