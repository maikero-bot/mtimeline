import { useEffect, useState } from 'react'
import { BookPanelOf } from './BookPanelOf'
import type { Book } from '../comics/data'
import { openComic } from '../comics/reading'
import { hasReader } from '../reader'
import { toCode } from './code'
import { POLL } from './iconic'
import { freshId, mine, remove, save } from './mine'
import { count, CoverCredit, useCover } from './Overview'
import { booksOf, runsOf, seriesOf, when, yearsOf, type Story } from './story'
import { Thread } from './Thread'

/** One storyline: a thread through its series, or a list to read from top to bottom. */
export function StoryPage({ story: s, list, narrow }: { story: Story; list: boolean; narrow: boolean }) {
  const [open, setOpen] = useState<Book>()
  const [code, setCode] = useState<string>()
  const [sure, setSure] = useState(false)
  const cover = useCover(s)
  const own = mine().some((m) => m.id === s.id)
  const books = booksOf(s)
  const reader = hasReader()
  const read = (b: Book) => { const [, name, began] = s.series[b[1]]; openComic([name, began], b[2], b[3]) }
  const show = (b: Book) => { setOpen(b); read(b) }
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpen(undefined)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  const copy = () => {
    const c = { ...s, id: freshId(), name: `${s.name}, my version`, rank: undefined }
    save(c)
    location.hash = `edit-${c.id}`
  }
  return (
    <>
      <div className={`comics ${narrow ? 'scrolls' : ''}`}>
        <div className="about line-about">
          {cover && <figure><img src={cover.image} alt={`Cover of ${cover.issue}`} /><figcaption><CoverCredit cover={cover} /></figcaption></figure>}
          <div>
            <a href="#">All storylines</a>
            <h2>{s.name || 'No name yet'}</h2>
            {s.by && <p>{s.by}.</p>}
            {s.summary && <p className="summary">{s.summary}</p>}
            <p className="kind">{books.length ? `${count(books.length, 'issue')} in ${count(seriesOf(s).length, 'series', 'series')}, ${yearsOf(s)}.` : 'Nothing in it yet.'}{s.rank && <> Number {s.rank} in <a href={POLL.url}>{POLL.name}</a>.</>}</p>
            <div className="jump">
              {!narrow && <nav className="pages" aria-label="Show as">
                <a href={`#${s.id}`} aria-current={list ? undefined : 'page'}>Timeline</a>
                <a href={`#${s.id}-list`} aria-current={list ? 'page' : undefined}>Reading order</a>
              </nav>}
              {reader && books.length > 0 && <button type="button" className="btn" onClick={() => read(books[0])}>Read the first issue</button>}
              {own ? <a className="btn" href={`#edit-${s.id}`}>Edit</a> : <button type="button" className="btn" onClick={copy}>Make my own version</button>}
              {books.length > 0 && <button type="button" className="btn" aria-expanded={code !== undefined} onClick={() => (code === undefined ? toCode(s).then(setCode) : setCode(undefined))}>Share</button>}
              {own && (sure
                ? <><button type="button" className="btn" onClick={() => { remove(s.id); location.hash = '' }}>Yes, delete it</button><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button></>
                : <button type="button" className="btn" onClick={() => setSure(true)}>Delete</button>)}
            </div>
            {code !== undefined && <Code code={code} />}
          </div>
        </div>
        {!books.length ? <p className="empty">Choose Edit to link the first series.</p> : list ? <Order story={s} selected={open?.[0]} onOpen={show} /> : <Thread story={s} selected={open?.[0]} onOpen={show} />}
      </div>
      {open && <BookPanelOf book={open} from={s.series[open[1]]} onClose={() => setOpen(undefined)} />}
    </>
  )
}

/** Something to copy by hand where the browser won't do it. */
function Code({ code }: { code: string }) {
  const [done, setDone] = useState<boolean>()
  const link = `${location.origin}${location.pathname}#code-${code}`
  const copy = (ev: { currentTarget: HTMLElement }) => {
    const field = ev.currentTarget.parentElement!.querySelector('textarea')!
    field.select()
    Promise.resolve().then(() => navigator.clipboard.writeText(link)).then(() => setDone(true), () => setDone(document.execCommand('copy')))
  }
  return (
    <div className="code">
      <p>Open this link in a browser, or paste it under “Add from a code” in the app on another computer.</p>
      <textarea readOnly rows={2} aria-label="Link to this storyline" value={link} onFocus={(ev) => ev.currentTarget.select()} />
      <button type="button" className="btn" onClick={copy}>Copy</button>
      <span role="status">{done === undefined ? '' : done ? 'Copied.' : 'Select the text and copy it yourself.'}</span>
    </div>
  )
}

/** Chapter by chapter, one line whenever the series changes. */
function Order({ story: s, selected, onOpen }: { story: Story; selected?: number; onOpen(b: Book): void }) {
  return (
    <div className="works" tabIndex={0} role="region" aria-label="Reading order">
      {s.parts.filter((p) => p.books.length).map((p, i) => (
        <section key={i}>
          <div>
            <h3>{p.name || (s.parts.length > 1 ? `Part ${i + 1}` : 'In this order')}</h3>
            <p>{when(p.books[0])}{when(p.books[0]) !== when(p.books.at(-1)!) && ` to ${when(p.books.at(-1)!)}`}, {count(p.books.length, 'issue')}</p>
          </div>
          <ol className="links">
            {runsOf(p.books).map((run) => {
              const [, name] = s.series[run[0][1]]
              return (
                <li key={run[0][0]}>
                  <span>{name}</span>
                  <ol className="numbers">{run.map((b) => <li key={b[0]}><button type="button" aria-pressed={selected === b[0]} title={when(b)} aria-label={`${name} ${b[2]}, ${when(b)}`} onClick={() => onOpen(b)}>{b[2] || b[3]}</button></li>)}</ol>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
