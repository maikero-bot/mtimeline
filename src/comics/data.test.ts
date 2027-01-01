import { expect, test } from 'vitest'
import { groupBooks, groupOf, monthsOf, rank, routeOf, shardOf, words, type Book, type Hit } from './data'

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
