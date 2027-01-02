import { useEffect, useRef, useState } from 'react'
import { entity, find, words, type Entity, type Hit } from '../comics/data'
import { PUBLISHERS } from '../pages'
import { nameOf } from './links'
import { save, stored } from './mine'
import { count } from './Overview'
import type { Pick } from './route'
import { add, booksOf, byDate, move, numbersOf, plain, runsOf, when, withParts, type Story } from './story'

/** Puts a storyline together. Every change is saved at once. */
export function Maker({ story, pick }: { id: string; story?: Story; pick?: Pick }) {
  const [chosen, setChosen] = useState(pick)
  const [said, setSaid] = useState('')
  useEffect(() => { if (pick) setChosen(pick) }, [pick?.of, pick?.series])
  if (!story) return <p className="empty">That storyline isn’t here. <a href="#">See all storylines</a></p>
  const s = story
  const change = (next: Story) => { setSaid(''); save(next) }
  const edit = (what: 'name' | 'by' | 'summary') => (ev: { target: { value: string } }) => change({ ...s, [what]: ev.target.value })
  const mixed = s.parts.some((p) => runsOf(p.books).length > 1)
  return (
    <div className="maker">
      <div className="lines-head">
        <h2>{s.name || 'New storyline'}</h2>
        <p>{stored ? 'Every change is saved on this computer.' : 'This browser doesn’t keep changes. Use Share on the storyline’s page to copy it before you close.'}</p>
        <a className="btn" href={`#${s.id}`}>Done</a>
      </div>
      <div className="maker-sides">
        <section>
          <h3>About it</h3>
          <label>Name <input className="btn" value={s.name} maxLength={120} autoFocus={!s.name && !chosen} onChange={edit('name')} /></label>
          <label>Made by <input className="btn" value={s.by} maxLength={200} placeholder="Writers and artists" onChange={edit('by')} /></label>
          <label>What it’s about <textarea rows={3} value={s.summary} maxLength={2000} onChange={edit('summary')} /></label>
          <h3>Link a series</h3>
          <Finder onPick={setChosen} />
          {chosen && <Range key={`${chosen.of} ${chosen.series}`} pick={chosen} onAdd={(title, books) => {
            const next = add(s, chosen.series, [chosen.of, title.name, title.series[chosen.series]?.[1] ?? 0], books)
            const n = booksOf(next).length - booksOf(s).length
            change(next)
            setSaid(n ? `${count(n, 'issue')} of ${title.name} added.` : 'They are in it already.')
          }} />}
          <p role="status">{said}</p>
        </section>
        <section>
          <h3>Reading order</h3>
          {s.parts.map((p, i) => (
            <div className="chapter" key={i}>
              <div>
                <input className="btn" aria-label={`Name of chapter ${i + 1}`} placeholder={`Chapter ${i + 1}, name if you like`} maxLength={120} value={p.name} onChange={(ev) => change({ ...s, parts: s.parts.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)) })} />
                {s.parts.length > 1 && !p.books.length && <button type="button" className="btn" onClick={() => change(withParts(s, s.parts.filter((_, j) => j !== i)))}>Remove chapter</button>}
              </div>
              {p.books.length ? (
                <ol>
                  {runsOf(p.books).map((run, j, runs) => {
                    const [of, name, began] = s.series[run[0][1]]
                    const label = `${name} ${numbersOf(run)}`.trim()
                    return (
                      <li key={run[0][0]}>
                        <span><b>{name}</b> {numbersOf(run)}<small>{nameOf(of)}, {began || run[0][3]}. {count(run.length, 'issue')}, from {when(run[0])}</small></span>
                        <button type="button" className="btn square" disabled={!i && !j} aria-label={`Move ${label} up`} onClick={() => change(move(s, i, j, -1))}>↑</button>
                        <button type="button" className="btn square" disabled={i === s.parts.length - 1 && j === runs.length - 1} aria-label={`Move ${label} down`} onClick={() => change(move(s, i, j, 1))}>↓</button>
                        <button type="button" className="btn square" aria-label={`Remove ${label}`} onClick={() => change(withParts(s, s.parts.map((x, k) => (k === i ? { ...x, books: x.books.filter((b) => !run.includes(b)) } : x))))}>×</button>
                      </li>
                    )
                  })}
                </ol>
              ) : <p>{i ? 'The next series you add goes here.' : 'Nothing yet. Find a series and add its issues.'}</p>}
            </div>
          ))}
          <div className="chapter-tools">
            <button type="button" className="btn" disabled={!s.parts.at(-1)?.books.length} onClick={() => change({ ...s, parts: [...s.parts, { name: '', books: [] }] })}>Start a new chapter</button>
            {mixed && <button type="button" className="btn" title="Mixes the series of each chapter month by month" onClick={() => change(withParts(s, s.parts.map((p) => ({ ...p, books: byDate(p.books) }))))}>Sort by cover date</button>}
          </div>
        </section>
      </div>
    </div>
  )
}

