import { expect, test } from 'vitest'
import { site } from 'site'
import { issuesOf } from '../issues'
import { byId, dateLabel, dateNote, endOf, events, laneIds, laneOf, startOf, statusOf } from '../timeline'
import { wanted } from '../reader'

test('every title is complete and in order', () => {
  expect(byId.size).toBe(events.length)
  expect(events.length).toBeGreaterThan(500)
  let last = 0
  for (const e of events) {
    expect(e.id).toMatch(/^[a-z0-9-]+$/)
    expect(e.start, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(e.end, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(Number(e.start.slice(0, 4)), e.id).toBeGreaterThanOrEqual(site.firstYear)
    expect(endOf(e), e.id).toBeGreaterThan(startOf(e))
    expect(startOf(e), e.id).toBeGreaterThanOrEqual(last)
    last = startOf(e)
    expect(e.source, e.id).toMatch(/^https:\/\/(dc\.fandom\.com|en\.wikipedia\.org|www\.comics\.org)\//)
    expect(laneIds, e.id).toContain(laneOf(e))
    expect(Object.keys(site.universes), e.id).toContain(e.universe)
    const numbers = issuesOf(e).runs.flatMap((r) => r.numbers)
    expect(new Set(numbers).size, e.id).toBe(numbers.length)
    if (/^\d+ issue/.test(e.format)) expect(numbers.length, e.id).toBe(parseInt(e.format))
  }
})

test('every lane has a mark, and every lane and family has a title', () => {
  for (const l of laneIds) {
    expect(site.marks[l], l).toBeTruthy()
    expect(events.some((e) => laneOf(e) === l), l).toBe(true)
  }
  for (const u of Object.keys(site.universes)) expect(events.some((e) => e.universe === u), u).toBe(true)
})

test('a running title has no end, and one without a date says so', () => {
  const open = byId.get('end-of-life-2026')!
  expect(dateLabel(open)).toBe('April 2026 to now')
  expect(statusOf(open, '2029-01-01')).toBe('running')
  const undated = byId.get('fanatic-2027')!
  expect(dateLabel(undated)).toBe('No date yet')
  expect(statusOf(undated, '2029-01-01')).toBe('announced')
  expect(dateNote(undated)).toContain('no new date was found')
})

test('a reader app is asked for a series, by the year it began', () => {
  expect(wanted(byId.get('hellblazer-1993')!)).toMatchObject({ title: 'Hellblazer', year: 1988, role: 'tie-in' })
  expect(wanted(byId.get('human-target-second-series-2003')!)).toMatchObject({ title: 'Human Target', year: 2003 })
})
