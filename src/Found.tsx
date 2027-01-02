import { useState } from 'react'

export interface Row { href: string; name: string; note?: string; side: string }
export interface Group { head: string; rows: Row[] }
const EACH = 6
const MOST = 60

/** Search results under headings, each with a button for the rest. */
export function Found({ groups, onPick }: { groups: Group[]; onPick?(): void }) {
  const [more, setMore] = useState<string>()
  return groups.filter((g) => g.rows.length).map(({ head, rows }) => (
    <section key={head}>
      <h3>{head}</h3>
      <ul>
        {rows.slice(0, more === head ? MOST : EACH).map((r) => (
          <li key={r.href}><a href={r.href} onClick={onPick}><b>{r.name}</b>{r.note && <i>{r.note}</i>}<span>{r.side}</span></a></li>
        ))}
      </ul>
      {rows.length > EACH && more !== head && <button type="button" onClick={() => setMore(head)}>Show {Math.min(rows.length, MOST) - EACH} more</button>}
    </section>
  ))
}