type Found = { hit: Hit; of: string }
function Finder({ onPick }: { onPick(p: Pick): void }) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Found[] | null>()
  const [all, setAll] = useState(false)
  useEffect(() => {
    setAll(false)
    if (!words(query).some((w) => w.length > 2)) return setHits(undefined)
    let here = true
    const t = setTimeout(() => {
      Promise.all(PUBLISHERS.map(async ({ name }) => (await find(query, name.toLowerCase())).filter((h) => h[0] === 'title').map((hit) => ({ hit, of: name.toLowerCase() }))))
        .then((lists) => {
          const whole = words(query).join(' ')
          const exact = (f: Found) => Number(words(f.hit[2]).join(' ').replace(/^the /, '') === whole.replace(/^the /, ''))
          if (here) setHits(lists.flat().sort((a, b) => exact(b) - exact(a) || b.hit[4] - a.hit[4]))
        }, () => here && setHits(null))
    }, 200)
    return () => { here = false; clearTimeout(t) }
  }, [query])
  return (
    <div className="finder">
      <label>Find a series <input className="btn" type="search" autoComplete="off" placeholder="Such as Nova, or Blackest Night" value={query} onChange={(ev) => setQuery(ev.target.value)} /></label>
      {hits === null && <p role="alert">The search didn’t load. Try again in a moment.</p>}
      {hits?.length === 0 && <p>No series has that name. Check the spelling, or type only one word of it.</p>}
      {!!hits?.length && <ul>{hits.slice(0, all ? 100 : 8).map(({ hit: [, id, name, , n, first, last], of }) => (
        <li key={`${of} ${id}`}><button type="button" onClick={() => { onPick({ of, series: Number(id) }); setQuery('') }}><b>{name}</b><span>{nameOf(of)}, {first === last ? first : `${first} to ${last}`}, {count(n, 'issue')}</span></button></li>
      ))}</ul>}
      {!!hits && hits.length > 8 && !all && <button type="button" className="more" onClick={() => setAll(true)}>Show {Math.min(100, hits.length) - 8} more</button>}
    </div>
  )
}

/** Which issues of a series: all of them, from one to another, or a single one. */
function Range({ pick, onAdd }: { pick: Pick; onAdd(title: Entity, books: Entity['books']): void }) {
  const [title, setTitle] = useState<Entity | null>()
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let here = true
    entity('title', String(pick.series), pick.of).then((e) => {
      if (!here) return
      setTitle(e ?? null)
      setTo((e?.books.length ?? 1) - 1)
    }, () => here && setTitle(null))
    return () => { here = false }
  }, [])
  useEffect(() => { if (title) box.current?.querySelector('select')?.focus() }, [title])
  if (title === undefined) return <p>Loading</p>
  if (!title) return <p role="alert">That series didn’t load. Try again in a moment.</p>
  const label = (b: Entity['books'][number]) => `${/^-?\d/.test(b[2]) ? '#' : ''}${plain(b[2])} ${b[2] ? '(' : ''}${when(b)}${b[2] ? ')' : ''}`.trim()
  const options = title.books.map((b, i) => <option key={b[0]} value={i}>{label(b)}</option>)
  const n = to - from + 1
  return (
    <div className="range" ref={box}>
      <p><b>{title.name}</b>, {nameOf(pick.of)}, {title.note || title.books[0][3]}</p>
      <label>From <select className="btn" value={from} onChange={(ev) => { const v = Number(ev.target.value); setFrom(v); if (v > to) setTo(v) }}>{options}</select></label>
      <label>to <select className="btn" value={to} onChange={(ev) => { const v = Number(ev.target.value); setTo(v); if (v < from) setFrom(v) }}>{options}</select></label>
      <button type="button" className="btn" onClick={() => onAdd(title, title.books.slice(from, to + 1))}>Add {n === title.books.length && n > 1 ? `all ${n} issues` : count(n, 'issue')}</button>
    </div>
  )
}
