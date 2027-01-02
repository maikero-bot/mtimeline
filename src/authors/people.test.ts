import { expect, test } from 'vitest'
import type { Book, Entity, Hit, Writer } from '../comics/data'
import { join, joinHits, joinWriters } from './people'

const book = (id: number, year: number): Book => [id, id, '1', year, 1, 'Writer']
const entity = (...books: Book[]): Entity => ({ name: 'Ann Author', note: '', series: Object.fromEntries(books.map((b) => [b[1], [`Title ${b[1]}`, b[3]]])), books })

test('one person has every publisher’s comics, in order, and a shared comic once', () => {
  const p = join([['marvel', entity(book(1, 1990), book(9, 1996))], ['dc', entity(book(2, 1985), book(9, 1996))], ['image', undefined]])!
  expect(p.books.map((b) => b[0])).toEqual([2, 1, 9])
  expect(p.pubs.get(9)).toEqual(['marvel', 'dc'])
  expect(Object.keys(p.series)).toEqual(['1', '2', '9'])
  expect(join([['dc', undefined]])).toBeUndefined()
})
test('the list of authors adds up the publishers and counts shared comics once', () => {
  const a: Writer = ['7', 'Ann Author', 'Author, Ann', 3, 2, [[1990, 1], [1996, 2]], []]
  const b: Writer = ['7', 'Ann Author', 'Author, Ann', 2, 2, [[1985, 1], [1996, 1]], [], [1, [[1996, 1]]]]
  const c: Writer = ['8', 'Bo Able', 'Able, Bo', 1, 1, [[2000, 1]], []]
  expect(joinWriters([['marvel', [a]], ['dc', [b, c]]])).toEqual([
    ['8', 'Bo Able', 'Able, Bo', 1, 1, [[2000, 1]], ['dc']],
    ['7', 'Ann Author', 'Author, Ann', 4, 3, [[1985, 1], [1990, 1], [1996, 2]], ['marvel', 'dc']],
  ])
  // Alone, a publisher's list is as it came.
  expect(joinWriters([['dc', [b]]])[0].slice(3, 5)).toEqual([2, 2])
})
test('search gives each person once, an exact name first', () => {
  const hit = (count: number, first: number, last: number): Hit => ['creator', '7', 'Ann Author', '', count, first, last]
  expect(joinHits([['dc', hit(9, 1985, 1999)], ['marvel', hit(3, 1980, 1990)], ['image', ['creator', '8', 'Ann', '', 1, 2001, 2001]]], 'ann')).toEqual([{ id: '8', name: 'Ann', count: 1, side: 'Image, 2001' }, { id: '7', name: 'Ann Author', count: 12, side: 'Marvel, DC, 1980 to 1999' }])
})
test('it takes any number of publishers', () => {
  const many = Array.from({ length: 8 }, (_, i) => `p${i}`)
  expect(join(many.map((p, i) => [p, entity(book(i, 1990 + i))]))!.books).toHaveLength(8)
  const [one] = joinWriters(many.map((p, i) => [p, [['7', 'Ann Author', 'Author, Ann', 1, 1, [[1990 + i, 1]], []]]]))
  expect([one[3], one[4], one[5].length, one[6]]).toEqual([8, 8, 8, many])
})
