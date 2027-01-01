import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { site } from 'site'
import type { TimelineHandle } from './Across'
import { Issues } from './Issues'
import { Mark } from './Mark'
import { dateLabel, LANES, laneOf, STATUS, statusOf, UNIVERSES, WORDS, yearOf } from './timeline'
import type { ComicEvent } from './types'

interface Props {
  ref: Ref<TimelineHandle>
  events: ComicEvent[]
  selected: string | null
  onSelect(id: string): void
}

/** The phone timeline: years run down the page. */
export function Down({ ref, events, selected, onSelect }: Props) {
  const [opened, setOpened] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({
    zoomBy() {},
    showDecade: () => box.current!.scrollTo(0, 0),
    reveal: (e) => box.current!.querySelector(`[data-id="${e.id}"]`)?.scrollIntoView({ block: 'start' }),
  }), [])

  const years = new Map<number, ComicEvent[]>()
  for (const e of events) years.set(yearOf(e), [...(years.get(yearOf(e)) ?? []), e])

  return (
    <div ref={box} className="down" tabIndex={0} role="region" aria-label={`Timeline of ${site.publisher} ${WORDS.many} by cover date`}>
      {[...years].map(([y, list]) => (
        <section key={y}>
          <h2>{y}</h2>
          <ol>
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" data-id={e.id} className={`stop ${e.tier}`} aria-pressed={selected === e.id} onClick={() => onSelect(e.id)}>
                  <Mark lane={laneOf(e)} size={e.tier === 'company' ? 38 : 28} />
                  <strong>{e.name}</strong>
                  {statusOf(e) && <b className="tag">{STATUS[statusOf(e)!]}</b>}
                  <span>{dateLabel(e)}</span>
                  <span>{e.universe === 'main' ? LANES[laneOf(e)] : UNIVERSES[e.universe]}</span>
                </button>
                <button type="button" className="plus" aria-expanded={opened === e.id} aria-label={`Issues of ${e.name}`} onClick={() => setOpened(opened === e.id ? null : e.id)}>
                  <svg width="13" height="13" viewBox="0 0 13 13" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={opened === e.id ? 'M0 6.5h13' : 'M0 6.5h13M6.5 0v13'} /></svg>
                </button>
                {opened === e.id && <div className="tray"><Issues event={e} /></div>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
