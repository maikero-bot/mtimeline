export type Route =
  | { view: 'all' }
  | { view: 'story'; id: string; list: boolean }
  | { view: 'edit'; id: string; pick?: Pick }
  | { view: 'add'; pick: Pick; book?: number }
  | { view: 'code'; code: string }
/** A series to start with in the maker. */
export interface Pick { of: string; series: number }

export function routeOf(hash: string): Route {
  const edit = hash.match(/^#edit-(my-\d+)(?:\+([a-z]+)-(\d+))?$/)
  if (edit) return { view: 'edit', id: edit[1], ...(edit[2] && { pick: { of: edit[2], series: Number(edit[3]) } }) }
  const add = hash.match(/^#add-([a-z]+)-(\d+)(?:-(\d+))?$/)
  if (add) return { view: 'add', pick: { of: add[1], series: Number(add[2]) }, ...(add[3] && { book: Number(add[3]) }) }
  if (hash.startsWith('#code-')) return { view: 'code', code: hash.slice(6) }
  const story = hash.match(/^#([a-z][\w-]*?)(-list)?$/)
  return story ? { view: 'story', id: story[1], list: !!story[2] } : { view: 'all' }
}
