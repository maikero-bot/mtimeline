import { useEffect, useState } from 'react'
import { useNarrow } from '../narrow'
import { Top } from '../Top'
import { Adding } from './Adding'
import { STORIES } from './iconic'
import { Maker } from './Maker'
import { useMine } from './mine'
import { Overview } from './Overview'
import { routeOf } from './route'
import { Shared } from './Shared'
import { StoryPage } from './StoryPage'

/** Acclaimed runs, and the ones that the reader put together. */
export function Storylines() {
  const [hash, setHash] = useState(location.hash)
  const own = useMine()
  const narrow = useNarrow()
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const route = routeOf(hash)
  const story = route.view === 'story' || route.view === 'edit' ? [...own, ...STORIES].find((s) => s.id === route.id) : undefined
  return (
    <div className="flex h-full flex-col">
      <header><Top heading="Iconic Storylines" at="storylines/" onSelf={() => { location.hash = '' }} /></header>
      <main className="relative flex min-h-0 flex-1">
        {route.view === 'add' ? <Adding key={hash} {...route} />
          : route.view === 'code' ? <Shared key={hash} code={route.code} />
          : route.view === 'edit' ? <Maker key={route.id} id={route.id} story={story} pick={route.pick} />
          : story ? <StoryPage key={story.id} story={story} list={narrow || (route.view === 'story' && route.list)} narrow={narrow} />
          : route.view === 'story' ? <p className="empty">That storyline isn’t here. Storylines you make stay on the computer and in the app or browser they were made in. <a href="#">See all storylines</a></p>
          : <Overview narrow={narrow} />}
      </main>
    </div>
  )
}
