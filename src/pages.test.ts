import { expect, test } from 'vitest'
import { pagesFrom } from './pages'

test('links climb out of the page they are on', () => {
  expect(pagesFrom('', false).map((p) => p.href)).toEqual(['#', './dc/', '#titles', './dc/#titles', './image/#titles', './dc/vertigo/'])
  expect(pagesFrom('dc/', true).map((p) => p.href)).toEqual(['../', '#', '../#titles', '#titles', '../image/#titles', '../dc/vertigo/'])
  expect(pagesFrom('dc/vertigo/', false).map((p) => p.href)).toEqual(['../../', '../../dc/', '../../#titles', '../../dc/#titles', '../../image/#titles', '#'])
})
test('one page is the current one', () => {
  expect(pagesFrom('dc/', true).filter((p) => p.current).map((p) => p.name)).toEqual(['All DC'])
})
