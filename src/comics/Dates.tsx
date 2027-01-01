import { useEffect, useMemo } from 'react'
import { filed, MONTHS, plural, type Book, type Group, type Series, type Shelf } from './data'
import { Years } from './Flow'

const goTo = (year: number, month?: number) => { location.hash = `date-${year}${month === undefined ? '' : `-${String(month).padStart(2, '0')}`}` }
const nameOf = (month: number) => (month ? MONTHS[month - 1] : 'Month not known')

/** Everything from one year, or from one month of it. */
export function Dates({ year, month, months, shelf, fetchYears, range, selected, onOpen }: {
  year: number
  /** 0 for the comics whose month isn't known. */
  month?: number
  months: Group[]
  shelf?: Shelf
  fetchYears(years: number[]): void
  range: [number, number]
  selected?: number
  onOpen(b: Book): void
}) {
  useEffect(() => fetchYears([year]), [year, fetchYears])
  const years = useMemo(() => [...new Set(months.map((g) => g.year))], [months])
  const ofYear = months.filter((g) => g.year === year)
  const shown = ofYear.filter((g) => month === undefined || g.month === month)
  const lists = useMemo(() => {
    const by = new Map<number, Book[]>()
    const name = (b: Book) => filed((shelf?.series[b[1]] as Series | undefined)?.[0] ?? '')
    for (const b of shelf?.books ?? []) by.get(b[4])?.push(b) ?? by.set(b[4], [b])
    const order = new Intl.Collator('en', { numeric: true }).compare
    for (const [m, list] of by) by.set(m, list.map((b) => ({ b, as: name(b) })).sort((x, y) => order(x.as, y.as) || order(x.b[2], y.b[2])).map(({ b }) => b))
    return by
  }, [shelf])
  const total = shown.reduce((n, g) => n + g.count, 0)
  const before = years.filter((y) => y < year).at(-1)
  const after = years.find((y) => y > year)
  return (
    <div className="flow">
      <div className="dates">
        <button type="button" className="btn square" disabled={!before} onClick={() => goTo(before!)} aria-label="Year before">←</button>
        <select className="btn" aria-label="Year" value={year} onChange={(ev) => goTo(Number(ev.target.value))}>{!years.includes(year) && <option>{year}</option>}{years.map((y) => <option key={y}>{y}</option>)}</select>
        <button type="button" className="btn square" disabled={!after} onClick={() => goTo(after!)} aria-label="Year after">→</button>
        <div className="chips" role="group" aria-label="Month">
          <button type="button" className="btn" aria-pressed={month === undefined} onClick={() => goTo(year)}>Whole year</button>
          {MONTHS.map((m, i) => <button type="button" className="btn" key={m} disabled={!ofYear.some((g) => g.month === i + 1)} aria-pressed={month === i + 1} aria-label={m} onClick={() => goTo(year, i + 1)}>{m.slice(0, 3)}</button>)}
          {ofYear.some((g) => g.month === 0) && <button type="button" className="btn" aria-pressed={month === 0} onClick={() => goTo(year, 0)}>Month not known</button>}
        </div>
        <span role="status">{plural(total)}</span>
      </div>
      <div className="day-list" key={`${year}-${month}`} tabIndex={0} role="region" aria-label={`Comics of ${month ? `${nameOf(month)} ` : ''}${year}`}>
        {!shown.length ? <p className="empty">No comics are listed for this date. Pick another month or year.</p>
          : !shelf ? <p className="empty">Loading</p>
            : shown.map((g) => (
              <section key={g.key}>
                <h3>{nameOf(g.month!)} <small>{g.count}</small></h3>
                <ol>
                  {lists.get(g.month!)?.map((b) => (
                    <li key={b[0]}><button type="button" aria-pressed={selected === b[0]} onClick={() => onOpen(b)}><span>{shelf.series[b[1]]?.[0]}</span>{b[2] && <b>{b[2]}</b>}</button></li>
                  ))}
                </ol>
              </section>
            ))}
      </div>
      <Years groups={months} range={range} now={year} go={goTo} />
    </div>
  )
}
