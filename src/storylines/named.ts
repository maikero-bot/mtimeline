import { words } from '../comics/data'
import { STORIES } from './iconic'
import { booksOf, yearsOf } from './story'

/** The Iconic Storylines as the front page finds them: by name, maker, chapter and series. */
export const NAMED = STORIES.map((s) => ({
  id: s.id,
  name: s.name,
  side: `${booksOf(s).length} issues, ${yearsOf(s)}`,
  words: words([s.name, s.by, ...s.parts.map((p) => p.name), ...Object.values(s.series).map((x) => x[1])].join(' ')),
}))
