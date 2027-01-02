import { afterEach, expect, test } from 'vitest'
import { search } from './search'

const shard: Record<string, unknown> = {
  'marvel/find/wol': [['character', '1', 'Wolverine', 'Logan', 900, 1974, 2026], ['creator', '7', 'Marv Wolfman', '', 300, 1972, 2020]],
  'dc/find/wol': [['creator', '7', 'Marv Wolfman', '', 700, 1968, 2022]],
}
const given = (files: (key: string) => Promise<unknown>) => ((globalThis as { window?: unknown }).window = { comicsFile: files })
afterEach(() => { delete (globalThis as { window?: unknown }).window })

test('events of both publishers and Vertigo titles are found, by name first', async () => {
  given(async () => undefined)
  const { groups } = await search('crisis infinite')
  expect(groups[0].rows[0]).toMatchObject({ name: 'Crisis on Infinite Earths', href: expect.stringMatching(/^\.\/dc\/#/) })
  const sandman = (await search('the sandman')).groups
  expect(sandman[0].head).toBe('On the Vertigo timeline')
  expect(sandman[0].rows[0].name).toBe('The Sandman')
})
test('comics come from every publisher, most first, and an exact name leads', async () => {
  given(async (key) => shard[key])
  const people = (await search('wolfman')).groups.find((g) => g.head === 'Authors and artists')!
  expect(people.rows.map((r) => r.href)).toEqual(['./dc/#creator-7', './marvel/#creator-7'])
  expect((await search('wolverine')).groups[0].head).toBe('Characters')
})
test('one publisher that does not load leaves the rest', async () => {
  given(async (key) => { if (key.startsWith('dc/')) throw new Error('503'); return undefined })
  const { groups, missing } = await search('civil war')
  expect(missing).toEqual(['DC'])
  expect(groups[0].rows[0].name).toBe('Civil War')
})
test('Image comics are searched too', async () => {
  given(async (key) => key === 'image/find/spa' ? [['title', '4611', 'Spawn', '1992', 375, 1992, 2026]] : undefined)
  expect((await search('spawn')).groups.find((g) => g.head === 'Titles')!.rows[0]).toMatchObject({ href: './image/#title-4611', side: expect.stringMatching(/^Image/) })
})
