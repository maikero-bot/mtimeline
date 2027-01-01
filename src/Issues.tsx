import { issuesOf, ROLES, type Role } from './issues'
import type { MarvelEvent } from './types'

/** Every issue known to connect to an event, by the part it plays. */
export function Issues({ event: e }: { event: MarvelEvent }) {
  const { runs, source, count } = issuesOf(e)
  return (
    <>
      <div className="roles">
        {(Object.keys(ROLES) as Role[]).map((role) => {
          const mine = runs.filter((r) => r.role === role)
          return mine.length > 0 && (
            <section key={role} className={role}>
              <h3>{ROLES[role]}</h3>
              <ul>
                {mine.map((r) => (
                  <li key={r.series}>
                    <span>{r.series}</span>
                    {r.numbers.length > 0 && <ol aria-label={`${r.series} issues`}>{r.numbers.map((n) => <li key={n}>{n}</li>)}</ol>}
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
