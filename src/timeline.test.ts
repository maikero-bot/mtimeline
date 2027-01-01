import { expect, test } from 'vitest'
import { byId, dateLabel, endOf, events, laneIds, laneOf, matches, pack, shown, startOf } from './timeline'

test('every event is complete and in order', () => {
  expect(byId.size).toBe(events.length)
  expect(events.filter((e) => e.tier === 'company').length).toBe(38)
  let last = 0
  for (const e of events) {
    expect(e.id).toMatch(/^[a-z0-9-]+$/)
    expect(e.start, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(e.end, e.id).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    expect(endOf(e), e.id).toBeGreaterThan(startOf(e))
    expect(startOf(e), e.id).toBeGreaterThanOrEqual(last)
    last = startOf(e)
    expect(e.summary.length, e.id).toBeGreaterThan(30)
    expect(e.source, e.id).toMatch(/^https:\/\//)
    expect(laneIds, e.id).toContain(laneOf(e))
    for (const to of e.leadsInto) expect(startOf(byId.get(to)!), e.id).toBeGreaterThanOrEqual(startOf(e))
  }
})

test('packed boxes never overlap in a row', () => {
  const boxes = events.map((e) => ({ id: e.id, x0: startOf(e) * 2, x1: startOf(e) * 2 + 120 }))
  const { rows } = pack(boxes, 8)
  for (const a of boxes) for (const b of boxes)
    if (a !== b && rows.get(a.id) === rows.get(b.id)) expect(a.x1 + 8 <= b.x0 || b.x1 + 8 <= a.x0).toBe(true)
})

test('search and filters', () => {
  const find = (q: string, d: number | null = null) => events.filter((e) => matches(e, q, d)).map((e) => e.id)
  expect(find('perez')).toEqual(['infinity-gauntlet-1991'])
  expect(find('devils reign')).toEqual(['devils-reign-2021'])
  expect(find('', 1980)).toContain('acts-of-vengeance-1989')
  expect(find('', 1990)).toContain('acts-of-vengeance-1989')
  expect(find('')).toHaveLength(events.length)
  const keep = (tiers: any, place: string) => events.filter((e) => shown(e, { tiers, place }))
  expect(keep(['company'], 'all')).toHaveLength(38)
  expect(keep(['company', 'line', 'minor'], 'universe:midnight').map((e) => e.name)).toEqual(['Midnight Universe'])
  expect(keep(['company'], 'lane:x-men')).toHaveLength(0)
})

test('date labels', () => {
  expect(dateLabel(byId.get('civil-war-2006')!)).toBe('July 2006 to January 2007')
  expect(dateLabel(byId.get('atlantis-attacks-1989')!)).toBe('1989')
  expect(dateLabel(byId.get('flashback-1997')!)).toBe('July 1997')
})
