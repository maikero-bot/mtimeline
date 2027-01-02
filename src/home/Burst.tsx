/** An even spread that looks uneven, and is the same on every visit. */
const odd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const COUNT = 96
const lines = Array.from({ length: COUNT }, (_, i) => {
  const a = ((i + odd(i) * 0.5) / COUNT) * 2 * Math.PI
  const from = 1.12 + odd(i + 200) * 0.3
  const size = i % 8 === 0 ? 'far' : i % 2 ? 'near' : 'mid'
  const reach = { far: 1500, mid: 260 + odd(i + 400) * 420, near: 60 + odd(i + 600) * 200 }[size]
  return { a, from, reach, size, red: i % 12 === 5, dot: size === 'mid' && i % 3 === 0 }
})

/** Lines that shoot away from the search box. They start on an oval around it, whose size app.css sets. */
export function Burst() {
  return (
    <svg className="burst" aria-hidden="true">
      {lines.map(({ a, from, reach, size, red, dot }, i) => (
        <g key={i} className={`${size} ${red ? 'red' : ''}`} style={{ transform: `translate(calc(var(--rx) * ${(Math.cos(a) * from).toFixed(3)}), calc(var(--ry) * ${(Math.sin(a) * from).toFixed(3)})) rotate(${a.toFixed(3)}rad)` }}>
          <line x2={reach.toFixed(0)} pathLength="1" />
          {dot && <circle cx={(reach + 5).toFixed(0)} r="4" />}
        </g>
      ))}
    </svg>
  )
}
