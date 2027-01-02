import { expect, test } from 'vitest'
import { pagesFrom, PUBLISHERS } from './pages'

const MORE = ['idw', 'darkhorse', 'boom', 'dynamite', 'titan']
test('links climb out of the page they are on', () => {
  expect(pagesFrom('', false).map((p) => p.href)).toEqual(['#', './marvel/#titles', './dc/#titles', './image/#titles', ...MORE.map((p) => `./${p}/#titles`), './dc/vertigo/', './authors/', './storylines/', './marvel/', './dc/'])
  expect(pagesFrom('dc/', true).map((p) => p.href)).toEqual(['../', '../marvel/#titles', '#titles', '../image/#titles', ...MORE.map((p) => `../${p}/#titles`), '../dc/vertigo/', '../authors/', '../storylines/', '../marvel/', '#'])
  expect(pagesFrom('dc/vertigo/', false).map((p) => p.href)).toEqual(['../../', '../../marvel/#titles', '../../dc/#titles', '../../image/#titles', ...MORE.map((p) => `../../${p}/#titles`), '#', '../../authors/', '../../storylines/', '../../marvel/', '../../dc/'])
})
test('one page is the current one', () => {
  expect(pagesFrom('', false).filter((p) => p.current).map((p) => p.name)).toEqual(['All'])
  expect(pagesFrom('dc/', true).filter((p) => p.current).map((p) => p.name)).toEqual(['DC'])
  expect(pagesFrom('marvel/', false).filter((p) => p.current).map((p) => p.name)).toEqual(['Marvel Events'])
})
test('the home page searches every publisher that has all its comics here', () => {
  expect(PUBLISHERS.map((p) => p.at)).toEqual(['marvel/', 'dc/', 'image/', ...MORE.map((p) => `${p}/`)])
  expect(PUBLISHERS.map((p) => p.key)).toEqual(['marvel', 'dc', 'image', ...MORE])
})
