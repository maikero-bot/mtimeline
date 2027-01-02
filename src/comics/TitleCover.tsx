import { useEffect, useState } from 'react'
import { creditOf } from '../Cover'
import type { Cover } from '../types'
import { coverOf } from './data'

/** The cover of a title's first issue. Nothing when there is none. */
export function TitleCover({ id }: { id: string }) {
  const [cover, setCover] = useState<Cover>()
  useEffect(() => {
    let here = true
    coverOf(id).then((c) => here && setCover(c), () => {})
    return () => { here = false }
  }, [id])
  return cover && (
    <figure className="first-cover">
      <img src={cover.image} alt={`Cover of ${cover.issue}`} onError={() => setCover(undefined)} />
      <figcaption><span>{cover.issue}. </span>Cover from <a href={cover.page}>{creditOf(cover)}</a>.</figcaption>
    </figure>
  )
}
