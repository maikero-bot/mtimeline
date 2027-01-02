import { useId, useRef, useState } from 'react'
import { pagesFrom } from './pages'
import { appChooses, pickTheme, savedTheme, THEMES } from './themes'

type Page = ReturnType<typeof pagesFrom>[number]

/** The publishers that have no room of their own in the switch. Its button has the name of the one that is open. */
function More({ pages }: { pages: Page[] }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const open = pages.find((p) => p.current)
  // The list is above everything else on the page, so it isn't cut off where the switch scrolls sideways on a phone.
  const place = () => {
    const { left, bottom } = button.current!.getBoundingClientRect()
    list.current!.style.left = `${Math.max(8, Math.min(left - 16, innerWidth - 198))}px`
    list.current!.style.top = `${bottom}px`
  }
  return (
    <>
      <button ref={button} type="button" popoverTarget={id} aria-current={open ? 'page' : undefined} aria-label={open ? `${open.name}, more publishers` : undefined} onClick={place}>
        {open?.name ?? 'More publishers'}<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <div ref={list} id={id} popover="auto" className="more-pages">
        {pages.map((p) => <a key={p.name} href={p.href} aria-current={p.current ? 'page' : undefined} onClick={() => list.current!.hidePopover()}>{p.name}</a>)}
      </div>
    </>
  )
}

/** What the header of every page starts with: its name, the switch between pages and the colors. */
export function Top({ heading, at, all = false, onSelf }: { heading: string; at: string; all?: boolean; onSelf?(): void }) {
  const [theme, setTheme] = useState(savedTheme)
  const pages = pagesFrom(at, all)
  const before = pages.slice(0, pages.findIndex((p) => p.more))
  const link = (p: Page) => (
    <a key={p.name} href={p.href} aria-current={p.current ? 'page' : undefined}
      onClick={p.href === '#' ? (ev) => { ev.preventDefault(); onSelf?.() } : undefined}>{p.name}</a>
  )
  return (
    <>
      <h1>{heading}</h1>
      <nav className="pages" aria-label="Timelines">
        {before.map(link)}
        <More pages={pages.filter((p) => p.more)} />
        {pages.slice(before.length).filter((p) => !p.more).map(link)}
      </nav>
      {!appChooses() && (
        <select className="btn theme" aria-label="Colors" value={theme} onChange={(ev) => { setTheme(ev.target.value); pickTheme(ev.target.value) }}>
          <option value="">Black, white and red</option>
          {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}
    </>
  )
}
