import { expect, test } from 'vitest'
import { byId, dateLabel, endOf, events, laneIds, laneOf, matches, moveLane, pack, share, shown, startOf, statusNote, statusOf, tile } from './timeline'

test('every event is complete and in order', () => {
  expect(byId.size).toBe(events.length)
  expect(events.filter((e) => e.tier === 'company').length).toBeGreaterThanOrEqual(38)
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
  expect(find('perez')).toContain('infinity-gauntlet-1991')
  expect(find('devils reign')).toContain('devils-reign-2021')
  expect(find('', 1980)).toContain('acts-of-vengeance-1989')
  expect(find('', 1990)).toContain('acts-of-vengeance-1989')
  expect(find('')).toHaveLength(events.length)
  const keep = (tiers: any, place: string) => events.filter((e) => shown(e, { tiers, place }))
  expect(keep(['company'], 'all')).toEqual(events.filter((e) => e.tier === 'company'))
  expect(keep(['company', 'line', 'minor'], 'universe:midnight').map((e) => e.name)).toContain('Midnight Universe')
  expect(keep(['company'], 'lane:x-men')).toHaveLength(0)
})

test('date labels', () => {
  expect(dateLabel(byId.get('civil-war-2006')!)).toBe('July 2006 to January 2007')
  expect(dateLabel(byId.get('atlantis-attacks-1989')!)).toBe('1989')
  expect(dateLabel(byId.get('flashback-1997')!)).toBe('July 1997')
})

test('open lanes share the height by their number of events', () => {
  expect(share(600, [{ need: 50, events: 10 }, { need: 50, events: 20 }])).toEqual([200, 400])
  expect(share(600, [{ need: 100, events: 1 }, { need: 50, events: 20 }])).toEqual([100, 500])
  expect(share(100, [{ need: 80, events: 5 }, { need: 90, events: 9 }])).toEqual([80, 90])
  expect(share(600, [])).toEqual([])
})

test('a lane moves among the lanes on show', () => {
  const all = laneIds
  expect(moveLane(all, all[0], all, 1).slice(0, 3)).toEqual([all[1], all[0], all[2]])
  expect(moveLane(all, all[3], all, 0)[0]).toBe(all[3])
  expect(moveLane(all, all[0], all, all.length - 1).at(-1)).toBe(all[0])
  // With some lanes filtered out, it lands next to one that is on show.
  expect(moveLane(all, all[0], [all[0], all[4]], 1).slice(0, 5)).toEqual([all[1], all[2], all[3], all[4], all[0]])
})

test('tiles around a dragged lane never leave a gap', () => {
  const lanes = [{ id: laneIds[0], height: 100 }, { id: laneIds[1], height: 60 }, { id: laneIds[2], height: 200 }, { id: laneIds[3], height: 27 }]
  expect(tile(lanes).tiles.map((t) => t.top)).toEqual([0, 100, 160, 360])
  for (const { id } of lanes) for (let y = -50; y < 450; y += 7) {
    const { tiles, total, to } = tile(lanes, { id, y })
    expect(tiles[to].id).toBe(id)
    tiles.forEach((t, i) => {
      expect(t.height).toBeGreaterThanOrEqual(0)
      if (i) expect(t.top).toBeCloseTo(tiles[i - 1].top + tiles[i - 1].height)
    })
    // Only the ends can show the bar itself, when the first or last lane is pulled away from the edge.
    if (to > 0) expect(tiles[0].top).toBe(0)
    if (to < tiles.length - 1) expect(tiles.at(-1)!.top + tiles.at(-1)!.height).toBeCloseTo(total)
  }
})

test('an event is announced, then in progress, then neither', () => {
  const e = { ...byId.get('civil-war-2006')!, start: '2027-04', end: '2027-06' }
  // With no days given, issues go on sale two months before their cover month.
  expect(['2027-01-31', '2027-02-01', '2027-04-30', '2027-05-01'].map((d) => statusOf(e, d))).toEqual(['announced', 'running', 'running', undefined])
  const dated = { ...e, onSale: ['2027-02-03', '2027-04-14'] as [string, string] }
  expect(['2027-02-02', '2027-02-03', '2027-04-14', '2027-04-15'].map((d) => statusOf(dated, d))).toEqual(['announced', 'running', 'running', undefined])
  expect(statusNote(dated, '2027-01-01')).toBe('The first issue goes on sale February 3, 2027. Dates and issues may still change.')
  expect(statusOf({ ...e, start: '2027-01', end: '2027-02' }, '2026-10-31')).toBe('announced')
  expect(events.filter((x) => x.end < '2026-01' && statusOf(x, '2027-01-01'))).toEqual([])
})
