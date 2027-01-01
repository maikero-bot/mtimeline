import { hasReader, openInReader } from '../reader'
import type { Series } from './data'

/** Inside the reader app, asks it for a comic or a whole series. Anywhere else this does nothing. */
export function openComic(series: Series | undefined, issue?: string) {
  if (!series || !hasReader()) return
  const [title, began] = series
  openInReader({ title, ...(issue && { issue }), ...(began && { year: began }), role: 'tie-in' })
}
