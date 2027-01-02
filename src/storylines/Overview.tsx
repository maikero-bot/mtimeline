import { useEffect, useState } from 'react'
import { creditOf } from '../Cover'
import { coverOf } from '../comics/data'
import type { Cover } from '../types'
import { COVERS, POLL, STORIES } from './iconic'
import { empty, remove, save, stored, useMine } from './mine'
import { booksOf, seriesOf, spanOf, stretches, yearsOf, type Story } from './story'

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** The cover chosen for a story, or that of the first series it gets to. */
export function useCover(s: Story): Cover | undefined {
  const [cover, setCover] = useState<Cover>()
  const fixed = COVERS[s.id]
  const first = fixed ? undefined : seriesOf(s)[0]
  const of = first ? s.series[first][0] : undefined
  useEffect(() => {
    setCover(undefined)
    if (!first) return
    let here = true
    coverOf(String(first), of).then((c) => here && setCover(c), () => {})
    return () => { here = false }
  }, [first, of])
  return fixed ?? cover
}

/** Every storyline on one scale of years, with a line for each of its series. */
export function Overview({ narrow }: { narrow: boolean }) {
  const own = useMine()
  // One that was started and left without anything in it goes away.
  useEffect(() => { for (const s of own) if (!s.name && !s.by && !s.summary && !booksOf(s).length) remove(s.id) }, [])
  const spans = [...own, ...STORIES].filter((s) => booksOf(s).length).map(spanOf)
  const from = Math.min(...spans.map((s) => s[0]))
  const to = Math.max(...spans.map((s) => s[1])) + 1
  const step = (to - from) / (narrow ? 4 : 10) > 5 ? 10 : 5
  const years = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((y) => y % step === 0)
  const rows = (list: Story[]) => <ul>{[...list].sort((a, b) => spanOf(a)[0] - spanOf(b)[0]).map((s) => <li key={s.id}><Row story={s} from={from} to={to} years={years} /></li>)}</ul>
  const make = () => {
    const s = empty()
    save(s)
    location.hash = `edit-${s.id}`
  }
  return (
    <div className="lines-page" tabIndex={0} role="region" aria-label="Storylines">
      <section>
        <div className="lines-head">
          <h2>Yours</h2>
          <p>{own.length ? stored ? 'Saved on this computer.' : 'This browser doesn’t keep them. Copy the code of each one before you close the page.' : 'Link series and issues into a storyline of your own, in any order, across publishers.'}</p>
          <button type="button" className="btn" onClick={make}>Make a storyline</button>
          <a href="#code-">Add from a code</a>
        </div>
        {own.length > 0 && rows(own)}
      </section>
      <section>
        <div className="lines-head">
          <h2>Acclaimed runs</h2>
          <p>{STORIES.length} of the best, {STORIES.filter((s) => s.rank).length} of them from <a href={POLL.url}>{POLL.name}</a>.</p>
        </div>
        {!narrow && <div className="line-scale" aria-hidden="true"><div className="track">{years.map((y) => <span key={y} style={{ left: `${((y - from) / (to - from)) * 100}%` }}>{y}</span>)}</div></div>}
        {rows(STORIES)}
      </section>
      <p className="source">Placed by cover date. Issues from the <a href="https://www.comics.org/">Grand Comics Database™</a> and <a href="https://metron.cloud/">Metron</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Covers from <a href="https://comicvine.gamespot.com/">Comic Vine</a> and Metron. Unofficial fan project.</p>
    </div>
  )
}

function Row({ story: s, from, to, years }: { story: Story; from: number; to: number; years: number[] }) {
  const cover = useCover(s)
  const at = (t: number) => `${((t - from) / (to - from)) * 100}%`
  const lines = stretches(s)
  const n = booksOf(s).length
  return (
    <a className="line-row" href={`#${s.id}`}>
      <span className="thumb">{cover && <img src={cover.image} alt="" loading="lazy" />}</span>
      <span className="who"><b>{s.name || 'No name yet'}</b>{s.by && <span>{s.by}</span>}</span>
      <span className="when">{n ? <><span>{yearsOf(s)}</span> <span>{count(n, 'issue')}</span></> : 'Nothing in it yet'}</span>
      <span className="track" aria-hidden="true">
        {years.map((y) => <u key={y} style={{ left: at(y) }} />)}
        {lines.map((list, i) => list.map((x) => <i key={`${i} ${x.from}`} style={{ left: at(x.from), width: `${((x.to - x.from) / (to - from)) * 100}%`, top: `${8 + (84 / lines.length) * i}%`, height: `calc(${84 / lines.length}% - 2px)` }} />))}
      </span>
    </a>
  )
}

export const CoverCredit = ({ cover }: { cover: Cover }) => <>{cover.issue}. Cover from <a href={cover.page}>{creditOf(cover)}</a>.</>
