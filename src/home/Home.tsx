import { useEffect, useRef, useState } from 'react'
import { words } from '../comics/data'
import { Found } from '../Found'
import { PUBLISHERS } from '../pages'
import { Top } from '../Top'
import { Burst } from './Burst'
import { search } from './search'

type Result = Awaited<ReturnType<typeof search>>

/** One search box for everything on the site. */
export function Home() {
  // The browser keeps this with the page, so going back from a result brings the search back too.
  const [query, setQuery] = useState<string>(() => history.state?.q ?? '')
  const [result, setResult] = useState<Result & { query: string }>()
  const list = useRef<HTMLDivElement>(null)
  const long = words(query).some((w) => w.length > 2)
  useEffect(() => {
    if (!long) return setResult(undefined)
    let here = true
    const t = setTimeout(() => search(query).then((r) => here && setResult({ ...r, query })), 150)
    return () => { here = false; clearTimeout(t) }
  }, [query, long])
  const ask = (q: string) => {
    setQuery(q)
    history.replaceState({ q }, '')
  }
  return (
    <div className="flex h-full flex-col">
      <header><Top heading="Comics timeline" at="" onSelf={() => ask('')} /></header>
      <main className={`home ${query.trim() ? 'asked' : ''}`}>
        <div className="hub">
          <Burst />
          <form role="search" onSubmit={(ev) => { ev.preventDefault(); if (result?.query === query) list.current?.querySelector<HTMLElement>('a')?.click() }}>
            <label htmlFor="q" className="sr-only">Search everything: character, author, title or event</label>
            <input id="q" type="search" placeholder="Character, author, title or event" autoComplete="off" autoFocus={matchMedia('(hover: hover)').matches} value={query} onChange={(ev) => ask(ev.target.value)} />
          </form>
          {query.trim() && (
            <div ref={list} className="found" aria-live="polite">
              {!long ? <p className="none">Type at least three letters.</p> : !result ? <p className="none">Searching</p> : <>
                {result.missing.length > 0 && <p className="none">The {result.missing.join(' and ')} comics didn’t load. Try again in a moment.</p>}
                {!result.groups.length && !result.missing.length && <p className="none">Nothing has that name.</p>}
                <Found key={result.query} groups={result.groups} />
              </>}
            </div>
          )}
        </div>
      </main>
      <footer>
        <span>Every comic by {PUBLISHERS.slice(0, -1).map((p) => p.name).join(', ')} and {PUBLISHERS.at(-1)!.name}, and Marvel’s and DC’s events. Unofficial fan project.</span>
        <span>Data from the <a href="https://www.comics.org/">Grand Comics Database™</a> and <a href="https://metron.cloud/">Metron</a>, both under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</span>
      </footer>
    </div>
  )
}
