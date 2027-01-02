import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { linkTo, load, monthAt, plural, words, type Group, type Sort, type Title } from './data'
import { Alphabet } from './Alphabet'
import { Flow, Years, type FlowHandle } from './Flow'
import { openComic } from './reading'

const SORTS: Record<Sort, string> = { ongoing: 'Ongoing series', limited: 'Limited series', one: 'One-shots' }
const ROW = 28
const HEAD = 40

const open = (t: Title) => {
  openComic([t[1], t[2]])
  location.hash = linkTo('title', String(t[0]))
}

/** Every series as a line from its first comic to its last. On a phone, by the year it began. Or else from A to Z. */
export function Titles({ az, narrow, range }: { az: boolean; narrow: boolean; range: [number, number] }) {
  const [all, setAll] = useState<Title[]>()
  const [sort, setSort] = useState<Sort | ''>(az ? '' : 'ongoing')
  const [imprint, setImprint] = useState('')
  const [text, setText] = useState('')
  const [failed, setFailed] = useState(false)
  const flow = useRef<FlowHandle>(null)
  useEffect(() => { load<Title[]>('titles').then((t) => (t ? setAll(t) : setFailed(true)), () => setFailed(true)) }, [])
  const imprints = useMemo(() => [...new Set(all?.map((t) => t[8]).filter(Boolean))].sort(), [all])
  const list = useMemo(() => {
    const asked = words(text)
    return (all ?? []).filter((t) => (!sort || t[7] === sort) && (!imprint || t[8] === imprint) && asked.every((a) => words(t[1]).some((w) => w.startsWith(a))))
  }, [all, sort, imprint, text])
  const groups = useMemo(() => {
    const by = new Map<number, Group>()
    for (const t of list) {
      const g = by.get(t[2]) ?? { key: String(t[2]), year: t[2], count: 0, books: [] }
      g.count++
      g.books!.push([t[0], t[0], t[2] === t[4] ? String(t[2]) : `${t[2]} to ${t[4]}`, t[2], 0])
      by.set(t[2], g)
    }
    return [...by.values()]
  }, [list])
  const byId = useMemo(() => new Map(list.map((t) => [t[0], t])), [list])

  if (failed) return <p className="empty">The list of titles didn’t load. Reload the page to try again.</p>
  if (!all) return <p className="empty">Loading</p>
  return (
    <>
      <div id="filters" className="kinds">
        {az && narrow ? <select className="btn" aria-label="Kind of title" value={sort} onChange={(ev) => setSort(ev.target.value as Sort | '')}><option value="">All kinds</option>{(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}</select> : <div className="chips" role="group" aria-label="Kind of title">
          {az && <button type="button" className="btn" aria-pressed={!sort} onClick={() => setSort('')}>All</button>}
          {(Object.keys(SORTS) as Sort[]).map((s) => <button type="button" className="btn" key={s} aria-pressed={sort === s} onClick={() => setSort(s)}>{SORTS[s]}</button>)}
        </div>}
        <label><span>Imprint </span><select className="btn" value={imprint} onChange={(ev) => setImprint(ev.target.value)}><option value="">{az && narrow ? 'All imprints' : 'Any'}</option>{imprints.map((i) => <option key={i}>{i}</option>)}</select></label>
        <label><span>Name </span><input className="btn" placeholder={az && narrow ? 'Name' : undefined} type="search" value={text} onChange={(ev) => setText(ev.target.value)} /></label>
        <span role="status">{list.length.toLocaleString('en-US')} {list.length === 1 ? 'title' : 'titles'}</span>
      </div>
      {!list.length ? <p className="empty">No titles match. Try another kind, imprint or name.</p>
        : az ? <Alphabet list={list} narrow={narrow} range={range} onOpen={open} key={`${sort} ${imprint} ${text}`} />
        : narrow ? <Flow ref={flow} groups={groups} seriesOf={(b) => { const t = byId.get(b[1]); return t && [t[1], t[2]] }} narrow label="Titles by the year they began" onYears={none} onOpen={(b) => open(byId.get(b[0])!)} range={range} />
          : <Bars ref={flow} onOpen={open} sections={[{ list }]} groups={groups} range={range} key={`${sort} ${imprint} ${text}`} />}
    </>
  )
}
const none = () => {}

/** Titles side by side in time. `until` is the last year to leave room for, if that isn't the end of the range. */
export function Bars({ ref, sections, groups, range, until = range[1], onOpen }: { ref?: Ref<FlowHandle>; /** One below the other, on the same years. A name gives a section a heading that folds it. */ sections: { name?: string; note?: string; list: Title[] }[]; groups: Group[]; range: [number, number]; until?: number; onOpen(t: Title): void }) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ x: 0, y: 0, w: 0, h: 0 })
  const [year, setYear] = useState(110)
  const first = groups[0].year
  const last = until + 1
  const [shut, setShut] = useState<string[]>([])
  const { placed, parts, height } = useMemo(() => {
    let height = 46
    const parts: { name?: string; note?: string; top: number; height: number }[] = []
    const placed = sections.flatMap(({ name, note, list }) => {
    const top = height
    if (name) height += HEAD
    const from = height
    // Each title goes in the first row where its line and its name are free.
    const free: number[] = []
    const out = name && shut.includes(name) ? [] : list.map((t) => {
      const x = (monthAt(t[2], t[3]) - first) * year
      const end = (monthAt(t[4], t[5]) + 1 / 12 - first) * year
      let row = free.findIndex((f) => f <= x)
      if (row < 0) row = free.length
      free[row] = Math.max(end, x + 20 + t[1].length * 7.8) + 6
      return { t, x, end, top: from + row * ROW, until: free[row] }
    })
    height += free.length * ROW + (name ? 10 : 0)
    parts.push({ name, note, top, height: height - top })
    return out
    })
    return { placed, parts, height }
  }, [sections, shut, year, first])

  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setView({ x: el.scrollLeft, y: el.scrollTop, w: el.clientWidth, h: el.clientHeight })
    read()
    el.addEventListener('scroll', read, { passive: true })
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => { el.removeEventListener('scroll', read); sized.disconnect() }
  }, [])
  // Zooming keeps the year at the left edge.
  const edge = useRef(0)
  useLayoutEffect(() => { box.current!.scrollLeft = edge.current * year }, [year])
  const zoom = (by: number) => { edge.current = box.current!.scrollLeft / year; setYear((y) => Math.min(480, Math.max(24, y * by))) }
  const go = (y: number) => box.current!.scrollTo({ left: (y - first) * year })
  useImperativeHandle(ref, () => ({ go }))

  const seen = placed.filter((p) => p.top > view.y - 100 && p.top < view.y + view.h + 100 && p.until > view.x - 200 && p.x < view.x + view.w + 200)
  const step = year < 50 ? 5 : 1
  return (
    <div className="flow">
      <div ref={box} className="shelf bars" tabIndex={0} role="region" aria-label="Titles by date">
        <div style={{ position: 'relative', width: (last - first) * year + 260, height: height + 14 }}>
          <div className="axis" style={{ height: 38 }}>
            {Array.from({ length: last - first }, (_, i) => first + i).filter((y) => y % step === 0).map((y) => <span key={y} style={{ left: (y - first) * year }}>{y}</span>)}
          </div>
          {parts.map(({ name, note, top, height }) => name && (
            <section key={name} className="part" style={{ top, height }} aria-label={name}>
              <h2><button type="button" aria-expanded={!shut.includes(name)} onClick={() => setShut((now) => (now.includes(name) ? now.filter((n) => n !== name) : [...now, name]))}>{name} <small>{note}</small></button></h2>
            </section>
          ))}
          {seen.map(({ t, x, end, top }) => (
            <button type="button" key={`${t[0]} ${x}`} className={`title-bar ${t[7]}`} style={{ left: x, top, minWidth: end - x }} onClick={() => onOpen(t)} title={`${t[1]}, ${t[2] === t[4] ? t[2] : `${t[2]} to ${t[4]}`}, ${plural(t[6])}${t[8] && `, ${t[8]}`}`}>
              <i style={{ width: Math.max(3, end - x) }} /><span>{t[1]}</span>
            </button>
          ))}
        </div>
        </div>
      <div className="zoomer"><button type="button" className="btn square" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out">−</button><button type="button" className="btn square" onClick={() => zoom(1.5)} aria-label="Zoom in">+</button></div>
      <Years groups={groups} range={range} now={Math.min(range[1], Math.max(range[0], first + Math.floor((view.x + 2) / year)))} go={go} />
    </div>
  )
}
