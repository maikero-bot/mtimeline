import { joinHits, personAt, PUBS } from '../authors/people'
import { useEffect, useState } from 'react'
import { site } from 'site'
import { Found } from '../Found'
import { keyAt } from '../pages'
import { find, linkTo, plural, words, type Hit, type Kind } from './data'

export const HEADS: Record<Kind, string> = { character: 'Characters', creator: 'Authors and artists', title: 'Titles' }
export const countOf = ([, , , , count, first, last]: Hit) => `${plural(count)}, ${first === last ? first : `${first} to ${last}`}`

const own = keyAt(site.at)
/** This publisher's characters and titles, and the people of every publisher. */
async function everywhere(query: string): Promise<[pub: string, hit: Hit][]> {
  const mine = (await find(query)).map((h): [string, Hit] => [own, h])
  const others = await Promise.all(PUBS.filter((p) => p !== own).map((p) => find(query, p).then((hits) => hits.filter((h) => h[0] === 'creator').map((h): [string, Hit] => [p, h]), () => [])))
  return [...mine, ...others.flat()]
}

/** What the search box finds among all comics. The events that match stay on the timeline below it. */
export function Find({ query, onPick }: { query: string; onPick(): void }) {
  const [hits, setHits] = useState<[pub: string, hit: Hit][] | null>()
  useEffect(() => {
    let here = true
    const t = setTimeout(() => everywhere(query).then((h) => here && setHits(h), () => here && setHits(null)), 150)
    return () => { here = false; clearTimeout(t) }
  }, [query])
  if (!words(query).some((w) => w.length > 2) && !hits?.length) return <p className="none">Type at least three letters.</p>
  if (hits === undefined) return <p className="none">Searching</p>
  if (hits === null) return <p className="none">The search didn’t load. Try again in a moment.</p>
  if (!hits.length) return <p className="none">No character, author or title has that name.</p>
  return <Found key={query} onPick={onPick} groups={(Object.keys(HEADS) as Kind[]).map((kind) => ({
    head: HEADS[kind],
    rows: kind === 'creator' ? joinHits(hits.filter(([, h]) => h[0] === kind), query).map((p) => ({ href: personAt(p.id), name: p.name, side: p.side })) : hits.filter(([, h]) => h[0] === kind).map(([, h]) => ({ href: linkTo(kind, h[1]), name: h[2], note: h[3], side: countOf(h) })),
  }))} />
}
