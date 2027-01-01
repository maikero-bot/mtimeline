import { useImperativeHandle, useRef, type Ref } from 'react'
import type { TimelineHandle } from './Across'
import { Mark } from './Mark'
import { dateLabel, LANES, laneOf, UNIVERSES, yearOf } from './timeline'
import type { MarvelEvent } from './types'

interface Props {
  ref: Ref<TimelineHandle>
  events: MarvelEvent[]
  selected: string | null
  onSelect(id: string): void
}

/** The phone timeline: years run down the page. */
export function Down({ ref, events, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({
    zoomBy() {},
    showDecade: () => box.current!.scrollTo(0, 0),
    reveal: (e) => box.current!.querySelector(`[data-id="${e.id}"]`)?.scrollIntoView({ block: 'start' }),
  }), [])

  const years = new Map<number, MarvelEvent[]>()
  for (const e of events) years.set(yearOf(e), [...(years.get(yearOf(e)) ?? []), e])

  return (
    <div ref={box} className="down" tabIndex={0} role="region" aria-label="Timeline of Marvel events by cover date">
      {[...years].map(([y, list]) => (
        <section key={y}>
          <h2>{y}</h2>
          <ol>
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" data-id={e.id} className={`stop ${e.tier}`} aria-pressed={selected === e.id} onClick={() => onSelect(e.id)}>
                  <Mark lane={laneOf(e)} size={e.tier === 'company' ? 38 : 28} />
                  <strong>{e.name}</strong>
                  <span>{dateLabel(e)}</span>
                  <span>{e.universe === 'main' ? LANES[laneOf(e)] : UNIVERSES[e.universe]}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
