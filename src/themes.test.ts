import { expect, test } from 'vitest'
import { THEMES } from './themes'

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('every theme can be read', () => {
  expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
  for (const t of THEMES) {
    expect(contrast(t.paper, t.ink), t.id).toBeGreaterThanOrEqual(7)
    expect(contrast(t.paper, t.soft), t.id).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.paper, t.accent), t.id).toBeGreaterThanOrEqual(4.5)
    expect(t.dark, t.id).toBe(light(t.paper) < light(t.ink))
  }
})
