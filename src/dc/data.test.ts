import { expect, test } from 'vitest'
import { site } from 'site'
import { issuesOf, ROLES } from '../issues'
import { byId, endOf, events, laneIds, laneOf, startOf } from '../timeline'

test('every event is complete and in order', () => {
  expect(byId.size).toBe(events.length)
  expect(events.length).toBeGreaterThan(200)
  let last = 0
  for (const e of events) {
    expect(e.id).toMatch(/^[a-z0-9-]+$/)
    expect(e.start, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(e.end, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(Number(e.start.slice(0, 4)), e.id).toBeGreaterThanOrEqual(site.firstYear)
    expect(endOf(e), e.id).toBeGreaterThan(startOf(e))
    expect(startOf(e), e.id).toBeGreaterThanOrEqual(last)
    last = startOf(e)
    expect(e.summary.length, e.id).toBeGreaterThan(30)
    expect(e.source, e.id).toMatch(/^https:\/\//)
    expect(laneIds, e.id).toContain(laneOf(e))
    expect(Object.keys(site.universes), e.id).toContain(e.universe)
    for (const to of e.leadsInto) expect(startOf(byId.get(to)!), e.id).toBeGreaterThanOrEqual(startOf(e))
  }
})

test('every lane has a mark and at least one event', () => {
  for (const l of laneIds) {
    expect(site.marks[l], l).toBeTruthy()
    expect(events.some((e) => laneOf(e) === l), l).toBe(true)
  }
})

test('every issue list and cover belongs to an event, and no issue repeats', () => {
  for (const id of [...Object.keys(site.issues), ...Object.keys(site.covers)]) expect(byId.has(id), id).toBe(true)
  for (const e of events) {
    const all = issuesOf(e).runs.flatMap((r) => {
      expect(Object.keys(ROLES), e.id).toContain(r.role)
      return [`${r.role} ${r.series}`, ...r.numbers.map((n) => `${r.series} #${n}`)]
    })
    expect(all.filter((x, i) => all.indexOf(x) !== i), e.id).toEqual([])
  }
})
