import { expect, test } from 'vitest'
import { site } from 'site'
import { pagesFrom, publisherName } from '../pages'

test('the page has no events, and is in the switch at the top', () => {
  expect(site.at).toBe(`${import.meta.env.MODE}/`)
  expect(site.events).toEqual([])
  const page = pagesFrom(site.at, true).find((p) => p.current)
  expect(page).toMatchObject({ name: publisherName(import.meta.env.MODE), href: '#titles' })
})
