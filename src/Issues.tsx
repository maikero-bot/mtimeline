import { site } from 'site'
import { issuesOf, ROLES, type Role, type Run } from './issues'
import { hasReader, openInReader, wanted } from './reader'
import type { ComicEvent } from './types'

/** One series with its issue numbers. Inside a comic reader app each opens its comic. */
export function RunItem({ event: e, run: r }: { event: ComicEvent; run: Run }) {
  const links = hasReader()
  return (
    <li>
      {links ? <button type="button" className="open" onClick={() => openInReader(wanted(e, r))}>{r.series}</button> : <span>{r.series}</span>}
      {r.numbers.length > 0 && <ol className="numbers" aria-label={`${r.series} issues`}>{r.numbers.map((n) => (
        <li key={n}>{links ? <button type="button" aria-label={`${r.series} ${n}`} onClick={() => openInReader(wanted(e, { ...r, issue: n }))}>{n}</button> : n}</li>
      ))}</ol>}
    </li>
  )
}

/** Every issue known to connect to an event, by the part it plays. */
export function Issues({ event: e }: { event: ComicEvent }) {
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
              <h3>{site.titles ? 'Issues' : ROLES[role]}</h3>
              <ul>
                {mine.map((r) => (
                  <RunItem key={r.series} event={e} run={r} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <p className="note">
        {source ? <>{count} issues, from {source.name.startsWith('the ') && 'the '}<a href={source.url}>{source.name.replace(/^the /, '')}</a>. Some may be missing. {source.note}</>
          : site.titles ? (count ? e.format + '.' : 'Issue numbers aren’t known.')
          : runs.length ? 'Only the main issues or series are listed for this event so far. Issues before and after it, and tie-ins, are missing.'
          : 'No issues are listed for this event yet.'}
      </p>
    </>
  )
}
