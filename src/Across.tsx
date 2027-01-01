import { Fragment, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Issues } from './Issues'
import { Mark } from './Mark'
import { dateLabel, endOf, LANES, laneIds, laneOf, monthName, pack, startOf, type Lane } from './timeline'
import type { MarvelEvent } from './types'

export interface TimelineHandle {
  zoomBy(factor: number): void
  showDecade(decade: number | null): void
  reveal(e: MarvelEvent): void
}

const now = new Date()
const today = now.getFullYear() * 12 + now.getMonth() + now.getDate() / 31
const FIRST = 1982 * 12
const LAST = Math.ceil(today) + 8
const SPAN = LAST - FIRST
const MIN = 7
const MAX = 60
const AXIS = 40
/** Width of the lane names, which stay put at the left edge, in full and as marks only. */
const WIDE = 168
const SLIM = 54
/** Height of a folded lane's strip, without its margins. */
const FOLDED = 32
/** Room after each name for the button that shows its issues. */
const PLUS = 24
const TRAY = 940
/** Same as .event in app.css, to measure labels before they are drawn. */
const FONTS = { company: '600 15px Jost, Futura, sans-serif', line: '500 15px Jost, Futura, sans-serif', minor: '400 15px Jost, Futura, sans-serif' }
/** Half the circle that marks an event's first month. */
const R = 8
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

const KEY = 'timeline-lanes'
interface Saved { folded: Lane[]; slim: boolean }
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { folded: laneIds.filter((l) => s.folded?.includes(l)), slim: s.slim === true }
  } catch {
    return { folded: [], slim: false }
  }
}

interface Props {
  ref: Ref<TimelineHandle>
  events: MarvelEvent[]
  hits: Set<string>
  selected: string | null
  onSelect(id: string): void
}

