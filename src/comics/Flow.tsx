import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { countYears, MONTHS, type Book, type Group, type Series } from './data'

const COL = 250
const ROW = 27
const HEAD = 46
const GAP = 22
export interface FlowHandle { go(year: number, month?: number): void }

interface Props {
  ref: Ref<FlowHandle>
  groups: Group[]
  seriesOf(b: Book): Series | undefined
  /** What stands at the end of a line, such as the publisher. */
  tagOf?(b: Book): string
  narrow: boolean
  label: string
  selected?: number
  /** Called with the years on screen, so their comics can be fetched. */
  onYears(years: number[]): void
  onOpen(b: Book): void
  range: [first: number, last: number]
}

/**
 * Comics in the order they came out. On a computer each month takes as many columns as it needs and time runs
 * sideways, on a phone it runs down. Only what is on screen is drawn: there can be seventy thousand of them.
 */
export function Flow({ ref, groups, seriesOf, tagOf, narrow, label, selected, onYears, onOpen, range }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ at: 0, w: 0, h: 0 })
  const rows = Math.max(4, Math.floor((view.h - HEAD - 24) / ROW))
  const counts = groups.map((g) => g.count).join()
  const { starts, total } = useMemo(() => {
    let at = 0
    const starts = groups.map((g) => {
      const here = at
      at += narrow ? HEAD + g.count * 44 + 14 : Math.ceil(g.count / rows) * COL + GAP
      return here
    })
    return { starts, total: at }
  }, [counts, narrow, rows])

  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setView({ at: narrow ? el.scrollTop : el.scrollLeft, w: el.clientWidth, h: el.clientHeight })
    read()
    el.addEventListener('scroll', read, { passive: true })
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => {
      el.removeEventListener('scroll', read)
      sized.disconnect()
    }
  }, [narrow])

  const long = narrow ? view.h : view.w
  const from = Math.max(0, after(starts, view.at - 300) - 1)
  const to = after(starts, view.at + long + 300)
  const seen = groups.slice(from, to)
  const now = groups[Math.max(0, after(starts, view.at + 40) - 1)]
  const years = [...new Set(seen.map((g) => g.year))].join()
  useEffect(() => {
    if (years) onYears(years.split(',').map(Number))
  }, [years, onYears])

  // The month at the edge stays there when the window changes size and every month moves.
  const held = useRef(0)
  const places = useRef(starts)
  const show = (i: number) => {
    held.current = i
    box.current!.scrollTo(narrow ? { top: starts[i] } : { left: starts[i] })
  }
  useLayoutEffect(() => {
    if (places.current !== starts && starts.length) show(Math.min(held.current, starts.length - 1))
    places.current = starts
  }, [starts])
  useEffect(() => {
    // Measured after a scroll, never after a change of size.
    if (places.current === starts && starts.length) held.current = Math.max(0, after(starts, view.at + 2) - 1)
  }, [view.at])
  const go = (year: number, month?: number) => {
    const i = groups.findIndex((g) => g.year > year || (g.year === year && (!month || !g.month || g.month >= month)))
    show(i < 0 ? groups.length - 1 : i)
  }
  useImperativeHandle(ref, () => ({ go }))

  // The wheel moves through time, as on the events timeline.
  useEffect(() => {
    const el = box.current!
    if (narrow) return
    const on = (ev: WheelEvent) => {
      if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return
      ev.preventDefault()
      el.scrollLeft += ev.deltaMode === 1 ? ev.deltaY * 30 : ev.deltaY
    }
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [narrow])

  return (
    <div className="flow">
      <div ref={box} className={`shelf ${narrow ? 'tall' : 'wide'}`} tabIndex={0} role="region" aria-label={label}>
        <div style={narrow ? { height: total, position: 'relative' } : { width: total, height: '100%', position: 'relative' }}>
          {seen.map((g, i) => {
            const size = (starts[from + i + 1] ?? total) - starts[from + i]
            return (
              <section key={g.key} style={narrow ? { top: starts[from + i], height: size } : { left: starts[from + i], width: size }}>
                <h2><span>{g.month === undefined ? g.year : g.month === 0 ? 'No month' : MONTHS[g.month - 1]}{g.month !== undefined && <> <small>{g.year}</small></>}</span><em>{g.count}</em></h2>
                {g.books ? (
                  <ol style={narrow ? undefined : { gridTemplateRows: `repeat(${rows}, ${ROW}px)`, gridAutoColumns: COL }}>
                    {g.books.map((b) => {
                      const s = seriesOf(b)
                      return (
                        <li key={b[0]}>
                          <button type="button" aria-pressed={selected === b[0]} onClick={() => onOpen(b)} title={`${s?.[0]} ${b[2]}`}>
                            {g.month === undefined && g.books!.some((x) => x[4]) && <i>{b[4] ? MONTHS[b[4] - 1].slice(0, 3) : ''}</i>}
                            <span>{s?.[0]}</span><b>{b[2]}</b>{tagOf && <em>{tagOf(b)}</em>}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                ) : <p className="wait">Loading</p>}
              </section>
            )
          })}
        </div>
      </div>
      <Years groups={groups} range={range} now={now?.year ?? range[0]} go={go} />
    </div>
  )
}

/** How many starts lie before a point. */
function after(starts: number[], point: number) {
  let a = 0
  let b = starts.length
  while (a < b) {
    const m = (a + b) >> 1
    if (starts[m] <= point) a = m + 1
    else b = m
  }
  return a
}

/** One bar per year, as tall as the number of comics. Drag or use the arrow keys to move. */
export function Years({ groups, range: [first, last], now, go }: { groups: Group[]; range: [number, number]; now: number; go(year: number): void }) {
  const counts = useMemo(() => countYears(groups), [groups])
  const n = last - first + 1
  const top = Math.max(1, ...counts.values())
  const pick = (ev: PointerEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect()
    go(Math.min(last, Math.max(first, first + Math.floor(((ev.clientX - r.left) / r.width) * n))))
  }
  const keys = (ev: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[ev.key]
    const to = ev.key === 'Home' ? first : ev.key === 'End' ? last : step && Math.min(last, Math.max(first, now + step))
    if (to === undefined) return
    ev.preventDefault()
    // Years with nothing in them are stepped over.
    const have = [...counts.keys()].sort((a, b) => a - b)
    go(step && step < 0 ? have.findLast((y) => y <= to) ?? have[0] : have.find((y) => y >= to) ?? have.at(-1)!)
  }
  return (
    <div className="skyline" role="slider" tabIndex={0} aria-label="Year" aria-valuemin={first} aria-valuemax={last} aria-valuenow={now} aria-valuetext={`${now}: ${counts.get(now) ?? 0}`}
      onKeyDown={keys} onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); pick(ev) }} onPointerMove={(ev) => ev.buttons && pick(ev)}>
      {Array.from({ length: n }, (_, i) => first + i).map((y) => (
        <div key={y} className={y === now ? 'now' : undefined} title={`${y}: ${counts.get(y) ?? 0}`}>
          <i style={{ height: `${((counts.get(y) ?? 0) / top) * 100}%` }} />
          {y % 10 === 0 && <span>{y}</span>}
        </div>
      ))}
    </div>
  )
}
