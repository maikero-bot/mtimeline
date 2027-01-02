import { useEffect, useState } from 'react'
import { fromCode } from './code'
import { freshId, save } from './mine'
import { count } from './Overview'
import { booksOf, yearsOf, type Story } from './story'

/** A storyline that someone sent as a link or a code. */
export function Shared({ code }: { code: string }) {
  const [text, setText] = useState(code)
  const [story, setStory] = useState<Story | null>()
  useEffect(() => {
    let here = true
    if (!text.trim()) setStory(undefined)
    else fromCode(text).then((s) => here && setStory(s))
    return () => { here = false }
  }, [text])
  const keep = () => {
    const s = { ...story!, id: freshId() }
    save(s)
    location.replace(`#${s.id}`)
  }
  return (
    <div className="lines-page">
      <section>
        <div className="lines-head"><h2>Add from a code</h2><p>Paste the link or code that Share gave for a storyline.</p></div>
        <div className="code">
          <textarea rows={4} aria-label="Link or code" value={text} onChange={(ev) => setText(ev.target.value)} />
          {story && <p><b>{story.name || 'No name yet'}</b>, {count(booksOf(story).length, 'issue')}, {yearsOf(story)}. {story.summary}</p>}
          {story === null && <p role="alert">This isn’t a whole storyline code. Copy it again, from the first letter to the last.</p>}
          <button type="button" className="btn" disabled={!story} onClick={keep}>Add it to mine</button>
        </div>
      </section>
    </div>
  )
}
