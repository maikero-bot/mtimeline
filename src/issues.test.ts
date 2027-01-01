import { expect, test } from 'vitest'
import { issuesOf, ROLES, spread } from './issues'
import raw from './issues.json'
import { byId, events } from './timeline'

test('issue ranges open up', () => {
  expect(spread('1-3, 5, 1.MU')).toEqual(['1', '2', '3', '5', '1.MU'])
  expect(spread('½, -1, 1996')).toEqual(['½', '-1', '1996'])
  expect(spread('')).toEqual([])
})

test('every issue list belongs to an event and repeats nothing', () => {
  for (const id of Object.keys(raw)) expect(byId.has(id), id).toBe(true)
  for (const e of events) {
    const all = issuesOf(e).runs.flatMap((r) => {
      expect(Object.keys(ROLES), e.id).toContain(r.role)
      return [`${r.role} ${r.series}`, ...r.numbers.map((n) => `${r.series} #${n}`)]
    })
    expect(all.filter((x, i) => all.indexOf(x) !== i), e.id).toEqual([])
  }
})

test('an event without a list falls back to its main issues', () => {
  expect(issuesOf({ ...byId.get('siege-2010')!, id: 'none', core: ['Siege #1-4', 'Thor'] })).toEqual({
    runs: [{ role: 'core', series: 'Siege', numbers: ['1', '2', '3', '4'] }, { role: 'core', series: 'Thor', numbers: [] }],
    source: undefined,
    count: 4,
  })
})
