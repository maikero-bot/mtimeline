import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { byName, letterOf, monthAt, plural, type Title } from './data'

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const ROW = { wide: 30, name: 30, run: 40 }

/** Every title from A to Z. A name that started over has a line for each run, on one scale of years that goes from now back to the first. */
export function Alphabet({ list, narrow, range, onOpen }: { list: Title[]; narrow: boolean; range: [number, number]; onOpen(t: Title): void }) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ y: 0, h: 0 })
  const { rows, height, starts } = useMemo(() => {
    const rows: { top: number; name?: string; run?: Title; last?: boolean }[] = []
    const starts = new Map<string, number>()
    let top = 0
    for (const runs of byName(list)) {
      const name = runs[0][1]
      const letter = letterOf(name)
      if (!starts.has(letter)) starts.set(letter, top)
      if (narrow) { rows.push({ top, name }); top += ROW.name }
      runs.forEach((run, i) => {
        rows.push({ top, run, name: narrow || i ? undefined : name, last: i === runs.length - 1 })
        top += narrow ? ROW.run : ROW.wide
      })
    }
    return { rows, height: top, starts }
  }, [list, narrow])
  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setView({ y: el.scrollTop, h: el.clientHeight })
    read()
    el.addEventListener('scroll', read, { passive: true })
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => { el.removeEventListener('scroll', read); sized.disconnect() }
  }, [])

  const now = [...starts].filter(([, top]) => top <= view.y + 2).at(-1)?.[0]
  const from = range[0]
  const span = range[1] + 1 - from
  const share = (n: number) => `${(n / span) * 100}%`
  // The newest year is on the left.
  const at = (y: number) => share(from + span - y)
  const decades = Array.from({ length: span }, (_, i) => from + i).filter((y) => y % (narrow ? 20 : 10) === 0)
  return (
    <div className="flow">
      <nav className="letters" aria-label="Go to a letter">
        {LETTERS.map((l) => <button type="button" key={l} disabled={!starts.has(l)} aria-current={l === now ? 'true' : undefined} aria-label={l === '#' ? 'Numbers and signs' : l} onClick={() => box.current!.scrollTo({ top: starts.get(l) })}>{l}</button>)}
      </nav>
      <div className={`az ${narrow ? 'narrow' : ''}`} ref={box} tabIndex={0} role="region" aria-label="Titles from A to Z">
        <div className="az-head" aria-hidden="true"><div className="track">{decades.map((y) => <span key={y} style={{ left: at(y) }}>{y}</span>)}</div></div>
        <div style={{ position: 'relative', height: height + 40 }}>
          {rows.filter((r) => r.top > view.y - 300 && r.top < view.y + view.h + 300).map(({ top, name, run, last }) => !run
            ? <h3 key={`n${top}`} style={{ top, height: ROW.name }}>{name}</h3>
            : (
              <button type="button" key={run[0]} className={`az-run ${last ? 'last' : ''}`} style={{ top, height: narrow ? ROW.run : ROW.wide }} onClick={() => onOpen(run)} aria-label={`${run[1]}, ${years(run)}, ${plural(run[6])}`}>
                {!narrow && <strong title={name}>{name}</strong>}
                <span className="when">{years(run)}</span>
                <span className="many">{plural(run[6])}</span>
                <span className="track">{decades.map((y) => <u key={y} style={{ left: at(y) }} />)}<i style={{ left: at(endOf(run)), width: share(endOf(run) - monthAt(run[2], run[3])) }} /></span>
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}
const endOf = (t: Title) => monthAt(t[4], t[5] || 12) + 1 / 12
const years = (t: Title) => (t[2] === t[4] ? String(t[2]) : `${t[2]} to ${t[4]}`)
