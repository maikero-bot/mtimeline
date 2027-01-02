import { expect, test } from 'vitest'
import { issuesOf } from './issues'
import { wanted } from './reader'
import { byId } from './timeline'

const secret = byId.get('secret-wars-2015')!
const civil = byId.get('civil-war-2006')!

test('an event asks for its first main issue', () => {
  expect(wanted(civil)).toEqual({ title: 'Civil War', issue: '1', year: 2006, eventName: 'Civil War', eventStart: 2006, eventEnd: 2007, role: 'tie-in' })
  expect(wanted(byId.get('mutant-massacre-1986')!)).toMatchObject({ issue: expect.any(String), eventName: 'Mutant Massacre', role: 'tie-in' })
})

test('an event without known issues asks for its own title', () => {
  expect(wanted({ ...civil, id: 'x', core: ['Civil War'] })).toEqual({ title: 'Civil War', year: 2006, eventName: 'Civil War', eventStart: 2006, eventEnd: 2007, role: 'event' })
})

test('a tie-in asks for the series of its own time, not an older one with the same name', () => {
  const run = issuesOf(secret).runs.find((r) => r.series === 'Civil War')!
  expect(wanted(secret, { ...run, issue: '3' })).toMatchObject({ title: 'Civil War', issue: '3', year: 2015, eventName: 'Secret Wars', role: 'tie-in' })
})

test('a volume note is not part of the title, and an unknown year is left out', () => {
  expect(wanted({ ...civil, end: '2006-12' }, { series: 'Venom (volume 6)' })).toEqual({ title: 'Venom', eventName: 'Civil War', eventStart: 2006, role: 'tie-in' })
})
