import { useEffect, useState } from 'react'
import { entity, type Entity } from '../comics/data'
import { nameOf } from './links'
import { empty, save, useMine } from './mine'
import { count } from './Overview'
import type { Pick } from './route'
import { add, booksOf, plain, type Story } from './story'

/** Comes from a comic or a title on a publisher's page: which storyline should it go into? */
export function Adding({ pick, book }: { pick: Pick; book?: number }) {
  const own = useMine()
  const [title, setTitle] = useState<Entity | null>()
  useEffect(() => {
    entity('title', String(pick.series), pick.of).then((e) => setTitle(e ?? null), () => setTitle(null))
  }, [])
  if (title === undefined) return <p className="empty">Loading</p>
  const one = title?.books.find((b) => b[0] === book)
  if (!title || (book && !one)) return <p className="empty">That comic isn’t here. <a href="#">See all storylines</a></p>
  const began = title.series[pick.series]?.[1] ?? 0
  const into = (s: Story) => {
    if (one) save(add(s, pick.series, [pick.of, title.name, began], [one]))
    else save(s)
    location.replace(`#edit-${s.id}${one ? '' : `+${pick.of}-${pick.series}`}`)
  }
  const name = one ? `${title.name} ${/^\d/.test(one[2]) ? '#' : ''}${plain(one[2])}`.trim() : title.name
  return (
    <div className="lines-page">
      <section>
        <div className="lines-head"><h2>Add to a storyline</h2><p>{name}, {nameOf(pick.of)}, {one ? one[3] : `from ${began}`}. Where should it go?</p></div>
        <ul className="choose">
          <li><button type="button" className="btn" onClick={() => into(empty())}>A new storyline</button></li>
          {own.map((s) => <li key={s.id}><button type="button" className="btn" onClick={() => into(s)}>{s.name || 'No name yet'} <small>{count(booksOf(s).length, 'issue')}</small></button></li>)}
        </ul>
      </section>
    </div>
  )
}
