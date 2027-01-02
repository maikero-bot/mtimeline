import { expect, test } from 'vitest'
import type { Book } from '../comics/data'
import { addLink } from './links'
import { fromCode, toCode } from './code'
import { COVERS, STORIES } from './iconic'
import { routeOf } from './route'
import { add, booksOf, byDate, clean, move, numbersOf, runsOf, stretches, withParts, type Story } from './story'

const book = (id: number, series: number, number: string, year: number, month = 1): Book => [id, series, number, year, month]
const none: Story = { id: 'my-1', name: 'Mine', by: '', summary: '', series: {}, parts: [{ name: '', books: [] }] }
const two = add(add(none, 7, ['marvel', 'Nova', 2007], [book(1, 7, '1', 2007, 6), book(2, 7, '2', 2007, 7), book(3, 7, '3 (40)', 2007, 9)]), 8, ['dc', '52', 2006], [book(4, 8, '9', 2007, 7)])

test('the built-in storylines are whole', () => {
  expect(STORIES).toHaveLength(12)
  for (const s of STORIES) {
    expect({ ...clean(s), rank: s.rank }, s.id).toEqual(s)
    expect(routeOf(`#${s.id}`)).toEqual({ view: 'story', id: s.id, list: false })
    expect(s.parts.every((p) => p.name && p.books.length)).toBe(true)
  }
  expect(Object.keys(COVERS).every((id) => STORIES.some((s) => s.id === id))).toBe(true)
})
test('every series keeps its own order, apart from a few numbered 0', () => {
  for (const s of STORIES) for (const series of Object.keys(s.series)) {
    const ns = booksOf(s).filter((b) => String(b[1]) === series && b[2] !== '0').map((b) => parseFloat(b[2]) || 0)
    expect(ns, `${s.id} ${series}`).toEqual([...ns].sort((a, b) => a - b))
  }
})
test('issue numbers read as spans', () => {
  expect(numbersOf(booksOf(two).slice(0, 3))).toBe('#1 to #3')
  expect(numbersOf([book(1, 7, '1', 2007), book(2, 7, '2', 2007), book(3, 7, '4', 2007), book(4, 7, '', 2007)])).toBe('#1, #2, #4')
})
test('adding skips what is there, and links move between chapters', () => {
  expect(add(two, 7, ['marvel', 'Nova', 2007], [book(1, 7, '1', 2007)])).toBe(two)
  const split = { ...two, parts: [...two.parts, { name: 'End', books: [] }] }
  const moved = move(split, 0, 1, 1)
  expect(moved.parts.map((p) => p.books.map((b) => b[0]))).toEqual([[1, 2, 3], [4]])
  expect(move(moved, 1, 0, -1).parts[0].books.map((b) => b[0])).toEqual([1, 2, 3, 4])
  expect(move(two, 0, 0, -1)).toBe(two)
  expect(Object.keys(withParts(two, [{ name: '', books: [book(4, 8, '9', 2007)] }]).series)).toEqual(['8'])
})
test('sorting by date mixes series but never turns one around', () => {
  expect(byDate(two.parts[0].books).map((b) => b[0])).toEqual([1, 2, 4, 3])
  expect(byDate([book(1, 7, '1', 2007, 5), book(2, 7, '2', 2007, 4), book(3, 8, '1', 2007, 4)]).map((b) => b[0])).toEqual([3, 1, 2])
  expect(runsOf(byDate(two.parts[0].books))).toHaveLength(3)
})
test('a long pause splits the line of a series', () => {
  expect(stretches(add(none, 7, ['marvel', 'Nova', 2007], [book(1, 7, '1', 2007), book(2, 7, '2', 2012)]))[0]).toHaveLength(2)
})
test('a storyline survives being shared, and anything else is refused', async () => {
  const code = await toCode(two)
  expect(await fromCode(`https://example.com/storylines/#code-${code}`)).toEqual({ ...two, id: '' })
  expect(await fromCode(code.slice(0, -9))).toBeNull()
  expect(await fromCode('not a code')).toBeNull()
  expect(clean({ parts: [{ name: 1, books: [[1, 7, '1', 2007, 1], [2, 7, '2', 2007, 13], 'x'] }, null], series: { 7: ['../x', 'Nova', 2007] } })).toMatchObject({ series: {}, parts: [{ name: '', books: [] }, { name: '', books: [] }] })
})
test('links from other pages find their way in', () => {
  expect(routeOf(addLink('dc', 12, 34))).toEqual({ view: 'add', pick: { of: 'dc', series: 12 }, book: 34 })
  expect(routeOf('#edit-my-5+dc-12')).toEqual({ view: 'edit', id: 'my-5', pick: { of: 'dc', series: 12 } })
  expect(routeOf('#my-5-list')).toEqual({ view: 'story', id: 'my-5', list: true })
  expect(routeOf('')).toEqual({ view: 'all' })
})
