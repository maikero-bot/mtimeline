import { useEffect, useState } from 'react'
import { hasReader } from '../reader'
import { day } from './Comics'
import { openComic } from './reading'
import { authorLink, fromMetron, issue, linkTo, MONTHS, type Book as TBook, type Issue, type Series } from './data'

/** One comic: when it came out, who made it and who is in it. Every name leads to its own timeline. */
export function Book({ book: [id, sid, number, year, month], series, onClose }: { book: TBook; series?: Series; onClose(): void }) {
  const [about, setAbout] = useState<Issue | null>()
  useEffect(() => {
    issue(id).then((i) => setAbout(i ?? null), () => setAbout(null))
  }, [id])
  const [title, , imprint] = series ?? ['', 0]
  const name = `${title} ${/^\d/.test(number) ? '#' : ''}${number}`.trim()
  return (
    <aside className="detail" aria-label={`About ${name}`}>
      <div className="plate">
        <button type="button" className="btn square" onClick={onClose} aria-label="Close details">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2.5" /></svg>
        </button>
        <h2>{hasReader() ? <button type="button" className="open" onClick={() => openComic(series, number)}>{name}</button> : name}</h2>
        <p>{month ? `${MONTHS[month - 1]} ` : ''}{year}</p>
      </div>
      <div className="data">
        {hasReader() && <p className="mb-3"><button type="button" className="btn" onClick={() => openComic(series, number)}>Read this comic</button></p>}
        {imprint && <p className="kind">{imprint}</p>}
        {about?.names.map((n) => <p key={n} className="summary">{n}</p>)}
        {about?.sale && <p className="kind">On sale {/-\d\d-\d\d$/.test(about.sale) ? day(about.sale) : about.sale}</p>}
        {about === undefined && <p>Loading</p>}
        {about === null && <p>The details didn’t load. Close this and try again.</p>}
        {about && (
          <>
            <h3>Characters</h3>
            {about.cast.length ? <Names kind="character" list={about.cast} /> : <p>The database doesn’t list any for this comic.</p>}
            {about.credits.map(([part, who]) => <div key={part}><h3>{part}</h3><Names kind={part === 'Writer' ? 'author' : 'creator'} list={who} /></div>)}
          </>
        )}
        <p className="mt-4"><a href={linkTo('title', String(sid))}>Every issue of {title}</a></p>
        <p className="mt-3">{fromMetron(id) ? <>From <a href="https://metron.cloud/">Metron</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</> : <a href={`https://www.comics.org/issue/${id}/`}>This comic in the Grand Comics Database</a>}</p>
      </div>
    </aside>
  )
}

const Names = ({ kind, list }: { kind: 'character' | 'creator' | 'author'; list: [id: string, name: string][] }) => (
  <ul className="names">{list.map(([id, name]) => <li key={id || name}>{id ? <a href={kind === 'author' ? authorLink(id) : linkTo(kind, id)}>{name}</a> : name}</li>)}</ul>
)
