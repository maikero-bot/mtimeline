import { expect, test } from 'vitest'
import { site } from 'site'
import { pagesFrom } from '../pages'

test('the page has no events, and is in the switch at the top', () => {
  expect(site.events).toEqual([])
  const page = pagesFrom(site.at, true).find((p) => p.current)
  expect(page).toMatchObject({ name: 'Image', href: '#titles' })
})
