import { expect, test } from 'vitest'
import { authorLink, byName, groupBooks, groupOf, letterOf, monthsOf, rank, routeOf, shardOf, stints, words, written, type Book, type Hit, type Title } from './data'

const hit = (name: string, count: number, note = ''): Hit => ['character', name, name, note, count, 1990, 2000]

test('a search word may start any word of a name, and every word must fit', () => {
  const list = [hit('Spider-Man', 900, 'Peter Parker'), hit('Spider-Man', 90, 'Miles Morales'), hit('Spider-Woman', 50)]
  expect(rank(list, words('spider mor')).map((h) => h[3])).toEqual(['Miles Morales'])
  expect(rank(list, words('Spider-M'))).toHaveLength(2)
})
test('an exact name comes before a more common longer one', () => {
  expect(rank([hit('Robin Hood', 500), hit('Robin', 20)], words('robin'))[0][2]).toBe('Robin')
})
test('accents and apostrophes do not matter', () => {
  expect(words("Ra's al Ghūl")).toEqual(['ras', 'al', 'ghul'])
  expect(shardOf('x')).toBe('x')
})
test('ids share files in groups of 64', () => {
  expect([groupOf('63'), groupOf('64'), groupOf('t3fa')]).toEqual(['0', '1', 't3f'])
})
test('months keep their order, and unknown ones close the year', () => {
  const months = Array(13).fill(0)
  months[0] = 2
  months[12] = 1
  expect(monthsOf({ asOf: '', years: { 1991: { months, cast: 0 } } }).map((g) => g.key)).toEqual(['1991-1', '1991-0'])
})
test('a short list is grouped by year, a dense one by month', () => {
  const books = (n: number, month: number) => Array.from({ length: n }, (_, i): Book => [i, 1, String(i), 1991, month])
  expect(groupBooks([...books(1, 3), ...books(1, 2)])).toMatchObject([{ key: '1991', count: 2 }])
  expect(groupBooks([...books(9, 3), ...books(9, 2)]).map((g) => g.key)).toEqual(['1991-2', '1991-3'])
})
test('comics have addresses of their own, others are events', () => {
  expect(routeOf('#all-1991-04')).toEqual({ view: 'all', at: '1991-04' })
  expect(routeOf('#character-t3fa0123456')).toEqual({ view: 'character', id: 't3fa0123456' })
  expect(routeOf('#civil-war-2006')).toBeNull()
  expect(routeOf('#title-page')).toBeNull()
})
test('titles go from A to Z without their article, with every run of a name together', () => {
  const title = (id: number, name: string, year: number): Title => [id, name, year, 1, year + 1, 1, 12, 'ongoing', '']
  const list = [title(1, 'X-Men', 1991), title(2, 'The Avengers', 1998), title(3, 'Avengers', 1963), title(4, '2099 Unlimited', 1993), title(5, 'A-Force', 2015)]
  expect(byName(list).map((runs) => runs.map((t) => t[0]))).toEqual([[4], [5], [3, 2], [1]])
  expect(['The Avengers', '2099 Unlimited', 'A-Force'].map(letterOf)).toEqual(['A', '#', 'A'])
  expect(routeOf('#date-1991')).toEqual({ view: 'date', at: '1991' })
  expect(routeOf('#date-1991-04')).toEqual({ view: 'date', at: '1991-04' })
  expect(routeOf('#date-1991-13')).toBeNull()
  expect(routeOf('#az')).toEqual({ view: 'az' })
})
test('authors have a timeline and a list, which can start at a title', () => {
  expect(routeOf('#authors')).toEqual({ view: 'authors' })
  expect(routeOf(authorLink('2215'))).toEqual({ view: 'author', id: '2215', list: false })
  expect(routeOf(authorLink('2215', true, 77))).toEqual({ view: 'author', id: '2215', list: true, at: 77 })
  expect(routeOf('#author-t3fa0123456')).toMatchObject({ id: 't3fa0123456' })
  expect(routeOf('#author-x')).toBeNull()
})
test('only what someone wrote counts, and reprints only when asked for', () => {
  const book = (id: number, parts: string): Book => [id, 1, '', 1980, 1, parts]
  const books = [book(1, 'Writer, Penciler'), book(2, 'Penciler'), book(3, 'Writer (reprint), Editor')]
  expect(written(books, false).map((b) => b[0])).toEqual([1])
  expect(written(books, true).map((b) => b[0])).toEqual([1, 3])
})
test('an author who comes back to a title years later gets a second bar', () => {
  const book = (id: number, year: number, month: number): Book => [id, 1, '', year, month, 'Writer']
  const bars = stints([book(1, 1975, 8), book(2, 1977, 8), book(3, 1991, 2)], { 1: ['X-Men', 1963] })
  expect(bars.map((t) => [t[2], t[4], t[6]])).toEqual([[1975, 1977, 2], [1991, 1991, 1]])
})
