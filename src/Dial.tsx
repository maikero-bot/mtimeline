import { site } from 'site'
import { Mark } from './Mark'
import { endOf, events, laneOf, startOf } from './timeline'
import type { ComicEvent } from './types'

const C = 130
const at = (turn: number, r: number) => [C + r * Math.sin(turn * 2 * Math.PI), C - r * Math.cos(turn * 2 * Math.PI)]

/** On a page of titles the circle is the imprint's whole life, a tick a year, instead of the months of one year. */
const FROM = site.firstYear * 12
const YEARS = Math.ceil((Math.max(...events.map(endOf)) - FROM) / 12)

/** One event as a diagram: its lane at the centre, its months as an arc, its characters as numbered nodes. */
export function Dial({ event: e }: { event: ComicEvent }) {
  const ticks = site.titles ? YEARS : 12
  // Shares of the whole circle. A short run still gets an arc wide enough to see.
  const run = site.titles ? Math.max(0.02, (endOf(e) - startOf(e)) / 12 / YEARS) : Math.min(1, (endOf(e) - startOf(e)) / 12)
  const from = site.titles ? (startOf(e) - FROM) / 12 / YEARS : (startOf(e) % 12) / 12
  const gap = site.titles ? 0 : 0.006
  const [x0, y0] = at(from + gap, 66)
  const [x1, y1] = at(from + run - gap, 66)
  const n = e.characters.length
  return (
    <svg className="dial" viewBox="0 0 260 260" role="img" aria-label={site.titles ? `Diagram: when ${e.name} ran, in all the years since ${site.firstYear}` : `Diagram: the months ${e.name} ran, and its key characters by number`}>
      <circle cx={C} cy={C} r="125" className="faint" />
      <circle cx={C} cy={C} r="102" className="dots" />
      <circle cx={C} cy={C} r="66" />
      {Array.from({ length: ticks }, (_, i) => {
        const [a, b] = at(i / ticks, 59)
        const [c, d] = at(i / ticks, i ? 73 : 82)
        return <line key={i} x1={a} y1={b} x2={c} y2={d} />
      })}
      {run === 1 ? <circle cx={C} cy={C} r="66" className="run" /> : <path d={`M${x0} ${y0}A66 66 0 ${run > 0.5 ? 1 : 0} 1 ${x1} ${y1}`} className="run" />}
      {e.characters.map((name, i) => {
        // Offset by half a step so that no node sits on the January mark.
        const turn = (i + 0.5) / n
        const [x, y] = at(turn, 102)
        const [lx, ly] = at(turn, 40)
        return (
          <g key={name}>
            <line x1={lx} y1={ly} x2={x} y2={y} className="faint" />
            <circle cx={x} cy={y} r="14" className="node" />
            <text x={x} y={y + 5} textAnchor="middle">{i + 1}</text>
          </g>
        )
      })}
      <circle cx={C} cy={C} r="40" className="node" />
      <Mark lane={laneOf(e)} size={56} x={C - 28} y={C - 28} />
    </svg>
  )
}
