import { useEffect, useState } from 'react'
import { find, linkTo, plural, words, type Hit, type Kind } from './data'

const HEADS: Record<Kind, string> = { character: 'Characters', creator: 'Creators', title: 'Titles' }
const EACH = 6

/** What the search box finds among all comics. The events that match stay on the timeline below it. */
export function Find({ query, onPick }: { query: string; onPick(): void }) {
  const [hits, setHits] = useState<Hit[] | null>()
  const [more, setMore] = useState<Kind>()
  useEffect(() => {
    setMore(undefined)
    let here = true
    const t = setTimeout(() => find(query).then((h) => here && setHits(h), () => here && setHits(null)), 150)
    return () => { here = false; clearTimeout(t) }
  }, [query])
  if (!words(query).some((w) => w.length > 2) && !hits?.length) return <p className="none">Type at least three letters.</p>
  if (hits === undefined) return <p className="none">Searching</p>
  if (hits === null) return <p className="none">The search didn’t load. Try again in a moment.</p>
  if (!hits.length) return <p className="none">No character, creator or title has that name.</p>
  return (Object.keys(HEADS) as Kind[]).map((kind) => {
    const mine = hits.filter((h) => h[0] === kind)
    return mine.length > 0 && (
      <section key={kind}>
        <h3>{HEADS[kind]}</h3>
        <ul>
          {mine.slice(0, more === kind ? 60 : EACH).map(([, id, name, note, count, first, last]) => (
            <li key={id}><a href={linkTo(kind, id)} onClick={onPick}><b>{name}</b>{note && <i>{note}</i>}<span>{plural(count)}, {first === last ? first : `${first} to ${last}`}</span></a></li>
          ))}
        </ul>
        {mine.length > EACH && more !== kind && <button type="button" onClick={() => setMore(kind)}>Show {Math.min(mine.length, 60) - EACH} more</button>}
      </section>
    )
  })
}
