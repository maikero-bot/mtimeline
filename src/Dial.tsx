import { Mark } from './Mark'
import { endOf, laneOf, startOf } from './timeline'
import type { MarvelEvent } from './types'

const C = 130
const at = (turn: number, r: number) => [C + r * Math.sin(turn * 2 * Math.PI), C - r * Math.cos(turn * 2 * Math.PI)]

/** One event as a diagram: its lane at the centre, its months as an arc, its characters as numbered nodes. */
export function Dial({ event: e }: { event: MarvelEvent }) {
  const months = Math.min(12, endOf(e) - startOf(e))
  const from = (startOf(e) % 12) / 12
  const gap = 0.006
  const [x0, y0] = at(from + gap, 66)
  const [x1, y1] = at(from + months / 12 - gap, 66)
  const n = e.characters.length
  return (
    <svg className="dial" viewBox="0 0 260 260" role="img" aria-label={`Diagram: the months ${e.name} ran, and its key characters by number`}>
      <circle cx={C} cy={C} r="125" className="faint" />
      <circle cx={C} cy={C} r="102" className="dots" />
      <circle cx={C} cy={C} r="66" />
      {Array.from({ length: 12 }, (_, i) => {
        const [a, b] = at(i / 12, 59)
        const [c, d] = at(i / 12, i ? 73 : 82)
        return <line key={i} x1={a} y1={b} x2={c} y2={d} />
      })}
      {months === 12 ? <circle cx={C} cy={C} r="66" className="run" /> : <path d={`M${x0} ${y0}A66 66 0 ${months > 6 ? 1 : 0} 1 ${x1} ${y1}`} className="run" />}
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
