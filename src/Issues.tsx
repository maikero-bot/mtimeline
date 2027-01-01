import { issuesOf, ROLES, type Role } from './issues'
import { hasReader, openInReader, wanted } from './reader'
import type { MarvelEvent } from './types'

/** Every issue known to connect to an event, by the part it plays. */
export function Issues({ event: e }: { event: MarvelEvent }) {
  const { runs, source, count } = issuesOf(e)
  const links = hasReader()
  return (
    <>
      {links && <button type="button" className="open title" onClick={() => openInReader(wanted(e))}>{e.name}</button>}
      <div className="roles">
        {(Object.keys(ROLES) as Role[]).map((role) => {
          const mine = runs.filter((r) => r.role === role)
          return mine.length > 0 && (
            <section key={role} className={role}>
              <h3>{ROLES[role]}</h3>
              <ul>
                {mine.map((r) => (
                  <li key={r.series}>
                    {links ? <button type="button" className="open" onClick={() => openInReader(wanted(e, r))}>{r.series}</button> : <span>{r.series}</span>}
                    {r.numbers.length > 0 && <ol aria-label={`${r.series} issues`}>{r.numbers.map((n) => (
                      <li key={n}>{links ? <button type="button" aria-label={`${r.series} ${n}`} onClick={() => openInReader(wanted(e, { ...r, issue: n }))}>{n}</button> : n}</li>
                    ))}</ol>}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <p className="note">
        {source ? <>{count} issues, from the <a href={source}>Marvel Database wiki</a>. Some may be missing. Where the wiki doesn’t say what part an issue plays, it’s placed by cover month.</>
          : runs.length ? 'Only the main issues or series are listed for this event so far. Issues before and after it, and tie-ins, are missing.'
          : 'No issues are listed for this event yet.'}
      </p>
    </>
  )
}
