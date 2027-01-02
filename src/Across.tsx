import { type CSSProperties, Fragment, type KeyboardEvent, type PointerEvent, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { site } from 'site'
import { Issues } from './Issues'
import { Mark } from './Mark'
import { byId, dateLabel, events as all, endOf, LANES, laneIds, laneOf, monthName, moveLane, pack, share, startOf, STATUS, statusOf, tile, type Lane, WORDS } from './timeline'
import type { ComicEvent } from './types'

export interface TimelineHandle {
  zoomBy(factor: number): void
  showDecade(decade: number | null): void
  /** Opens the event's lane if it is collapsed, unless one of `others` is in an open lane. */
  reveal(e: ComicEvent, others?: ComicEvent[]): void
}

const now = new Date()
const today = now.getFullYear() * 12 + now.getMonth() + now.getDate() / 31
const FIRST = site.firstYear * 12
/** Leaves room after the newest events for their names. */
const LAST = Math.max(Math.ceil(today) + 8, ...all.map((e) => Math.max(endOf(e) + 2, startOf(e) + (site.titles ? 24 : 14))))
const SPAN = LAST - FIRST
const MIN = 7
const MAX = 60
const AXIS = 40
/** Width of the lane names, which stay put at the left edge, in full and as marks only. */
const WIDE = 168
const SLIM = 54
/** Height of a collapsed lane, which is only its title. The longest name takes two lines. */
const titleH = (id: Lane, slim: boolean) => (!slim && LANES[id].length > 18 ? 42 : 27)
/** Least height of an event's row, and the margins and rule around a lane's rows. */
const ROW = 29
const PAD = 13
/** How long lanes take to glide into place. Same as in app.css. */
const GLIDE = 600
/** Room after each name for the button that shows its issues. */
const PLUS = 24
const TRAY = 940
/** Same as .event in app.css, to measure labels before they are drawn. */
const FONTS = { company: '600 15px Jost, Futura, sans-serif', line: '500 15px Jost, Futura, sans-serif', minor: '400 15px Jost, Futura, sans-serif' }
const TAG_FONT = '600 11px Jost, Futura, sans-serif'
/** Room before an event's name, inside its bar. */
const INSET = 8
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

interface Saved {
  order: Lane[]
  folded: Lane[]
  slim: boolean
  /** Where each collapsed lane was, so that it can go back there. */
  home: Partial<Record<Lane, number>>
}
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(site.lanesKey) ?? '{}')
    const known: Lane[] = Array.isArray(s.order) ? laneIds.filter((l) => s.order.includes(l)).sort((a, b) => s.order.indexOf(a) - s.order.indexOf(b)) : []
    return { order: [...known, ...laneIds.filter((l) => !known.includes(l))], folded: laneIds.filter((l) => s.folded?.includes(l)), slim: s.slim === true, home: typeof s.home === 'object' && s.home ? s.home : {} }
  } catch {
    return { order: laneIds, folded: [], slim: false, home: {} }
  }
}

