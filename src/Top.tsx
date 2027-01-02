import { useState } from 'react'
import { pagesFrom } from './pages'
import { appChooses, pickTheme, savedTheme, THEMES } from './themes'

/** What the header of every page starts with: its name, the switch between pages and the colors. */
export function Top({ heading, at, all = false, onSelf }: { heading: string; at: string; all?: boolean; onSelf?(): void }) {
  const [theme, setTheme] = useState(savedTheme)
  return (
    <>
      <h1>{heading}</h1>
      <nav className="pages" aria-label="Timelines">
        {pagesFrom(at, all).map((p) => (
          <a key={p.name} href={p.href} aria-current={p.current ? 'page' : undefined}
            onClick={p.href === '#' ? (ev) => { ev.preventDefault(); onSelf?.() } : undefined}>{p.name}</a>
        ))}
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