/** The desktop timeline: years run left to right, one lane per family of books. */
export function Across({ ref, events, hits, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  const [ppm, setPpm] = useState(15)
  const [height, setHeight] = useState(0)
  const [width, setWidth] = useState(0)
  const [fontTick, setFontTick] = useState(0)
  // The event whose issues are on show, and the height they need.
  const [opened, setOpened] = useState<string | null>(null)
  const [trayH, setTrayH] = useState(0)
  const tray = useRef<HTMLDivElement>(null)
  // The month to hold still, and where on screen, while the zoom changes.
  const anchor = useRef<{ month: number; at: number } | null>(null)
  const [{ folded, slim }, setSide] = useState(load)
  const SIDE = slim ? SLIM : WIDE
  const sideRef = useRef(SIDE)
  sideRef.current = SIDE
  const foldedRef = useRef(folded)
  foldedRef.current = folded
  // An event to scroll to once its lane has unfolded.
  const waiting = useRef<MarvelEvent | null>(null)
  const ppmRef = useRef(ppm)
  ppmRef.current = ppm

  const zoomTo = (next: number, at = box.current!.clientWidth / 2) => {
    const el = box.current!
    const p = Math.min(MAX, Math.max(MIN, next))
    if (p === ppmRef.current) return
    anchor.current = { month: (el.scrollLeft + at - sideRef.current) / ppmRef.current, at }
    setPpm(p)
  }

  const track = () => {
    const el = box.current!
    const SIDE = sideRef.current
    thumb.current!.style.left = `${(el.scrollLeft / (el.scrollWidth - SIDE)) * 100}%`
    thumb.current!.style.width = `${Math.min(1, (el.clientWidth - SIDE) / (el.scrollWidth - SIDE)) * 100}%`
  }

  useLayoutEffect(() => {
    const a = anchor.current
    if (a) box.current!.scrollLeft = a.month * ppm + SIDE - a.at
    anchor.current = null
    track()
  }, [ppm, SIDE])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ folded, slim }))
    } catch {
      // Storage can be turned off. The lanes still fold, they just aren't remembered.
    }
    const e = waiting.current
    waiting.current = null
    if (e) reveal(e)
  }, [folded, slim])

  const reveal = (e: MarvelEvent) => {
    const el = box.current!
    const lane = laneOf(e)
    if (foldedRef.current.includes(lane)) {
      waiting.current = e
      setSide((s) => ({ ...s, folded: s.folded.filter((l) => l !== lane) }))
      return
    }
    const node = el.querySelector<HTMLElement>(`[data-id="${e.id}"]`)
    if (!node) return
    const v = el.getBoundingClientRect()
    const r = node.getBoundingClientRect()
    const go: ScrollToOptions = { behavior: smooth() }
    if (r.left < v.left + sideRef.current + 10 || r.right > v.right - 30) go.left = el.scrollLeft + r.left - v.left - v.width / 3
    if (r.top < v.top + AXIS + 4 || r.bottom > v.bottom - 20) go.top = el.scrollTop + r.top - v.top - v.height / 2
    if (go.left !== undefined || go.top !== undefined) el.scrollTo(go)
  }
  const fold = (id: Lane) => setSide((s) => ({ ...s, folded: s.folded.includes(id) ? s.folded.filter((l) => l !== id) : [...s.folded, id] }))

  useEffect(() => {
    const el = box.current!
    Promise.all(Object.values(FONTS).map((f) => document.fonts.load(f))).then(() => setFontTick((n) => n + 1), () => {})
    const watch = new ResizeObserver(() => {
      setHeight(el.clientHeight)
      setWidth(el.clientWidth)
      track()
    })
    watch.observe(el)
    const wheel = (ev: WheelEvent) => {
      const list = (ev.target as Element).closest('.tray')
      if (list && !ev.ctrlKey && !ev.metaKey && list.scrollHeight > list.clientHeight) return
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault()
        zoomTo(ppmRef.current * Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.004)), ev.clientX - el.getBoundingClientRect().left)
      } else if (!ev.shiftKey && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) {
        ev.preventDefault()
        el.scrollLeft += ev.deltaY * (ev.deltaMode ? 32 : 1)
      } else if (ev.shiftKey) {
        ev.preventDefault()
        el.scrollTop += ev.deltaY || ev.deltaX
      }
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      watch.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [])

  const trayW = Math.min(TRAY, Math.max(280, width - SIDE - 32))
  useLayoutEffect(() => setTrayH(tray.current ? tray.current.offsetHeight + 14 : 0), [opened, events, trayW, folded])
  // Once the lane has made room, bring the whole tray into view.
  useEffect(() => {
    const t = tray.current
    if (!t || !trayH) return
    const el = box.current!
    const v = el.getBoundingClientRect()
    const r = t.getBoundingClientRect()
    const left = v.left + sideRef.current + 16
    const go: ScrollToOptions = { behavior: smooth() }
    if (r.left < left || r.right > v.right - 16) go.left = el.scrollLeft + r.left - left
    if (r.bottom > v.bottom - 20 || r.top < v.top + AXIS + 40) go.top = el.scrollTop + Math.min(r.bottom - v.bottom + 30, r.top - v.top - AXIS - 50)
    if (go.left !== undefined || go.top !== undefined) el.scrollTo(go)
  }, [opened, trayH])

  useImperativeHandle(ref, () => ({
    zoomBy: (f) => zoomTo(ppmRef.current * f),
    showDecade(d) {
      box.current!.scrollTo({ left: d === null ? 0 : (d * 12 - FIRST) * ppmRef.current - 24, behavior: smooth() })
    },
    reveal,
  }), [])

  const widths = useMemo(() => {
    const ctx = document.createElement('canvas').getContext('2d')!
    return new Map(events.map((e) => {
      ctx.font = FONTS[e.tier]
      const big = e.tier === 'company'
      return [e.id, Math.ceil(ctx.measureText(big ? e.name.toUpperCase() : e.name).width + (big ? e.name.length * 1.2 : 0)) + 2 * R + 14 + PLUS]
    }))
  }, [events, fontTick])

  const lanes = useMemo(() => {
    const worldW = SPAN * ppm
    return laneIds
      .map((id) => {
        const items = events.filter((e) => laneOf(e) === id).map((e) => {
          const x = (startOf(e) - FIRST) * ppm
          const bar = Math.max(6, (endOf(e) - startOf(e)) * ppm)
          const w = widths.get(e.id)!
          return { e, x, bar, w, shift: Math.min(0, worldW - 4 - x - w) }
        })
        const boxes = items.map((i) => ({ id: i.e.id, x0: i.x + i.shift - R, x1: Math.max(i.x + i.bar, i.x + i.shift - R + i.w) })).sort((a, b) => a.x0 - b.x0)
        return { id, items, ...pack(boxes, 8) }
      })
      .filter((l) => l.items.length)
  }, [events, ppm, widths])

  // Rows stretch to fill the height there is, within reason.
  const spread = lanes.filter((l) => !folded.includes(l.id))
  const rowCount = spread.reduce((n, l) => n + l.count, 0)
  const row = Math.min(42, Math.max(29, Math.floor((height - AXIS - lanes.length * 13 - (lanes.length - spread.length) * FOLDED) / Math.max(1, rowCount))))

  const ticks = useMemo(() => {
    const out: { m: number; text: string; year: boolean }[] = []
    const step = [1, 3, 6].find((s) => s * ppm >= 40)
    for (let m = FIRST; m < LAST; m++) {
      if (m % 12 === 0) out.push({ m, text: `${m / 12}`, year: true })
      else if (step && m % step === 0 && (m % 12) * ppm > 72) out.push({ m, text: monthName(m).slice(0, 3), year: false })
    }
    return out
  }, [ppm])

  const busy = useMemo(() => {
    const years = Array.from({ length: Math.ceil(SPAN / 12) }, () => 0)
    for (const e of events) if (hits.has(e.id)) years[Math.floor((startOf(e) - FIRST) / 12)]++
    return years
  }, [events, hits])
  const most = Math.max(1, ...busy)

  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null)
  const jump = (clientX: number) => {
    const r = map.current!.getBoundingClientRect()
    const el = box.current!
    el.scrollLeft = ((clientX - r.left) / r.width) * (el.scrollWidth - SIDE) - (el.clientWidth - SIDE) / 2
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        ref={box}
        className="stage"
        tabIndex={0}
        role="region"
        aria-label="Timeline of Marvel events by cover date, scrolls sideways"
        onScroll={track}
        onPointerDown={(ev) => {
          if (ev.pointerType !== 'mouse' || ev.button || (ev.target as Element).closest('.tray')) return
          const el = box.current!
          if (ev.nativeEvent.offsetY > el.clientHeight && ev.target === el) return
          drag.current = { x: ev.clientX, y: ev.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false }
        }}
        onPointerMove={(ev) => {
          const d = drag.current
          if (!d) return
          if (!ev.buttons) return void (drag.current = null)
          if (!d.moved && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 5) return
          if (!d.moved) box.current!.setPointerCapture(ev.pointerId)
          d.moved = true
          box.current!.scrollTo(d.left - ev.clientX + d.x, d.top - ev.clientY + d.y)
        }}
        onPointerUp={() => setTimeout(() => (drag.current = null))}
        onClickCapture={(ev) => {
          if (drag.current?.moved) ev.stopPropagation()
        }}
      >
        <div className="world" style={{ width: SPAN * ppm + SIDE, minHeight: '100%' }}>
          <div className="axis" style={{ height: AXIS }}>
            <div className="corner" style={{ width: SIDE }}>
              <button type="button" aria-expanded={!slim} title={slim ? 'Show subject names' : 'Hide subject names'} aria-label="Subject names" onClick={() => setSide((s) => ({ ...s, slim: !s.slim }))}>
                {!slim && 'Subjects'}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={slim ? 'M2 2l5 5-5 5M7 2l5 5-5 5' : 'M12 2L7 7l5 5M7 2L2 7l5 5'} /></svg>
              </button>
            </div>
            {ticks.map((t) => <span key={t.m} className={t.year ? 'year' : 'month'} style={{ left: (t.m - FIRST) * ppm + SIDE }}>{t.text}</span>)}
          </div>
          <div className="lines" aria-hidden="true">
            {ticks.filter((t) => t.year).map((t) => <i key={t.m} style={{ left: (t.m - FIRST) * ppm + SIDE }} />)}
            <i className="today" style={{ left: (today - FIRST) * ppm + SIDE }} />
          </div>
          {lanes.map((l) => {
            const shut = folded.includes(l.id)
            const at = opened && !shut ? l.items.find((i) => i.e.id === opened) : undefined
            const under = at ? l.rows.get(at.e.id)! : Infinity
            const topOf = (id: string) => l.rows.get(id)! * row + (l.rows.get(id)! > under ? trayH : 0)
            return (
            <section key={l.id} className={`lane${shut ? ' shut' : ''}`} aria-label={LANES[l.id]}>
              <h2 style={{ width: SIDE }}>
                <button type="button" aria-expanded={!shut} aria-label={LANES[l.id]} title={`${shut ? 'Expand' : 'Collapse'} ${LANES[l.id]}`} onClick={() => fold(l.id)}>
                  <Mark lane={l.id} size={30} />
                  {!slim && <span>{LANES[l.id]}</span>}
                  {!slim && <svg width="11" height="11" viewBox="0 0 11 11" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={shut ? 'M0 5.5h11M5.5 0v11' : 'M0 5.5h11'} /></svg>}
                </button>
              </h2>
              {shut ? (
                <div className="strip" aria-hidden="true" style={{ width: SPAN * ppm, height: FOLDED }}>
                  {l.items.map(({ e, x, bar }) => <i key={e.id} className={`${e.tier}${hits.has(e.id) ? '' : ' dim'}`} style={{ left: x, width: bar }} />)}
                </div>
              ) : <div className="relative" style={{ width: SPAN * ppm, height: l.count * row + (at ? trayH : 0) }}>
                {l.items.map(({ e, x, bar, w, shift }) => (
                  <Fragment key={e.id}>
                  <button
                    type="button"
                    data-id={e.id}
                    className={`event ${e.tier}${hits.has(e.id) ? '' : ' dim'}`}
                    aria-pressed={selected === e.id}
                    title={`${e.name}, ${dateLabel(e)}`}
                    aria-label={`${e.name}, ${dateLabel(e)}`}
                    style={{ left: x + shift - R, top: topOf(e.id), width: w - PLUS }}
                    onClick={() => onSelect(e.id)}
                  >
                    <i className={e.startBasis === 'year' ? 'loose' : ''} style={{ left: R - 1 - shift, width: bar }} />
                    <b />
                    <span>{e.name}</span>
                  </button>
                  <button
                    type="button"
                    className={`plus${hits.has(e.id) ? '' : ' dim'}`}
                    aria-expanded={at?.e === e}
                    aria-label={`Issues of ${e.name}`}
                    title={at?.e === e ? 'Hide issues' : 'Show issues'}
                    style={{ left: x + shift - R + w - PLUS, top: topOf(e.id) }}
                    onClick={() => setOpened(at?.e === e ? null : e.id)}
                  >
                    <svg width="9" height="9" viewBox="0 0 9 9" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={at?.e === e ? 'M0 4.5h9' : 'M0 4.5h9M4.5 0v9'} /></svg>
                  </button>
                  {at?.e === e && (
                    <div ref={tray} className="tray" tabIndex={0} role="region" aria-label={`Issues of ${e.name}`} style={{ left: Math.max(0, Math.min(x, SPAN * ppm - trayW - 8)), top: (under + 1) * row, width: trayW }}>
                      <Issues event={e} />
                    </div>
                  )}
                  </Fragment>
                ))}
              </div>}
            </section>
            )
          })}
        </div>
      </div>
      <div
        ref={map}
        className="map"
        aria-hidden="true"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId)
          jump(ev.clientX)
        }}
        onPointerMove={(ev) => ev.buttons && jump(ev.clientX)}
      >
        {busy.map((n, i) => (
          <div key={i} style={{ width: `${1200 / SPAN}%` }}>
            {n > 0 && <b style={{ width: 6 + Math.sqrt(n / most) * 20, height: 6 + Math.sqrt(n / most) * 20 }} />}
            {(1982 + i) % 10 === 0 && <span>{1982 + i}</span>}
          </div>
        ))}
        <div ref={thumb} className="thumb" />
      </div>
    </div>
  )
}