interface Props {
  ref: Ref<TimelineHandle>
  events: ComicEvent[]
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
  const [{ order, folded, slim, home }, setSide] = useState(load)
  const SIDE = slim ? SLIM : WIDE
  const sideRef = useRef(SIDE)
  sideRef.current = SIDE
  const foldedRef = useRef(folded)
  foldedRef.current = folded
  // An event to scroll to once its lane has unfolded.
  const waiting = useRef<ComicEvent | null>(null)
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
      localStorage.setItem(site.lanesKey, JSON.stringify({ order, folded, slim, home }))
    } catch {
      // Storage can be turned off. The lanes still fold, they just aren't remembered.
    }
    const e = waiting.current
    waiting.current = null
    if (e) reveal(e)
  }, [order, folded, slim])

  const reveal = (first: ComicEvent, others: ComicEvent[] = []) => {
    const el = box.current!
    const shut = (o: ComicEvent) => foldedRef.current.includes(laneOf(o))
    const e = shut(first) ? (others.find((o) => !shut(o)) ?? first) : first
    const lane = laneOf(e)
    if (foldedRef.current.includes(lane)) {
      waiting.current = e
      fold(lane)
      return
    }
    const node = el.querySelector<HTMLElement>(`[data-id="${e.id}"]`)
    const y = spot.current(e)
    if (!node || y === undefined) return
    const v = el.getBoundingClientRect()
    const r = node.getBoundingClientRect()
    const go: ScrollToOptions = { behavior: smooth() }
    if (r.left < v.left + sideRef.current + 10 || r.right > v.right - 30) go.left = el.scrollLeft + r.left - v.left - v.width / 3
    if (y < el.scrollTop + AXIS + 4 || y + ROW > el.scrollTop + v.height - 20) go.top = y - v.height / 2
    if (go.left !== undefined || go.top !== undefined) el.scrollTo(go)
  }
  /** A collapsed lane goes to the end of the list. An opened one goes back to where it was. */
  const fold = (id: Lane) => {
    lift(id)
    setSide((s) => {
      const rest = s.order.filter((l) => l !== id)
      if (!s.folded.includes(id)) return { ...s, order: [...rest, id], folded: [...s.folded, id], home: { ...s.home, [id]: s.order.indexOf(id) } }
      const folded = s.folded.filter((l) => l !== id)
      const open = rest.filter((l) => !folded.includes(l)).length
      const at = Math.min(s.home[id] ?? open, open)
      return { ...s, order: [...rest.slice(0, at), id, ...rest.slice(at)], folded }
    })
  }
  // The lane that is gliding passes over the others.
  const [lifted, setLifted] = useState<Lane | null>(null)
  const lift = (id: Lane) => setLifted(id)
  useEffect(() => {
    if (!lifted) return
    const t = setTimeout(() => setLifted(null), GLIDE)
    return () => clearTimeout(t)
  }, [lifted, order])
  // Lanes are placed by their top edge, and their order in the page follows once they have arrived.
  // Moving them in the page at once would cut the glide short.
  const [settled, setSettled] = useState(order)
  useEffect(() => {
    const t = setTimeout(() => {
      const had = document.activeElement as HTMLElement | null
      flushSync(() => setSettled(order))
      if (had?.isConnected && had !== document.activeElement) had.focus({ preventScroll: true })
    }, GLIDE + 40)
    return () => clearTimeout(t)
  }, [order])
  // No gliding while the page first takes its size.
  const [live, setLive] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLive(true), 300)
    return () => clearTimeout(t)
  }, [])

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
    const e = byId.get(opened!)
    const y = e && spot.current(e)
    if (y === undefined) return
    const left = v.left + sideRef.current + 16
    const go: ScrollToOptions = { behavior: smooth() }
    if (r.left < left || r.right > v.right - 16) go.left = el.scrollLeft + r.left - left
    const above = y - AXIS - 8
    const below = y + ROW + t.offsetHeight + 30 - v.height
    if (el.scrollTop > above || el.scrollTop < below) go.top = Math.min(above, below)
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
      const name = ctx.measureText(big ? e.name.toUpperCase() : e.name).width + (big ? e.name.length * 1.2 : 0)
      const status = statusOf(e)
      ctx.font = TAG_FONT
      const tag = status ? ctx.measureText(STATUS[status]).width + 18 : 0
      return [e.id, Math.ceil(name + tag) + INSET + 6 + PLUS]
    }))
  }, [events, fontTick])

  const lanes = useMemo(() => {
    const worldW = SPAN * ppm
    return order
      .map((id) => {
        const items = events.filter((e) => laneOf(e) === id).map((e) => {
          const x = (startOf(e) - FIRST) * ppm
          const bar = Math.max(6, (endOf(e) - startOf(e)) * ppm)
          const w = widths.get(e.id)!
          return { e, x, bar, w, shift: Math.min(0, worldW - 4 - x - w) }
        })
        const boxes = items.map((i) => ({ id: i.e.id, x0: i.x + i.shift, x1: Math.max(i.x + i.bar, i.x + i.shift + i.w) })).sort((a, b) => a.x0 - b.x0)
        return { id, items, ...pack(boxes, 8) }
      })
      .filter((l) => l.items.length)
  }, [events, ppm, widths, order])

  // Open lanes share the height that is left, and their rows stretch to fill it.
  const spread = lanes.filter((l) => !folded.includes(l.id))
  const titles = lanes.reduce((n, l) => n + (folded.includes(l.id) ? titleH(l.id, slim) : 0), 0)
  const heights = share(height - AXIS - titles, spread.map((l) => ({ need: l.count * ROW + PAD, events: l.items.length })))
  const rowOf = new Map(spread.map((l, i) => [l.id, (heights[i] - PAD) / l.count]))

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

  // Dragging a title moves its lane, and `y` is where its top edge is now.
  const [moving, setMoving] = useState<{ id: Lane; y: number } | null>(null)
  const held = useRef<{ id: Lane; y: number; at: number; top: number; from: number; going: boolean } | null>(null)
  const names = lanes.map((l) => l.id)
  const openLane = opened ? lanes.find((l) => !folded.includes(l.id) && l.items.some((i) => i.e.id === opened))?.id : undefined
  const sized = lanes.map((l) => {
    const i = spread.indexOf(l)
    return { id: l.id, height: i < 0 ? titleH(l.id, slim) : heights[i] + (l.id === openLane ? trayH : 0) }
  })
  const { tiles, total, to } = tile(sized, moving ?? undefined)
  const tileOf = new Map(tiles.map((t) => [t.id, t]))
  /** How far down its lane an event sits. */
  const topIn = (l: (typeof lanes)[number], id: string) => {
    const row = rowOf.get(l.id) ?? ROW
    const r = l.rows.get(id)!
    return r * row + (row - ROW) / 2 + (l.id === openLane && r > l.rows.get(opened!)! ? trayH : 0)
  }
  /** Where an event will be, from the top of the timeline, once everything has stopped moving. */
  const spot = useRef<(e: ComicEvent) => number | undefined>(() => undefined)
  spot.current = (e) => {
    const l = lanes.find((l) => l.id === laneOf(e))
    return l && l.rows.has(e.id) ? AXIS + tileOf.get(l.id)!.top + 6 + topIn(l, e.id) : undefined
  }
  const tall = useRef(total)
  const shrinks = total < tall.current
  useEffect(() => void (tall.current = total))
  const place = () => {
    const h = held.current!
    setMoving({ id: h.id, y: h.from + h.at - h.y + box.current!.scrollTop - h.top })
  }
  const grab = (ev: PointerEvent<HTMLElement>, id: Lane) => {
    // On a touch screen only the symbol moves the lane, so the rest of the bar still scrolls.
    if (ev.button || (ev.pointerType !== 'mouse' && !(ev.target as Element).closest('.mark'))) return
    held.current = { id, y: ev.clientY, at: ev.clientY, top: box.current!.scrollTop, from: tileOf.get(id)!.top, going: false }
  }
  const pull = (ev: PointerEvent<HTMLElement>) => {
    const h = held.current
    if (!h) return
    if (!ev.buttons) return letGo(false)
    h.at = ev.clientY
    if (!h.going) {
      if (Math.abs(h.at - h.y) < 5) return
      h.going = true
      ev.currentTarget.setPointerCapture(ev.pointerId)
    }
    place()
  }
  const letGo = (keep: boolean) => {
    const h = held.current
    if (h?.going) lift(h.id)
    if (h?.going && keep && moving) setSide((s) => ({ ...s, order: moveLane(s.order, h.id, names, to) }))
    setMoving(null)
    // The click that ends a drag comes after this, and must not collapse the lane.
    setTimeout(() => (held.current = null))
  }
  const nudge = (ev: KeyboardEvent, id: Lane) => {
    const step = ev.altKey ? { ArrowUp: -1, ArrowDown: 1 }[ev.key] : undefined
    const to = names.indexOf(id) + (step ?? 0)
    if (!step) return
    ev.preventDefault()
    if (to >= 0 && to < names.length) lift(id)
    if (to >= 0 && to < names.length) setSide((s) => ({ ...s, order: moveLane(s.order, id, names, to) }))
  }
  const isMoving = moving !== null
  useEffect(() => {
    if (!isMoving) return
    const t = setInterval(() => {
      const el = box.current!
      const v = el.getBoundingClientRect()
      const at = held.current?.at ?? 0
      const by = at < v.top + AXIS + 30 ? -10 : at > v.bottom - 30 ? 10 : 0
      const was = el.scrollTop
      if (by && held.current) el.scrollTop += by
      if (el.scrollTop !== was) place()
    }, 16)
    return () => clearInterval(t)
  }, [isMoving])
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
        aria-label={`Timeline of ${site.publisher} ${WORDS.many} by cover date, scrolls sideways`}
        onScroll={track}
        onPointerDown={(ev) => {
          if (ev.pointerType !== 'mouse' || ev.button || (ev.target as Element).closest('.tray, .lane h2')) return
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
        <div className="world" style={{ width: SPAN * ppm + SIDE, minHeight: '100%', '--side': `${SIDE}px` } as CSSProperties}>
          <div className="axis" style={{ height: AXIS }}>
            <div className="corner" style={{ width: SIDE }}>
              <button type="button" aria-expanded={!slim} title={slim ? 'Show lane names' : 'Hide lane names'} aria-label="Lane names" onClick={() => setSide((s) => ({ ...s, slim: !s.slim }))}>
                {!slim && WORDS.lanes}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={slim ? 'M2 2l5 5-5 5M7 2l5 5-5 5' : 'M12 2L7 7l5 5M7 2L2 7l5 5'} /></svg>
              </button>
            </div>
            {ticks.map((t) => <span key={t.m} className={t.year ? 'year' : 'month'} style={{ left: (t.m - FIRST) * ppm + SIDE }}>{t.text}</span>)}
          </div>
          <div className="lines" aria-hidden="true">
            {ticks.filter((t) => t.year).map((t) => <i key={t.m} style={{ left: (t.m - FIRST) * ppm + SIDE }} />)}
            <i className="today" style={{ left: (today - FIRST) * ppm + SIDE }} />
          </div>
          <div className={`lanes${live ? ' live' : ''}${moving ? ' sorting' : ''}${shrinks ? ' shrinks' : ''}`} style={{ height: total }}>
            <div className="bar" style={{ width: SIDE }} />
          {settled.map((id) => lanes.find((l) => l.id === id)).filter((l) => l !== undefined).map((l) => {
            const shut = folded.includes(l.id)
            const at = opened && !shut ? l.items.find((i) => i.e.id === opened) : undefined
            const row = rowOf.get(l.id) ?? ROW
            const { top, height } = tileOf.get(l.id)!
            return (
            <section
              key={l.id}
              data-lane={l.id}
              className={`lane${shut ? ' shut' : ''}${moving?.id === l.id ? ' moving' : ''}${lifted === l.id ? ' lifted' : ''}`}
              style={{ top, height }}
              aria-label={LANES[l.id]}
            >
              <h2
                style={{ width: SIDE }}
                onPointerDown={(ev) => grab(ev, l.id)}
                onPointerMove={pull}
                onPointerUp={() => letGo(true)}
                onPointerCancel={() => letGo(false)}
              >
                <button type="button" aria-expanded={!shut} aria-label={LANES[l.id]} title={`${shut ? 'Show' : 'Collapse'} ${LANES[l.id]}. Drag to move it, or press Alt with the up or down arrow.`} onKeyDown={(ev) => nudge(ev, l.id)} onClick={() => !held.current?.going && fold(l.id)}>
                  {(slim || !shut) && <Mark lane={l.id} size={shut ? 20 : 30} />}
                  {!slim && <span>{LANES[l.id]}</span>}
                  {!slim && <svg width="11" height="11" viewBox="0 0 11 11" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={shut ? 'M0 5.5h11M5.5 0v11' : 'M0 5.5h11'} /></svg>}
                </button>
              </h2>
              <div className="rows" inert={shut} style={{ width: SPAN * ppm, height: l.count * row + (at ? trayH : 0) }}>
                {l.items.map(({ e, x, bar, w, shift }) => {
                  const status = statusOf(e)
                  const label = <span className="label"><span>{e.name}</span>{status && <em className="tag">{STATUS[status]}</em>}</span>
                  const about = `${e.name}, ${dateLabel(e)}${status ? `, ${STATUS[status].toLowerCase()}` : ''}`
                  const left = x + shift
                  const full = Math.max(w, bar - shift)
                  return (
                  <Fragment key={e.id}>
                  <button
                    type="button"
                    data-id={e.id}
                    className={`event ${e.tier}${hits.has(e.id) ? '' : ' dim'}`}
                    aria-pressed={selected === e.id}
                    title={about}
                    aria-label={about}
                    style={{ left, top: topIn(l, e.id), width: full }}
                    onClick={() => onSelect(e.id)}
                  >
                    {label}
                    {/* The months it ran are filled in. The name is drawn again there, in the color that shows on the filling. */}
                    <i className={e.startBasis === 'year' || e.startBasis === 'none' || status === 'announced' ? 'loose' : ''} style={{ left: -shift, width: bar }} aria-hidden="true"><u style={{ left: shift, width: full - 2 }}>{label}</u></i>
                  </button>
                  <button
                    type="button"
                    className={`plus${hits.has(e.id) ? '' : ' dim'}${bar - shift >= full - 6 ? ` on ${e.tier}` : ''}${selected === e.id ? ' picked' : ''}`}
                    aria-expanded={at?.e === e}
                    aria-label={`Issues of ${e.name}`}
                    title={at?.e === e ? 'Hide issues' : 'Show issues'}
                    style={{ left: left + full - PLUS, top: topIn(l, e.id) }}
                    onClick={() => setOpened(at?.e === e ? null : e.id)}
                  >
                    <svg width="9" height="9" viewBox="0 0 9 9" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={at?.e === e ? 'M0 4.5h9' : 'M0 4.5h9M4.5 0v9'} /></svg>
                  </button>
                  {at?.e === e && (
                    <div ref={tray} className="tray" tabIndex={0} role="region" aria-label={`Issues of ${e.name}`} style={{ left: Math.max(0, Math.min(x, SPAN * ppm - trayW - 8)), top: topIn(l, e.id) + ROW, width: trayW }}>
                      <Issues event={e} />
                    </div>
                  )}
                  </Fragment>
                  )
                })}
              </div>
            </section>
            )
          })}
          </div>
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
            {(site.firstYear + i) % 10 === 0 && <span>{site.firstYear + i}</span>}
          </div>
        ))}
        <div ref={thumb} className="thumb" />
      </div>
    </div>
  )
}
