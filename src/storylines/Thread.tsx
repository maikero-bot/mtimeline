import { useEffect, useMemo, useRef } from 'react'
import { MONTHS, type Book } from '../comics/data'
import { seriesOf, when, type Story } from './story'

const SIDE = 190
const LANE = 58
const TILE = 32
const HEAD = 74
const GAP = 8
const PART = 26

/** Every issue from left to right in reading order, in a lane for its series. The red thread goes from one to the next. */
export function Thread({ story: s, selected, onOpen }: { story: Story; selected?: number; onOpen(b: Book): void }) {
  const box = useRef<HTMLDivElement>(null)
  const { lanes, tiles, parts, dates, width } = useMemo(() => {
    const lanes = seriesOf(s)
    const tiles: { b: Book; x: number; w: number; lane: number }[] = []
    const parts: { name: string; x: number; w: number }[] = []
    const dates: { x: number; year?: number; month: string }[] = []
    let x = 14
    let last = ''
    let year = 0
    for (const p of s.parts) {
      if (!p.books.length) continue
      const from = x
      for (const b of p.books) {
        const w = Math.max(30, 12 + (b[2] || String(b[3])).length * 8)
        const month = `${b[3]}-${b[4]}`
        // A month is written once, where it has room.
        if (month !== last) dates.push({ x, ...(b[3] !== year && { year: b[3] }), month: b[4] ? MONTHS[b[4] - 1].slice(0, 3) : '' })
        last = month
        year = b[3]
        tiles.push({ b, x, w, lane: lanes.indexOf(b[1]) })
        x += w + GAP
      }
      // A short chapter still shows most of its name.
      x = Math.max(x, from + Math.min(150, p.name.length * 7.5 + 12)) + PART - GAP
      parts.push({ name: p.name, x: from, w: x - from - PART / 2 })
    }
    return { lanes, tiles, parts, dates, width: x }
  }, [s])

  // The wheel moves through the story, as on the other timelines. With Shift it moves between lanes.
  useEffect(() => {
    const el = box.current!
    const on = (ev: WheelEvent) => {
      if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return
      ev.preventDefault()
      const by = ev.deltaMode === 1 ? ev.deltaY * 30 : ev.deltaY
      if (ev.shiftKey) el.scrollTop += by
      else el.scrollLeft += by
    }
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [])

  const middle = (lane: number) => HEAD + lane * LANE + LANE / 2
  const path = tiles.map((t, i) => {
    const prev = tiles[i - 1]
    if (!prev) return `M${t.x} ${middle(t.lane)}H${t.x + t.w}`
    const from = prev.x + prev.w
    const bend = (from + t.x) / 2
    return `${prev.lane === t.lane ? '' : `H${bend}V${middle(t.lane)}`}H${t.x + t.w}`
  }).join('')
  const height = HEAD + lanes.length * LANE + 12
  // Months that are close together would print over each other.
  let free = 0
  const months = dates.filter((d) => { if (d.x < free && !d.year) return false; free = d.x + 34; return true })
  // Years next to each other, where cover dates step back a month, have room for two digits only.
  const turns = months.filter((d) => d.year)
  const yearOf = (d: (typeof dates)[number]) => turns.some((o) => o !== d && Math.abs(o.x - d.x) < 46) ? `’${String(d.year).slice(2)}` : d.year
  return (
    <div className="thread" ref={box} tabIndex={0} role="region" aria-label="Issues in reading order">
      <div style={{ position: 'relative', width: SIDE + width, height }}>
        <div className="thread-head" style={{ height: HEAD }}>
          <div className="corner" style={{ width: SIDE }} />
          {parts.map((p, i) => <b key={i} style={{ left: SIDE + p.x, width: p.w }} title={p.name}><span style={{ left: SIDE + 8 }}>{p.name || `Part ${i + 1}`}</span></b>)}
          {months.map((d) => <span key={d.x} className="date" style={{ left: SIDE + d.x }}>{d.year && <strong>{yearOf(d)}</strong>}<small>{d.month}</small></span>)}
        </div>
        {lanes.map((id, i) => (
          <div key={id} className="thread-lane" style={{ top: HEAD + i * LANE, height: LANE }}>
            <h3 style={{ width: SIDE }} title={`${s.series[id][1]} (${s.series[id][2]})`}><span>{s.series[id][1]}</span> <small>{s.series[id][2] || ''}</small></h3>
          </div>
        ))}
        <svg width={width} height={height} style={{ left: SIDE }} aria-hidden="true"><path d={path} /></svg>
        <ol>
          {tiles.map(({ b, x, w, lane }) => (
            <li key={b[0]}><button type="button" aria-pressed={selected === b[0]} style={{ left: SIDE + x, top: middle(lane) - TILE / 2, width: w, height: TILE }} title={`${s.series[b[1]][1]} ${b[2]}, ${when(b)}`} aria-label={`${s.series[b[1]][1]} ${b[2]}, ${when(b)}`} onClick={() => onOpen(b)}>{b[2] || b[3]}</button></li>
          ))}
        </ol>
      </div>
    </div>
  )
}
